<?php

use App\Enums\RoleName;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

test('users and rbac tables have required columns and indexes', function () {
    expect(Schema::hasColumns('users', ['id', 'email', 'password', 'is_active', 'created_at', 'updated_at']))
        ->toBeTrue()
        ->and(Schema::hasTable('personal_access_tokens'))->toBeTrue()
        ->and(Schema::hasTable('roles'))->toBeTrue()
        ->and(Schema::hasTable('permissions'))->toBeTrue()
        ->and(Schema::hasTable('model_has_roles'))->toBeTrue()
        ->and(Schema::hasTable('model_has_permissions'))->toBeTrue()
        ->and(Schema::hasTable('role_has_permissions'))->toBeTrue();

    $userIndexes = collect(Schema::getIndexes('users'))->pluck('columns')->all();
    expect($userIndexes)->toContain(['is_active']);

    if (DB::getDriverName() === 'pgsql') {
        $lowerEmailIndex = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'users' AND indexname = 'users_email_lower_unique'"
        );

        expect($lowerEmailIndex)->not->toBeNull()
            ->and($lowerEmailIndex->indexdef)->toContain('UNIQUE')
            ->and(strtolower($lowerEmailIndex->indexdef))->toContain('lower((email)::text)');
    }
});

test('unique constraint prevents case-insensitive duplicate user email', function () {
    User::factory()->create(['email' => 'dup-user@emptrack.test']);

    expect(fn () => User::factory()->create(['email' => 'DUP-USER@EMPTRACK.TEST']))
        ->toThrow(QueryException::class);
});

test('user supports is_active boolean cast and sanctum token issuance', function () {
    $activeUser = User::factory()->create();
    $inactiveUser = User::factory()->inactive()->create();

    expect($activeUser->is_active)->toBeTrue()
        ->and($inactiveUser->is_active)->toBeFalse();

    $token = $activeUser->createToken('test-device');

    expect($token->plainTextToken)->not->toBeEmpty()
        ->and($activeUser->tokens()->count())->toBe(1);

    $activeUser->tokens()->delete();
    expect($activeUser->tokens()->count())->toBe(0);
});

test('role and permission seeder seeds all 5 roles and module.action permissions idempotently', function () {
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(RoleAndPermissionSeeder::class);

    expect(Role::query()->pluck('name')->all())
        ->toEqualCanonicalizing(RoleName::values())
        ->and(Permission::query()->pluck('name')->all())
        ->toEqualCanonicalizing(RoleAndPermissionSeeder::PERMISSIONS);

    foreach (RoleAndPermissionSeeder::rolePermissions() as $roleName => $expectedPermissions) {
        $role = Role::findByName($roleName, 'web');
        expect($role->permissions()->pluck('name')->all())
            ->toEqualCanonicalizing($expectedPermissions);
    }
});

test('gate before bypasses checks for super admin while enforcing permissions for other roles', function () {
    $this->seed(RoleAndPermissionSeeder::class);

    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);

    $hrStaff = User::factory()->create();
    $hrStaff->assignRole(RoleName::HrStaff->value);

    $employee = User::factory()->create();
    $employee->assignRole(RoleName::Employee->value);

    expect(Gate::forUser($superAdmin)->allows('users.delete'))->toBeTrue()
        ->and(Gate::forUser($superAdmin)->allows('arbitrary.custom.ability'))->toBeTrue()
        ->and(Gate::forUser($hrStaff)->allows('employees.create'))->toBeTrue()
        ->and(Gate::forUser($hrStaff)->allows('assets.assign'))->toBeFalse()
        ->and(Gate::forUser($hrStaff)->allows('users.delete'))->toBeFalse()
        ->and(Gate::forUser($employee)->allows('employees.view'))->toBeTrue()
        ->and(Gate::forUser($employee)->allows('employees.delete'))->toBeFalse();
});
