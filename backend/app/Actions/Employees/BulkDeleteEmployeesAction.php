<?php

namespace App\Actions\Employees;

use App\Events\EmployeeMutated;
use App\Models\Employee;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class BulkDeleteEmployeesAction
{
    /**
     * Atomically soft-delete multiple employees, clean up subordinate manager references, and dispatch EmployeeMutated.
     *
     * @param  list<int>  $ids
     */
    public function execute(array $ids): int
    {
        $uniqueIds = array_values(array_unique($ids));

        $deletedCount = DB::transaction(static function () use ($uniqueIds): int {
            Employee::query()
                ->whereIn('manager_id', $uniqueIds)
                ->update(['manager_id' => null]);

            $deleted = Employee::query()
                ->whereIn('id', $uniqueIds)
                ->delete();

            if ($deleted !== count($uniqueIds)) {
                throw new RuntimeException('One or more employees could not be deleted.');
            }

            return $deleted;
        });

        EmployeeMutated::dispatch(null, 'bulk_deleted');

        return $deletedCount;
    }
}
