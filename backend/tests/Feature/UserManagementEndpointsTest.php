<?php

use App\Enums\RoleName;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Schema::dropIfExists('employees');
    Cache::flush();
});

test('guests receive 401 unauthenticated on user management endpoints', function () {
    $user = User::factory()->create();

    $this->getJson('/api/v1/users')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->postJson('/api/v1/users', [])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->patchJson("/api/v1/users/{$user->id}/role", ['role' => RoleName::Manager->value])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');
});

test('non-super-admin roles receive 403 forbidden on all user management endpoints', function (string $roleName) {
    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    $target = User::factory()->create();

    Sanctum::actingAs($actor);

    $this->getJson('/api/v1/users')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->postJson('/api/v1/users', [
        'name' => 'New User',
        'email' => 'newuser@emptrack.test',
        'password' => 'SecretPass123!',
        'role' => RoleName::Employee->value,
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->patchJson("/api/v1/users/{$target->id}/role", [
        'role' => RoleName::Manager->value,
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
})->with([
    RoleName::HrStaff->value,
    RoleName::InventoryStaff->value,
    RoleName::Manager->value,
    RoleName::Employee->value,
]);

test('super admin can list and filter paginated users', function () {
    $superAdmin = User::factory()->create(['name' => 'Root Admin', 'email' => 'root@emptrack.test']);
    $superAdmin->assignRole(RoleName::SuperAdmin->value);

    $hrUser = User::factory()->create(['name' => 'Hana HR', 'email' => 'hana@emptrack.test']);
    $hrUser->assignRole(RoleName::HrStaff->value);

    $inactiveUser = User::factory()->inactive()->create(['name' => 'Inactive Staff', 'email' => 'inactive@emptrack.test']);
    $inactiveUser->assignRole(RoleName::Employee->value);

    Sanctum::actingAs($superAdmin);

    $this->getJson('/api/v1/users')
        ->assertOk()
        ->assertJsonCount(3, 'data')
        ->assertJsonStructure([
            'data' => [
                '*' => ['id', 'name', 'email', 'isActive', 'employeeId', 'roles', 'permissions', 'createdAt', 'updatedAt'],
            ],
            'links',
            'meta',
        ]);

    $this->getJson('/api/v1/users?role=HR+Staff&isActive=1&search=Hana')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.email', 'hana@emptrack.test');
});

test('super admin can create a user with a valid role', function () {
    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);

    Sanctum::actingAs($superAdmin);

    $response = $this->postJson('/api/v1/users', [
        'name' => 'Budi Santoso',
        'email' => '  Budi.Santoso@EmpTrack.Test ',
        'password' => 'StrongPass123!',
        'role' => RoleName::Manager->value,
        'isActive' => true,
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.name', 'Budi Santoso')
        ->assertJsonPath('data.email', 'budi.santoso@emptrack.test')
        ->assertJsonPath('data.isActive', true)
        ->assertJsonPath('data.employeeId', null)
        ->assertJsonPath('data.roles', [RoleName::Manager->value]);

    $created = User::query()->where('email', 'budi.santoso@emptrack.test')->first();
    expect($created)->not->toBeNull()
        ->and($created?->hasRole(RoleName::Manager->value))->toBeTrue();
});

test('super admin can link an unlinked employee when provisioning a user', function () {
    Schema::create('employees', function (Blueprint $table): void {
        $table->id();
        $table->unsignedBigInteger('user_id')->nullable()->unique();
        $table->string('full_name');
    });

    $unlinkedEmployeeId = DB::table('employees')->insertGetId([
        'user_id' => null,
        'full_name' => 'Siti Rahma',
    ]);

    $existingUser = User::factory()->create();
    $linkedEmployeeId = DB::table('employees')->insertGetId([
        'user_id' => $existingUser->id,
        'full_name' => 'Already Linked',
    ]);

    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($superAdmin);

    $response = $this->postJson('/api/v1/users', [
        'name' => 'Siti Rahma',
        'email' => 'siti@emptrack.test',
        'password' => 'StrongPass123!',
        'role' => RoleName::Employee->value,
        'employeeId' => $unlinkedEmployeeId,
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.employeeId', $unlinkedEmployeeId);

    $createdUserId = $response->json('data.id');
    expect(DB::table('employees')->where('id', $unlinkedEmployeeId)->value('user_id'))
        ->toBe($createdUserId);

    $this->getJson('/api/v1/users?search=siti')
        ->assertOk()
        ->assertJsonPath('data.0.employeeId', $unlinkedEmployeeId);

    $this->postJson('/api/v1/users', [
        'name' => 'Duplicate Link',
        'email' => 'dup@emptrack.test',
        'password' => 'StrongPass123!',
        'role' => RoleName::Employee->value,
        'employeeId' => $linkedEmployeeId,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['employeeId']]]);
});

test('creating user with employeeId fails validation when employees table does not exist', function () {
    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($superAdmin);

    $this->postJson('/api/v1/users', [
        'name' => 'No Employee Table',
        'email' => 'nolink@emptrack.test',
        'password' => 'StrongPass123!',
        'role' => RoleName::Employee->value,
        'employeeId' => 1,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['employeeId']]]);
});

test('super admin can update a user role and validation rejects invalid roles', function () {
    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);

    $target = User::factory()->create();
    $target->assignRole(RoleName::Employee->value);

    Sanctum::actingAs($superAdmin);

    $this->patchJson("/api/v1/users/{$target->id}/role", [
        'role' => RoleName::HrStaff->value,
    ])
        ->assertOk()
        ->assertJsonPath('data.id', $target->id)
        ->assertJsonPath('data.roles', [RoleName::HrStaff->value]);

    $target->refresh();
    expect($target->hasRole(RoleName::HrStaff->value))->toBeTrue()
        ->and($target->hasRole(RoleName::Employee->value))->toBeFalse();

    $this->patchJson("/api/v1/users/{$target->id}/role", [
        'role' => 'NonExistentRole',
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['role']]]);
});
