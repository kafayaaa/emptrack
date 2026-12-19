<?php

namespace Database\Seeders;

use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class UserSeeder extends Seeder
{
    /**
     * Default seeded accounts for each application role.
     *
     * @return list<array{name: string, email: string, role: RoleName}>
     */
    public static function accounts(): array
    {
        return [
            [
                'name' => 'Super Admin',
                'email' => 'superadmin@emptrack.test',
                'role' => RoleName::SuperAdmin,
            ],
            [
                'name' => 'HR Staff',
                'email' => 'hr@emptrack.test',
                'role' => RoleName::HrStaff,
            ],
            [
                'name' => 'Inventory Staff',
                'email' => 'inventory@emptrack.test',
                'role' => RoleName::InventoryStaff,
            ],
            [
                'name' => 'Manager',
                'email' => 'manager@emptrack.test',
                'role' => RoleName::Manager,
            ],
            [
                'name' => 'Employee',
                'email' => 'employee@emptrack.test',
                'role' => RoleName::Employee,
            ],
        ];
    }

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        if (app()->isProduction()) {
            $this->command?->warn('Skipping UserSeeder in production environment.');

            return;
        }

        foreach (self::accounts() as $account) {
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

        self::linkDemoAccountsToEmployees();
    }

    /**
     * Idempotently link dev Manager and Employee demo accounts to active employee records
     * so self-only scoping and manager-subordinate approval flows work end-to-end.
     */
    public static function linkDemoAccountsToEmployees(): void
    {
        if (app()->isProduction() || ! Schema::hasTable('employees') || ! Employee::query()->exists()) {
            return;
        }

        DB::transaction(static function (): void {
            $managerUser = User::query()->where('email', 'manager@emptrack.test')->first();
            $managerEmployee = null;

            if ($managerUser instanceof User) {
                $managerEmployee = Employee::query()->where('user_id', $managerUser->id)->first();

                if (! $managerEmployee instanceof Employee) {
                    $managerEmployee = self::pickDemoManagerEmployee();

                    if ($managerEmployee instanceof Employee) {
                        self::attachUserToEmployee($managerUser, $managerEmployee);
                    }
                }
            }

            $employeeUser = User::query()->where('email', 'employee@emptrack.test')->first();

            if ($employeeUser instanceof User && ! Employee::query()->where('user_id', $employeeUser->id)->exists()) {
                $staffEmployee = self::pickDemoStaffEmployee($managerEmployee);

                if ($staffEmployee instanceof Employee) {
                    self::attachUserToEmployee($employeeUser, $staffEmployee);
                }
            }
        });
    }

    private static function pickDemoManagerEmployee(): ?Employee
    {
        $baseQuery = fn () => Employee::query()
            ->select('employees.*')
            ->join('positions', 'employees.position_id', '=', 'positions.id')
            ->join('departments', 'employees.department_id', '=', 'departments.id')
            ->whereNull('employees.user_id')
            ->where('employees.is_manager', true)
            ->where('employees.status', EmployeeStatus::Active->value)
            ->orderBy('employees.id');

        return $baseQuery()->where('departments.code', 'ENG')->where('positions.level', '>=', 3)->first()
            ?? $baseQuery()->where('positions.level', '>=', 3)->first()
            ?? $baseQuery()->where('positions.level', '>=', 2)->first()
            ?? Employee::query()
                ->whereNull('user_id')
                ->where('is_manager', true)
                ->where('status', EmployeeStatus::Active->value)
                ->orderBy('id')
                ->first();
    }

    private static function pickDemoStaffEmployee(?Employee $managerEmployee): ?Employee
    {
        if ($managerEmployee instanceof Employee) {
            $subordinate = Employee::query()
                ->whereNull('user_id')
                ->where('is_manager', false)
                ->where('status', EmployeeStatus::Active->value)
                ->where('manager_id', $managerEmployee->id)
                ->orderBy('id')
                ->first();

            if ($subordinate instanceof Employee) {
                return $subordinate;
            }
        }

        return Employee::query()
            ->whereNull('user_id')
            ->where('is_manager', false)
            ->where('status', EmployeeStatus::Active->value)
            ->orderBy('id')
            ->first()
            ?? Employee::query()
                ->whereNull('user_id')
                ->where('status', EmployeeStatus::Active->value)
                ->orderBy('id')
                ->first();
    }

    private static function attachUserToEmployee(User $user, Employee $employee): void
    {
        $updates = ['user_id' => $user->id];

        $emailTaken = Employee::withTrashed()
            ->where('email', $user->email)
            ->where('id', '!=', $employee->id)
            ->exists();

        if (! $emailTaken) {
            $updates['email'] = $user->email;
        }

        $employee->update($updates);
    }
}
