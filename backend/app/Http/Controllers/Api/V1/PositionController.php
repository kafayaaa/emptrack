<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Positions\StorePositionRequest;
use App\Http\Requests\Positions\UpdatePositionRequest;
use App\Http\Resources\PositionResource;
use App\Models\Position;
use App\Support\ApiPagination;
use App\Support\DatabaseConstraint;
use App\Support\SqlLike;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpKernel\Exception\HttpException;

class PositionController extends Controller
{
    /**
     * Display a paginated list of positions.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Position::class);

        ['page' => $page, 'pageSize' => $pageSize] = ApiPagination::resolve($request);
        $search = trim($request->string('search')->value());

        $query = Position::query()
            ->with('department')
            ->orderBy('level')
            ->orderBy('title');

        if ($request->filled('departmentId')) {
            $query->where('department_id', $request->integer('departmentId'));
        }

        if ($request->filled('level')) {
            $query->where('level', $request->integer('level'));
        }

        if ($search !== '') {
            SqlLike::applyContains($query, 'title', $search);
        }

        $positions = $query->paginate($pageSize, ['*'], 'page', $page);

        return response()->json([
            'data' => PositionResource::collection($positions->getCollection())->resolve($request),
            'meta' => ApiPagination::meta($positions),
        ]);
    }

    /**
     * Store a newly created position.
     */
    public function store(StorePositionRequest $request): JsonResponse
    {
        Gate::authorize('create', Position::class);

        $validated = $request->validated();

        $position = Position::query()->create([
            'department_id' => $validated['departmentId'],
            'title' => $validated['title'],
            'level' => $validated['level'],
        ]);

        $position->load('department');

        return (new PositionResource($position))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified position.
     */
    public function show(Position $position): PositionResource
    {
        Gate::authorize('view', $position);

        $position->load('department');

        return new PositionResource($position);
    }

    /**
     * Update the specified position.
     */
    public function update(UpdatePositionRequest $request, Position $position): PositionResource
    {
        Gate::authorize('update', $position);

        $validated = $request->validated();
        $attributes = [];

        if (array_key_exists('departmentId', $validated)) {
            $attributes['department_id'] = $validated['departmentId'];
        }

        if (array_key_exists('title', $validated)) {
            $attributes['title'] = $validated['title'];
        }

        if (array_key_exists('level', $validated)) {
            $attributes['level'] = $validated['level'];
        }

        $position->update($attributes);
        $position->load('department');

        return new PositionResource($position);
    }

    /**
     * Remove the specified position if it has no associated employees.
     */
    public function destroy(Position $position): JsonResponse
    {
        Gate::authorize('delete', $position);

        if ($position->employees()->withTrashed()->exists()) {
            throw new HttpException(409, 'Cannot delete position with associated employees.');
        }

        try {
            DB::transaction(static function () use ($position): void {
                $position->delete();
            });
        } catch (QueryException $e) {
            if (DatabaseConstraint::isForeignKeyViolation($e)) {
                throw new HttpException(409, 'Cannot delete position because it is still referenced by other records.');
            }

            throw $e;
        }

        return response()->json([
            'message' => 'Position deleted successfully.',
        ]);
    }
}
