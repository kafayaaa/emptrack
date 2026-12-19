<?php

namespace App\Actions\Assets;

use App\Enums\AssetStatus;
use App\Events\AssetMutated;
use App\Models\Asset;
use App\Models\AssetAssignment;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReturnAssetAction
{
    /**
     * Return an assigned asset to available inventory inside a transaction without mutating snapshots.
     *
     * @throws ValidationException
     */
    public function execute(Asset $asset, ?string $notes = null): Asset
    {
        $updatedAsset = DB::transaction(static function () use ($asset, $notes): Asset {
            /** @var Asset $lockedAsset */
            $lockedAsset = Asset::query()->lockForUpdate()->findOrFail($asset->id);

            if ($lockedAsset->status !== AssetStatus::Assigned) {
                throw ValidationException::withMessages([
                    'status' => ['Only an assigned asset can be returned.'],
                ]);
            }

            $activeAssignment = AssetAssignment::query()
                ->where('asset_id', $lockedAsset->id)
                ->whereNull('returned_at')
                ->latest('assigned_at')
                ->latest('id')
                ->first();

            if ($activeAssignment !== null) {
                $assignmentUpdate = [
                    'returned_at' => now(),
                ];

                if ($notes !== null) {
                    $assignmentUpdate['return_notes'] = $notes;
                }

                $activeAssignment->update($assignmentUpdate);
            }

            $lockedAsset->update([
                'status' => AssetStatus::Available,
                'assigned_to_id' => null,
                'assigned_at' => null,
            ]);

            $freshAsset = $lockedAsset->fresh([
                'assignedTo:id,employee_number,full_name,department_id,email',
                'assignedTo.department:id,name',
            ]) ?? $lockedAsset;

            DB::afterCommit(static function () use ($freshAsset): void {
                AssetMutated::dispatch($freshAsset, 'returned');
            });

            return $freshAsset;
        });

        return $updatedAsset;
    }
}
