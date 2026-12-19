<?php

namespace App\Actions\Employees;

use App\Actions\Employees\Concerns\CleansUpDeletedEmployees;
use App\Events\EmployeeMutated;
use App\Models\Employee;
use Illuminate\Support\Facades\DB;

class DeleteEmployeeAction
{
    use CleansUpDeletedEmployees;

    /**
     * Soft-delete an employee atomically with offboarding cleanup and dispatch events after commit.
     */
    public function execute(Employee $employee): void
    {
        DB::transaction(function () use ($employee): void {
            $this->lockAndSoftDeleteEmployees([$employee->id]);

            DB::afterCommit(static function () use ($employee): void {
                EmployeeMutated::dispatch($employee, 'deleted');
            });
        });
    }
}
