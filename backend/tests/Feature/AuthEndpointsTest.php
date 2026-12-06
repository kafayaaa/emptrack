<?php

use App\Enums\RoleName;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('valid login issues sanctum bearer token and returns camelCase user payload', function () {
    $user = User::factory()->create([
        'email' => 'hr@emptrack.test',
        'password' => Hash::make('SecretPass123!'),
    ]);
    $user->assignRole(RoleName::HrStaff->value);

    $response = $this->postJson('/api/v1/auth/login', [
        'email' => '  HR@EmpTrack.Test ',
        'password' => 'SecretPass123!',
    ]);

    $response->assertOk()
        ->assertJsonStructure([
            'data' => [
                'token',
                'tokenType',
                'user' => [
                    'id',
                    'name',
                    'email',
                    'isActive',
                    'roles',
                    'permissions',
                    'createdAt',
                    'updatedAt',
                ],
            ],
        ])
        ->assertJsonPath('data.tokenType', 'Bearer')
        ->assertJsonPath('data.user.email', 'hr@emptrack.test')
        ->assertJsonPath('data.user.isActive', true)
        ->assertJsonPath('data.user.roles', [RoleName::HrStaff->value]);

    expect($response->json('data.user.permissions'))
        ->toContain('employees.view', 'employees.create');

    $this->assertDatabaseCount('personal_access_tokens', 1);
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

test('login enforces brute-force rate limit of 5 requests per minute', function () {
    User::factory()->create([
        'email' => 'locked@emptrack.test',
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
        ->assertJsonPath('data.id', $user->id)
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
