<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    /**
     * Determine whether the user can view any users.
     */
    public function viewAny(User $authUser): bool
    {
        return $authUser->hasPermissionTo('users.view');
    }

    /**
     * Determine whether the user can view a user.
     */
    public function view(User $authUser, User $model): bool
    {
        return $authUser->hasPermissionTo('users.view');
    }

    /**
     * Determine whether the user can create users.
     */
    public function create(User $authUser): bool
    {
        return $authUser->hasPermissionTo('users.create');
    }

    /**
     * Determine whether the user can update a user's profile, status, or employee link.
     */
    public function update(User $authUser, User $model): bool
    {
        return $authUser->hasPermissionTo('users.update');
    }

    /**
     * Determine whether the user can update a user's role.
     */
    public function updateRole(User $authUser, User $model): bool
    {
        return $authUser->hasPermissionTo('users.update');
    }
}
