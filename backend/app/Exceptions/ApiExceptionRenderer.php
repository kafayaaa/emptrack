<?php

namespace App\Exceptions;

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Throwable;

class ApiExceptionRenderer
{
    public static function render(Throwable $e, Request $request): ?JsonResponse
    {
        if (! $request->is('api/*') && ! $request->expectsJson()) {
            return null;
        }

        if ($e instanceof ValidationException) {
            return self::errorResponse(
                code: 'VALIDATION_ERROR',
                message: $e->getMessage() ?: 'The given data was invalid.',
                status: $e->status,
                details: $e->errors(),
            );
        }

        if ($e instanceof ModelNotFoundException || $e instanceof NotFoundHttpException) {
            return self::errorResponse(
                code: 'NOT_FOUND',
                message: 'The requested resource was not found.',
                status: 404,
            );
        }

        if ($e instanceof AuthenticationException) {
            return self::errorResponse(
                code: 'UNAUTHENTICATED',
                message: $e->getMessage() ?: 'Unauthenticated.',
                status: 401,
            );
        }

        if ($e instanceof AuthorizationException || $e instanceof AccessDeniedHttpException) {
            return self::errorResponse(
                code: 'FORBIDDEN',
                message: $e->getMessage() ?: 'This action is unauthorized.',
                status: 403,
            );
        }

        if ($e instanceof ThrottleRequestsException) {
            return self::errorResponse(
                code: 'RATE_LIMIT_EXCEEDED',
                message: 'Too many requests. Please try again later.',
                status: 429,
                headers: $e->getHeaders(),
            );
        }

        if ($e instanceof HttpExceptionInterface) {
            $status = $e->getStatusCode();

            return self::errorResponse(
                code: self::httpStatusToCode($status),
                message: $e->getMessage() ?: 'HTTP error.',
                status: $status,
                headers: $e->getHeaders(),
            );
        }

        return self::errorResponse(
            code: 'INTERNAL_ERROR',
            message: config('app.debug') ? ($e->getMessage() ?: 'Server error.') : 'An unexpected error occurred.',
            status: 500,
        );
    }

    /**
     * @param  array<string, mixed>  $details
     * @param  array<string, string>  $headers
     */
    private static function errorResponse(
        string $code,
        string $message,
        int $status,
        array $details = [],
        array $headers = [],
    ): JsonResponse {
        return response()->json([
            'error' => [
                'code' => $code,
                'message' => $message,
                'details' => $details === [] ? (object) [] : $details,
            ],
        ], $status, $headers);
    }

    private static function httpStatusToCode(int $status): string
    {
        return match ($status) {
            400 => 'BAD_REQUEST',
            401 => 'UNAUTHENTICATED',
            403 => 'FORBIDDEN',
            404 => 'NOT_FOUND',
            405 => 'METHOD_NOT_ALLOWED',
            409 => 'CONFLICT',
            422 => 'VALIDATION_ERROR',
            429 => 'RATE_LIMIT_EXCEEDED',
            default => $status >= 500 ? 'INTERNAL_ERROR' : 'HTTP_ERROR',
        };
    }
}
