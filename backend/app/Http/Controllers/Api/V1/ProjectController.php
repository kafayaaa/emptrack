<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ProjectStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Projects\StoreProjectRequest;
use App\Http\Requests\Projects\UpdateProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use App\Support\ApiPagination;
use App\Support\DatabaseConstraint;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;
use Symfony\Component\HttpKernel\Exception\HttpException;

class ProjectController extends Controller
{
    /**
     * Display a paginated, filterable, and sortable list of projects.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Project::class);

        ['page' => $page, 'pageSize' => $pageSize] = ApiPagination::resolve($request);

        $projects = QueryBuilder::for(Project::with('department'), $request)
            ->allowedFilters(
                AllowedFilter::exact('departmentId', 'department_id'),
                AllowedFilter::exact('status'),
                AllowedFilter::callback('search', function (Builder $query, mixed $value): void {
                    $term = is_scalar($value) ? trim((string) $value) : '';

                    if ($term === '') {
                        return;
                    }

                    $query->where(function (Builder $q) use ($term): void {
                        SqlLike::applyContains($q, 'project_code', $term);
                        SqlLike::orApplyContains($q, 'name', $term);
                    });
                }),
            )
            ->allowedSorts(
                AllowedSort::field('projectCode', 'project_code'),
                AllowedSort::field('name'),
                AllowedSort::field('startDate', 'start_date'),
            )
            ->defaultSort('project_code')
            ->paginate($pageSize, ['*'], 'page', $page);

        return response()->json([
            'data' => ProjectResource::collection($projects->getCollection())->resolve($request),
            'meta' => ApiPagination::meta($projects),
        ]);
    }

    /**
     * Store a newly created project.
     */
    public function store(StoreProjectRequest $request): JsonResponse
    {
        Gate::authorize('create', Project::class);

        $validated = $request->validated();

        $project = Project::query()->create([
            'project_code' => $validated['projectCode'],
            'name' => $validated['name'],
            'department_id' => $validated['departmentId'],
            'status' => $validated['status'] ?? ProjectStatus::Planning->value,
            'start_date' => $validated['startDate'],
        ]);

        $project->load('department');

        return (new ProjectResource($project))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified project.
     */
    public function show(Project $project): ProjectResource
    {
        Gate::authorize('view', $project);

        $project->load('department');

        return new ProjectResource($project);
    }

    /**
     * Update the specified project.
     */
    public function update(UpdateProjectRequest $request, Project $project): ProjectResource
    {
        Gate::authorize('update', $project);

        $validated = $request->validated();
        $attributes = [];

        if (array_key_exists('projectCode', $validated)) {
            $attributes['project_code'] = $validated['projectCode'];
        }

        if (array_key_exists('name', $validated)) {
            $attributes['name'] = $validated['name'];
        }

        if (array_key_exists('departmentId', $validated)) {
            $attributes['department_id'] = $validated['departmentId'];
        }

        if (array_key_exists('status', $validated)) {
            $attributes['status'] = $validated['status'];
        }

        if (array_key_exists('startDate', $validated)) {
            $attributes['start_date'] = $validated['startDate'];
        }

        $project->update($attributes);
        $project->load('department');

        return new ProjectResource($project);
    }

    /**
     * Remove the specified project if it has no associated employees.
     */
    public function destroy(Project $project): JsonResponse
    {
        Gate::authorize('delete', $project);

        if ($project->employees()->withTrashed()->exists()) {
            throw new HttpException(409, 'Cannot delete project with associated employees.');
        }

        try {
            DB::transaction(static function () use ($project): void {
                $project->delete();
            });
        } catch (QueryException $e) {
            if (DatabaseConstraint::isForeignKeyViolation($e)) {
                throw new HttpException(409, 'Cannot delete project because it is still referenced by other records.');
            }

            throw $e;
        }

        return response()->json([
            'message' => 'Project deleted successfully.',
        ]);
    }
}
