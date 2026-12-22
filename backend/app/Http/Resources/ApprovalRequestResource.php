<?php

namespace App\Http\Resources;

use App\Enums\ApprovalStepStatus;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Facades\Gate;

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

        $canAct = false;
        $canCancel = false;
        $canReassign = false;

        if ($user instanceof User && $this->resource->isActive()) {
            $user->loadMissing(['roles:id,name', 'employee.position:id,level']);
            $canCancel = Gate::forUser($user)->allows('cancel', $this->resource);
            $canReassign = Gate::forUser($user)->allows('reassign', $this->resource);

            if (Gate::forUser($user)->allows('approve', $this->resource) && $this->relationLoaded('steps')) {
                $currentStep = $this->steps->firstWhere('step_order', $this->current_step_order);

                $canAct = $currentStep instanceof ApprovalStep
                    && $currentStep->status === ApprovalStepStatus::Pending
                    && $currentStep->matchesActorAuthority($user, $this->resource);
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
            'canAct' => $canAct,
            'canCancel' => $canCancel,
            'canReassign' => $canReassign,
            'requester' => $this->whenLoaded('requester', function (): ?array {
                if ($this->requester === null) {
                    return null;
                }

                $payload = [
                    'id' => (string) $this->requester->id,
                    'employeeNumber' => $this->requester->employee_number,
                    'fullName' => $this->requester->full_name,
                    'email' => $this->requester->email,
                ];

                if ($this->requester->relationLoaded('department')) {
                    $payload['department'] = $this->requester->department->name;
                }

                if ($this->requester->relationLoaded('position')) {
                    $payload['position'] = $this->requester->position->title;
                }

                return $payload;
            }),
            'steps' => ApprovalStepResource::collection($this->whenLoaded('steps')),
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
