<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Employees\BulkDeleteEmployeesAction;
use App\Actions\Employees\CreateEmployeeAction;
use App\Actions\Employees\DeleteEmployeeAction;
use App\Actions\Employees\UpdateEmployeeAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Employees\BulkDeleteEmployeesRequest;
use App\Http\Requests\Employees\StoreEmployeeRequest;
use App\Http\Requests\Employees\UpdateEmployeeRequest;
use App\Http\Resources\EmployeeResource;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\User;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing('roles:id,name');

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

        if ($actor->isEmployeeSelfScoped()) {
            $baseQuery->where('employees.user_id', $actor->id);
        }

        $query = QueryBuilder::for($baseQuery, $request)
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

                    SqlLike::applyContains($query, 'employees.full_name', $term);
                }),
            )
            ->allowedSorts(
                AllowedSort::field('employeeNumber', 'employees.employee_number'),
                AllowedSort::field('fullName', 'employees.full_name'),
                AllowedSort::callback('department', function (Builder $query, bool $descending): void {
                    $this->ensureJoined($query, 'departments', 'departments.id', 'employees.department_id', 'departments.name');
                    $query->orderBy('departments.name', $descending ? 'desc' : 'asc');
                }),
                AllowedSort::callback('position', function (Builder $query, bool $descending): void {
                    $this->ensureJoined($query, 'positions', 'positions.id', 'employees.position_id', 'positions.title');
                    $query->orderBy('positions.title', $descending ? 'desc' : 'asc');
                }),
                AllowedSort::field('status', 'employees.status'),
                AllowedSort::field('hireDate', 'employees.hire_date'),
            )
            ->defaultSort('employees.employee_number');

        $useCursorPagination = $request->query('pagination') === 'cursor' || $request->filled('cursor');

        if ($useCursorPagination) {
            $this->ensureDeterministicTieBreaker($query->getEloquentBuilder());
            $rawCursor = $request->query('cursor');
            $cursor = is_string($rawCursor) && $rawCursor !== '' ? $rawCursor : null;
            $employees = $query->cursorPaginate($pageSize, ['*'], 'cursor', $cursor);

            return response()->json([
                'data' => EmployeeResource::collection($employees->getCollection())->resolve($request),
                'meta' => [
                    'pagination' => 'cursor',
                    'pageSize' => $employees->perPage(),
                    'nextCursor' => $employees->nextCursor()?->encode(),
                    'prevCursor' => $employees->previousCursor()?->encode(),
                    'hasMore' => $employees->hasMorePages(),
                ],
            ]);
        }

        $employees = $query->paginate($pageSize, ['*'], 'page', $page);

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
     * Check whether an employee email address is available.
     */
    public function checkEmail(Request $request): JsonResponse
    {
        Gate::authorize('checkEmail', Employee::class);

        $validated = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'excludeId' => ['nullable', 'integer', 'min:1'],
        ]);

        $email = mb_strtolower(trim((string) $validated['email']));
        $excludeId = isset($validated['excludeId']) ? (int) $validated['excludeId'] : null;

        $exists = Employee::withTrashed()
            ->whereRaw('LOWER(email) = ?', [$email])
            ->when($excludeId !== null, fn (Builder $query) => $query->where('id', '!=', $excludeId))
            ->exists();

        return response()->json([
            'isUnique' => !$exists,
        ]);
    }

    /**
     * Display the specified employee with eager-loaded relations.
     */
    public function show(Employee $employee): EmployeeResource
    {
        Gate::authorize('view', $employee);

        $employee->load([
            'department:id,name',
            'position:id,title',
            'project:id,project_code,name',
            'manager:id,employee_number,full_name',
        ]);

        return new EmployeeResource($employee);
    }

    /**
     * Store a newly created employee.
     */
    public function store(StoreEmployeeRequest $request, CreateEmployeeAction $action): JsonResponse
    {
        Gate::authorize('create', Employee::class);

        $attributes = $this->extractMutationAttributes($request);
        $attributes['is_manager'] ??= false;

        $employee = $action->execute($attributes);

        return (new EmployeeResource($employee))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Update the specified employee.
     */
    public function update(UpdateEmployeeRequest $request, Employee $employee, UpdateEmployeeAction $action): EmployeeResource
    {
        Gate::authorize('update', $employee);

        $attributes = $this->extractMutationAttributes($request);
        $updated = $action->execute($employee, $attributes);

        return new EmployeeResource($updated);
    }

    /**
     * Soft-delete a single employee.
     */
    public function destroy(Employee $employee, DeleteEmployeeAction $action): JsonResponse
    {
        Gate::authorize('delete', $employee);

        $action->execute($employee);

        return response()->json([
            'success' => true,
            'message' => 'Employee deleted successfully.',
        ]);
    }

    /**
     * Atomically soft-delete multiple employees.
     */
    public function bulkDelete(BulkDeleteEmployeesRequest $request, BulkDeleteEmployeesAction $action): JsonResponse
    {
        Gate::authorize('deleteAny', Employee::class);

        /** @var list<int|numeric-string> $rawIds */
        $rawIds = $request->validated('ids');
        $ids = array_map(static fn (int|string $id): int => (int) $id, $rawIds);

        $deletedCount = $action->execute($ids);

        return response()->json([
            'success' => true,
            'message' => "{$deletedCount} employees deleted successfully.",
            'deletedCount' => $deletedCount,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function extractMutationAttributes(StoreEmployeeRequest|UpdateEmployeeRequest $request): array
    {
        $validated = $request->validated();
        $fieldMap = [
            'employeeNumber' => 'employee_number',
            'fullName' => 'full_name',
            'email' => 'email',
            'phone' => 'phone',
            'status' => 'status',
            'hireDate' => 'hire_date',
            'isManager' => 'is_manager',
            'managerId' => 'manager_id',
            'projectId' => 'project_id',
        ];

        $attributes = [];
        foreach ($fieldMap as $inputKey => $column) {
            if (array_key_exists($inputKey, $validated)) {
                $attributes[$column] = $validated[$inputKey];
            }
        }

        if ($request->resolvedDepartmentId() !== null) {
            $attributes['department_id'] = $request->resolvedDepartmentId();
        }

        if ($request->resolvedPositionId() !== null) {
            $attributes['position_id'] = $request->resolvedPositionId();
        }

        return $attributes;
    }

    /**
     * Join a lookup table once for sorting and include its sort column so cursor pagination can encode it.
     *
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $query
     */
    private function ensureJoined(
        Builder $query,
        string $table,
        string $first,
        string $second,
        string $sortColumn,
    ): void {
        $joins = $query->getQuery()->joins ?? [];

        foreach ($joins as $join) {
            if ($join->table === $table) {
                return;
            }
        }

        $query->leftJoin($table, $first, '=', $second)
            ->addSelect($sortColumn);
    }

    /**
     * Ensure cursor pagination has a unique tie-breaker matching the primary sort direction.
     *
     * @param  Builder<Employee>  $query
     */
    private function ensureDeterministicTieBreaker(Builder $query): void
    {
        $orders = $query->getQuery()->orders ?? [];

        foreach ($orders as $order) {
            if (in_array($order['column'] ?? null, ['id', 'employees.id'], true)) {
                return;
            }
        }

        $primaryDirection = $orders[0]['direction'] ?? 'asc';
        $direction = strtolower((string) $primaryDirection) === 'desc' ? 'desc' : 'asc';

        $query->orderBy('employees.id', $direction);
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
