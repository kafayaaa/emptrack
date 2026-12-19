<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Carbon\CarbonInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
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

        $user->loadMissing([
            'roles.permissions',
            'permissions',
            'employee:id,user_id',
        ]);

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
