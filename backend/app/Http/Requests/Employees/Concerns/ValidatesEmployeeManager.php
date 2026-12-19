<?php

namespace App\Http\Requests\Employees\Concerns;

use App\Enums\EmployeeStatus;
use App\Models\Employee;
use Illuminate\Validation\Validator;

trait ValidatesEmployeeManager
{
    private const MAX_MANAGER_CHAIN_DEPTH = 100;

    /**
     * Ensure the selected manager is active and does not introduce a reporting hierarchy cycle.
     */
    protected function validateManagerHierarchy(Validator $validator, ?Employee $employee = null): void
    {
        if (! $this->has('managerId') || $validator->errors()->has('managerId')) {
            return;
        }

        $rawManagerId = $this->input('managerId');

        if ($rawManagerId === null) {
            return;
        }

        $managerId = (int) $rawManagerId;

        if ($employee !== null && $managerId === $employee->id) {
            $validator->errors()->add('managerId', 'An employee cannot be their own manager.');

            return;
        }

        if ($employee !== null && $managerId === $employee->manager_id) {
            return;
        }

        $manager = Employee::query()
            ->select(['id', 'status', 'manager_id'])
            ->find($managerId);

        if ($manager === null) {
            return;
        }

        if ($manager->status !== EmployeeStatus::Active) {
            $validator->errors()->add('managerId', 'The selected manager must be an active employee.');

            return;
        }

        if ($employee === null) {
            return;
        }

        $visited = [$employee->id => true];
        $currentId = $manager->id;

        for ($depth = 0; $depth < self::MAX_MANAGER_CHAIN_DEPTH; $depth++) {
            if (isset($visited[$currentId])) {
                $validator->errors()->add('managerId', 'Assigning this manager would create a circular reporting hierarchy.');

                return;
            }

            $visited[$currentId] = true;

            $nextManagerId = Employee::withTrashed()
                ->whereKey($currentId)
                ->value('manager_id');

            if ($nextManagerId === null) {
                return;
            }

            $currentId = (int) $nextManagerId;
        }

        $validator->errors()->add('managerId', 'Reporting hierarchy exceeds the maximum supported depth.');
    }
}
