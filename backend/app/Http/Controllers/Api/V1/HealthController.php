<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Redis;
use Throwable;

class HealthController extends Controller
{
    /**
     * Report real-time readiness of core backing services (database and Redis)
     * without leaking internal hostnames, ports, or exception details.
     */
    public function __invoke(): JsonResponse
    {
        $checks = [
            'database' => $this->checkDatabase(),
            'redis' => $this->checkRedis(),
        ];

        $isHealthy = ! in_array('error', $checks, true);

        return response()->json([
            'status' => $isHealthy ? 'ok' : 'degraded',
            'checks' => $checks,
        ], $isHealthy ? 200 : 503);
    }

    private function checkDatabase(): string
    {
        try {
            DB::connection()->select('SELECT 1');

            return 'ok';
        } catch (Throwable $e) {
            Log::warning('health.database_failed', [
                'exception' => $e::class,
                'message' => $e->getMessage(),
            ]);

            return 'error';
        }
    }

    private function checkRedis(): string
    {
        try {
            $response = Redis::connection()->ping();

            if ($response === false) {
                return 'error';
            }

            if (is_string($response) || $response instanceof \Stringable) {
                if (strtoupper(trim((string) $response, "+ \t\n\r\0\x0B")) !== 'PONG') {
                    return 'error';
                }
            }

            return 'ok';
        } catch (Throwable $e) {
            Log::warning('health.redis_failed', [
                'exception' => $e::class,
                'message' => $e->getMessage(),
            ]);

            return 'error';
        }
    }
}
