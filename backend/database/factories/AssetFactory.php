<?php

namespace Database\Factories;

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Models\Asset;
use App\Models\Employee;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Asset>
 */
class AssetFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'asset_tag' => strtoupper(fake()->unique()->bothify('AST-#####??')),
            'name' => 'MacBook Pro 14"',
            'category' => AssetCategory::Laptop,
            'model' => 'Apple M3 Pro',
            'serial_number' => strtoupper(fake()->unique()->bothify('LAP-????????')),
            'status' => AssetStatus::Available,
            'purchase_date' => fake()->dateTimeBetween('2018-01-01', '2026-09-30')->format('Y-m-d'),
            'purchase_cost' => fake()->numberBetween(30, 900) * 50000,
            'assigned_to_id' => null,
            'assigned_at' => null,
            'notes' => null,
        ];
    }

    public function assignedTo(Employee $employee, ?string $assignedAt = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => AssetStatus::Assigned,
            'assigned_to_id' => $employee->id,
            'assigned_at' => $assignedAt ?? '2026-01-15',
        ]);
    }
}
