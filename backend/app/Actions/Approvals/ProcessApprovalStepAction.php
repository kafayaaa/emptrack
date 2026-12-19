<?php

namespace App\Actions\Approvals;

use App\Actions\Assets\AssignAssetAction;
use App\Actions\Assets\ReturnAssetAction;
use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Enums\AssetStatus;
use App\Events\ApprovalCompleted;
use App\Events\ApprovalStepAdvanced;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Asset;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class ProcessApprovalStepAction
{
    public function __construct(
        private readonly AssignAssetAction $assignAssetAction,
        private readonly ReturnAssetAction $returnAssetAction,
    ) {
    }

    /**
     * Approve or reject the current pending step inside a transaction, capture approver_snapshot,
     * advance or terminate the workflow, and trigger downstream side effects upon final approval.
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function execute(
        ApprovalRequest $approvalRequest,
        User $actor,
        string $action,
        ?string $comments = null,
    ): ApprovalRequest {
        $actor->loadMissing([
            'roles:id,name',
            'employee.department:id,name',
            'employee.position:id,title,level',
        ]);

        /** @var array{request: ApprovalRequest, currentStep: ApprovalStep, nextStep: ApprovalStep|null} $result */
        $result = DB::transaction(function () use ($approvalRequest, $actor, $action, $comments): array {
            /** @var ApprovalRequest $lockedRequest */
            $lockedRequest = ApprovalRequest::query()->lockForUpdate()->findOrFail($approvalRequest->id);

            if (! in_array($lockedRequest->status, [ApprovalRequestStatus::Pending, ApprovalRequestStatus::InProgress], true)) {
                throw ValidationException::withMessages([
                    'status' => ['This approval request has already been finalized.'],
                ]);
            }

            /** @var ApprovalStep|null $currentStep */
            $currentStep = ApprovalStep::query()
                ->where('approval_request_id', $lockedRequest->id)
                ->where('step_order', $lockedRequest->current_step_order)
                ->lockForUpdate()
                ->first();

            if (! $currentStep instanceof ApprovalStep || $currentStep->status !== ApprovalStepStatus::Pending) {
                throw ValidationException::withMessages([
                    'status' => ['No pending approval step is available for the current step order.'],
                ]);
            }

            if (! $this->actorMatchesStepAuthority($actor, $lockedRequest, $currentStep)) {
                throw new AuthorizationException('You are not authorized to act on the current approval step.');
            }

            $actorEmployee = $actor->employee;
            $approverSnapshot = $this->buildApproverSnapshot($actor, $actorEmployee, $currentStep);

            $currentStep->update([
                'status' => $action === 'approve' ? ApprovalStepStatus::Approved : ApprovalStepStatus::Rejected,
                'approver_employee_id' => $currentStep->approver_employee_id ?? $actorEmployee?->id,
                'comments' => $comments,
                'acted_at' => now(),
                'approver_snapshot' => $approverSnapshot,
            ]);

            $nextStep = null;

            if ($action === 'reject') {
                ApprovalStep::query()
                    ->where('approval_request_id', $lockedRequest->id)
                    ->where('step_order', '>', $currentStep->step_order)
                    ->where('status', ApprovalStepStatus::Pending->value)
                    ->update(['status' => ApprovalStepStatus::Skipped->value]);

                $lockedRequest->update([
                    'status' => ApprovalRequestStatus::Rejected,
                    'completed_at' => now(),
                ]);
            } else {
                $nextStep = ApprovalStep::query()
                    ->where('approval_request_id', $lockedRequest->id)
                    ->where('step_order', '>', $currentStep->step_order)
                    ->orderBy('step_order')
                    ->first();

                if ($nextStep instanceof ApprovalStep) {
                    $lockedRequest->update([
                        'status' => ApprovalRequestStatus::InProgress,
                        'current_step_order' => $nextStep->step_order,
                    ]);
                } else {
                    $lockedRequest->update([
                        'status' => ApprovalRequestStatus::Approved,
                        'completed_at' => now(),
                    ]);

                    $this->executeCompletionSideEffects($lockedRequest, $actor, $comments);
                }
            }

            $loadedRequest = $lockedRequest->load([
                'requester.department:id,name',
                'requester.position:id,title,level',
                'steps.approver.department:id,name',
                'steps.approver.position:id,title,level',
            ]);

            return [
                'request' => $loadedRequest,
                'currentStep' => $currentStep->fresh() ?? $currentStep,
                'nextStep' => $nextStep,
            ];
        });

        if ($result['nextStep'] instanceof ApprovalStep) {
            ApprovalStepAdvanced::dispatch($result['request'], $result['currentStep'], $result['nextStep']);
        } else {
            ApprovalCompleted::dispatch($result['request'], $result['currentStep']);
        }

        return $result['request'];
    }

    private function actorMatchesStepAuthority(
        User $actor,
        ApprovalRequest $approvalRequest,
        ApprovalStep $currentStep,
    ): bool {
        $actorEmployee = $actor->employee;

        if ($actorEmployee !== null && $actorEmployee->id === $approvalRequest->requester_employee_id) {
            return false;
        }

        if ($currentStep->approver_employee_id !== null) {
            return $actorEmployee !== null && $currentStep->approver_employee_id === $actorEmployee->id;
        }

        if ($currentStep->required_role !== null && ! $actor->hasRole($currentStep->required_role)) {
            return false;
        }

        if ($currentStep->required_position_level !== null) {
            return $actorEmployee !== null && $actorEmployee->position->level >= $currentStep->required_position_level;
        }

        return $currentStep->required_role !== null;
    }

    /**
     * @return array<string, mixed>
     */
    private function buildApproverSnapshot(User $actor, ?Employee $actorEmployee, ApprovalStep $currentStep): array
    {
        if ($actorEmployee instanceof Employee) {
            return [
                'id' => (string) $actorEmployee->id,
                'userId' => (string) $actor->id,
                'name' => $actorEmployee->full_name,
                'email' => $actorEmployee->email,
                'department' => $actorEmployee->department->name,
                'position_title' => $actorEmployee->position->title,
                'level' => $actorEmployee->position->level,
            ];
        }

        return [
            'id' => (string) $actor->id,
            'userId' => (string) $actor->id,
            'name' => $actor->name,
            'email' => $actor->email,
            'department' => null,
            'position_title' => $currentStep->required_role,
            'level' => $currentStep->required_position_level,
        ];
    }

    /**
     * Execute downstream domain actions once the final step is approved.
     *
     * @throws ConflictHttpException
     * @throws ValidationException
     */
    private function executeCompletionSideEffects(
        ApprovalRequest $approvalRequest,
        User $actor,
        ?string $comments,
    ): void {
        if ($approvalRequest->target_id === null) {
            return;
        }

        $note = $comments ?? 'Processed via approval request #'.$approvalRequest->id;

        if ($approvalRequest->request_type === ApprovalRequestType::AssetAssignment) {
            $asset = Asset::query()->lockForUpdate()->find($approvalRequest->target_id);
            if (! $asset instanceof Asset) {
                throw new ConflictHttpException('The target asset no longer exists or has been deleted.');
            }

            $requester = Employee::query()->find($approvalRequest->requester_employee_id);
            if (! $requester instanceof Employee) {
                throw new ConflictHttpException('The requester employee no longer exists or has been deleted.');
            }

            $this->assignAssetAction->execute($asset, $requester, $actor, $note);
        } elseif ($approvalRequest->request_type === ApprovalRequestType::AssetReturn) {
            $asset = Asset::query()->lockForUpdate()->find($approvalRequest->target_id);
            if (! $asset instanceof Asset) {
                throw new ConflictHttpException('The target asset no longer exists or has been deleted.');
            }

            $requester = Employee::query()->find($approvalRequest->requester_employee_id);
            if (! $requester instanceof Employee) {
                throw new ConflictHttpException('The requester employee no longer exists or has been deleted.');
            }

            if ($asset->status !== AssetStatus::Assigned) {
                throw ValidationException::withMessages([
                    'status' => ['Only an assigned asset can be returned.'],
                ]);
            }

            $submittedOnBehalf = (bool) ($approvalRequest->payload_snapshot['submittedOnBehalf'] ?? false);
            if (! $submittedOnBehalf && $asset->assigned_to_id !== $approvalRequest->requester_employee_id) {
                throw ValidationException::withMessages([
                    'targetId' => ['This asset is no longer assigned to the requester employee.'],
                ]);
            }

            $this->returnAssetAction->execute($asset, $note);
        }
    }
}
