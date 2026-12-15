<?php

namespace App\Http\Resources;

use App\Models\ApprovalStep;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ApprovalStep
 */
class ApprovalStepResource extends JsonResource
{
    /**
     * Transform the approval step resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'approvalRequestId' => (string) $this->approval_request_id,
            'stepOrder' => $this->step_order,
            'approverEmployeeId' => $this->approver_employee_id !== null ? (string) $this->approver_employee_id : null,
            'requiredRole' => $this->required_role,
            'requiredPositionLevel' => $this->required_position_level,
            'status' => $this->status->value,
            'comments' => $this->comments,
            'actedAt' => $this->acted_at?->toISOString(),
            'approverSnapshot' => $this->approver_snapshot,
            'approver' => $this->whenLoaded('approver', fn (): ?array => $this->approver !== null ? [
                'id' => (string) $this->approver->id,
                'employeeNumber' => $this->approver->employee_number,
                'fullName' => $this->approver->full_name,
                'department' => $this->approver->department->name,
                'position' => $this->approver->position->title,
                'positionLevel' => $this->approver->position->level,
            ] : null),
        ];
    }
}
