<?php

use App\Enums\RoleName;
use App\Models\Employee;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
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

    $this->getJson("/api/v1/users/{$user->id}")
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->patchJson("/api/v1/users/{$user->id}", ['name' => 'Nope'])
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

    $this->getJson("/api/v1/users/{$target->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->patchJson("/api/v1/users/{$target->id}", [
        'name' => 'Forbidden Edit',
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
            'meta' => ['page', 'pageSize', 'total', 'totalPages'],
        ])
        ->assertJsonPath('meta.page', 1)
        ->assertJsonPath('meta.pageSize', 20)
        ->assertJsonPath('meta.total', 3)
        ->assertJsonPath('meta.totalPages', 1);

    $this->getJson('/api/v1/users?role=HR+Staff&isActive=1&search=Hana')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.email', 'hana@emptrack.test');

    $this->getJson('/api/v1/users?role=invalid')
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['role']]]);
});

test('updateRole prevents demoting the last super admin and revokes tokens when role changes', function () {
    $onlyAdmin = User::factory()->create();
    $onlyAdmin->assignRole(RoleName::SuperAdmin->value);
    $onlyAdminToken = $onlyAdmin->createToken('admin-session')->plainTextToken;

    $this->withToken($onlyAdminToken)
        ->patchJson("/api/v1/users/{$onlyAdmin->id}/role", [
            'role' => RoleName::HrStaff->value,
        ])
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');

    expect($onlyAdmin->fresh()?->hasRole(RoleName::SuperAdmin->value))->toBeTrue();
    $this->assertDatabaseCount('personal_access_tokens', 1);

    // Adding a second Super Admin allows demoting the first and immediately revokes its tokens.
    $secondAdmin = User::factory()->create();
    $secondAdmin->assignRole(RoleName::SuperAdmin->value);
    $secondAdminToken = $secondAdmin->createToken('second-admin-session')->plainTextToken;

    $this->withToken($secondAdminToken)
        ->patchJson("/api/v1/users/{$onlyAdmin->id}/role", [
            'role' => RoleName::HrStaff->value,
        ])
        ->assertOk()
        ->assertJsonPath('data.roles', [RoleName::HrStaff->value]);

    app('auth')->forgetGuards();

    $this->withToken($onlyAdminToken)
        ->getJson('/api/v1/auth/me')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->withToken($secondAdminToken)
        ->getJson('/api/v1/auth/me')
        ->assertOk();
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
    $unlinkedEmployee = Employee::factory()->create([
        'user_id' => null,
        'full_name' => 'Siti Rahma',
    ]);

    $existingUser = User::factory()->create();
    $linkedEmployee = Employee::factory()->create([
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
        'employeeId' => $unlinkedEmployee->id,
    ]);

    $response->assertCreated()
        ->assertJsonPath('data.employeeId', (string) $unlinkedEmployee->id);

    $createdUserId = (int) $response->json('data.id');
    expect($unlinkedEmployee->fresh()?->user_id)->toBe($createdUserId);

    $this->getJson('/api/v1/users?search=siti')
        ->assertOk()
        ->assertJsonPath('data.0.employeeId', (string) $unlinkedEmployee->id);

    $this->postJson('/api/v1/users', [
        'name' => 'Duplicate Link',
        'email' => 'dup@emptrack.test',
        'password' => 'StrongPass123!',
        'role' => RoleName::Employee->value,
        'employeeId' => $linkedEmployee->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['employeeId']]]);
});

test('creating user with nonexistent employeeId fails validation', function () {
    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($superAdmin);

    $this->postJson('/api/v1/users', [
        'name' => 'No Employee Match',
        'email' => 'nolink@emptrack.test',
        'password' => 'StrongPass123!',
        'role' => RoleName::Employee->value,
        'employeeId' => 999999,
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
        ->assertJsonPath('data.id', (string) $target->id)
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

test('creating user enforces password complexity and max length of 128 characters', function (string $invalidPassword) {
    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($superAdmin);

    $this->postJson('/api/v1/users', [
        'name' => 'Weak Password User',
        'email' => 'weakpass@emptrack.test',
        'password' => $invalidPassword,
        'role' => RoleName::Employee->value,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['password']]]);
})->with([
    'all lowercase' => ['lowercaseonly'],
    'missing symbol' => ['StrongPass123'],
    'missing number' => ['StrongPass!@#'],
    'exceeds max length' => ['Aa1!'.str_repeat('x', 125)],
]);

test('super admin can view a single user with linked employee summary', function () {
    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);

    $target = User::factory()->create(['name' => 'Dina Sari', 'email' => 'dina@emptrack.test']);
    $target->assignRole(RoleName::Employee->value);

    $employee = Employee::factory()->create([
        'user_id' => $target->id,
        'employee_number' => 'EMP-00420',
        'full_name' => 'Dina Sari',
    ]);

    Sanctum::actingAs($superAdmin);

    $this->getJson("/api/v1/users/{$target->id}")
        ->assertOk()
        ->assertJsonPath('data.id', (string) $target->id)
        ->assertJsonPath('data.employeeId', (string) $employee->id)
        ->assertJsonPath('data.employee.id', (string) $employee->id)
        ->assertJsonPath('data.employee.employeeNumber', 'EMP-00420')
        ->assertJsonPath('data.employee.fullName', 'Dina Sari');

    $this->getJson('/api/v1/users/999999')
        ->assertNotFound()
        ->assertJsonPath('error.code', 'NOT_FOUND');
});

test('super admin can update user profile, deactivate with token revocation, and protect last active super admin', function () {
    $firstAdmin = User::factory()->create(['name' => 'First Admin', 'email' => 'first@emptrack.test']);
    $firstAdmin->assignRole(RoleName::SuperAdmin->value);
    $firstAdminToken = $firstAdmin->createToken('first-admin-session')->plainTextToken;

    // Cannot deactivate the last active Super Admin.
    $this->withToken($firstAdminToken)
        ->patchJson("/api/v1/users/{$firstAdmin->id}", [
            'isActive' => false,
        ])
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');

    expect($firstAdmin->fresh()?->is_active)->toBeTrue();

    // Update name and email (with normalization and ignoring self for uniqueness).
    $this->withToken($firstAdminToken)
        ->patchJson("/api/v1/users/{$firstAdmin->id}", [
            'name' => '  Updated Admin  ',
            'email' => '  FIRST@EmpTrack.Test ',
        ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Updated Admin')
        ->assertJsonPath('data.email', 'first@emptrack.test');

    // Add a second active Super Admin, then deactivate a regular user with active token.
    $secondAdmin = User::factory()->create();
    $secondAdmin->assignRole(RoleName::SuperAdmin->value);
    $secondAdminToken = $secondAdmin->createToken('second-admin-session')->plainTextToken;

    $target = User::factory()->create(['email' => 'target@emptrack.test']);
    $target->assignRole(RoleName::Manager->value);
    $targetToken = $target->createToken('target-session')->plainTextToken;

    // Duplicate email rejected.
    $this->withToken($secondAdminToken)
        ->patchJson("/api/v1/users/{$target->id}", [
            'email' => 'first@emptrack.test',
        ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['email']]]);

    // Deactivating target revokes all of its tokens immediately.
    $this->withToken($secondAdminToken)
        ->patchJson("/api/v1/users/{$target->id}", [
            'isActive' => false,
        ])
        ->assertOk()
        ->assertJsonPath('data.isActive', false);

    app('auth')->forgetGuards();

    $this->withToken($targetToken)
        ->getJson('/api/v1/auth/me')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    // Reactivating works cleanly.
    $this->withToken($secondAdminToken)
        ->patchJson("/api/v1/users/{$target->id}", [
            'isActive' => true,
        ])
        ->assertOk()
        ->assertJsonPath('data.isActive', true);

    // Can now deactivate first admin since second active admin exists.
    $this->withToken($secondAdminToken)
        ->patchJson("/api/v1/users/{$firstAdmin->id}", [
            'isActive' => false,
        ])
        ->assertOk()
        ->assertJsonPath('data.isActive', false);
});

test('super admin can link, swap, and unlink employees on user update', function () {
    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);

    $target = User::factory()->create();
    $target->assignRole(RoleName::Employee->value);

    $otherUser = User::factory()->create();
    $takenEmployee = Employee::factory()->create(['user_id' => $otherUser->id]);
    $empA = Employee::factory()->create(['user_id' => null, 'employee_number' => 'EMP-00101', 'full_name' => 'Alpha Emp']);
    $empB = Employee::factory()->create(['user_id' => null, 'employee_number' => 'EMP-00102', 'full_name' => 'Beta Emp']);

    Sanctum::actingAs($superAdmin);

    // Link empA.
    $this->patchJson("/api/v1/users/{$target->id}", [
        'employeeId' => $empA->id,
    ])
        ->assertOk()
        ->assertJsonPath('data.employeeId', (string) $empA->id)
        ->assertJsonPath('data.employee.employeeNumber', 'EMP-00101');

    expect($empA->fresh()?->user_id)->toBe($target->id);

    // Updating only name leaves employee link untouched.
    $this->patchJson("/api/v1/users/{$target->id}", [
        'name' => 'Renamed User',
    ])
        ->assertOk()
        ->assertJsonPath('data.employeeId', (string) $empA->id);

    // Reject linking an employee owned by another user.
    $this->patchJson("/api/v1/users/{$target->id}", [
        'employeeId' => $takenEmployee->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['employeeId']]]);

    // Swap to empB (unlinks empA and links empB).
    $this->patchJson("/api/v1/users/{$target->id}", [
        'employeeId' => $empB->id,
    ])
        ->assertOk()
        ->assertJsonPath('data.employeeId', (string) $empB->id)
        ->assertJsonPath('data.employee.employeeNumber', 'EMP-00102');

    expect($empA->fresh()?->user_id)->toBeNull()
        ->and($empB->fresh()?->user_id)->toBe($target->id);

    // Unlink explicitly with null.
    $this->patchJson("/api/v1/users/{$target->id}", [
        'employeeId' => null,
    ])
        ->assertOk()
        ->assertJsonPath('data.employeeId', null)
        ->assertJsonPath('data.employee', null);

    expect($empB->fresh()?->user_id)->toBeNull();
});
