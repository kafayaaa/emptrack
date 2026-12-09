<?php

namespace Database\Factories;

use App\Enums\EmployeeStatus;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Employee>
 */
class EmployeeFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => null,
            'employee_number' => strtoupper(fake()->unique()->bothify('EMP-#####??')),
            'full_name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'phone' => fake()->numerify('+62 8##-####-####'),
            'department_id' => Department::factory(),
            'position_id' => function (array $attributes): int {
                return Position::factory()->create([
                    'department_id' => $attributes['department_id'],
                ])->id;
            },
            'project_id' => function (array $attributes): int {
                return Project::factory()->create([
                    'department_id' => $attributes['department_id'],
                ])->id;
            },
            'status' => EmployeeStatus::Active,
            'hire_date' => fake()->dateTimeBetween('2015-01-01', '2026-09-30')->format('Y-m-d'),
            'is_manager' => false,
            'manager_id' => null,
        ];
    }

    public function manager(): static
    {
        return $this->state(fn (array $attributes): array => [
            'is_manager' => true,
        ]);
    }
}
