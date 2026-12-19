<?php

namespace Database\Seeders;

use App\Enums\RoleName;
use App\Models\User;
use Illuminate\Database\Seeder;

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
    }
}
