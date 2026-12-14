<?php

namespace Database\Factories;

use App\Enums\ApprovalStepStatus;
use App\Enums\RoleName;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Employee;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ApprovalStep>
 */
class ApprovalStepFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'approval_request_id' => ApprovalRequest::factory(),
            'step_order' => 1,
            'approver_employee_id' => Employee::factory(),
            'required_role' => RoleName::Manager->value,
            'required_position_level' => 3,
            'status' => ApprovalStepStatus::Pending,
            'comments' => null,
            'acted_at' => null,
            'approver_snapshot' => null,
        ];
    }
}
