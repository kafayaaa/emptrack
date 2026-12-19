<?php

namespace App\Policies;

use App\Models\ApprovalChain;
use App\Models\User;

class ApprovalChainPolicy
{
    /**
     * Determine whether the user can view any approval chain templates.
     */
    public function viewAny(User $user): bool
    {
        return $user->hasPermissionTo('approvals.view');
    }

    /**
     * Determine whether the user can view the approval chain template.
     */
    public function view(User $user, ApprovalChain $approvalChain): bool
    {
        return $user->hasPermissionTo('approvals.view');
    }

    /**
     * Determine whether the user can create approval chain templates.
     */
    public function create(User $user): bool
    {
        return $user->hasPermissionTo('approvals.manage');
    }

    /**
     * Determine whether the user can update the approval chain template.
     */
    public function update(User $user, ApprovalChain $approvalChain): bool
    {
        return $user->hasPermissionTo('approvals.manage');
    }

    /**
     * Determine whether the user can delete the approval chain template.
     */
    public function delete(User $user, ApprovalChain $approvalChain): bool
    {
        return $user->hasPermissionTo('approvals.manage');
    }

    /**
     * Determine whether the user can reorder approval chain steps.
     */
    public function reorder(User $user): bool
    {
        return $user->hasPermissionTo('approvals.manage');
    }
}
