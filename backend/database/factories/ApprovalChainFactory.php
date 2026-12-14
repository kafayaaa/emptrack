<?php

namespace Database\Factories;

use App\Enums\ApprovalRequestType;
use App\Enums\RoleName;
use App\Models\ApprovalChain;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ApprovalChain>
 */
class ApprovalChainFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->words(2, true).' Approval',
            'request_type' => ApprovalRequestType::AssetAssignment,
            'step_order' => fake()->unique()->numberBetween(1, 10000),
            'required_position_level' => 3,
            'required_role' => RoleName::Manager->value,
            'is_active' => true,
        ];
    }
}
