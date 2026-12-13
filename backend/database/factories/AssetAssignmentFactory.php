<?php

namespace Database\Factories;

use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AssetAssignment>
 */
class AssetAssignmentFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'asset_id' => Asset::factory(),
            'employee_id' => Employee::factory(),
            'assigned_by_id' => User::factory(),
            'assigned_at' => now(),
            'returned_at' => null,
            'employee_snapshot' => [
                'id' => 1,
                'employeeNumber' => 'EMP-00001',
                'fullName' => fake()->name(),
                'department' => 'Engineering',
                'position' => 'Backend Developer',
                'email' => fake()->safeEmail(),
            ],
            'asset_snapshot' => [
                'id' => 1,
                'assetTag' => 'AST-00001',
                'name' => 'MacBook Pro 14"',
                'category' => 'Laptop',
                'model' => 'Apple M3 Pro',
                'serialNumber' => 'LAP-12345678',
            ],
            'assigned_by_snapshot' => [
                'id' => 1,
                'name' => 'Inventory Admin',
                'email' => 'inventory@emptrack.test',
            ],
            'notes' => 'Initial assignment',
        ];
    }
}
