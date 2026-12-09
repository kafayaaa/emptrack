<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\ProjectStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Projects\StoreProjectRequest;
use App\Http\Requests\Projects\UpdateProjectRequest;
use App\Http\Resources\ProjectResource;
use App\Models\Project;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class ProjectController extends Controller
{
    /**
     * Display a paginated, filterable, and sortable list of projects.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', Project::class);

        $perPage = min(max($request->integer('perPage', 15), 1), 100);

        $projects = QueryBuilder::for(Project::with('department'), $request)
            ->allowedFilters(
                AllowedFilter::exact('departmentId', 'department_id'),
                AllowedFilter::exact('status'),
                AllowedFilter::callback('search', function (Builder $query, mixed $value): void {
                    $term = is_scalar($value) ? trim((string) $value) : '';

                    if ($term === '') {
                        return;
                    }

                    $operator = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';

                    $query->where(function (Builder $q) use ($operator, $term): void {
                        $q->where('project_code', $operator, "%{$term}%")
                            ->orWhere('name', $operator, "%{$term}%");
                    });
                }),
            )
            ->allowedSorts(
                AllowedSort::field('projectCode', 'project_code'),
                AllowedSort::field('name'),
                AllowedSort::field('startDate', 'start_date'),
            )
            ->defaultSort('project_code')
            ->paginate($perPage);

        return ProjectResource::collection($projects);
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
     * Remove the specified project.
     */
    public function destroy(Project $project): JsonResponse
    {
        Gate::authorize('delete', $project);

        $project->delete();

        return response()->json([
            'message' => 'Project deleted successfully.',
        ]);
    }
}
