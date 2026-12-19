<?php

namespace App\Actions\Assets;

use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Events\AssetMutated;
use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AssignAssetAction
{
    /**
     * Assign an available asset to an active employee inside a transaction and capture immutable snapshots.
     *
     * @throws ValidationException
     */
    public function execute(Asset $asset, Employee $employee, User $assignedBy, ?string $notes = null): Asset
    {
        $updatedAsset = DB::transaction(static function () use ($asset, $employee, $assignedBy, $notes): Asset {
            /** @var Asset $lockedAsset */
            $lockedAsset = Asset::query()->lockForUpdate()->findOrFail($asset->id);

            if ($lockedAsset->status !== AssetStatus::Available || $lockedAsset->assigned_to_id !== null) {
                throw ValidationException::withMessages([
                    'status' => ['Only an available asset can be assigned to an employee.'],
                ]);
            }

            /** @var Employee $lockedEmployee */
            $lockedEmployee = Employee::query()
                ->with(['department:id,name', 'position:id,title'])
                ->lockForUpdate()
                ->findOrFail($employee->id);

            if ($lockedEmployee->status !== EmployeeStatus::Active) {
                throw ValidationException::withMessages([
                    'employeeId' => ['Assets can only be assigned to an active employee.'],
                ]);
            }

            $assignedAt = now();

            AssetAssignment::query()->create([
                'asset_id' => $lockedAsset->id,
                'employee_id' => $lockedEmployee->id,
                'assigned_by_id' => $assignedBy->id,
                'assigned_at' => $assignedAt,
                'returned_at' => null,
                'employee_snapshot' => [
                    'id' => (string) $lockedEmployee->id,
                    'employeeNumber' => $lockedEmployee->employee_number,
                    'fullName' => $lockedEmployee->full_name,
                    'department' => $lockedEmployee->department->name,
                    'position' => $lockedEmployee->position->title,
                    'email' => $lockedEmployee->email,
                ],
                'asset_snapshot' => [
                    'id' => (string) $lockedAsset->id,
                    'assetTag' => $lockedAsset->asset_tag,
                    'name' => $lockedAsset->name,
                    'category' => $lockedAsset->category->value,
                    'model' => $lockedAsset->model,
                    'serialNumber' => $lockedAsset->serial_number,
                ],
                'assigned_by_snapshot' => [
                    'id' => (string) $assignedBy->id,
                    'name' => $assignedBy->name,
                    'email' => $assignedBy->email,
                ],
                'notes' => $notes,
            ]);

            $lockedAsset->update([
                'status' => AssetStatus::Assigned,
                'assigned_to_id' => $lockedEmployee->id,
                'assigned_at' => $assignedAt->toDateString(),
            ]);

            $freshAsset = $lockedAsset->fresh([
                'assignedTo:id,employee_number,full_name,department_id,email',
                'assignedTo.department:id,name',
            ]) ?? $lockedAsset;

            DB::afterCommit(static function () use ($freshAsset): void {
                AssetMutated::dispatch($freshAsset, 'assigned');
            });

            return $freshAsset;
        });

        return $updatedAsset;
    }
}
