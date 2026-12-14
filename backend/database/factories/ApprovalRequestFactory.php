<?php

namespace Database\Factories;

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Models\ApprovalRequest;
use App\Models\Employee;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<ApprovalRequest>
 */
class ApprovalRequestFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'requester_employee_id' => Employee::factory(),
            'request_type' => ApprovalRequestType::AssetAssignment,
            'target_id' => 1,
            'status' => ApprovalRequestStatus::Pending,
            'current_step_order' => 1,
            'payload_snapshot' => [
                'reason' => 'Onboarding workstation request',
            ],
            'submitted_at' => now(),
            'completed_at' => null,
        ];
    }
}
