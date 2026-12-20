<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\ChangePasswordRequest;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Requests\Auth\UpdateProfileRequest;
use App\Http\Resources\UserResource;
use App\Models\Asset;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    /**
     * Precomputed bcrypt (cost 12) dummy hash used to keep failed login timing uniform.
     */
    private const DUMMY_PASSWORD_HASH = '$2y$12$oy1enFuYqzuoaMb1CE/Pxu1kbB/hzCavDGfPq8ShrUr8NcTv4lpUG';

    /**
     * Authenticate user and issue a Sanctum Bearer token.
     *
     * @throws AuthenticationException
     * @throws AuthorizationException
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $email = $request->string('email')->value();
        $password = $request->string('password')->value();

        $user = User::query()
            ->where('email', $email)
            ->first();

        $passwordMatches = Hash::check(
            $password,
            $user instanceof User ? $user->password : self::DUMMY_PASSWORD_HASH,
        );

        if (! $user instanceof User || ! $passwordMatches) {
            throw new AuthenticationException('Invalid email or password.');
        }

        if (! $user->is_active) {
            throw new AuthorizationException('Your account is inactive.');
        }

        $expirationMinutes = $this->configuredMinutes('sanctum.expiration');
        $idleTimeoutMinutes = $this->configuredMinutes('sanctum.idle_timeout_minutes');
        $expiresAt = $expirationMinutes !== null ? now()->addMinutes($expirationMinutes) : null;

        $user->loadMissing([
            'roles.permissions',
            'permissions',
            'employee:id,user_id',
        ]);
        $token = $user->createToken('auth-token', ['*'], $expiresAt)->plainTextToken;

        return response()->json([
            'data' => [
                'token' => $token,
                'tokenType' => 'Bearer',
                'expiresAt' => $expiresAt?->toISOString(),
                'idleTimeoutMinutes' => $idleTimeoutMinutes,
                'user' => new UserResource($user),
            ],
        ]);
    }

    /**
     * Revoke the authenticated user's current Sanctum token.
     */
    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user instanceof User) {
            $accessToken = $user->currentAccessToken();

            if ($accessToken instanceof PersonalAccessToken && $accessToken->exists) {
                $accessToken->delete();
            }
        }

        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }

    /**
     * Revoke all Sanctum tokens belonging to the authenticated user.
     */
    public function logoutAll(Request $request): JsonResponse
    {
        $user = $request->user();

        if ($user instanceof User) {
            $user->tokens()->delete();
        }

        return response()->json([
            'message' => 'Logged out from all devices successfully.',
        ]);
    }

    /**
     * Return the authenticated user profile with roles, permissions, and session timeouts.
     *
     * @throws AuthenticationException
     */
    public function me(Request $request): UserResource
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new AuthenticationException('Unauthenticated.');
        }

        return $this->buildMeResource($user, $this->shouldIncludeProfile($request));
    }

    /**
     * Safely update the authenticated user's editable profile fields (name only).
     *
     * @throws AuthenticationException
     */
    public function updateMe(UpdateProfileRequest $request): UserResource
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new AuthenticationException('Unauthenticated.');
        }

        $validated = $request->validated();

        $updatedUser = DB::transaction(function () use ($user, $validated): User {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);
            $lockedUser->update([
                'name' => $validated['name'],
            ]);

            return $lockedUser;
        });

        // Keep the current request token attached so expiresAt resolves accurately.
        $currentToken = $user->currentAccessToken();
        if ($currentToken instanceof PersonalAccessToken) {
            $updatedUser->withAccessToken($currentToken);
        }

        return $this->buildMeResource($updatedUser, $this->shouldIncludeProfile($request));
    }

    /**
     * Change the authenticated user's password and revoke all other active Sanctum tokens.
     *
     * @throws AuthenticationException
     * @throws ValidationException
     */
    public function changePassword(ChangePasswordRequest $request): JsonResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new AuthenticationException('Unauthenticated.');
        }

        $currentPassword = $request->string('currentPassword')->value();
        $newPassword = $request->string('newPassword')->value();
        $currentToken = $user->currentAccessToken();

        $revokedCount = DB::transaction(function () use ($user, $currentPassword, $newPassword, $currentToken): int {
            $lockedUser = User::query()->lockForUpdate()->findOrFail($user->id);

            if (! Hash::check($currentPassword, $lockedUser->password)) {
                throw ValidationException::withMessages([
                    'currentPassword' => ['The current password is incorrect.'],
                ]);
            }

            $lockedUser->forceFill([
                'password' => $newPassword,
                'remember_token' => null,
            ])->save();

            if ($currentToken instanceof PersonalAccessToken && $currentToken->exists) {
                return $lockedUser->tokens()
                    ->where('id', '!=', $currentToken->id)
                    ->delete();
            }

            return $lockedUser->tokens()->delete();
        });

        return response()->json([
            'message' => 'Password updated successfully. All other active sessions have been revoked.',
            'meta' => [
                'revokedSessionsCount' => $revokedCount,
            ],
        ]);
    }

    /**
     * List active (non-expired, non-idle) Sanctum sessions belonging to the authenticated user.
     *
     * @throws AuthenticationException
     */
    public function tokens(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new AuthenticationException('Unauthenticated.');
        }

        $expirationMinutes = $this->configuredMinutes('sanctum.expiration');
        $idleTimeoutMinutes = $this->configuredMinutes('sanctum.idle_timeout_minutes');
        $currentToken = $user->currentAccessToken();
        $currentTokenId = $currentToken instanceof PersonalAccessToken && $currentToken->exists
            ? (int) $currentToken->id
            : null;
        $now = now();

        $activeTokens = $user->tokens()
            ->select(['id', 'name', 'abilities', 'last_used_at', 'expires_at', 'created_at'])
            ->orderByDesc('last_used_at')
            ->orderByDesc('id')
            ->get()
            ->filter(function (PersonalAccessToken $token) use ($expirationMinutes, $idleTimeoutMinutes, $now): bool {
                if ($token->expires_at !== null && $token->expires_at->lte($now)) {
                    return false;
                }

                if ($expirationMinutes !== null && $token->created_at !== null) {
                    $absoluteCap = $token->created_at->copy()->addMinutes($expirationMinutes);
                    if ($absoluteCap->lte($now)) {
                        return false;
                    }
                }

                if ($idleTimeoutMinutes !== null) {
                    $lastActivity = $token->last_used_at ?? $token->created_at;
                    if ($lastActivity instanceof CarbonInterface && $lastActivity->lt($now->copy()->subMinutes($idleTimeoutMinutes))) {
                        return false;
                    }
                }

                return true;
            });

        $current = $activeTokens->filter(
            fn (PersonalAccessToken $token): bool => $currentTokenId !== null && (int) $token->id === $currentTokenId,
        );
        $others = $activeTokens->reject(
            fn (PersonalAccessToken $token): bool => $currentTokenId !== null && (int) $token->id === $currentTokenId,
        );

        $data = $current->concat($others)
            ->values()
            ->map(function (PersonalAccessToken $token) use ($currentTokenId, $expirationMinutes): array {
                $resolvedExpiresAt = $this->resolveTokenExpiresAt($token, $expirationMinutes);

                return [
                    'id' => (string) $token->id,
                    'name' => (string) $token->name,
                    'isCurrent' => $currentTokenId !== null && (int) $token->id === $currentTokenId,
                    'abilities' => is_array($token->abilities) ? array_values($token->abilities) : ['*'],
                    'lastUsedAt' => $token->last_used_at?->toISOString(),
                    'expiresAt' => $resolvedExpiresAt?->toISOString(),
                    'createdAt' => $token->created_at?->toISOString(),
                ];
            })
            ->all();

        return response()->json([
            'data' => $data,
        ]);
    }

    /**
     * Revoke a specific Sanctum session token owned by the authenticated user.
     *
     * @throws AuthenticationException
     */
    public function revokeToken(Request $request, int $tokenId): JsonResponse
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new AuthenticationException('Unauthenticated.');
        }

        $token = $user->tokens()->whereKey($tokenId)->first();

        if (! $token instanceof PersonalAccessToken) {
            abort(404, 'Session token not found.');
        }

        $currentToken = $user->currentAccessToken();
        $revokedCurrent = $currentToken instanceof PersonalAccessToken
            && $currentToken->exists
            && (int) $currentToken->id === (int) $token->id;

        $token->delete();

        return response()->json([
            'message' => 'Session revoked successfully.',
            'meta' => [
                'revokedTokenId' => (string) $tokenId,
                'revokedCurrent' => $revokedCurrent,
            ],
        ]);
    }

    private function shouldIncludeProfile(Request $request): bool
    {
        $include = mb_strtolower(trim($request->string('include')->value()));

        return $include === 'profile' || in_array('profile', array_map('trim', explode(',', $include)), true);
    }

    private function buildMeResource(User $user, bool $includeProfile): UserResource
    {
        $user->loadMissing([
            'roles.permissions',
            'permissions',
        ]);

        if ($includeProfile) {
            $this->loadProfileSummary($user);
        } else {
            $user->loadMissing(['employee:id,user_id']);
        }

        $expirationMinutes = $this->configuredMinutes('sanctum.expiration');
        $idleTimeoutMinutes = $this->configuredMinutes('sanctum.idle_timeout_minutes');
        $expiresAt = $this->resolveTokenExpiresAt($user->currentAccessToken(), $expirationMinutes);

        return (new UserResource($user))->additional([
            'meta' => [
                'expiresAt' => $expiresAt?->toISOString(),
                'idleTimeoutMinutes' => $idleTimeoutMinutes,
            ],
        ]);
    }

    private function loadProfileSummary(User $user): void
    {
        $user->load([
            'employee' => function ($query): void {
                $query->with([
                    'department:id,name',
                    'position:id,title',
                    'project:id,project_code,name',
                    'manager:id,employee_number,full_name',
                    'assignedAssets' => function ($assetQuery): void {
                        $assetQuery
                            ->select([
                                'id',
                                'asset_tag',
                                'name',
                                'category',
                                'model',
                                'serial_number',
                                'status',
                                'assigned_at',
                                'assigned_to_id',
                            ])
                            ->orderByDesc('assigned_at')
                            ->orderByDesc('id');
                    },
                ]);
            },
        ]);

        $employee = $user->employee;

        if ($employee === null) {
            $user->setAttribute('employee_id', null);
            $user->setAttribute('employee_summary', null);

            return;
        }

        $user->setAttribute('employee_id', $employee->id);
        $user->setAttribute('employee_summary', [
            'id' => (string) $employee->id,
            'employeeNumber' => $employee->employee_number,
            'fullName' => $employee->full_name,
            'email' => $employee->email,
            'phone' => $employee->phone,
            'department' => $employee->department->name,
            'position' => $employee->position->title,
            'project' => $employee->project !== null ? [
                'id' => (string) $employee->project->id,
                'projectCode' => $employee->project->project_code,
                'name' => $employee->project->name,
            ] : null,
            'status' => $employee->status->value,
            'hireDate' => $employee->hire_date->toDateString(),
            'isManager' => $employee->is_manager,
            'manager' => $employee->manager !== null ? [
                'id' => (string) $employee->manager->id,
                'employeeNumber' => $employee->manager->employee_number,
                'fullName' => $employee->manager->full_name,
            ] : null,
            'assignedAssets' => $employee->assignedAssets->map(fn (Asset $asset): array => [
                'id' => (string) $asset->id,
                'assetTag' => $asset->asset_tag,
                'name' => $asset->name,
                'category' => $asset->category->value,
                'model' => $asset->model,
                'serialNumber' => $asset->serial_number,
                'status' => $asset->status->value,
                'assignedAt' => $asset->assigned_at?->toDateString(),
            ])->values()->all(),
        ]);
    }

    private function configuredMinutes(string $key): ?int
    {
        $value = config($key);

        if (! is_numeric($value)) {
            return null;
        }

        $minutes = (int) $value;

        return $minutes > 0 ? $minutes : null;
    }

    private function resolveTokenExpiresAt(mixed $accessToken, ?int $expirationMinutes): ?CarbonInterface
    {
        if (! $accessToken instanceof PersonalAccessToken || ! $accessToken->exists) {
            return null;
        }

        $expiresAt = $accessToken->expires_at;

        if ($expirationMinutes !== null && $accessToken->created_at !== null) {
            $absoluteCap = $accessToken->created_at->copy()->addMinutes($expirationMinutes);

            if ($expiresAt === null || $absoluteCap->lt($expiresAt)) {
                return $absoluteCap;
            }
        }

        return $expiresAt;
    }
}
