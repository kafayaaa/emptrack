<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\RoleName;
use App\Http\Controllers\Controller;
use App\Http\Requests\Users\StoreUserRequest;
use App\Http\Requests\Users\UpdateUserRequest;
use App\Http\Requests\Users\UpdateUserRoleRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\ApiPagination;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

class UserController extends Controller
{
    /**
     * Display a paginated list of users for Super Admin management.
     */
    public function index(Request $request): JsonResponse
    {
        Gate::authorize('viewAny', User::class);

        ['page' => $page, 'pageSize' => $pageSize] = ApiPagination::resolve($request);
        $search = trim($request->string('search')->value());
        $role = trim($request->string('role')->value());

        if ($role !== '') {
            Validator::make(
                ['role' => $role],
                ['role' => ['string', Rule::in(RoleName::values())]],
            )->validate();
        }

        $query = User::query()
            ->with(['roles.permissions', 'permissions'])
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function (Builder $q) use ($search): void {
                SqlLike::applyContains($q, 'name', $search);
                SqlLike::orApplyContains($q, 'email', $search);
            });
        }

        if ($role !== '') {
            $query->role($role);
        }

        if ($request->has('isActive')) {
            $query->where('is_active', $request->boolean('isActive'));
        }

        $users = $query->paginate($pageSize, ['*'], 'page', $page);
        $this->attachEmployeeIds($users->getCollection());

        return response()->json([
            'data' => UserResource::collection($users->getCollection())->resolve($request),
            'meta' => ApiPagination::meta($users),
        ]);
    }

    /**
     * Display the specified user account with roles, permissions, and linked employee info.
     */
    public function show(User $user): UserResource
    {
        Gate::authorize('view', $user);

        $user->load(['roles.permissions', 'permissions']);
        $this->attachEmployeeIds(collect([$user]));

        return new UserResource($user);
    }

    /**
     * Create a new user account, assign a role, and optionally link to an employee.
     */
    public function store(StoreUserRequest $request): JsonResponse
    {
        Gate::authorize('create', User::class);

        $validated = $request->validated();
        $employeeId = isset($validated['employeeId']) ? (int) $validated['employeeId'] : null;

        $user = DB::transaction(function () use ($validated, $employeeId): User {
            $user = User::query()->create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'is_active' => $validated['isActive'] ?? true,
            ]);

            $user->assignRole($validated['role']);

            if ($employeeId !== null && Schema::hasTable('employees')) {
                $updated = DB::table('employees')
                    ->where('id', $employeeId)
                    ->whereNull('user_id')
                    ->whereNull('deleted_at')
                    ->update(['user_id' => $user->id]);

                if ($updated === 0) {
                    throw ValidationException::withMessages([
                        'employeeId' => ['The selected employee is unavailable or already linked.'],
                    ]);
                }
            }

            return $user;
        });

        $user->load(['roles.permissions', 'permissions']);
        $this->attachEmployeeIds(collect([$user]));

        return (new UserResource($user))
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Update a user's profile, active status (revoking tokens on deactivate), and linked employee.
     */
    public function update(UpdateUserRequest $request, User $user): UserResource
    {
        Gate::authorize('update', $user);

        $validated = $request->validated();
        $hasEmployeeId = $request->exists('employeeId');
        $rawEmployeeId = $hasEmployeeId ? ($validated['employeeId'] ?? null) : null;
        $employeeId = $rawEmployeeId !== null ? (int) $rawEmployeeId : null;

        $updatedUser = DB::transaction(function () use ($user, $validated, $hasEmployeeId, $employeeId): User {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            $attributes = [];
            $deactivated = false;

            if (array_key_exists('name', $validated)) {
                $attributes['name'] = $validated['name'];
            }

            if (array_key_exists('email', $validated)) {
                $attributes['email'] = $validated['email'];
            }

            if (array_key_exists('isActive', $validated)) {
                $nextIsActive = (bool) $validated['isActive'];

                if (! $nextIsActive && $lockedUser->is_active && $lockedUser->hasRole(RoleName::SuperAdmin->value)) {
                    // Lock ordered rows (avoiding aggregate FOR UPDATE, which PostgreSQL rejects).
                    $activeSuperAdminIds = User::role(RoleName::SuperAdmin->value)
                        ->where('is_active', true)
                        ->orderBy('users.id')
                        ->lockForUpdate()
                        ->pluck('users.id')
                        ->all();

                    if (count($activeSuperAdminIds) <= 1) {
                        throw new HttpException(409, 'Cannot deactivate the last active Super Admin.');
                    }
                }

                $attributes['is_active'] = $nextIsActive;
                $deactivated = ! $nextIsActive;
            }

            if ($attributes !== []) {
                $lockedUser->update($attributes);
            }

            if ($deactivated) {
                $lockedUser->tokens()->delete();
            }

            if ($hasEmployeeId && Schema::hasTable('employees')) {
                if ($employeeId === null) {
                    DB::table('employees')
                        ->where('user_id', $lockedUser->id)
                        ->whereNull('deleted_at')
                        ->update(['user_id' => null]);
                } else {
                    $targetEmployee = DB::table('employees')
                        ->select(['id', 'user_id'])
                        ->where('id', $employeeId)
                        ->whereNull('deleted_at')
                        ->lockForUpdate()
                        ->first();

                    if ($targetEmployee === null || ($targetEmployee->user_id !== null && (int) $targetEmployee->user_id !== $lockedUser->id)) {
                        throw ValidationException::withMessages([
                            'employeeId' => ['The selected employee is unavailable or already linked to another user.'],
                        ]);
                    }

                    DB::table('employees')
                        ->where('user_id', $lockedUser->id)
                        ->where('id', '!=', $employeeId)
                        ->whereNull('deleted_at')
                        ->update(['user_id' => null]);

                    DB::table('employees')
                        ->where('id', $employeeId)
                        ->update(['user_id' => $lockedUser->id]);
                }
            }

            return $lockedUser;
        });

        $updatedUser->load(['roles.permissions', 'permissions']);
        $this->attachEmployeeIds(collect([$updatedUser]));

        return new UserResource($updatedUser);
    }

    /**
     * Update a user's assigned RBAC role.
     */
    public function updateRole(UpdateUserRoleRequest $request, User $user): UserResource
    {
        Gate::authorize('updateRole', $user);

        $role = $request->string('role')->value();

        $updatedUser = DB::transaction(function () use ($user, $role): User {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            $previousRoles = $lockedUser->getRoleNames()->values()->all();
            $isCurrentlySuperAdmin = in_array(RoleName::SuperAdmin->value, $previousRoles, true);

            if ($isCurrentlySuperAdmin && $role !== RoleName::SuperAdmin->value) {
                // Lock ordered rows (avoiding aggregate FOR UPDATE, which PostgreSQL rejects).
                $superAdminIds = User::role(RoleName::SuperAdmin->value)
                    ->orderBy('users.id')
                    ->lockForUpdate()
                    ->pluck('users.id')
                    ->all();

                if (count($superAdminIds) <= 1) {
                    throw new HttpException(409, 'Cannot demote the last Super Admin.');
                }
            }

            $lockedUser->syncRoles([$role]);

            if ($previousRoles !== [$role]) {
                $lockedUser->tokens()->delete();
            }

            return $lockedUser;
        });

        $updatedUser->load(['roles.permissions', 'permissions']);
        $this->attachEmployeeIds(collect([$updatedUser]));

        return new UserResource($updatedUser);
    }

    /**
     * @param  Collection<int, User>  $users
     */
    private function attachEmployeeIds(Collection $users): void
    {
        if ($users->isEmpty() || ! Schema::hasTable('employees')) {
            return;
        }

        $employeesByUser = DB::table('employees')
            ->select(['id', 'user_id', 'employee_number', 'full_name'])
            ->whereIn('user_id', $users->pluck('id')->all())
            ->whereNull('deleted_at')
            ->get()
            ->keyBy('user_id');

        foreach ($users as $user) {
            $employee = $employeesByUser->get($user->id);

            if ($employee !== null) {
                $employeeId = (int) $employee->id;
                $user->setAttribute('employee_id', $employeeId);
                $user->setAttribute('employee_summary', [
                    'id' => (string) $employeeId,
                    'employeeNumber' => (string) $employee->employee_number,
                    'fullName' => (string) $employee->full_name,
                ]);
            } else {
                $user->setAttribute('employee_id', null);
                $user->setAttribute('employee_summary', null);
            }
        }
    }
}
