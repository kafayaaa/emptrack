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
