<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Approvals\CancelApprovalRequestAction;
use App\Actions\Approvals\ProcessApprovalStepAction;
use App\Actions\Approvals\ReassignApprovalStepAction;
use App\Actions\Approvals\SubmitApprovalAction;
use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Approvals\CancelApprovalRequestRequest;
use App\Http\Requests\Approvals\ListApprovalRequestsRequest;
use App\Http\Requests\Approvals\ProcessApprovalStepRequest;
use App\Http\Requests\Approvals\ReassignApprovalStepRequest;
use App\Http\Requests\Approvals\StoreApprovalRequestRequest;
use App\Http\Resources\ApprovalRequestResource;
use App\Models\ApprovalRequest;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ApprovalRequestController extends Controller
{
    /**
     * Display a scoped, paginated list of approval requests (my-requests, pending-my-approval, all).
     */
    public function index(ListApprovalRequestsRequest $request): JsonResponse
    {
        Gate::authorize('viewAny', ApprovalRequest::class);

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing(['roles:id,name', 'employee.position:id,level']);

        $validated = $request->validated();
        $tab = (string) ($validated['tab'] ?? 'my-requests');
        $page = max((int) ($validated['page'] ?? 1), 1);
        $pageSize = min(max((int) ($validated['pageSize'] ?? 20), 1), 100);

        $query = ApprovalRequest::query()
            ->with([
                'requester.department:id,name',
                'requester.position:id,title,level',
                'steps.approver.department:id,name',
                'steps.approver.position:id,title,level',
            ])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id');

        $this->applyTabScope($query, $actor, $tab);

        if (isset($validated['requestType'])) {
            $query->where('request_type', (string) $validated['requestType']);
        }

        if (isset($validated['status'])) {
            $query->where('status', (string) $validated['status']);
        }

        $requests = $query->paginate($pageSize, ['*'], 'page', $page);

        return response()->json([
            'data' => ApprovalRequestResource::collection($requests->getCollection())->resolve($request),
            'meta' => [
                'page' => $requests->currentPage(),
                'pageSize' => $requests->perPage(),
                'total' => $requests->total(),
                'totalPages' => $requests->lastPage(),
            ],
        ]);
    }

    /**
     * Submit a new approval request, auto-generating stepped approvals and immutable payload snapshot.
     *
     * @throws ValidationException
     */
    public function store(StoreApprovalRequestRequest $request, SubmitApprovalAction $action): JsonResponse
    {
        Gate::authorize('create', ApprovalRequest::class);

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing('employee');
        $validated = $request->validated();

        $submittedOnBehalf = false;

        if (isset($validated['requesterEmployeeId'])) {
            $requesterId = (int) $validated['requesterEmployeeId'];
            if ($actor->employee?->id !== $requesterId) {
                Gate::authorize('submitOnBehalf', ApprovalRequest::class);
                $submittedOnBehalf = true;
            }

            $requester = Employee::query()->findOrFail($requesterId);
        } elseif ($actor->employee instanceof Employee) {
            $requester = $actor->employee;
        } else {
            throw ValidationException::withMessages([
                'requesterEmployeeId' => ['Authenticated user is not linked to an active employee profile.'],
            ]);
        }

        /** @var array<string, mixed> $details */
        $details = is_array($validated['payload'] ?? null) ? $validated['payload'] : [];
        if (isset($validated['reason'])) {
            $details['reason'] = $validated['reason'];
        }
        if (isset($validated['notes'])) {
            $details['notes'] = $validated['notes'];
        }

        $approvalRequest = $action->execute(
            $requester,
            $actor,
            ApprovalRequestType::from((string) $validated['requestType']),
            isset($validated['targetId']) ? (int) $validated['targetId'] : null,
            $details,
            $submittedOnBehalf,
        );

        return (new ApprovalRequestResource($approvalRequest))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified approval request with timeline steps and snapshots.
     */
    public function show(Request $request, ApprovalRequest $approvalRequest): ApprovalRequestResource
    {
        $approvalRequest->load([
            'requester.department:id,name',
            'requester.position:id,title,level',
            'steps.approver.department:id,name',
            'steps.approver.position:id,title,level',
        ]);

        Gate::authorize('view', $approvalRequest);

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing(['roles:id,name', 'employee.position:id,level']);

        return new ApprovalRequestResource($approvalRequest);
    }

    /**
     * Approve or reject the current step of the specified approval request.
     *
     * @throws ValidationException
     */
    public function action(
        ProcessApprovalStepRequest $request,
        ApprovalRequest $approvalRequest,
        ProcessApprovalStepAction $processAction,
    ): ApprovalRequestResource {
        Gate::authorize('approve', $approvalRequest);

        /** @var User $actor */
        $actor = $request->user();
        $validated = $request->validated();

        $updated = $processAction->execute(
            $approvalRequest,
            $actor,
            (string) $validated['action'],
            isset($validated['comments']) ? (string) $validated['comments'] : null,
        );

        return new ApprovalRequestResource($updated);
    }

    /**
     * Return inbox badge counts for the authenticated user without exposing unauthorized org totals.
     */
    public function counts(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', ApprovalRequest::class);

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing(['roles:id,name', 'employee.position:id,level']);

        $activeStatuses = [
            ApprovalRequestStatus::Pending->value,
            ApprovalRequestStatus::InProgress->value,
        ];

        $myRequestsQuery = ApprovalRequest::query()->whereIn('status', $activeStatuses);
        $this->applyTabScope($myRequestsQuery, $actor, 'my-requests');

        $pendingMyApprovalQuery = ApprovalRequest::query();
        $this->applyTabScope($pendingMyApprovalQuery, $actor, 'pending-my-approval');

        $canViewAll = Gate::forUser($actor)->allows('viewAll', ApprovalRequest::class);
        $allPending = $canViewAll
            ? ApprovalRequest::query()->whereIn('status', $activeStatuses)->count()
            : null;

        return response()->json([
            'data' => [
                'pendingMyApproval' => $pendingMyApprovalQuery->count(),
                'myRequestsPending' => $myRequestsQuery->count(),
                'allPending' => $allPending,
            ],
        ]);
    }

    /**
     * Cancel a pending or in-progress approval request (requester or Super Admin/HR).
     *
     * @throws ValidationException
     */
    public function cancel(
        CancelApprovalRequestRequest $request,
        ApprovalRequest $approvalRequest,
        CancelApprovalRequestAction $cancelAction,
    ): ApprovalRequestResource {
        Gate::authorize('cancel', $approvalRequest);

        /** @var User $actor */
        $actor = $request->user();
        $validated = $request->validated();

        $updated = $cancelAction->execute(
            $approvalRequest,
            $actor,
            isset($validated['reason']) ? (string) $validated['reason'] : null,
        );

        return new ApprovalRequestResource($updated);
    }

    /**
     * Reassign a pending approval step to an active approver (Super Admin/HR, audit logged).
     *
     * @throws ValidationException
     */
    public function reassign(
        ReassignApprovalStepRequest $request,
        ApprovalRequest $approvalRequest,
        ReassignApprovalStepAction $reassignAction,
    ): ApprovalRequestResource {
        Gate::authorize('reassign', $approvalRequest);

        /** @var User $actor */
        $actor = $request->user();
        $validated = $request->validated();

        $updated = $reassignAction->execute(
            $approvalRequest,
            $actor,
            (int) $validated['approverEmployeeId'],
            isset($validated['stepOrder']) ? (int) $validated['stepOrder'] : null,
            isset($validated['reason']) ? (string) $validated['reason'] : null,
        );

        return new ApprovalRequestResource($updated);
    }

    /**
     * @param  Builder<ApprovalRequest>  $query
     */
    private function applyTabScope(Builder $query, User $actor, string $tab): void
    {
        if ($tab === 'all') {
            Gate::authorize('viewAll', ApprovalRequest::class);

            return;
        }

        $actorEmployee = $actor->employee;

        if ($tab === 'pending-my-approval') {
            if (! Gate::forUser($actor)->allows('approvals.approve')) {
                $query->whereRaw('1 = 0');

                return;
            }

            $actorRoles = $actor->getRoleNames()->values()->all();
            $actorLevel = $actorEmployee?->position->level;

            $query->whereIn('status', [
                ApprovalRequestStatus::Pending->value,
                ApprovalRequestStatus::InProgress->value,
            ]);

            if ($actorEmployee !== null) {
                $query->where('requester_employee_id', '!=', $actorEmployee->id);
            }

            $query->whereHas('steps', function (Builder $stepQuery) use ($actorEmployee, $actorRoles, $actorLevel): void {
                $stepQuery->whereColumn('approval_steps.step_order', 'approval_requests.current_step_order')
                    ->where('approval_steps.status', ApprovalStepStatus::Pending->value)
                    ->where(function (Builder $eligibility) use ($actorEmployee, $actorRoles, $actorLevel): void {
                        if ($actorEmployee !== null) {
                            $eligibility->where('approval_steps.approver_employee_id', $actorEmployee->id);
                        } else {
                            $eligibility->whereRaw('1 = 0');
                        }

                        if ($actorRoles !== []) {
                            $eligibility->orWhere(function (Builder $poolQuery) use ($actorRoles, $actorLevel): void {
                                $poolQuery->whereNull('approval_steps.approver_employee_id')
                                    ->whereIn('approval_steps.required_role', $actorRoles)
                                    ->where(function (Builder $levelQuery) use ($actorLevel): void {
                                        $levelQuery->whereNull('approval_steps.required_position_level');
                                        if ($actorLevel !== null) {
                                            $levelQuery->orWhere('approval_steps.required_position_level', '<=', $actorLevel);
                                        }
                                    });
                            });
                        }

                        if ($actorLevel !== null) {
                            $eligibility->orWhere(function (Builder $levelOnlyQuery) use ($actorLevel): void {
                                $levelOnlyQuery->whereNull('approval_steps.approver_employee_id')
                                    ->whereNull('approval_steps.required_role')
                                    ->whereNotNull('approval_steps.required_position_level')
                                    ->where('approval_steps.required_position_level', '<=', $actorLevel);
                            });
                        }
                    });
            });

            return;
        }

        // Default scope: my-requests.
        if ($actorEmployee !== null) {
            $query->where('requester_employee_id', $actorEmployee->id);
        } else {
            $query->whereRaw('1 = 0');
        }
    }
}
