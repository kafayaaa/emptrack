<?php

namespace Database\Factories;

use App\Enums\ProjectStatus;
use App\Models\Department;
use App\Models\Project;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Project>
 */
class ProjectFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'project_code' => strtoupper(fake()->unique()->bothify('PRJ-####??')),
            'name' => fake()->sentence(3),
            'department_id' => Department::factory(),
            'status' => fake()->randomElement(ProjectStatus::cases()),
            'start_date' => fake()->dateTimeBetween('2018-01-01', '2026-09-30')->format('Y-m-d'),
        ];
    }
}
