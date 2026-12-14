<?php

namespace App\Actions\ApprovalChains;

use App\Models\ApprovalChain;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ReorderApprovalChainsAction
{
    private const TEMP_STEP_OFFSET = 10000;

    /**
     * Atomically reorder all steps of a given request_type to match orderedIds (for dnd-kit).
     *
     * @param  list<int>  $orderedIds
     * @return Collection<int, ApprovalChain>
     *
     * @throws ValidationException
     */
    public function execute(string $requestType, array $orderedIds): Collection
    {
        return DB::transaction(static function () use ($requestType, $orderedIds): Collection {
            $chains = ApprovalChain::query()
                ->where('request_type', $requestType)
                ->orderBy('step_order')
                ->orderBy('id')
                ->lockForUpdate()
                ->get()
                ->keyBy('id');

            $existingIds = $chains->keys()->map(static fn (int|string $id): int => (int) $id)->sort()->values()->all();
            $requestedIds = collect($orderedIds)->map(static fn (int $id): int => $id)->sort()->values()->all();

            if ($existingIds === [] || $existingIds !== $requestedIds) {
                throw ValidationException::withMessages([
                    'orderedIds' => ['The orderedIds list must include every step belonging to the selected requestType.'],
                ]);
            }

            // Two-pass update avoids violating UNIQUE (request_type, step_order) mid-transaction on PostgreSQL.
            foreach ($orderedIds as $index => $chainId) {
                $chains->get($chainId)?->update([
                    'step_order' => self::TEMP_STEP_OFFSET + $index + 1,
                ]);
            }

            foreach ($orderedIds as $index => $chainId) {
                $chains->get($chainId)?->update([
                    'step_order' => $index + 1,
                ]);
            }

            return ApprovalChain::query()
                ->where('request_type', $requestType)
                ->orderBy('step_order')
                ->orderBy('id')
                ->get();
        });
    }
}
