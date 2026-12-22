<?php

namespace App\Http\Resources;

use App\Models\ApprovalStep;
use App\Models\User;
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
        $user = $request->user();
        $maskSensitive = $user instanceof User && $user->isEmployeeSelfScoped();
        $approverSnapshot = $this->approver_snapshot;

        if (
            $maskSensitive
            && is_array($approverSnapshot)
            && (string) ($approverSnapshot['userId'] ?? '') !== (string) $user->id
        ) {
            unset($approverSnapshot['email']);
        }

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
            'approverSnapshot' => $approverSnapshot,
            'approver' => $this->whenLoaded('approver', function (): ?array {
                if ($this->approver === null) {
                    return null;
                }

                $payload = [
                    'id' => (string) $this->approver->id,
                    'employeeNumber' => $this->approver->employee_number,
                    'fullName' => $this->approver->full_name,
                ];

                if ($this->approver->relationLoaded('department')) {
                    $payload['department'] = $this->approver->department->name;
                }

                if ($this->approver->relationLoaded('position')) {
                    $payload['position'] = $this->approver->position->title;
                    $payload['positionLevel'] = $this->approver->position->level;
                }

                return $payload;
            }),
        ];
    }
}
