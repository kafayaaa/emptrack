<?php

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Events\AssetMutated;
use App\Events\EmployeeMutated;
use App\Listeners\InvalidateDashboardCacheOnAssetMutation;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('event listeners subscribe to EmployeeMutated and AssetMutated and flush only targeted dashboard cache key', function () {
    expect(Event::hasListeners(EmployeeMutated::class))->toBeTrue()
        ->and(Event::hasListeners(AssetMutated::class))->toBeTrue();

    $cacheKey = InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY;

    Cache::put($cacheKey, ['stale' => true], 300);
    Cache::put('unrelated:cache:key', 'keep-me', 300);

    (new InvalidateDashboardCacheOnEmployeeMutation())->handle(new EmployeeMutated(null, 'created'));

    expect(Cache::has($cacheKey))->toBeFalse()
        ->and(Cache::get('unrelated:cache:key'))->toBe('keep-me');

    Cache::put($cacheKey, ['stale' => true], 300);

    (new InvalidateDashboardCacheOnAssetMutation())->handle(new AssetMutated(null, 'updated'));

    expect(Cache::has($cacheKey))->toBeFalse()
        ->and(Cache::get('unrelated:cache:key'))->toBe('keep-me');
});

test('dashboard KPIs reflect employee create, update, delete, and bulk-delete mutations immediately without TTL wait', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $fin = Department::factory()->create(['name' => 'Finance', 'code' => 'FIN']);
    $engPosition = Position::factory()->create(['department_id' => $eng->id]);
    $finPosition = Position::factory()->create(['department_id' => $fin->id]);
    $engProject = Project::factory()->create(['department_id' => $eng->id]);
    $finProject = Project::factory()->create(['department_id' => $fin->id]);

    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    $cacheKey = InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY;

    // Warm dashboard summary cache with baseline (0 employees).
    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 0);

    expect(Cache::has($cacheKey))->toBeTrue();

    // 1. Create employee -> cache invalidated immediately -> summary reflects new active employee.
    $createFirst = $this->postJson('/api/v1/employees', [
        'employeeNumber' => 'EMP-80001',
        'fullName' => 'Nadia Putri',
        'email' => 'nadia.putri@emptrack.test',
        'phone' => '+6281111111111',
        'departmentId' => $eng->id,
        'positionId' => $engPosition->id,
        'projectId' => $engProject->id,
        'status' => EmployeeStatus::Active->value,
        'hireDate' => '2026-01-15',
    ])->assertCreated();

    $firstEmployeeId = $createFirst->json('data.id');
    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 1)
        ->assertJsonPath('data.employees.active', 1)
        ->assertJsonPath('data.employees.onLeave', 0)
        ->assertJsonPath('data.employees.departments.0.department', 'Engineering')
        ->assertJsonPath('data.employees.departments.0.count', 1);

    expect(Cache::has($cacheKey))->toBeTrue();

    // 2. Update employee (status -> on_leave, department -> Finance) -> summary reflects immediately.
    $this->patchJson("/api/v1/employees/{$firstEmployeeId}", [
        'departmentId' => $fin->id,
        'positionId' => $finPosition->id,
        'projectId' => $finProject->id,
        'status' => EmployeeStatus::OnLeave->value,
    ])->assertOk();

    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 1)
        ->assertJsonPath('data.employees.active', 0)
        ->assertJsonPath('data.employees.onLeave', 1)
        ->assertJsonPath('data.employees.departments.0.department', 'Finance')
        ->assertJsonPath('data.employees.departments.0.count', 1);

    // 3. Single delete employee -> summary drops back to 0 immediately.
    $this->deleteJson("/api/v1/employees/{$firstEmployeeId}")->assertOk();
    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 0)
        ->assertJsonPath('data.employees.onLeave', 0);

    // 4. Bulk delete employees -> warm cache with 2 employees, then bulk-delete clears immediately.
    $extraEmployees = Employee::factory()->count(2)->create([
        'department_id' => $eng->id,
        'position_id' => $engPosition->id,
        'project_id' => $engProject->id,
        'status' => EmployeeStatus::Active,
    ]);

    Cache::forget($cacheKey);
    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 2);

    $this->postJson('/api/v1/employees/bulk-delete', [
        'ids' => $extraEmployees->pluck('id')->all(),
    ])->assertOk();

    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 0);
});

test('dashboard KPIs reflect asset create, update, assign, return, and delete mutations immediately without TTL wait', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create(['department_id' => $department->id]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    $employee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);

    $admin = User::factory()->create();
    $admin->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($admin);

    $cacheKey = InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY;

    // Warm dashboard summary cache with baseline (0 assets).
    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.total', 0);

    expect(Cache::has($cacheKey))->toBeTrue();

    // 1. Create asset -> cache invalidated -> KPIs update immediately.
    $createAsset = $this->postJson('/api/v1/assets', [
        'name' => 'MacBook Pro 14"',
        'category' => AssetCategory::Laptop->value,
        'model' => 'Apple M3 Pro',
        'serialNumber' => 'LAP-CACHE-001',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-02-01',
        'purchaseCost' => 30000000,
    ])->assertCreated();

    $assetId = $createAsset->json('data.id');
    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.total', 1)
        ->assertJsonPath('data.assets.available', 1)
        ->assertJsonPath('data.assets.totalValue', 30000000)
        ->assertJsonPath('data.recentAssets.0.id', (string) $assetId);

    // 2. Update asset (purchaseCost & status -> maintenance -> back to available) -> updates immediately.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'status' => AssetStatus::Maintenance->value,
        'purchaseCost' => 35000000,
    ])->assertOk();

    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.available', 0)
        ->assertJsonPath('data.assets.maintenance', 1)
        ->assertJsonPath('data.assets.totalValue', 35000000);

    // Restore to available for assign/return workflow check.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'status' => AssetStatus::Available->value,
    ])->assertOk();
    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.available', 1);

    // 3. Assign asset -> allocationRate jumps to 100 immediately.
    $this->postJson("/api/v1/assets/{$assetId}/assign", [
        'employeeId' => $employee->id,
    ])->assertOk();

    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.assigned', 1)
        ->assertJsonPath('data.assets.available', 0)
        ->assertJsonPath('data.assets.allocationRate', 100);

    // 4. Return asset -> allocationRate drops back to 0 immediately.
    $this->postJson("/api/v1/assets/{$assetId}/return")->assertOk();
    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.assigned', 0)
        ->assertJsonPath('data.assets.available', 1)
        ->assertJsonPath('data.assets.allocationRate', 0);

    // 5. Delete asset -> asset metrics reset to 0 immediately.
    $this->deleteJson("/api/v1/assets/{$assetId}")->assertOk();
    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.assets.total', 0)
        ->assertJsonPath('data.assets.totalValue', 0)
        ->assertJsonPath('data.recentAssets', []);
});
