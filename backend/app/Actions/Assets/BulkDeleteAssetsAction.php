<?php

namespace App\Actions\Assets;

use App\Enums\AssetStatus;
use App\Events\AssetMutated;
use App\Models\Asset;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class BulkDeleteAssetsAction
{
    /**
     * Atomically soft-delete multiple unassigned assets and dispatch AssetMutated after commit.
     *
     * @param  list<int>  $ids
     */
    public function execute(array $ids): int
    {
        $uniqueIds = array_values(array_unique($ids));
        sort($uniqueIds);

        return DB::transaction(static function () use ($uniqueIds): int {
            $lockedAssets = Asset::query()
                ->whereIn('id', $uniqueIds)
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            if ($lockedAssets->count() !== count($uniqueIds)) {
                throw new ConflictHttpException('One or more assets could not be deleted.');
            }

            $hasAssigned = $lockedAssets->contains(
                static fn (Asset $asset): bool => $asset->status === AssetStatus::Assigned || $asset->assigned_to_id !== null
            );

            if ($hasAssigned) {
                throw new ConflictHttpException('Cannot delete assigned assets. Return them before deleting.');
            }

            $deleted = Asset::query()
                ->whereIn('id', $uniqueIds)
                ->delete();

            if ($deleted !== count($uniqueIds)) {
                throw new ConflictHttpException('One or more assets could not be deleted.');
            }

            DB::afterCommit(static function (): void {
                AssetMutated::dispatch(null, 'bulk_deleted');
            });

            return $deleted;
        });
    }
}
