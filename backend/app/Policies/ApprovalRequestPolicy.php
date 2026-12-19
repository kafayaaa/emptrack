<?php

namespace App\Policies;

use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\User;

class ApprovalRequestPolicy
{
    /**
     * Determine whether the user can list approval requests (tab-level visibility is enforced in query).
     */
    public function viewAny(User $user): bool
    {
        return $user->hasPermissionTo('approvals.view');
    }

    /**
     * Determine whether the user can view all approval requests across the organization.
     */
    public function viewAll(User $user): bool
    {
        return $user->hasPermissionTo('approvals.manage');
    }

    /**
     * Determine whether the user can view the specified approval request.
     */
    public function view(User $user, ApprovalRequest $approvalRequest): bool
    {
        if (! $user->hasPermissionTo('approvals.view')) {
            return false;
        }

        if ($this->viewAll($user)) {
            return true;
        }

        $userEmployee = $user->employee()->with('position:id,level')->first();

        if ($userEmployee !== null && $approvalRequest->requester_employee_id === $userEmployee->id) {
            return true;
        }

        $steps = $approvalRequest->relationLoaded('steps')
            ? $approvalRequest->steps
            : $approvalRequest->steps()->get();

        return $steps->contains(function (ApprovalStep $step) use ($user, $userEmployee): bool {
            if ($step->approver_employee_id !== null) {
                return $userEmployee !== null && $step->approver_employee_id === $userEmployee->id;
            }

            if ($step->required_role !== null && ! $user->hasRole($step->required_role)) {
                return false;
            }

            if ($step->required_position_level !== null) {
                return $userEmployee !== null && $userEmployee->position->level >= $step->required_position_level;
            }

            return $step->required_role !== null;
        });
    }

    /**
     * Determine whether the user can cancel the specified approval request.
     */
    public function cancel(User $user, ApprovalRequest $approvalRequest): bool
    {
        if ($user->hasPermissionTo('approvals.manage')) {
            return true;
        }

        return $user->hasPermissionTo('approvals.view')
            && $user->resolveEmployeeId() !== null
            && $user->resolveEmployeeId() === $approvalRequest->requester_employee_id;
    }

    /**
     * Determine whether the user can reassign an approval step (Super Admin / HR Staff).
     */
    public function reassign(User $user, ApprovalRequest $approvalRequest): bool
    {
        return $user->hasPermissionTo('approvals.manage');
    }

    /**
     * Determine whether the user can submit an approval request.
     */
    public function create(User $user): bool
    {
        return $user->hasPermissionTo('approvals.create');
    }

    /**
     * Determine whether the user can submit an approval request on behalf of another employee.
     */
    public function submitOnBehalf(User $user): bool
    {
        return $user->hasPermissionTo('approvals.manage');
    }

    /**
     * Determine whether the user holds permission to act on approval requests.
     */
    public function approve(User $user, ApprovalRequest $approvalRequest): bool
    {
        return $user->hasPermissionTo('approvals.approve');
    }
}
