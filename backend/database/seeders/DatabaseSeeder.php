<?php

namespace Database\Seeders;

use App\Enums\RoleName;
use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            RoleAndPermissionSeeder::class,
            UserSeeder::class,
            MasterDataSeeder::class,
            EmployeeSeeder::class,
        ]);

        if (! app()->isProduction()) {
            UserSeeder::linkDemoAccountsToEmployees();
        }

        $this->call([
            AssetSeeder::class,
            ApprovalChainSeeder::class,
        ]);

        if (app()->isProduction()) {
            $this->command?->warn('Skipping default test user in production environment.');

            return;
        }

        $testUser = User::query()->firstOrCreate(
            ['email' => 'test@example.com'],
            [
                'name' => 'Test User',
                'email_verified_at' => now(),
                'password' => 'password',
                'is_active' => true,
            ],
        );

        $testUser->syncRoles([RoleName::SuperAdmin->value]);
    }
}
