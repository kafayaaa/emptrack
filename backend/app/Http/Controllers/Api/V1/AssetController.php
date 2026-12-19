<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Assets\AssignAssetAction;
use App\Actions\Assets\ReturnAssetAction;
use App\Enums\AssetStatus;
use App\Events\AssetMutated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Assets\AssignAssetRequest;
use App\Http\Requests\Assets\ReturnAssetRequest;
use App\Http\Requests\Assets\StoreAssetRequest;
use App\Http\Requests\Assets\UpdateAssetRequest;
use App\Http\Resources\AssetAssignmentResource;
use App\Http\Resources\AssetResource;
use App\Models\Asset;
use App\Models\Employee;
use App\Models\User;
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

class AssetController extends Controller
{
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
                AllowedFilter::callback('search', function (Builder $query, mixed $value): void {
                    $term = is_scalar($value) ? trim((string) $value) : '';

                    if ($term === '') {
                        return;
                    }

                    $query->where(function (Builder $q) use ($term): void {
                        SqlLike::applyContains($q, 'assets.name', $term);
                        SqlLike::orApplyContains($q, 'assets.asset_tag', $term);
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

        try {
            $asset = DB::transaction(static function () use ($attributes): Asset {
                if (! isset($attributes['asset_tag'])) {
                    $nextId = ((int) Asset::withTrashed()->max('id')) + 1;
                    $attributes['asset_tag'] = sprintf('AST-%05d', $nextId);
                }

                if ($attributes['status'] !== AssetStatus::Assigned->value) {
                    $attributes['assigned_to_id'] = null;
                    $attributes['assigned_at'] = null;
                } else {
                    $attributes['assigned_at'] = now()->toDateString();
                }

                return Asset::query()->create($attributes);
            });
        } catch (QueryException $e) {
            if (in_array((string) $e->getCode(), ['23000', '23505'], true)) {
                throw ValidationException::withMessages([
                    'serialNumber' => ['An asset with this serial number or asset tag already exists.'],
                ]);
            }

            throw $e;
        }

        $asset->load([
            'assignedTo:id,employee_number,full_name,department_id,email',
            'assignedTo.department:id,name',
        ]);

        AssetMutated::dispatch($asset, 'created');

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
        $nextStatus = $attributes['status'] ?? $asset->status->value;

        if ($nextStatus !== AssetStatus::Assigned->value) {
            $attributes['assigned_to_id'] = null;
            $attributes['assigned_at'] = null;
        } elseif (array_key_exists('assigned_to_id', $attributes) && $attributes['assigned_to_id'] !== $asset->assigned_to_id) {
            $attributes['assigned_at'] = now()->toDateString();
        } elseif ($asset->assigned_at === null) {
            $attributes['assigned_at'] = now()->toDateString();
        }

        DB::transaction(static function () use ($asset, $attributes): void {
            $asset->update($attributes);
        });

        $asset->refresh();
        $asset->load([
            'assignedTo:id,employee_number,full_name,department_id,email',
            'assignedTo.department:id,name',
        ]);

        AssetMutated::dispatch($asset, 'updated');

        return new AssetResource($asset);
    }

    /**
     * Soft-delete the specified asset.
     */
    public function destroy(Asset $asset): JsonResponse
    {
        Gate::authorize('delete', $asset);

        DB::transaction(static function () use ($asset): void {
            $asset->delete();
        });

        AssetMutated::dispatch($asset, 'deleted');

        return response()->json([
            'success' => true,
            'message' => 'Asset deleted successfully.',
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
}
