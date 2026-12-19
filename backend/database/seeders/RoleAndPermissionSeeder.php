<?php

namespace Database\Seeders;

use App\Enums\RoleName;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class RoleAndPermissionSeeder extends Seeder
{
    /**
     * All module.action permissions used across EmpTrack.
     *
     * @var list<string>
     */
    public const PERMISSIONS = [
        'dashboard.view',
        'users.view',
        'users.create',
        'users.update',
        'users.delete',
        'employees.view',
        'employees.create',
        'employees.update',
        'employees.delete',
        'assets.view',
        'assets.create',
        'assets.update',
        'assets.delete',
        'assets.assign',
        'assets.return',
        'departments.view',
        'departments.create',
        'departments.update',
        'departments.delete',
        'positions.view',
        'positions.create',
        'positions.update',
        'positions.delete',
        'projects.view',
        'projects.create',
        'projects.update',
        'projects.delete',
        'approvals.view',
        'approvals.create',
        'approvals.approve',
        'approvals.manage',
    ];

    /**
     * Role-to-permission matrix (Super Admin receives all permissions and Gate::before bypass).
     *
     * @return array<string, list<string>>
     */
    public static function rolePermissions(): array
    {
        return [
            RoleName::SuperAdmin->value => self::PERMISSIONS,
            RoleName::HrStaff->value => [
                'dashboard.view',
                'employees.view',
                'employees.create',
                'employees.update',
                'employees.delete',
                'departments.view',
                'departments.create',
                'departments.update',
                'departments.delete',
                'positions.view',
                'positions.create',
                'positions.update',
                'positions.delete',
                'projects.view',
                'projects.create',
                'projects.update',
                'projects.delete',
                'assets.view',
                'approvals.view',
                'approvals.create',
                'approvals.approve',
                'approvals.manage',
            ],
            RoleName::InventoryStaff->value => [
                'dashboard.view',
                'assets.view',
                'assets.create',
                'assets.update',
                'assets.delete',
                'assets.assign',
                'assets.return',
                'employees.view',
                'departments.view',
                'projects.view',
                'approvals.view',
                'approvals.create',
                'approvals.approve',
            ],
            RoleName::Manager->value => [
                'dashboard.view',
                'employees.view',
                'assets.view',
                'departments.view',
                'positions.view',
                'projects.view',
                'approvals.view',
                'approvals.create',
                'approvals.approve',
            ],
            RoleName::Employee->value => [
                'dashboard.view',
                'employees.view',
                'assets.view',
                'approvals.view',
                'approvals.create',
            ],
        ];
    }

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (self::PERMISSIONS as $permissionName) {
            Permission::query()->firstOrCreate([
                'name' => $permissionName,
                'guard_name' => 'web',
            ]);
        }

        // DatabaseSeeder uses WithoutModelEvents, which suppresses Spatie's cache-clearing
        // model events; flush before syncing so Role::syncPermissions sees new permissions.
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        foreach (self::rolePermissions() as $roleName => $permissions) {
            $role = Role::query()->firstOrCreate([
                'name' => $roleName,
                'guard_name' => 'web',
            ]);
            $role->syncPermissions($permissions);
        }

        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }
}
