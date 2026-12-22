<?php

namespace Database\Seeders;

use App\Actions\Assets\AssignAssetAction;
use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\ProjectStatus;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Illuminate\Database\Seeder;

class E2ESeeder extends Seeder
{
    /**
     * Seed a lightweight, deterministic dataset for Playwright E2E smoke tests.
     * Never runs in production environments.
     */
    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command?->warn('Skipping E2ESeeder in production environment.');

            return;
        }

        $this->call([
            RoleAndPermissionSeeder::class,
            ApprovalChainSeeder::class,
        ]);

        $eng = Department::query()->firstOrCreate(
            ['code' => 'ENG'],
            ['name' => 'Engineering'],
        );

        $hr = Department::query()->firstOrCreate(
            ['code' => 'HR'],
            ['name' => 'Human Resources'],
        );

        $engStaffPos = Position::query()->firstOrCreate(
            ['department_id' => $eng->id, 'title' => 'Frontend Developer'],
            ['level' => 1],
        );

        $engManagerPos = Position::query()->firstOrCreate(
            ['department_id' => $eng->id, 'title' => 'Manager'],
            ['level' => 3],
        );

        $hrStaffPos = Position::query()->firstOrCreate(
            ['department_id' => $hr->id, 'title' => 'HR Generalist'],
            ['level' => 1],
        );

        $project = Project::query()->firstOrCreate(
            ['project_code' => 'PRJ-0001'],
            [
                'name' => 'Portal E2E',
                'department_id' => $eng->id,
                'status' => ProjectStatus::Active,
                'start_date' => '2026-01-01',
            ],
        );

        foreach (UserSeeder::accounts() as $account) {
            $user = User::query()->firstOrCreate(
                ['email' => $account['email']],
                [
                    'name' => $account['name'],
                    'email_verified_at' => now(),
                    'password' => 'password',
                    'is_active' => true,
                ],
            );

            $user->syncRoles([$account['role']->value]);
        }

        $superAdminUser = User::query()->where('email', 'superadmin@emptrack.test')->firstOrFail();
        $managerUser = User::query()->where('email', 'manager@emptrack.test')->firstOrFail();
        $employeeUser = User::query()->where('email', 'employee@emptrack.test')->firstOrFail();

        $managerEmployee = Employee::query()->firstOrCreate(
            ['employee_number' => 'EMP-00001'],
            [
                'user_id' => $managerUser->id,
                'full_name' => 'Budi Manager',
                'email' => 'manager@emptrack.test',
                'phone' => '+62 811-0000-0001',
                'department_id' => $eng->id,
                'position_id' => $engManagerPos->id,
                'project_id' => $project->id,
                'status' => EmployeeStatus::Active,
                'hire_date' => '2022-01-10',
                'is_manager' => true,
                'manager_id' => null,
            ],
        );

        Employee::query()->firstOrCreate(
            ['employee_number' => 'EMP-00002'],
            [
                'user_id' => $employeeUser->id,
                'full_name' => 'Siti Employee',
                'email' => 'employee@emptrack.test',
                'phone' => '+62 811-0000-0002',
                'department_id' => $eng->id,
                'position_id' => $engStaffPos->id,
                'project_id' => $project->id,
                'status' => EmployeeStatus::Active,
                'hire_date' => '2024-03-15',
                'is_manager' => false,
                'manager_id' => $managerEmployee->id,
            ],
        );

        $peerEmployee = Employee::query()->firstOrCreate(
            ['employee_number' => 'EMP-00003'],
            [
                'user_id' => null,
                'full_name' => 'Andi Peer',
                'email' => 'peer@emptrack.test',
                'phone' => '+62 811-0000-0003',
                'department_id' => $hr->id,
                'position_id' => $hrStaffPos->id,
                'project_id' => $project->id,
                'status' => EmployeeStatus::Active,
                'hire_date' => '2023-06-01',
                'is_manager' => false,
                'manager_id' => null,
            ],
        );

        Asset::query()->firstOrCreate(
            ['asset_tag' => 'AST-00001'],
            [
                'name' => 'MacBook Pro 14 E2E',
                'category' => AssetCategory::Laptop,
                'model' => 'Apple M3 Pro',
                'serial_number' => 'LAP-E2E-0001',
                'status' => AssetStatus::Available,
                'purchase_date' => '2026-01-15',
                'purchase_cost' => 32000000,
                'assigned_to_id' => null,
                'assigned_at' => null,
                'notes' => 'E2E direct assign and return fixture',
            ],
        );

        Asset::query()->firstOrCreate(
            ['asset_tag' => 'AST-00002'],
            [
                'name' => 'Dell UltraSharp 27 E2E',
                'category' => AssetCategory::Monitor,
                'model' => 'U2723QE',
                'serial_number' => 'MON-E2E-0002',
                'status' => AssetStatus::Available,
                'purchase_date' => '2026-02-10',
                'purchase_cost' => 9500000,
                'assigned_to_id' => null,
                'assigned_at' => null,
                'notes' => 'E2E multi-level approval fixture',
            ],
        );

        $peerAsset = Asset::query()->firstOrCreate(
            ['asset_tag' => 'AST-00003'],
            [
                'name' => 'ThinkPad X1 Peer E2E',
                'category' => AssetCategory::Laptop,
                'model' => 'Gen 11 i7-1365U',
                'serial_number' => 'LAP-E2E-0003',
                'status' => AssetStatus::Available,
                'purchase_date' => '2026-02-20',
                'purchase_cost' => 26000000,
                'assigned_to_id' => null,
                'assigned_at' => null,
                'notes' => 'E2E RBAC peer-scoped asset fixture',
            ],
        );

        if ($peerAsset->status === AssetStatus::Available && $peerAsset->assigned_to_id === null) {
            app(AssignAssetAction::class)->execute(
                $peerAsset,
                $peerEmployee,
                $superAdminUser,
                'Initial E2E peer asset allocation',
            );
        }
    }
}
