<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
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

        if (! $user instanceof User || ! Hash::check($password, $user->password)) {
            throw new AuthenticationException('Invalid email or password.');
        }

        if (! $user->is_active) {
            throw new AuthorizationException('Your account is inactive.');
        }

        $user->loadMissing('roles.permissions', 'permissions');
        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'data' => [
                'token' => $token,
                'tokenType' => 'Bearer',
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
            $user->currentAccessToken()->delete();
        }

        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }

    /**
     * Return the authenticated user profile with roles and permissions.
     *
     * @throws AuthenticationException
     */
    public function me(Request $request): UserResource
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new AuthenticationException('Unauthenticated.');
        }

        $user->loadMissing('roles.permissions', 'permissions');

        return new UserResource($user);
    }
}
