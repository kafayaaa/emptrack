<?php

use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;
use Illuminate\Support\Facades\Route;

beforeEach(function (): void {
    Cache::flush();
});

afterEach(function (): void {
    Cache::flush();
});

test('api v1 health endpoint checks database and redis readiness without strict 60/min throttling', function () {
    $redisConnection = Mockery::mock();
    $redisConnection->shouldReceive('ping')->andReturn(true);
    Redis::shouldReceive('connection')->andReturn($redisConnection);

    $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertExactJson([
            'status' => 'ok',
            'checks' => [
                'database' => 'ok',
                'redis' => 'ok',
            ],
        ]);

    for ($i = 0; $i < 65; $i++) {
        $this->getJson('/api/v1/health')->assertOk();
    }
});

test('api v1 health endpoint returns 503 degraded without leaking error details when redis or database fails', function () {
    $redisConnection = Mockery::mock();
    $redisConnection->shouldReceive('ping')->andThrow(new RuntimeException('redis://secret:6379 refused'));
    Redis::shouldReceive('connection')->andReturn($redisConnection);

    $this->getJson('/api/v1/health')
        ->assertStatus(503)
        ->assertExactJson([
            'status' => 'degraded',
            'checks' => [
                'database' => 'ok',
                'redis' => 'error',
            ],
        ]);

    $dbConnection = Mockery::mock();
    $dbConnection->shouldReceive('select')->with('SELECT 1')->andThrow(new RuntimeException('pgsql secret password'));
    DB::shouldReceive('connection')->andReturn($dbConnection);

    $this->getJson('/api/v1/health')
        ->assertStatus(503)
        ->assertExactJson([
            'status' => 'degraded',
            'checks' => [
                'database' => 'error',
                'redis' => 'error',
            ],
        ]);
});

test('renders validation exception in standard error envelope', function () {
    Route::post('/api/v1/_test/validation', function (Request $request): void {
        $request->validate(['email' => ['required', 'email']]);
    });

    $this->postJson('/api/v1/_test/validation', ['email' => 'not-an-email'])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['code', 'message', 'details']])
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['email']]]);
});

test('renders model not found and 404 exceptions in standard error envelope', function () {
    Route::get('/api/v1/_test/model-not-found', function (): void {
        throw new ModelNotFoundException('Record not found');
    });

    $this->getJson('/api/v1/_test/model-not-found')
        ->assertNotFound()
        ->assertJsonPath('error.code', 'NOT_FOUND');

    $this->getJson('/api/v1/_test/does-not-exist')
        ->assertNotFound()
        ->assertJsonPath('error.code', 'NOT_FOUND');
});

test('renders authentication exception in standard error envelope', function () {
    Route::get('/api/v1/_test/unauthenticated', function (): void {
        throw new AuthenticationException('Unauthenticated.');
    });

    $this->getJson('/api/v1/_test/unauthenticated')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');
});

test('renders authorization exception in standard error envelope', function () {
    Route::get('/api/v1/_test/forbidden', function (): void {
        throw new AuthorizationException('Forbidden.');
    });

    $this->getJson('/api/v1/_test/forbidden')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
});

test('renders internal server error without leaking details when debug is false', function () {
    config(['app.debug' => false]);

    Route::get('/api/v1/_test/error', function (): void {
        throw new RuntimeException('Sensitive SQL error');
    });

    $this->getJson('/api/v1/_test/error')
        ->assertInternalServerError()
        ->assertJsonPath('error.code', 'INTERNAL_ERROR')
        ->assertJsonPath('error.message', 'An unexpected error occurred.');
});

test('enforces api rate limit of 60 requests per minute with standard error envelope', function () {
    Route::middleware('throttle:api')->get('/api/v1/_test/rate-limit', fn () => response()->json(['ok' => true]));

    for ($i = 0; $i < 60; $i++) {
        $this->getJson('/api/v1/_test/rate-limit')->assertOk();
    }

    $this->getJson('/api/v1/_test/rate-limit')
        ->assertTooManyRequests()
        ->assertJsonPath('error.code', 'RATE_LIMIT_EXCEEDED');
});

test('enforces login rate limit per email and IP without locking out other emails', function () {
    Route::middleware('throttle:login')->post('/api/v1/_test/login', fn () => response()->json(['ok' => true]));

    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/v1/_test/login', ['email' => 'alice@emptrack.test'])->assertOk();
    }

    $this->postJson('/api/v1/_test/login', ['email' => 'alice@emptrack.test'])
        ->assertTooManyRequests()
        ->assertJsonPath('error.code', 'RATE_LIMIT_EXCEEDED');

    $this->postJson('/api/v1/_test/login', ['email' => 'bob@emptrack.test'])
        ->assertOk();
});

test('allows cors requests from configured frontend url without credentials', function () {
    $redisConnection = Mockery::mock();
    $redisConnection->shouldReceive('ping')->once()->andReturn(true);
    Redis::shouldReceive('connection')->once()->andReturn($redisConnection);

    $response = $this->getJson('/api/v1/health', ['Origin' => 'http://localhost:3000'])
        ->assertOk()
        ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:3000');

    expect($response->headers->get('Access-Control-Allow-Credentials'))->toBeNull();
});
