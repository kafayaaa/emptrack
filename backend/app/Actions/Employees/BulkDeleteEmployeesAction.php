<?php

namespace App\Actions\Employees;

use App\Actions\Employees\Concerns\CleansUpDeletedEmployees;
use App\Events\EmployeeMutated;
use Illuminate\Support\Facades\DB;

class BulkDeleteEmployeesAction
{
    use CleansUpDeletedEmployees;

    /**
     * Atomically soft-delete multiple employees with offboarding cleanup and dispatch events after commit.
     *
     * @param  list<int>  $ids
     */
    public function execute(array $ids): int
    {
        $uniqueIds = array_values(array_unique($ids));

        return DB::transaction(function () use ($uniqueIds): int {
            $deleted = $this->lockAndSoftDeleteEmployees($uniqueIds);

            DB::afterCommit(static function (): void {
                EmployeeMutated::dispatch(null, 'bulk_deleted');
            });

            return $deleted;
        });
    }
}
