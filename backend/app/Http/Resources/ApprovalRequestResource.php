<?php

namespace App\Http\Resources;

use App\Models\ApprovalRequest;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ApprovalRequest
 */
class ApprovalRequestResource extends JsonResource
{
    /**
     * Transform the approval request resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $maskSensitive = $user instanceof User && $user->isEmployeeSelfScoped();
        $payloadSnapshot = $this->payload_snapshot;

        if ($maskSensitive) {
            if (
                isset($payloadSnapshot['submittedBy'])
                && is_array($payloadSnapshot['submittedBy'])
                && (string) ($payloadSnapshot['submittedBy']['id'] ?? '') !== (string) $user->id
            ) {
                unset($payloadSnapshot['submittedBy']['email']);
            }

            if (
                isset($payloadSnapshot['requester'])
                && is_array($payloadSnapshot['requester'])
                && (int) ($payloadSnapshot['requester']['id'] ?? 0) !== $user->resolveEmployeeId()
            ) {
                unset($payloadSnapshot['requester']['email']);
            }
        }

        return [
            'id' => (string) $this->id,
            'requesterEmployeeId' => (string) $this->requester_employee_id,
            'requestType' => $this->request_type->value,
            'targetId' => $this->target_id !== null ? (string) $this->target_id : null,
            'status' => $this->status->value,
            'currentStepOrder' => $this->current_step_order,
            'payloadSnapshot' => $payloadSnapshot,
            'submittedAt' => $this->submitted_at?->toISOString(),
            'completedAt' => $this->completed_at?->toISOString(),
            'requester' => $this->whenLoaded('requester', fn (): ?array => $this->requester !== null ? [
                'id' => (string) $this->requester->id,
                'employeeNumber' => $this->requester->employee_number,
                'fullName' => $this->requester->full_name,
                'email' => $this->requester->email,
                'department' => $this->requester->department->name,
                'position' => $this->requester->position->title,
            ] : null),
            'steps' => ApprovalStepResource::collection($this->whenLoaded('steps')),
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
