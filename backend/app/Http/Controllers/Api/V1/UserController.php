<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\RoleName;
use App\Http\Controllers\Controller;
use App\Http\Requests\Users\StoreUserRequest;
use App\Http\Requests\Users\UpdateUserRoleRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use App\Support\SqlLike;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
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
    public function index(Request $request): AnonymousResourceCollection
    {
        Gate::authorize('viewAny', User::class);

        $perPage = min(max($request->integer('perPage', 15), 1), 100);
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

        $users = $query->paginate($perPage);
        $this->attachEmployeeIds($users->getCollection());

        return UserResource::collection($users);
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

                $user->setAttribute('employee_id', $employeeId);
            }

            return $user;
        });

        $user->load(['roles.permissions', 'permissions']);

        return (new UserResource($user))
            ->response()
            ->setStatusCode(201);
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

        $employeeIdsByUser = DB::table('employees')
            ->whereIn('user_id', $users->pluck('id')->all())
            ->whereNull('deleted_at')
            ->pluck('id', 'user_id');

        foreach ($users as $user) {
            $employeeId = $employeeIdsByUser->get($user->id);
            $user->setAttribute('employee_id', $employeeId !== null ? (int) $employeeId : null);
        }
    }
}
