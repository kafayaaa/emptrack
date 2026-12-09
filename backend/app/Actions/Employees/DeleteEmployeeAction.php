<?php

namespace App\Actions\Employees;

use App\Events\EmployeeMutated;
use App\Models\Employee;
use Illuminate\Support\Facades\DB;

class DeleteEmployeeAction
{
    /**
     * Soft-delete an employee atomically, clear subordinate manager references, and dispatch EmployeeMutated.
     */
    public function execute(Employee $employee): void
    {
        DB::transaction(static function () use ($employee): void {
            Employee::query()
                ->where('manager_id', $employee->id)
                ->update(['manager_id' => null]);

            $employee->delete();
        });

        EmployeeMutated::dispatch($employee, 'deleted');
    }
}
