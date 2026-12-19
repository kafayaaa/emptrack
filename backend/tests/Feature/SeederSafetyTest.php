<?php

use App\Enums\RoleName;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\UserSeeder;
use Illuminate\Support\Facades\Cache;
use Spatie\Permission\Models\Role;

beforeEach(function (): void {
    Cache::flush();
});

afterEach(function (): void {
    Cache::flush();
});

test('user seeder skips creating demo accounts in production environment', function () {
    $originalEnv = app()->environment();
    app()->detectEnvironment(fn (): string => 'production');

    try {
        $this->artisan('db:seed', ['--class' => UserSeeder::class, '--force' => true])
            ->assertSuccessful();

        expect(User::query()->count())->toBe(0);
    } finally {
        app()->detectEnvironment(fn (): string => (string) $originalEnv);
    }
});

test('database seeder skips demo users and test user in production while still seeding roles', function () {
    $originalEnv = app()->environment();
    app()->detectEnvironment(fn (): string => 'production');

    try {
        $this->artisan('db:seed', ['--class' => DatabaseSeeder::class, '--force' => true])
            ->assertSuccessful();

        expect(Role::query()->pluck('name')->all())
            ->toEqualCanonicalizing(RoleName::values())
            ->and(User::query()->where('email', 'test@example.com')->exists())->toBeFalse();

        foreach (UserSeeder::accounts() as $account) {
            expect(User::query()->where('email', $account['email'])->exists())->toBeFalse();
        }
    } finally {
        app()->detectEnvironment(fn (): string => (string) $originalEnv);
    }
});

test('user seeder creates all default role accounts outside production', function () {
    $this->seed(DatabaseSeeder::class);

    foreach (UserSeeder::accounts() as $account) {
        expect(User::query()->where('email', $account['email'])->exists())->toBeTrue();
    }

    expect(User::query()->where('email', 'test@example.com')->exists())->toBeTrue();
});
