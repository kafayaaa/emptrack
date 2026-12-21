<?php

use App\Actions\Dashboard\GetDashboardSummaryAction;
use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Contracts\Cache\Lock;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('guests receive 401 and users without dashboard.view receive 403', function () {
    $this->getJson('/api/v1/dashboard/summary')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $userWithoutPermission = User::factory()->create();
    Sanctum::actingAs($userWithoutPermission);

    $this->getJson('/api/v1/dashboard/summary')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $employeeViewer = User::factory()->create();
    $employeeViewer->assignRole(RoleName::Employee->value);
    Sanctum::actingAs($employeeViewer);

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 0)
        ->assertJsonPath('data.assets.total', 0)
        ->assertJsonPath('data.assets.allocationRate', 0)
        ->assertJsonPath('data.assets.totalValue', 0)
        ->assertJsonPath('data.recentAssets', []);
});

test('dashboard summary returns accurate SQL aggregates, distributions, total valuation, and top 5 recent assets', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $ops = Department::factory()->create(['name' => 'Operations', 'code' => 'OPS']);
    $engPos = Position::factory()->create(['department_id' => $eng->id]);
    $opsPos = Position::factory()->create(['department_id' => $ops->id]);
    $engProj = Project::factory()->create(['department_id' => $eng->id]);
    $opsProj = Project::factory()->create(['department_id' => $ops->id]);

    $activeEng1 = Employee::factory()->create([
        'department_id' => $eng->id,
        'position_id' => $engPos->id,
        'project_id' => $engProj->id,
        'status' => EmployeeStatus::Active,
    ]);
    Employee::factory()->create([
        'department_id' => $eng->id,
        'position_id' => $engPos->id,
        'project_id' => $engProj->id,
        'status' => EmployeeStatus::OnLeave,
    ]);
    Employee::factory()->create([
        'department_id' => $eng->id,
        'position_id' => $engPos->id,
        'project_id' => $engProj->id,
        'status' => EmployeeStatus::Inactive,
    ]);
    Employee::factory()->create([
        'department_id' => $ops->id,
        'position_id' => $opsPos->id,
        'project_id' => $opsProj->id,
        'status' => EmployeeStatus::Active,
    ]);
    $deletedEmp = Employee::factory()->create([
        'department_id' => $ops->id,
        'position_id' => $opsPos->id,
        'project_id' => $opsProj->id,
        'status' => EmployeeStatus::Active,
    ]);
    $deletedEmp->delete();

    // 6 non-deleted assets + 1 soft-deleted asset.
    Asset::factory()->assignedTo($activeEng1)->create([
        'asset_tag' => 'AST-00001',
        'category' => AssetCategory::Laptop,
        'purchase_cost' => 30000000,
    ]);
    Asset::factory()->assignedTo($activeEng1)->create([
        'asset_tag' => 'AST-00002',
        'category' => AssetCategory::Laptop,
        'purchase_cost' => 25000000,
    ]);
    Asset::factory()->create([
        'asset_tag' => 'AST-00003',
        'category' => AssetCategory::Monitor,
        'status' => AssetStatus::Available,
        'purchase_cost' => 5000000,
    ]);
    Asset::factory()->create([
        'asset_tag' => 'AST-00004',
        'category' => AssetCategory::Monitor,
        'status' => AssetStatus::Maintenance,
        'purchase_cost' => 4000000,
    ]);
    Asset::factory()->create([
        'asset_tag' => 'AST-00005',
        'category' => AssetCategory::Peripheral,
        'status' => AssetStatus::Retired,
        'purchase_cost' => 1000000,
    ]);
    Asset::factory()->create([
        'asset_tag' => 'AST-00006',
        'name' => 'Newest Asset',
        'category' => AssetCategory::MobileDevice,
        'status' => AssetStatus::Available,
        'purchase_cost' => 15000000,
    ]);
    $deletedAsset = Asset::factory()->create([
        'asset_tag' => 'AST-99999',
        'category' => AssetCategory::Laptop,
        'status' => AssetStatus::Available,
        'purchase_cost' => 99999999,
    ]);
    $deletedAsset->delete();

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::Manager->value);
    Sanctum::actingAs($viewer);

    $response = $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonStructure([
            'data' => [
                'employees' => [
                    'total',
                    'active',
                    'onLeave',
                    'inactive',
                    'departments' => [
                        ['department', 'count', 'percentage'],
                    ],
                ],
                'assets' => [
                    'total',
                    'assigned',
                    'available',
                    'maintenance',
                    'retired',
                    'allocationRate',
                    'totalValue',
                    'categories' => [
                        ['category', 'count', 'percentage'],
                    ],
                ],
                'recentAssets' => [
                    ['id', 'assetTag', 'name', 'category', 'status', 'purchaseDate', 'purchaseCost'],
                ],
            ],
        ]);

    $response->assertJsonPath('data.employees.total', 4)
        ->assertJsonPath('data.employees.active', 2)
        ->assertJsonPath('data.employees.onLeave', 1)
        ->assertJsonPath('data.employees.inactive', 1)
        ->assertJsonPath('data.employees.departments.0.department', 'Engineering')
        ->assertJsonPath('data.employees.departments.0.count', 3)
        ->assertJsonPath('data.employees.departments.0.percentage', 75)
        ->assertJsonPath('data.employees.departments.1.department', 'Operations')
        ->assertJsonPath('data.employees.departments.1.count', 1)
        ->assertJsonPath('data.employees.departments.1.percentage', 25)
        ->assertJsonPath('data.assets.total', 6)
        ->assertJsonPath('data.assets.assigned', 2)
        ->assertJsonPath('data.assets.available', 2)
        ->assertJsonPath('data.assets.maintenance', 1)
        ->assertJsonPath('data.assets.retired', 1)
        ->assertJsonPath('data.assets.allocationRate', 33.3)
        ->assertJsonPath('data.assets.totalValue', 80000000);

    expect($response->json('data.assets.categories'))->toHaveCount(count(AssetCategory::cases()))
        ->and($response->json('data.recentAssets'))->toHaveCount(5)
        ->and($response->json('data.recentAssets.0.assetTag'))->toBe('AST-00006')
        ->and($response->json('data.recentAssets.0.name'))->toBe('Newest Asset');
});

test('dashboard summary serves cached payload without database queries and refreshes immediately upon mutations', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create(['department_id' => $department->id]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    $employee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create([
        'asset_tag' => 'AST-70001',
        'category' => AssetCategory::Laptop,
        'status' => AssetStatus::Available,
        'purchase_cost' => 20000000,
    ]);

    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    // First call populates cache.
    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 1)
        ->assertJsonPath('data.assets.total', 1)
        ->assertJsonPath('data.assets.assigned', 0);

    expect(Cache::has(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY))->toBeTrue();

    // Second call must hit cache without running employee/asset SQL queries.
    DB::flushQueryLog();
    DB::enableQueryLog();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.assigned', 0);

    $queries = DB::getQueryLog();
    DB::disableQueryLog();

    $modelQueries = array_filter(
        $queries,
        static fn (array $q): bool => str_contains($q['query'], 'employees') || str_contains($q['query'], 'assets'),
    );
    expect($modelQueries)->toBeEmpty();

    // Assigning asset dispatches AssetMutated -> clears cache -> next summary reflects immediately.
    $this->postJson("/api/v1/assets/{$asset->id}/assign", ['employeeId' => $employee->id])
        ->assertOk();

    expect(Cache::has(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.assigned', 1)
        ->assertJsonPath('data.assets.available', 0)
        ->assertJsonPath('data.assets.allocationRate', 100);

    // Creating an employee dispatches EmployeeMutated -> clears cache -> next summary reflects immediately.
    $this->postJson('/api/v1/employees', [
        'employeeNumber' => 'EMP-70002',
        'fullName' => 'Siti Aminah',
        'email' => 'siti.aminah@emptrack.test',
        'phone' => '+6281234567890',
        'departmentId' => $department->id,
        'positionId' => $position->id,
        'projectId' => $project->id,
        'status' => EmployeeStatus::Active->value,
        'hireDate' => '2026-03-01',
    ])->assertCreated();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 2)
        ->assertJsonPath('data.employees.active', 2);
});

test('dashboard summary uses Cache::lock() for stampede protection on cache miss', function () {
    $cacheKey = InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY;
    $lockKey = "{$cacheKey}:lock";
    $originalCache = Cache::getFacadeRoot();

    try {
        $lock = Mockery::mock(Lock::class);
        $lock->shouldReceive('block')
            ->once()
            ->with(GetDashboardSummaryAction::CACHE_LOCK_WAIT_SECONDS, Mockery::type('callable'))
            ->andReturnUsing(static fn (int $seconds, callable $callback): mixed => $callback());

        Cache::shouldReceive('get')->twice()->with($cacheKey)->andReturn(null);
        Cache::shouldReceive('lock')->once()->with($lockKey, GetDashboardSummaryAction::CACHE_LOCK_SECONDS)->andReturn($lock);
        Cache::shouldReceive('put')->once()->with($cacheKey, Mockery::type('array'), GetDashboardSummaryAction::CACHE_TTL_SECONDS);

        $summary = app(GetDashboardSummaryAction::class)->execute();
        expect($summary)->toHaveKeys(['employees', 'assets', 'recentAssets']);
    } finally {
        Cache::swap($originalCache);
    }
});

test('dashboard summary falls back safely without overwriting cache on LockTimeoutException', function () {
    $cacheKey = InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY;
    $lockKey = "{$cacheKey}:lock";
    $originalCache = Cache::getFacadeRoot();

    try {
        $timeoutLock = Mockery::mock(Lock::class);
        $timeoutLock->shouldReceive('block')
            ->once()
            ->with(GetDashboardSummaryAction::CACHE_LOCK_WAIT_SECONDS, Mockery::type('callable'))
            ->andThrow(new LockTimeoutException('Timed out waiting for lock'));

        Cache::shouldReceive('get')->twice()->with($cacheKey)->andReturn(null);
        Cache::shouldReceive('lock')->once()->with($lockKey, GetDashboardSummaryAction::CACHE_LOCK_SECONDS)->andReturn($timeoutLock);
        Cache::shouldReceive('put')->never();

        $fallbackSummary = app(GetDashboardSummaryAction::class)->execute();
        expect($fallbackSummary)->toHaveKeys(['employees', 'assets', 'recentAssets']);
    } finally {
        Cache::swap($originalCache);
    }
});
