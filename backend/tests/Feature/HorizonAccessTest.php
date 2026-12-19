<?php

use App\Enums\RoleName;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Gate;

test('denies guest access to horizon dashboard in non-local environments', function () {
    $this->get('/horizon')->assertForbidden();
});

test('denies regular authenticated user access to horizon dashboard in non-local environments', function () {
    $user = User::factory()->create();

    $this->actingAs($user)
        ->get('/horizon')
        ->assertForbidden();
});

test('denies authenticated user without super admin role access to horizon dashboard', function () {
    $this->seed(RoleAndPermissionSeeder::class);

    $hrStaff = User::factory()->create();
    $hrStaff->assignRole(RoleName::HrStaff->value);

    $this->actingAs($hrStaff)
        ->get('/horizon')
        ->assertForbidden();
});

test('denies inactive super admin user access to horizon dashboard in non-local environments', function () {
    $this->seed(RoleAndPermissionSeeder::class);

    $inactiveAdmin = User::factory()->inactive()->create();
    $inactiveAdmin->assignRole(RoleName::SuperAdmin->value);

    expect(Gate::forUser($inactiveAdmin)->allows('viewHorizon'))->toBeFalse();

    $this->actingAs($inactiveAdmin)
        ->get('/horizon')
        ->assertForbidden();
});

test('allows super admin user access to horizon dashboard in non-local environments', function () {
    $this->seed(RoleAndPermissionSeeder::class);

    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);

    expect(Gate::forUser($superAdmin)->allows('viewHorizon'))->toBeTrue();

    $this->actingAs($superAdmin)
        ->get('/horizon')
        ->assertOk()
        ->assertSee('Horizon');
});

test('allows access to horizon dashboard in local environment', function () {
    app()->detectEnvironment(fn (): string => 'local');

    $this->get('/horizon')
        ->assertOk()
        ->assertSee('Horizon');
});

test('configures phpredis and redis connections for cache, queue, and horizon', function () {
    expect(config('database.redis.client'))->toBe('phpredis')
        ->and(config('cache.stores.redis.driver'))->toBe('redis')
        ->and(config('queue.connections.redis.driver'))->toBe('redis')
        ->and(config('horizon.use'))->toBe('default')
        ->and(config('horizon.defaults.supervisor-1.connection'))->toBe('redis');
});
