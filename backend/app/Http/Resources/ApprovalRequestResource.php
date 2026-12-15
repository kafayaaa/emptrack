<?php

namespace App\Http\Resources;

use App\Models\ApprovalRequest;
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
        return [
            'id' => (string) $this->id,
            'requesterEmployeeId' => (string) $this->requester_employee_id,
            'requestType' => $this->request_type->value,
            'targetId' => $this->target_id !== null ? (string) $this->target_id : null,
            'status' => $this->status->value,
            'currentStepOrder' => $this->current_step_order,
            'payloadSnapshot' => $this->payload_snapshot,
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
