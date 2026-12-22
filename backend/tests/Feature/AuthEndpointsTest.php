<?php

use App\Enums\RoleName;
use App\Models\Employee;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('valid login issues sanctum bearer token and returns camelCase user payload', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-19 10:00:00'));

    try {
        $user = User::factory()->create([
            'email' => 'hr@emptrack.test',
            'password' => Hash::make('SecretPass123!'),
        ]);
        $user->assignRole(RoleName::HrStaff->value);
        $employee = Employee::factory()->create([
            'user_id' => $user->id,
        ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => '  HR@EmpTrack.Test ',
            'password' => 'SecretPass123!',
        ]);

        $expectedExpiresAt = now()->addMinutes(1440)->toISOString();

        $response->assertOk()
            ->assertJsonStructure([
                'data' => [
                    'token',
                    'tokenType',
                    'expiresAt',
                    'idleTimeoutMinutes',
                    'user' => [
                        'id',
                        'name',
                        'email',
                        'isActive',
                        'employeeId',
                        'roles',
                        'permissions',
                        'createdAt',
                        'updatedAt',
                    ],
                ],
            ])
            ->assertJsonPath('data.tokenType', 'Bearer')
            ->assertJsonPath('data.expiresAt', $expectedExpiresAt)
            ->assertJsonPath('data.idleTimeoutMinutes', 60)
            ->assertJsonPath('data.user.email', 'hr@emptrack.test')
            ->assertJsonPath('data.user.isActive', true)
            ->assertJsonPath('data.user.employeeId', (string) $employee->id)
            ->assertJsonPath('data.user.roles', [RoleName::HrStaff->value]);

        expect($response->json('data.user.permissions'))
            ->toContain('employees.view', 'employees.create');

        $this->assertDatabaseCount('personal_access_tokens', 1);

        $tokenRecord = PersonalAccessToken::query()->first();
        expect($tokenRecord?->expires_at?->toISOString())->toBe($expectedExpiresAt);
    } finally {
        Carbon::setTestNow();
    }
});

test('login validates required email and password fields', function () {
    $this->postJson('/api/v1/auth/login', [
        'email' => 'invalid-email',
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure([
            'error' => [
                'details' => ['email', 'password'],
            ],
        ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'user@emptrack.test',
        'password' => str_repeat('a', 129),
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure([
            'error' => [
                'details' => ['password'],
            ],
        ]);
});

test('login fails with 401 for invalid credentials', function () {
    User::factory()->create([
        'email' => 'user@emptrack.test',
        'password' => Hash::make('CorrectPass123!'),
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'user@emptrack.test',
        'password' => 'WrongPassword!',
    ])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->postJson('/api/v1/auth/login', [
        'email' => 'nonexistent@emptrack.test',
        'password' => 'WrongPassword!',
    ])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->assertDatabaseCount('personal_access_tokens', 0);
});

test('login denies inactive account with 403 forbidden', function () {
    User::factory()->inactive()->create([
        'email' => 'inactive@emptrack.test',
        'password' => Hash::make('SecretPass123!'),
    ]);

    $this->postJson('/api/v1/auth/login', [
        'email' => 'inactive@emptrack.test',
        'password' => 'SecretPass123!',
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->assertDatabaseCount('personal_access_tokens', 0);
});

test('login enforces brute-force rate limit of 5 requests per minute per email and IP', function () {
    User::factory()->create([
        'email' => 'locked@emptrack.test',
        'password' => Hash::make('SecretPass123!'),
    ]);
    User::factory()->create([
        'email' => 'other@emptrack.test',
        'password' => Hash::make('SecretPass123!'),
    ]);

    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/v1/auth/login', [
            'email' => 'locked@emptrack.test',
            'password' => 'WrongPassword!',
        ])->assertUnauthorized();
    }

    $this->postJson('/api/v1/auth/login', [
        'email' => 'locked@emptrack.test',
        'password' => 'SecretPass123!',
    ])
        ->assertTooManyRequests()
        ->assertJsonPath('error.code', 'RATE_LIMIT_EXCEEDED');

    // Another user sharing the same IP must not be locked out by someone else's failures.
    $this->postJson('/api/v1/auth/login', [
        'email' => 'other@emptrack.test',
        'password' => 'SecretPass123!',
    ])->assertOk();
});

test('login applies loose per-IP cap across distinct emails and isolates forwarded client IPs behind trusted proxy', function () {
    // Requests from default loopback proxy (127.0.0.1) trust X-Forwarded-For.
    for ($i = 0; $i < 30; $i++) {
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->postJson('/api/v1/auth/login', [
                'email' => "user{$i}@emptrack.test",
                'password' => 'WrongPassword!',
            ], ['X-Forwarded-For' => '203.0.113.10'])
            ->assertUnauthorized();
    }

    $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
        ->postJson('/api/v1/auth/login', [
            'email' => 'user30@emptrack.test',
            'password' => 'WrongPassword!',
        ], ['X-Forwarded-For' => '203.0.113.10'])
        ->assertTooManyRequests()
        ->assertJsonPath('error.code', 'RATE_LIMIT_EXCEEDED');

    // A different client IP behind the same trusted proxy is unaffected.
    $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
        ->postJson('/api/v1/auth/login', [
            'email' => 'user30@emptrack.test',
            'password' => 'WrongPassword!',
        ], ['X-Forwarded-For' => '203.0.113.20'])
        ->assertUnauthorized();
});

test('untrusted proxy cannot spoof X-Forwarded-For to bypass login rate limiter', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.99'])
            ->postJson('/api/v1/auth/login', [
                'email' => 'spoof@emptrack.test',
                'password' => 'WrongPassword!',
            ], ['X-Forwarded-For' => "192.0.2.{$i}"])
            ->assertUnauthorized();
    }

    $this->withServerVariables(['REMOTE_ADDR' => '198.51.100.99'])
        ->postJson('/api/v1/auth/login', [
            'email' => 'spoof@emptrack.test',
            'password' => 'WrongPassword!',
        ], ['X-Forwarded-For' => '192.0.2.99'])
        ->assertTooManyRequests()
        ->assertJsonPath('error.code', 'RATE_LIMIT_EXCEEDED');
});

test('me endpoint requires authentication and returns camelCase user with roles and permissions', function () {
    $this->getJson('/api/v1/auth/me')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $user = User::factory()->create([
        'email' => 'inventory@emptrack.test',
        'password' => Hash::make('SecretPass123!'),
    ]);
    $user->assignRole(RoleName::InventoryStaff->value);

    $token = $user->createToken('test-token')->plainTextToken;

    $response = $this->withToken($token)->getJson('/api/v1/auth/me');

    $response->assertOk()
        ->assertJsonPath('data.id', (string) $user->id)
        ->assertJsonPath('data.email', 'inventory@emptrack.test')
        ->assertJsonPath('data.isActive', true)
        ->assertJsonPath('data.roles', [RoleName::InventoryStaff->value]);

    expect($response->json('data.permissions'))
        ->toContain('assets.view', 'assets.assign');
});

test('logout revokes only the current sanctum token', function () {
    $user = User::factory()->create();
    $currentToken = $user->createToken('browser-session')->plainTextToken;
    $otherToken = $user->createToken('mobile-session')->plainTextToken;

    $this->withToken($currentToken)
        ->postJson('/api/v1/auth/logout')
        ->assertOk()
        ->assertExactJson(['message' => 'Logged out successfully.']);

    $this->assertDatabaseCount('personal_access_tokens', 1);

    app('auth')->forgetGuards();

    $this->withToken($currentToken)
        ->getJson('/api/v1/auth/me')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->withToken($otherToken)
        ->getJson('/api/v1/auth/me')
        ->assertOk();
});

test('logout safely handles transient token without crashing', function () {
    $user = User::factory()->create();
    Sanctum::actingAs($user);

    $this->postJson('/api/v1/auth/logout')
        ->assertOk()
        ->assertExactJson(['message' => 'Logged out successfully.']);
});

test('logout-all revokes all tokens belonging to the authenticated user only', function () {
    $user = User::factory()->create();
    $otherUser = User::factory()->create();

    $tokenA = $user->createToken('web')->plainTextToken;
    $tokenB = $user->createToken('mobile')->plainTextToken;
    $otherUserToken = $otherUser->createToken('other-web')->plainTextToken;

    $this->withToken($tokenA)
        ->postJson('/api/v1/auth/logout-all')
        ->assertOk()
        ->assertExactJson(['message' => 'Logged out from all devices successfully.']);

    $this->assertDatabaseCount('personal_access_tokens', 1);

    app('auth')->forgetGuards();

    $this->withToken($tokenA)->getJson('/api/v1/auth/me')->assertUnauthorized();
    $this->withToken($tokenB)->getJson('/api/v1/auth/me')->assertUnauthorized();
    $this->withToken($otherUserToken)->getJson('/api/v1/auth/me')->assertOk();
});

test('me and login return null employeeId when linked employee is soft-deleted', function () {
    $user = User::factory()->create([
        'email' => 'deleted-emp@emptrack.test',
        'password' => Hash::make('SecretPass123!'),
    ]);
    $employee = Employee::factory()->create([
        'user_id' => $user->id,
    ]);
    $employee->delete();

    $loginResponse = $this->postJson('/api/v1/auth/login', [
        'email' => 'deleted-emp@emptrack.test',
        'password' => 'SecretPass123!',
    ]);

    $loginResponse->assertOk()
        ->assertJsonPath('data.user.employeeId', null);

    $token = $loginResponse->json('data.token');

    $this->withToken($token)
        ->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.employeeId', null)
        ->assertJsonPath('meta.idleTimeoutMinutes', 60);
});

test('me returns real employeeId, expiresAt, and idleTimeoutMinutes for linked user', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-19 10:00:00'));

    try {
        $user = User::factory()->create();
        $employee = Employee::factory()->create([
            'user_id' => $user->id,
        ]);

        $expiresAt = now()->addMinutes(1440);
        $token = $user->createToken('auth-token', ['*'], $expiresAt)->plainTextToken;

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('data.employeeId', (string) $employee->id)
            ->assertJsonPath('meta.expiresAt', $expiresAt->toISOString())
            ->assertJsonPath('meta.idleTimeoutMinutes', 60);
    } finally {
        Carbon::setTestNow();
    }
});

test('idle token older than 60 minutes via last_used_at is rejected and deleted', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-19 10:00:00'));

    try {
        $user = User::factory()->create();
        $newAccessToken = $user->createToken('idle-check', ['*'], now()->addMinutes(1440));
        $newAccessToken->accessToken->forceFill([
            'last_used_at' => now()->subMinutes(61),
        ])->save();

        $this->withToken($newAccessToken->plainTextToken)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('error.code', 'UNAUTHENTICATED');

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $newAccessToken->accessToken->id,
        ]);
    } finally {
        Carbon::setTestNow();
    }
});

test('unused token idle beyond 60 minutes via created_at is rejected and deleted', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-19 10:00:00'));

    try {
        $user = User::factory()->create();
        $newAccessToken = $user->createToken('unused-idle', ['*'], now()->addMinutes(1440));
        $newAccessToken->accessToken->forceFill([
            'created_at' => now()->subMinutes(61),
            'last_used_at' => null,
        ])->save();

        $this->withToken($newAccessToken->plainTextToken)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('error.code', 'UNAUTHENTICATED');

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $newAccessToken->accessToken->id,
        ]);
    } finally {
        Carbon::setTestNow();
    }
});

test('active token within idle timeout succeeds and refreshes last_used_at', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-19 10:00:00'));

    try {
        $user = User::factory()->create();
        $newAccessToken = $user->createToken('active-token', ['*'], now()->addMinutes(1440));
        $newAccessToken->accessToken->forceFill([
            'last_used_at' => now()->subMinutes(59),
        ])->save();

        $this->withToken($newAccessToken->plainTextToken)
            ->getJson('/api/v1/auth/me')
            ->assertOk();

        expect($newAccessToken->accessToken->fresh()?->last_used_at?->toISOString())
            ->toBe(now()->toISOString());
    } finally {
        Carbon::setTestNow();
    }
});

test('token exceeding absolute 24 hour cap is rejected even when recently used', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-19 10:00:00'));

    try {
        $user = User::factory()->create();
        $newAccessToken = $user->createToken('expired-absolute', ['*'], now()->addMinutes(1440));
        $newAccessToken->accessToken->forceFill([
            'created_at' => now()->subMinutes(1441),
            'last_used_at' => now()->subMinutes(5),
            'expires_at' => now()->addMinutes(10),
        ])->save();

        $this->withToken($newAccessToken->plainTextToken)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized()
            ->assertJsonPath('error.code', 'UNAUTHENTICATED');
    } finally {
        Carbon::setTestNow();
    }
});

test('deactivated user is rejected with 401 and all tokens are revoked on next request', function () {
    $user = User::factory()->create(['is_active' => true]);
    $tokenA = $user->createToken('session-a')->plainTextToken;
    $user->createToken('session-b');

    $user->forceFill(['is_active' => false])->save();

    $this->withToken($tokenA)
        ->getJson('/api/v1/auth/me')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->assertDatabaseCount('personal_access_tokens', 0);
});

test('sanctum prune-expired command is scheduled daily with 24 hour retention', function () {
    $events = app(Schedule::class)->events();

    $pruneEvent = collect($events)->first(
        fn ($event): bool => str_contains((string) $event->command, 'sanctum:prune-expired --hours=24'),
    );

    expect($pruneEvent)->not->toBeNull()
        ->and($pruneEvent?->expression)->toBe('0 0 * * *');
});
