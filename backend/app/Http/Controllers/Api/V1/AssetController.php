<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Assets\AssignAssetAction;
use App\Actions\Assets\BulkDeleteAssetsAction;
use App\Actions\Assets\ReturnAssetAction;
use App\Enums\AssetStatus;
use App\Events\AssetMutated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Assets\AssignAssetRequest;
use App\Http\Requests\Assets\BulkDeleteAssetsRequest;
use App\Http\Requests\Assets\ReturnAssetRequest;
use App\Http\Requests\Assets\StoreAssetRequest;
use App\Http\Requests\Assets\UpdateAssetRequest;
use App\Http\Resources\AssetAssignmentResource;
use App\Http\Resources\AssetResource;
use App\Models\Asset;
use App\Models\Employee;
use App\Models\User;
use App\Support\DatabaseConstraint;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class AssetController extends Controller
{
    private const AUTO_TAG_LOCK_KEY = 192000192;

    private const MAX_AUTO_TAG_RETRIES = 5;
    /**
     * Display a paginated, filterable, and sortable list of assets.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Asset::class);

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing('roles:id,name');
        $isEmployeeSelfScoped = $actor->isEmployeeSelfScoped();

        $page = max($request->integer('page', 1), 1);
        $pageSize = min(max($request->integer('pageSize', 20), 1), 100);

        $baseQuery = Asset::query()->with([
            'assignedTo:id,employee_number,full_name,department_id,email',
            'assignedTo.department:id,name',
        ]);

        if ($isEmployeeSelfScoped) {
            $actor->loadMissing('employee:id,user_id');
            $employeeId = $actor->resolveEmployeeId();

            if ($employeeId !== null) {
                $baseQuery->where('assets.assigned_to_id', $employeeId);
            } else {
                $baseQuery->whereRaw('1 = 0');
            }
        }

        $allowedSorts = [
            AllowedSort::field('assetTag', 'asset_tag'),
            AllowedSort::field('name'),
            AllowedSort::field('category'),
            AllowedSort::field('model'),
            AllowedSort::field('status'),
            AllowedSort::field('purchaseDate', 'purchase_date'),
        ];

        if (! $isEmployeeSelfScoped) {
            $allowedSorts[] = AllowedSort::field('purchaseCost', 'purchase_cost');
        }

        $assets = QueryBuilder::for($baseQuery, $request)
            ->allowedFilters(
                AllowedFilter::exact('category'),
                AllowedFilter::exact('status'),
                AllowedFilter::exact('assignedToId', 'assigned_to_id'),
                AllowedFilter::callback('isAssigned', function (Builder $query, mixed $value): void {
                    $bool = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

                    if ($bool === null) {
                        return;
                    }

                    if ($bool) {
                        $query->whereNotNull('assets.assigned_to_id');
                    } else {
                        $query->whereNull('assets.assigned_to_id');
                    }
                }),
                AllowedFilter::callback('search', function (Builder $query, mixed $value): void {
                    $term = is_scalar($value) ? trim((string) $value) : '';

                    if ($term === '') {
                        return;
                    }

                    $query->where(function (Builder $q) use ($term): void {
                        SqlLike::applyContains($q, 'assets.name', $term);
                        SqlLike::orApplyContains($q, 'assets.asset_tag', $term);
                        SqlLike::orApplyContains($q, 'assets.model', $term);
                        SqlLike::orApplyContains($q, 'assets.serial_number', $term);
                    });
                }),
            )
            ->allowedSorts(...$allowedSorts)
            ->defaultSort('asset_tag')
            ->paginate($pageSize, ['*'], 'page', $page);

        return response()->json([
            'data' => AssetResource::collection($assets->getCollection())->resolve($request),
            'meta' => [
                'page' => $assets->currentPage(),
                'pageSize' => $assets->perPage(),
                'total' => $assets->total(),
                'totalPages' => $assets->lastPage(),
            ],
        ]);
    }

    /**
     * Store a newly created asset.
     */
    public function store(StoreAssetRequest $request): JsonResponse
    {
        Gate::authorize('create', Asset::class);

        $attributes = $this->extractMutationAttributes($request);

        if ($attributes['status'] === AssetStatus::Assigned->value) {
            throw ValidationException::withMessages([
                'status' => ["Assets cannot be created with status 'assigned'. Use the assign endpoint after creating the asset."],
            ]);
        }

        if (($attributes['assigned_to_id'] ?? null) !== null) {
            throw ValidationException::withMessages([
                'assignedToId' => ['assignedToId cannot be set directly when creating an asset. Use the assign endpoint.'],
            ]);
        }

        $attributes['assigned_to_id'] = null;
        $attributes['assigned_at'] = null;
        $hasExplicitTag = isset($attributes['asset_tag']);
        $asset = null;

        for ($attempt = 0; $attempt < self::MAX_AUTO_TAG_RETRIES; $attempt++) {
            try {
                $asset = DB::transaction(function () use ($attributes, $hasExplicitTag): Asset {
                    if (! $hasExplicitTag) {
                        $attributes['asset_tag'] = $this->generateNextAssetTag();
                    }

                    $created = Asset::query()->create($attributes);

                    DB::afterCommit(static function () use ($created): void {
                        AssetMutated::dispatch($created, 'created');
                    });

                    return $created;
                });

                break;
            } catch (QueryException $e) {
                if (! DatabaseConstraint::isUniqueViolation($e)) {
                    throw $e;
                }

                $field = $this->resolveAssetUniqueConstraintField($e);

                if (! $hasExplicitTag && $field === 'assetTag' && $attempt < self::MAX_AUTO_TAG_RETRIES - 1) {
                    continue;
                }

                throw $this->makeAssetUniqueValidationException($field);
            }
        }

        if (! $asset instanceof Asset) {
            throw new ConflictHttpException('Could not generate a unique asset tag. Please retry.');
        }

        $asset->load([
            'assignedTo:id,employee_number,full_name,department_id,email',
            'assignedTo.department:id,name',
        ]);

        return (new AssetResource($asset))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified asset.
     */
    public function show(Request $request, Asset $asset): AssetResource
    {
        Gate::authorize('view', $asset);

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing('roles:id,name');

        $asset->load([
            'assignedTo:id,employee_number,full_name,department_id,email',
            'assignedTo.department:id,name',
        ]);

        return new AssetResource($asset);
    }

    /**
     * Update the specified asset.
     */
    public function update(UpdateAssetRequest $request, Asset $asset): AssetResource
    {
        Gate::authorize('update', $asset);

        $attributes = $this->extractMutationAttributes($request);

        try {
            $updatedAsset = DB::transaction(static function () use ($asset, $attributes): Asset {
                /** @var Asset $lockedAsset */
                $lockedAsset = Asset::query()->lockForUpdate()->findOrFail($asset->id);
                $isCurrentlyAssigned = $lockedAsset->status === AssetStatus::Assigned || $lockedAsset->assigned_to_id !== null;

                if (array_key_exists('status', $attributes)) {
                    if (! $isCurrentlyAssigned && $attributes['status'] === AssetStatus::Assigned->value) {
                        throw ValidationException::withMessages([
                            'status' => ["Asset status cannot be changed to 'assigned' directly. Use the assign endpoint."],
                        ]);
                    }

                    if ($isCurrentlyAssigned && $attributes['status'] !== AssetStatus::Assigned->value) {
                        throw ValidationException::withMessages([
                            'status' => ['Assigned asset status cannot be changed directly. Use the return endpoint first.'],
                        ]);
                    }
                }

                if (array_key_exists('assigned_to_id', $attributes)) {
                    $incomingAssignedToId = $attributes['assigned_to_id'] !== null ? (int) $attributes['assigned_to_id'] : null;

                    if ($incomingAssignedToId !== $lockedAsset->assigned_to_id) {
                        throw ValidationException::withMessages([
                            'assignedToId' => ['assignedToId cannot be modified directly. Use the assign or return endpoint.'],
                        ]);
                    }

                    unset($attributes['assigned_to_id']);
                }

                $lockedAsset->update($attributes);

                $freshAsset = $lockedAsset->fresh([
                    'assignedTo:id,employee_number,full_name,department_id,email',
                    'assignedTo.department:id,name',
                ]) ?? $lockedAsset;

                DB::afterCommit(static function () use ($freshAsset): void {
                    AssetMutated::dispatch($freshAsset, 'updated');
                });

                return $freshAsset;
            });
        } catch (QueryException $e) {
            if (! DatabaseConstraint::isUniqueViolation($e)) {
                throw $e;
            }

            $field = $this->resolveAssetUniqueConstraintField($e);

            throw $this->makeAssetUniqueValidationException($field);
        }

        return new AssetResource($updatedAsset);
    }

    /**
     * Soft-delete the specified asset if it is not currently assigned.
     */
    public function destroy(Asset $asset): JsonResponse
    {
        Gate::authorize('delete', $asset);

        DB::transaction(static function () use ($asset): void {
            /** @var Asset $lockedAsset */
            $lockedAsset = Asset::query()->lockForUpdate()->findOrFail($asset->id);

            if ($lockedAsset->status === AssetStatus::Assigned || $lockedAsset->assigned_to_id !== null) {
                throw new ConflictHttpException('Cannot delete an assigned asset. Return it before deleting.');
            }

            $lockedAsset->delete();

            DB::afterCommit(static function () use ($lockedAsset): void {
                AssetMutated::dispatch($lockedAsset, 'deleted');
            });
        });

        return response()->json([
            'success' => true,
            'message' => 'Asset deleted successfully.',
        ]);
    }

    /**
     * Atomically soft-delete multiple unassigned assets.
     */
    public function bulkDelete(BulkDeleteAssetsRequest $request, BulkDeleteAssetsAction $action): JsonResponse
    {
        Gate::authorize('deleteAny', Asset::class);

        /** @var list<int|numeric-string> $rawIds */
        $rawIds = $request->validated('ids');
        $ids = array_map(static fn (int|string $id): int => (int) $id, $rawIds);

        $deletedCount = $action->execute($ids);

        return response()->json([
            'success' => true,
            'message' => "{$deletedCount} assets deleted successfully.",
            'deletedCount' => $deletedCount,
        ]);
    }

    /**
     * Assign an available asset to an active employee.
     */
    public function assign(
        AssignAssetRequest $request,
        Asset $asset,
        AssignAssetAction $assignAssetAction,
    ): AssetResource {
        Gate::authorize('assign', $asset);

        /** @var User $actor */
        $actor = $request->user();
        $employee = Employee::query()->findOrFail($request->integer('employeeId'));
        $notes = $request->validated('notes');

        $updatedAsset = $assignAssetAction->execute(
            $asset,
            $employee,
            $actor,
            is_string($notes) ? $notes : null,
        );

        return new AssetResource($updatedAsset);
    }

    /**
     * Return an assigned asset back to available inventory.
     */
    public function returnAsset(
        ReturnAssetRequest $request,
        Asset $asset,
        ReturnAssetAction $returnAssetAction,
    ): AssetResource {
        Gate::authorize('returnAsset', $asset);

        $notes = $request->validated('notes');

        $updatedAsset = $returnAssetAction->execute(
            $asset,
            is_string($notes) ? $notes : null,
        );

        return new AssetResource($updatedAsset);
    }

    /**
     * Display the paginated assignment history for the specified asset.
     */
    public function history(Request $request, Asset $asset): JsonResponse
    {
        Gate::authorize('view', $asset);

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing('roles:id,name');

        $page = max($request->integer('page', 1), 1);
        $pageSize = min(max($request->integer('pageSize', 20), 1), 100);

        $query = $asset->assignments()
            ->orderByDesc('assigned_at')
            ->orderByDesc('id');

        if ($actor->isEmployeeSelfScoped()) {
            $actor->loadMissing('employee:id,user_id');
            $employeeId = $actor->resolveEmployeeId();

            if ($employeeId !== null) {
                $query->where('employee_id', $employeeId);
            } else {
                $query->whereRaw('1 = 0');
            }
        }

        $assignments = $query->paginate($pageSize, ['*'], 'page', $page);

        return response()->json([
            'data' => AssetAssignmentResource::collection($assignments->getCollection())->resolve($request),
            'meta' => [
                'page' => $assignments->currentPage(),
                'pageSize' => $assignments->perPage(),
                'total' => $assignments->total(),
                'totalPages' => $assignments->lastPage(),
            ],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function extractMutationAttributes(StoreAssetRequest|UpdateAssetRequest $request): array
    {
        $validated = $request->validated();
        $fieldMap = [
            'assetTag' => 'asset_tag',
            'name' => 'name',
            'category' => 'category',
            'model' => 'model',
            'serialNumber' => 'serial_number',
            'status' => 'status',
            'purchaseDate' => 'purchase_date',
            'purchaseCost' => 'purchase_cost',
            'assignedToId' => 'assigned_to_id',
            'notes' => 'notes',
        ];

        $attributes = [];
        foreach ($fieldMap as $inputKey => $column) {
            if (array_key_exists($inputKey, $validated) && ($inputKey !== 'assetTag' || $validated[$inputKey] !== null)) {
                $attributes[$column] = $validated[$inputKey];
            }
        }

        return $attributes;
    }

    private function generateNextAssetTag(): string
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('SELECT pg_advisory_xact_lock(?)', [self::AUTO_TAG_LOCK_KEY]);

            /** @var object{max_tag: int|string|null}|null $row */
            $row = DB::selectOne(
                "SELECT COALESCE(MAX(CAST(SUBSTRING(asset_tag FROM 5) AS BIGINT)), 0) AS max_tag FROM assets WHERE asset_tag ~ '^AST-[0-9]{1,12}$'"
            );

            $maxTag = (int) ($row->max_tag ?? 0);
        } else {
            $maxTag = 0;
            $tags = Asset::withTrashed()
                ->where('asset_tag', 'like', 'AST-%')
                ->pluck('asset_tag');

            foreach ($tags as $tag) {
                if (is_string($tag) && preg_match('/^AST-(\d{1,12})$/', $tag, $matches) === 1) {
                    $maxTag = max($maxTag, (int) $matches[1]);
                }
            }
        }

        return sprintf('AST-%05d', $maxTag + 1);
    }

    private function resolveAssetUniqueConstraintField(QueryException $e): string
    {
        return DatabaseConstraint::resolveUniqueField($e, [
            'asset_tag' => 'assetTag',
            'serial_number' => 'serialNumber',
        ], 'serialNumber');
    }

    private function makeAssetUniqueValidationException(string $field): ValidationException
    {
        $message = $field === 'assetTag'
            ? 'An asset with this asset tag already exists.'
            : 'An asset with this serial number already exists.';

        return ValidationException::withMessages([
            $field => [$message],
        ]);
    }
}
