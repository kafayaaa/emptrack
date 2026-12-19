<?php

namespace App\Models;

use App\Enums\ApprovalStepStatus;
use Database\Factories\ApprovalStepFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable([
    'approval_request_id',
    'step_order',
    'approver_employee_id',
    'required_role',
    'required_position_level',
    'status',
    'comments',
    'acted_at',
    'approver_snapshot',
])]
class ApprovalStep extends Model
{
    /** @use HasFactory<ApprovalStepFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'step_order' => 'integer',
            'required_position_level' => 'integer',
            'status' => ApprovalStepStatus::class,
            'acted_at' => 'datetime',
            'approver_snapshot' => 'array',
        ];
    }

    /**
     * Determine whether the given user satisfies this step's approver authority without self-approval.
     */
    public function matchesActorAuthority(User $actor, ApprovalRequest $approvalRequest): bool
    {
        $actorEmployee = $actor->employee;

        if ($actorEmployee !== null && $actorEmployee->id === $approvalRequest->requester_employee_id) {
            return false;
        }

        if ($this->approver_employee_id !== null) {
            return $actorEmployee !== null && $this->approver_employee_id === $actorEmployee->id;
        }

        if ($this->required_role !== null && ! $actor->hasRole($this->required_role)) {
            return false;
        }

        if ($this->required_position_level !== null) {
            return $actorEmployee !== null && $actorEmployee->position->level >= $this->required_position_level;
        }

        return $this->required_role !== null;
    }

    /**
     * @return BelongsTo<ApprovalRequest, $this>
     */
    public function approvalRequest(): BelongsTo
    {
        return $this->belongsTo(ApprovalRequest::class);
    }

    /**
     * @return BelongsTo<Employee, $this>
     */
    public function approver(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'approver_employee_id');
    }
}
