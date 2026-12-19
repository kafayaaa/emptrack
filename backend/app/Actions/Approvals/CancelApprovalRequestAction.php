<?php

namespace App\Actions\Approvals;

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalStepStatus;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class CancelApprovalRequestAction
{
    /**
     * Cancel a pending or in-progress approval request inside a transaction and skip remaining pending steps.
     *
     * @throws ValidationException
     */
    public function execute(
        ApprovalRequest $approvalRequest,
        User $actor,
        ?string $reason = null,
    ): ApprovalRequest {
        return DB::transaction(static function () use ($approvalRequest, $actor, $reason): ApprovalRequest {
            /** @var ApprovalRequest $lockedRequest */
            $lockedRequest = ApprovalRequest::query()->lockForUpdate()->findOrFail($approvalRequest->id);

            if (! in_array($lockedRequest->status, [ApprovalRequestStatus::Pending, ApprovalRequestStatus::InProgress], true)) {
                throw ValidationException::withMessages([
                    'status' => ['This approval request has already been finalized and cannot be cancelled.'],
                ]);
            }

            $skipComment = $reason ?? 'Skipped because the approval request was cancelled.';

            ApprovalStep::query()
                ->where('approval_request_id', $lockedRequest->id)
                ->where('status', ApprovalStepStatus::Pending->value)
                ->update([
                    'status' => ApprovalStepStatus::Skipped->value,
                    'comments' => $skipComment,
                ]);

            $lockedRequest->update([
                'status' => ApprovalRequestStatus::Cancelled,
                'completed_at' => now(),
            ]);

            Log::info('approval.cancelled', [
                'approvalRequestId' => (string) $lockedRequest->id,
                'requestType' => $lockedRequest->request_type->value,
                'cancelledByUserId' => (string) $actor->id,
                'cancelledByEmail' => $actor->email,
                'reason' => $reason,
                'cancelledAt' => $lockedRequest->completed_at?->toISOString(),
            ]);

            return $lockedRequest->load([
                'requester.department:id,name',
                'requester.position:id,title,level',
                'steps.approver.department:id,name',
                'steps.approver.position:id,title,level',
            ]);
        });
    }
}
