<?php

namespace App\Policies;

use App\Enums\RoleName;
use App\Models\Employee;
use App\Models\User;

class EmployeePolicy
{
    /**
     * Determine whether the user can view any employees.
     */
    public function viewAny(User $user): bool
    {
        return $user->hasPermissionTo('employees.view');
    }

    /**
     * Determine whether the user can view the employee.
     */
    public function view(User $user, Employee $employee): bool
    {
        return $user->hasPermissionTo('employees.view');
    }

    /**
     * Determine whether the user can check employee email availability.
     */
    public function checkEmail(User $user): bool
    {
        return $user->hasAnyPermission([
            'employees.create',
            'employees.update',
        ]);
    }

    /**
     * Determine whether the user can create employees.
     */
    public function create(User $user): bool
    {
        return $this->canManageEmployees($user);
    }

    /**
     * Determine whether the user can update the employee.
     */
    public function update(User $user, Employee $employee): bool
    {
        return $this->canManageEmployees($user);
    }

    /**
     * Determine whether the user can delete the employee.
     */
    public function delete(User $user, Employee $employee): bool
    {
        return $this->canManageEmployees($user);
    }

    /**
     * Determine whether the user can bulk-delete employees.
     */
    public function deleteAny(User $user): bool
    {
        return $this->canManageEmployees($user);
    }

    private function canManageEmployees(User $user): bool
    {
        return $user->hasAnyRole([
            RoleName::SuperAdmin->value,
            RoleName::HrStaff->value,
        ]);
    }
}
