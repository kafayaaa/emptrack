<?php

namespace App\Actions\Approvals;

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Events\ApprovalRequested;
use App\Models\ApprovalChain;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Asset;
use App\Models\Employee;
use App\Models\User;
use App\Support\DatabaseConstraint;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class SubmitApprovalAction
{
    private const MAX_HIERARCHY_HOPS = 15;

    /**
     * Submit an approval request, capture immutable payload_snapshot, and generate stepped approvals from chains & hierarchy.
     *
     * @param  array<string, mixed>  $details
     *
     * @throws ConflictHttpException
     * @throws ValidationException
     */
    public function execute(
        Employee $requester,
        User $submittedBy,
        ApprovalRequestType $requestType,
        ?int $targetId = null,
        array $details = [],
        bool $submittedOnBehalf = false,
    ): ApprovalRequest {
        try {
            $approvalRequest = DB::transaction(function () use ($requester, $submittedBy, $requestType, $targetId, $details, $submittedOnBehalf): ApprovalRequest {
                /** @var Employee $lockedRequester */
                $lockedRequester = Employee::query()
                    ->with(['department:id,name', 'position:id,title,level'])
                    ->lockForUpdate()
                    ->findOrFail($requester->id);

                if ($lockedRequester->status !== EmployeeStatus::Active) {
                    throw ValidationException::withMessages([
                        'requesterEmployeeId' => ['Only active employees can submit approval requests.'],
                    ]);
                }

                $chainSteps = ApprovalChain::query()
                    ->where('request_type', $requestType->value)
                    ->where('is_active', true)
                    ->orderBy('step_order')
                    ->orderBy('id')
                    ->get();

                if ($chainSteps->isEmpty()) {
                    throw ValidationException::withMessages([
                        'requestType' => ['No active approval chain is configured for this request type.'],
                    ]);
                }

                $targetSnapshot = $this->resolveAndValidateTargetSnapshot(
                    $requestType,
                    $targetId,
                    $lockedRequester,
                    $submittedOnBehalf,
                );

                if ($targetId !== null) {
                    $hasActiveDuplicate = ApprovalRequest::query()
                        ->where('request_type', $requestType->value)
                        ->where('target_id', $targetId)
                        ->whereIn('status', [
                            ApprovalRequestStatus::Pending->value,
                            ApprovalRequestStatus::InProgress->value,
                        ])
                        ->lockForUpdate()
                        ->exists();

                    if ($hasActiveDuplicate) {
                        throw new ConflictHttpException('An active approval request already exists for this request type and target.');
                    }
                }

                $payloadSnapshot = [
                    'requestType' => $requestType->value,
                    'targetId' => $targetId !== null ? (string) $targetId : null,
                    'submittedOnBehalf' => $submittedOnBehalf,
                    'requester' => [
                        'id' => (string) $lockedRequester->id,
                        'employeeNumber' => $lockedRequester->employee_number,
                        'fullName' => $lockedRequester->full_name,
                        'email' => $lockedRequester->email,
                        'department' => $lockedRequester->department->name,
                        'position' => $lockedRequester->position->title,
                        'positionLevel' => $lockedRequester->position->level,
                    ],
                    'target' => $targetSnapshot,
                    'submittedBy' => [
                        'id' => (string) $submittedBy->id,
                        'name' => $submittedBy->name,
                        'email' => $submittedBy->email,
                    ],
                    'details' => $details,
                ];

                $approvalRequest = ApprovalRequest::query()->create([
                    'requester_employee_id' => $lockedRequester->id,
                    'request_type' => $requestType,
                    'target_id' => $targetId,
                    'status' => ApprovalRequestStatus::Pending,
                    'current_step_order' => 1,
                    'payload_snapshot' => $payloadSnapshot,
                    'submitted_at' => now(),
                    'completed_at' => null,
                ]);

                foreach ($chainSteps->values() as $index => $chainStep) {
                    $approver = $this->resolveApproverEmployee($lockedRequester, $chainStep);

                    ApprovalStep::query()->create([
                        'approval_request_id' => $approvalRequest->id,
                        'step_order' => $index + 1,
                        'approver_employee_id' => $approver?->id,
                        'required_role' => $chainStep->required_role,
                        'required_position_level' => $chainStep->required_position_level,
                        'status' => ApprovalStepStatus::Pending,
                        'comments' => null,
                        'acted_at' => null,
                        'approver_snapshot' => null,
                    ]);
                }

                return $approvalRequest->load([
                    'requester.department:id,name',
                    'requester.position:id,title,level',
                    'steps.approver.department:id,name',
                    'steps.approver.position:id,title,level',
                ]);
            });
        } catch (QueryException $e) {
            if (DatabaseConstraint::isUniqueViolation($e)) {
                throw new ConflictHttpException('An active approval request already exists for this request type and target.', $e);
            }

            throw $e;
        }

        $currentStep = $approvalRequest->steps->firstWhere('step_order', $approvalRequest->current_step_order);

        if ($currentStep instanceof ApprovalStep) {
            ApprovalRequested::dispatch($approvalRequest, $currentStep);
        }

        return $approvalRequest;
    }

    /**
     * Validate request target state and return an immutable snapshot when applicable.
     *
     * @return array<string, mixed>|null
     *
     * @throws ValidationException
     */
    private function resolveAndValidateTargetSnapshot(
        ApprovalRequestType $requestType,
        ?int $targetId,
        Employee $requester,
        bool $submittedOnBehalf,
    ): ?array {
        if (! in_array($requestType, [ApprovalRequestType::AssetAssignment, ApprovalRequestType::AssetReturn], true)) {
            return null;
        }

        if ($targetId === null) {
            throw ValidationException::withMessages([
                'targetId' => ['A target asset ID is required for asset approval requests.'],
            ]);
        }

        $asset = Asset::query()->lockForUpdate()->find($targetId);

        if (! $asset instanceof Asset) {
            throw ValidationException::withMessages([
                'targetId' => ['The selected target asset does not exist.'],
            ]);
        }

        if ($requestType === ApprovalRequestType::AssetAssignment && $asset->status !== AssetStatus::Available) {
            throw ValidationException::withMessages([
                'targetId' => ['Asset assignment approvals require an available asset.'],
            ]);
        }

        if ($requestType === ApprovalRequestType::AssetReturn) {
            if ($asset->status !== AssetStatus::Assigned) {
                throw ValidationException::withMessages([
                    'targetId' => ['Asset return approvals require a currently assigned asset.'],
                ]);
            }

            if (! $submittedOnBehalf && $asset->assigned_to_id !== $requester->id) {
                throw ValidationException::withMessages([
                    'targetId' => ['You can only request a return for an asset currently assigned to the requester.'],
                ]);
            }
        }

        return [
            'id' => (string) $asset->id,
            'assetTag' => $asset->asset_tag,
            'name' => $asset->name,
            'category' => $asset->category->value,
            'model' => $asset->model,
            'serialNumber' => $asset->serial_number,
        ];
    }

    /**
     * Resolve the specific approver from reporting hierarchy or department leadership when position level or direct manager applies.
     */
    private function resolveApproverEmployee(Employee $requester, ApprovalChain $chainStep): ?Employee
    {
        $requiredLevel = $chainStep->required_position_level;
        $requiredRole = $chainStep->required_role;

        if ($requiredLevel === null && $requiredRole !== RoleName::Manager->value) {
            // Functional role pool (e.g. Inventory Staff, HR Staff, Super Admin) can be claimed by any user with that role.
            return null;
        }

        // 1. Traverse direct reporting hierarchy (manager_id chain) upwards safely without cycles.
        $visitedIds = [$requester->id => true];
        $currentManagerId = $requester->manager_id;
        $hops = 0;

        while ($currentManagerId !== null && ! isset($visitedIds[$currentManagerId]) && $hops < self::MAX_HIERARCHY_HOPS) {
            $visitedIds[$currentManagerId] = true;
            $hops++;

            $candidate = Employee::query()
                ->with(['position:id,title,level', 'user.roles'])
                ->find($currentManagerId);

            if (! $candidate instanceof Employee) {
                break;
            }

            if ($candidate->status === EmployeeStatus::Active && $this->candidateMatchesStep($candidate, $requiredLevel, $requiredRole)) {
                return $candidate;
            }

            $currentManagerId = $candidate->manager_id;
        }

        // 2. Fallback to active leadership within the requester's department meeting the required position level.
        if ($requiredLevel !== null) {
            $departmentCandidates = Employee::query()
                ->with(['position:id,title,level', 'user.roles'])
                ->join('positions', 'employees.position_id', '=', 'positions.id')
                ->where('employees.department_id', $requester->department_id)
                ->where('employees.id', '!=', $requester->id)
                ->where('employees.status', EmployeeStatus::Active->value)
                ->where('positions.level', '>=', $requiredLevel)
                ->whereHas('user', static fn ($userQuery) => $userQuery->where('is_active', true))
                ->orderBy('positions.level')
                ->orderBy('employees.id')
                ->select('employees.*')
                ->get();

            foreach ($departmentCandidates as $candidate) {
                if ($this->candidateMatchesStep($candidate, $requiredLevel, $requiredRole)) {
                    return $candidate;
                }
            }
        }

        return null;
    }

    private function candidateMatchesStep(Employee $candidate, ?int $requiredLevel, ?string $requiredRole): bool
    {
        if (! $candidate->user instanceof User || ! $candidate->user->is_active) {
            return false;
        }

        if ($requiredLevel !== null && $candidate->position->level < $requiredLevel) {
            return false;
        }

        if ($requiredRole === null) {
            return true;
        }

        return $candidate->user->hasRole($requiredRole);
    }
}
