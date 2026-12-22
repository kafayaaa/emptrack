<?php

namespace App\Http\Controllers\Api\V1;

use App\Events\DepartmentMutated;
use App\Http\Controllers\Controller;
use App\Http\Requests\Departments\StoreDepartmentRequest;
use App\Http\Requests\Departments\UpdateDepartmentRequest;
use App\Http\Resources\DepartmentResource;
use App\Models\Department;
use App\Support\ApiPagination;
use App\Support\DatabaseConstraint;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Symfony\Component\HttpKernel\Exception\HttpException;

class DepartmentController extends Controller
{
    /**
     * Display a paginated list of departments.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Department::class);

        ['page' => $page, 'pageSize' => $pageSize] = ApiPagination::resolve($request);
        $search = trim($request->string('search')->value());

        $query = Department::query()
            ->withCount(['positions', 'projects'])
            ->orderBy('name');

        if ($search !== '') {
            $query->where(function (Builder $q) use ($search): void {
                SqlLike::applyContains($q, 'name', $search);
                SqlLike::orApplyContains($q, 'code', $search);
            });
        }

        $departments = $query->paginate($pageSize, ['*'], 'page', $page);

        return response()->json([
            'data' => DepartmentResource::collection($departments->getCollection())->resolve($request),
            'meta' => ApiPagination::meta($departments),
        ]);
    }

    /**
     * Store a newly created department.
     */
    public function store(StoreDepartmentRequest $request): JsonResponse
    {
        Gate::authorize('create', Department::class);

        $department = Department::query()->create($request->validated());

        DepartmentMutated::dispatch($department, 'created');

        return (new DepartmentResource($department))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified department.
     */
    public function show(Department $department): DepartmentResource
    {
        Gate::authorize('view', $department);

        $department->loadCount(['positions', 'projects']);

        return new DepartmentResource($department);
    }

    /**
     * Update the specified department.
     */
    public function update(UpdateDepartmentRequest $request, Department $department): DepartmentResource
    {
        Gate::authorize('update', $department);

        $department->update($request->validated());
        $department->loadCount(['positions', 'projects']);

        DepartmentMutated::dispatch($department, 'updated');

        return new DepartmentResource($department);
    }

    /**
     * Remove the specified department if it has no associated positions, projects, or employees.
     */
    public function destroy(Department $department): JsonResponse
    {
        Gate::authorize('delete', $department);

        if ($department->positions()->exists()) {
            throw new HttpException(409, 'Cannot delete department with associated positions.');
        }

        if ($department->projects()->exists()) {
            throw new HttpException(409, 'Cannot delete department with associated projects.');
        }

        if ($department->employees()->withTrashed()->exists()) {
            throw new HttpException(409, 'Cannot delete department with associated employees.');
        }

        try {
            DB::transaction(static function () use ($department): void {
                $department->delete();

                DB::afterCommit(static function (): void {
                    DepartmentMutated::dispatch(null, 'deleted');
                });
            });
        } catch (QueryException $e) {
            if (DatabaseConstraint::isForeignKeyViolation($e)) {
                throw new HttpException(409, 'Cannot delete department because it is still referenced by other records.');
            }

            throw $e;
        }

        return response()->json([
            'message' => 'Department deleted successfully.',
        ]);
    }
}
