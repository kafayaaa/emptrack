<?php

use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\Employee;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Database\Seeders\E2ESeeder;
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

test('user seeder creates all default role accounts outside production and links demo employee profiles', function () {
    $this->seed(DatabaseSeeder::class);

    foreach (UserSeeder::accounts() as $account) {
        expect(User::query()->where('email', $account['email'])->exists())->toBeTrue();
    }

    expect(User::query()->where('email', 'test@example.com')->exists())->toBeTrue();

    $managerUser = User::query()->where('email', 'manager@emptrack.test')->firstOrFail();
    $employeeUser = User::query()->where('email', 'employee@emptrack.test')->firstOrFail();

    $managerEmployee = Employee::query()->with('position')->where('user_id', $managerUser->id)->first();
    $employeeRecord = Employee::query()->where('user_id', $employeeUser->id)->first();

    expect($managerEmployee)->not->toBeNull()
        ->and($managerEmployee?->status)->toBe(EmployeeStatus::Active)
        ->and($managerEmployee?->is_manager)->toBeTrue()
        ->and($managerEmployee?->position->level)->toBeGreaterThanOrEqual(3)
        ->and($employeeRecord)->not->toBeNull()
        ->and($employeeRecord?->status)->toBe(EmployeeStatus::Active)
        ->and($employeeRecord?->is_manager)->toBeFalse()
        ->and($employeeRecord?->manager_id)->toBe($managerEmployee?->id)
        ->and($employeeRecord?->email)->toBe('employee@emptrack.test');

    // Re-running linking helper stays idempotent.
    UserSeeder::linkDemoAccountsToEmployees();

    expect(Employee::query()->where('user_id', $managerUser->id)->count())->toBe(1)
        ->and(Employee::query()->where('user_id', $employeeUser->id)->count())->toBe(1);
});

test('e2e seeder skips execution in production and seeds idempotent smoke fixtures outside production', function () {
    $originalEnv = app()->environment();
    app()->detectEnvironment(fn (): string => 'production');

    try {
        $this->artisan('db:seed', ['--class' => E2ESeeder::class, '--force' => true])
            ->assertSuccessful();

        expect(User::query()->count())->toBe(0)
            ->and(Employee::query()->count())->toBe(0);
    } finally {
        app()->detectEnvironment(fn (): string => (string) $originalEnv);
    }

    $this->seed(E2ESeeder::class);
    $this->seed(E2ESeeder::class);

    expect(User::query()->count())->toBe(count(UserSeeder::accounts()))
        ->and(Employee::query()->count())->toBe(3)
        ->and(Asset::query()->count())->toBe(3)
        ->and(AssetAssignment::query()->count())->toBe(1);
});
