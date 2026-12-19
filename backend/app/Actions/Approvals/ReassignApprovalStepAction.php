<?php

namespace App\Actions\Approvals;

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalStepStatus;
use App\Enums\EmployeeStatus;
use App\Events\ApprovalRequested;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class ReassignApprovalStepAction
{
    /**
     * Reassign a pending approval step to an active employee with an active approver account and log the audit entry.
     *
     * @throws ValidationException
     */
    public function execute(
        ApprovalRequest $approvalRequest,
        User $actor,
        int $newApproverEmployeeId,
        ?int $stepOrder = null,
        ?string $reason = null,
    ): ApprovalRequest {
        /** @var array{request: ApprovalRequest, step: ApprovalStep, shouldNotify: bool} $result */
        $result = DB::transaction(static function () use ($approvalRequest, $actor, $newApproverEmployeeId, $stepOrder, $reason): array {
            /** @var ApprovalRequest $lockedRequest */
            $lockedRequest = ApprovalRequest::query()->lockForUpdate()->findOrFail($approvalRequest->id);

            if (! in_array($lockedRequest->status, [ApprovalRequestStatus::Pending, ApprovalRequestStatus::InProgress], true)) {
                throw ValidationException::withMessages([
                    'status' => ['Only pending or in-progress approval requests can be reassigned.'],
                ]);
            }

            $targetStepOrder = $stepOrder ?? $lockedRequest->current_step_order;

            /** @var ApprovalStep|null $step */
            $step = ApprovalStep::query()
                ->where('approval_request_id', $lockedRequest->id)
                ->where('step_order', $targetStepOrder)
                ->lockForUpdate()
                ->first();

            if (! $step instanceof ApprovalStep || $step->status !== ApprovalStepStatus::Pending) {
                throw ValidationException::withMessages([
                    'status' => ['No pending approval step is available to reassign.'],
                ]);
            }

            $newApprover = Employee::query()
                ->with(['user.roles:id,name', 'department:id,name', 'position:id,title,level'])
                ->lockForUpdate()
                ->find($newApproverEmployeeId);

            if (! $newApprover instanceof Employee) {
                throw ValidationException::withMessages([
                    'approverEmployeeId' => ['The selected approver employee does not exist.'],
                ]);
            }

            if ($newApprover->status !== EmployeeStatus::Active) {
                throw ValidationException::withMessages([
                    'approverEmployeeId' => ['The target approver must be an active employee.'],
                ]);
            }

            if ($newApprover->id === $lockedRequest->requester_employee_id) {
                throw ValidationException::withMessages([
                    'approverEmployeeId' => ['The requester cannot be assigned as the approver for their own request.'],
                ]);
            }

            if (! $newApprover->user instanceof User || ! $newApprover->user->is_active) {
                throw ValidationException::withMessages([
                    'approverEmployeeId' => ['The target approver must be linked to an active user account.'],
                ]);
            }

            if (! Gate::forUser($newApprover->user)->allows('approvals.approve')) {
                throw ValidationException::withMessages([
                    'approverEmployeeId' => ['The target approver does not have permission to approve requests.'],
                ]);
            }

            $previousApproverEmployeeId = $step->approver_employee_id;
            $changed = $previousApproverEmployeeId !== $newApprover->id;

            if ($changed) {
                $step->update([
                    'approver_employee_id' => $newApprover->id,
                ]);
            }

            Log::info('approval.step_reassigned', [
                'approvalRequestId' => (string) $lockedRequest->id,
                'stepId' => (string) $step->id,
                'stepOrder' => $step->step_order,
                'previousApproverEmployeeId' => $previousApproverEmployeeId !== null ? (string) $previousApproverEmployeeId : null,
                'newApproverEmployeeId' => (string) $newApprover->id,
                'reassignedByUserId' => (string) $actor->id,
                'reassignedByEmail' => $actor->email,
                'reason' => $reason,
                'reassignedAt' => now()->toISOString(),
            ]);

            $loadedRequest = $lockedRequest->load([
                'requester.department:id,name',
                'requester.position:id,title,level',
                'steps.approver.department:id,name',
                'steps.approver.position:id,title,level',
            ]);

            return [
                'request' => $loadedRequest,
                'step' => $step->fresh() ?? $step,
                'shouldNotify' => $changed && $step->step_order === $lockedRequest->current_step_order,
            ];
        });

        if ($result['shouldNotify']) {
            ApprovalRequested::dispatch($result['request'], $result['step']);
        }

        return $result['request'];
    }
}
