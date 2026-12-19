<?php

namespace App\Http\Middleware;

use App\Models\User;
use Carbon\CarbonInterface;
use Closure;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
use Symfony\Component\HttpFoundation\Response;

class EnsureTokenAndUserValid
{
    /**
     * Handle an incoming authenticated API request.
     *
     * @param  Closure(Request): Response  $next
     *
     * @throws AuthenticationException
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user instanceof User) {
            throw new AuthenticationException('Unauthenticated.');
        }

        if (! $user->is_active) {
            $user->tokens()->delete();

            throw new AuthenticationException('Your account is inactive.');
        }

        $accessToken = $user->currentAccessToken();

        if ($accessToken instanceof PersonalAccessToken && $accessToken->exists) {
            $idleTimeoutMinutes = $this->idleTimeoutMinutes();

            if ($idleTimeoutMinutes !== null) {
                $lastActivity = $accessToken->last_used_at ?? $accessToken->created_at;

                if ($lastActivity instanceof CarbonInterface && $lastActivity->lt(now()->subMinutes($idleTimeoutMinutes))) {
                    $accessToken->delete();

                    throw new AuthenticationException('Session expired due to inactivity.');
                }
            }

            $this->touchLastUsedAt($accessToken);
        }

        return $next($request);
    }

    private function idleTimeoutMinutes(): ?int
    {
        $value = config('sanctum.idle_timeout_minutes');

        if (! is_numeric($value)) {
            return null;
        }

        $minutes = (int) $value;

        return $minutes > 0 ? $minutes : null;
    }

    private function touchLastUsedAt(PersonalAccessToken $accessToken): void
    {
        $hasModifiedRecords = $accessToken->getConnection()->hasModifiedRecords();

        $accessToken->forceFill(['last_used_at' => now()])->save();

        $accessToken->getConnection()->setRecordModificationState($hasModifiedRecords);
    }
}
