<?php

namespace App\Actions\Employees;

use App\Events\EmployeeMutated;
use App\Models\Employee;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CreateEmployeeAction
{
    /**
     * Create a new employee record atomically and dispatch EmployeeMutated.
     *
     * @param  array<string, mixed>  $attributes
     *
     * @throws ValidationException
     */
    public function execute(array $attributes): Employee
    {
        try {
            $employee = DB::transaction(static function () use ($attributes): Employee {
                return Employee::query()->create($attributes);
            });
        } catch (QueryException $e) {
            if (in_array((string) $e->getCode(), ['23000', '23505'], true)) {
                throw ValidationException::withMessages([
                    'email' => ['An employee with this email or employee number already exists.'],
                ]);
            }

            throw $e;
        }

        $employee->load(['department:id,name', 'position:id,title']);
        EmployeeMutated::dispatch($employee, 'created');

        return $employee;
    }
}
