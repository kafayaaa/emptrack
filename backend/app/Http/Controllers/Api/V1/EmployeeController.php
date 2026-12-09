<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\EmployeeResource;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Spatie\QueryBuilder\AllowedFilter;
use Spatie\QueryBuilder\AllowedSort;
use Spatie\QueryBuilder\QueryBuilder;

class EmployeeController extends Controller
{
    /**
     * Display a paginated, filterable, and sortable list of employees.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', Employee::class);

        $page = max($request->integer('page', 1), 1);
        $pageSize = min(max($request->integer('pageSize', 20), 1), 100);

        $baseQuery = Employee::query()
            ->select([
                'employees.id',
                'employees.employee_number',
                'employees.full_name',
                'employees.email',
                'employees.phone',
                'employees.department_id',
                'employees.position_id',
                'employees.project_id',
                'employees.status',
                'employees.hire_date',
                'employees.is_manager',
                'employees.manager_id',
            ])
            ->with([
                'department:id,name',
                'position:id,title',
            ]);

        $employees = QueryBuilder::for($baseQuery, $request)
            ->allowedFilters(
                AllowedFilter::callback('department', function (Builder $query, mixed $value): void {
                    $names = $this->normalizeStringList($value);

                    if ($names === []) {
                        return;
                    }

                    $departmentIds = Department::query()
                        ->whereIn('name', $names)
                        ->pluck('id')
                        ->all();

                    if ($departmentIds === []) {
                        $query->whereRaw('1 = 0');

                        return;
                    }

                    $query->whereIn('employees.department_id', $departmentIds);
                }),
                AllowedFilter::callback('position', function (Builder $query, mixed $value): void {
                    $titles = $this->normalizeStringList($value);

                    if ($titles === []) {
                        return;
                    }

                    $positionIds = Position::query()
                        ->whereIn('title', $titles)
                        ->pluck('id')
                        ->all();

                    if ($positionIds === []) {
                        $query->whereRaw('1 = 0');

                        return;
                    }

                    $query->whereIn('employees.position_id', $positionIds);
                }),
                AllowedFilter::exact('status'),
                AllowedFilter::exact('projectId', 'project_id'),
                AllowedFilter::callback('isManager', function (Builder $query, mixed $value): void {
                    $bool = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);

                    if ($bool === null) {
                        return;
                    }

                    $query->where('employees.is_manager', $bool);
                }),
                AllowedFilter::callback('search', function (Builder $query, mixed $value): void {
                    $term = is_scalar($value) ? trim((string) $value) : '';

                    if ($term === '') {
                        return;
                    }

                    $operator = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
                    $query->where('employees.full_name', $operator, "%{$term}%");
                }),
            )
            ->allowedSorts(
                AllowedSort::field('employeeNumber', 'employee_number'),
                AllowedSort::field('fullName', 'full_name'),
                AllowedSort::callback('department', function (Builder $query, bool $descending): void {
                    $query->orderBy(
                        Department::query()
                            ->select('name')
                            ->whereColumn('departments.id', 'employees.department_id'),
                        $descending ? 'desc' : 'asc',
                    );
                }),
                AllowedSort::callback('position', function (Builder $query, bool $descending): void {
                    $query->orderBy(
                        Position::query()
                            ->select('title')
                            ->whereColumn('positions.id', 'employees.position_id'),
                        $descending ? 'desc' : 'asc',
                    );
                }),
                AllowedSort::field('status'),
                AllowedSort::field('hireDate', 'hire_date'),
            )
            ->defaultSort('employee_number')
            ->paginate($pageSize, ['*'], 'page', $page);

        return response()->json([
            'data' => EmployeeResource::collection($employees->getCollection())->resolve($request),
            'meta' => [
                'page' => $employees->currentPage(),
                'pageSize' => $employees->perPage(),
                'total' => $employees->total(),
                'totalPages' => $employees->lastPage(),
            ],
        ]);
    }

    /**
     * @return list<string>
     */
    private function normalizeStringList(mixed $value): array
    {
        if (is_array($value)) {
            $items = array_map(
                static fn (mixed $item): string => is_scalar($item) ? trim((string) $item) : '',
                $value,
            );

            return array_values(array_filter($items, static fn (string $item): bool => $item !== ''));
        }

        if (is_scalar($value)) {
            $trimmed = trim((string) $value);

            return $trimmed !== '' ? [$trimmed] : [];
        }

        return [];
    }
}
