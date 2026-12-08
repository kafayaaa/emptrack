<?php

namespace App\Policies;

use App\Enums\RoleName;
use App\Models\User;

class UserPolicy
{
    /**
     * Determine whether the user can view any users.
     */
    public function viewAny(User $authUser): bool
    {
        return $this->isSuperAdmin($authUser);
    }

    /**
     * Determine whether the user can view a user.
     */
    public function view(User $authUser, User $model): bool
    {
        return $this->isSuperAdmin($authUser);
    }

    /**
     * Determine whether the user can create users.
     */
    public function create(User $authUser): bool
    {
        return $this->isSuperAdmin($authUser);
    }

    /**
     * Determine whether the user can update a user's role.
     */
    public function updateRole(User $authUser, User $model): bool
    {
        return $this->isSuperAdmin($authUser);
    }

    private function isSuperAdmin(User $user): bool
    {
        return $user->hasRole(RoleName::SuperAdmin->value);
    }
}
