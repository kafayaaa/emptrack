<?php

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\RoleName;
use App\Events\AssetMutated;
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

test('guests receive 401 and users without assets.view receive 403', function () {
    $this->getJson('/api/v1/assets')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $userWithoutPermission = User::factory()->create();
    Sanctum::actingAs($userWithoutPermission);

    $this->getJson('/api/v1/assets')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
});

test('asset listing satisfies frontend Zod contract including assignedTo summary and pagination meta', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create(['department_id' => $department->id]);
    $project = Project::factory()->create(['department_id' => $department->id]);
    $employee = Employee::factory()->create([
        'employee_number' => 'EMP-00011',
        'full_name' => 'Rina Sari',
        'email' => 'rina@emptrack.test',
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
    ]);

    Asset::factory()->assignedTo($employee, '2026-03-10')->create([
        'asset_tag' => 'AST-00001',
        'name' => 'MacBook Pro 14"',
        'category' => AssetCategory::Laptop,
        'model' => 'Apple M3 Pro',
        'serial_number' => 'LAP-AAA11111',
        'purchase_date' => '2026-01-05',
        'purchase_cost' => 30000000,
    ]);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($viewer);

    $this->getJson('/api/v1/assets?page=1&pageSize=20')
        ->assertOk()
        ->assertJsonStructure([
            'data' => [
                '*' => [
                    'id',
                    'assetTag',
                    'name',
                    'category',
                    'model',
                    'serialNumber',
                    'status',
                    'purchaseDate',
                    'purchaseCost',
                    'assignedToId',
                    'assignedAt',
                    'assignedTo' => ['id', 'employeeNumber', 'fullName', 'department', 'email'],
                    'notes',
                    'createdAt',
                    'updatedAt',
                ],
            ],
            'meta' => ['page', 'pageSize', 'total', 'totalPages'],
        ])
        ->assertJsonPath('data.0.assetTag', 'AST-00001')
        ->assertJsonPath('data.0.assignedTo.fullName', 'Rina Sari')
        ->assertJsonPath('data.0.assignedTo.department', 'Engineering')
        ->assertJsonPath('meta.total', 1);
});

test('assets endpoint supports whitelisted filters and sorts and rejects disallowed ones', function () {
    $employee = Employee::factory()->create();

    Asset::factory()->assignedTo($employee)->create([
        'asset_tag' => 'AST-00020',
        'name' => 'Dell UltraSharp 27"',
        'category' => AssetCategory::Monitor,
        'purchase_date' => '2025-05-01',
        'purchase_cost' => 8000000,
    ]);

    Asset::factory()->create([
        'asset_tag' => 'AST-00010',
        'name' => 'ThinkPad X1 Carbon',
        'category' => AssetCategory::Laptop,
        'model' => 'Gen 11 Core i7',
        'serial_number' => 'SN-X1C-9988',
        'status' => AssetStatus::Available,
        'purchase_date' => '2026-02-01',
        'purchase_cost' => 25000000,
    ]);

    Asset::factory()->create([
        'asset_tag' => 'AST-00030',
        'name' => 'BenQ PD2705U',
        'category' => AssetCategory::Monitor,
        'model' => 'PD2705U-4K',
        'serial_number' => 'SN-BENQ-7766',
        'status' => AssetStatus::Maintenance,
        'purchase_date' => '2025-11-01',
        'purchase_cost' => 9000000,
    ]);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($viewer);

    $this->getJson('/api/v1/assets?filter[category]=Laptop&filter[status]=available&filter[search]=ThinkPad')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.assetTag', 'AST-00010');

    // Search matches model and serial_number as well as name and asset_tag.
    $this->getJson('/api/v1/assets?filter[search]=Gen 11')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.assetTag', 'AST-00010');

    $this->getJson('/api/v1/assets?filter[search]=SN-BENQ-7766')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.assetTag', 'AST-00030');

    // filter[isAssigned]=true returns only assigned assets; false returns available, maintenance, and retired unassigned assets.
    $this->getJson('/api/v1/assets?filter[isAssigned]=true')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.assetTag', 'AST-00020');

    $this->getJson('/api/v1/assets?filter[isAssigned]=false&sort=assetTag')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.assetTag', 'AST-00010')
        ->assertJsonPath('data.1.assetTag', 'AST-00030');

    $this->getJson('/api/v1/assets?filter[isAssigned]=false&filter[status]=maintenance')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.assetTag', 'AST-00030');

    $this->getJson("/api/v1/assets?filter[assignedToId]={$employee->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.assetTag', 'AST-00020');

    $this->getJson('/api/v1/assets?sort=-purchaseCost')
        ->assertOk()
        ->assertJsonPath('data.0.purchaseCost', 25000000)
        ->assertJsonPath('data.1.purchaseCost', 9000000)
        ->assertJsonPath('data.2.purchaseCost', 8000000);

    $this->getJson('/api/v1/assets?sort=-purchaseDate')
        ->assertOk()
        ->assertJsonPath('data.0.assetTag', 'AST-00010');

    $this->getJson('/api/v1/assets?filter[unknown]=x')
        ->assertBadRequest()
        ->assertJsonPath('error.code', 'BAD_REQUEST');

    $this->getJson('/api/v1/assets?sort=unknown')
        ->assertBadRequest()
        ->assertJsonPath('error.code', 'BAD_REQUEST');
});

test('non-inventory non-super-admin roles receive 403 on asset write endpoints', function (string $roleName) {
    $asset = Asset::factory()->create();

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $this->postJson('/api/v1/assets', [
        'name' => 'MacBook Air M2',
        'category' => AssetCategory::Laptop->value,
        'model' => 'Apple M2',
        'serialNumber' => 'SN-UNAUTH-01',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-01-10',
        'purchaseCost' => 18000000,
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->patchJson("/api/v1/assets/{$asset->id}", ['name' => 'Updated'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->deleteJson("/api/v1/assets/{$asset->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
})->with([
    RoleName::Employee->value,
    RoleName::Manager->value,
    RoleName::HrStaff->value,
]);

test('inventory staff and super admin can perform full crud on assets, update non-assigned status, and invalidate cache', function (string $roleName) {
    Event::fake([AssetMutated::class]);

    $employee = Employee::factory()->create();

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $createResponse = $this->postJson('/api/v1/assets', [
        'assetTag' => '',
        'name' => '  MacBook Pro 16" ',
        'category' => AssetCategory::Laptop->value,
        'model' => 'Apple M3 Max',
        'serialNumber' => 'LAP-M3MAX-001',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-01-20',
        'purchaseCost' => 42000000,
        'notes' => 'Ready for engineering lead',
    ]);

    $createResponse->assertCreated()
        ->assertJsonPath('data.assetTag', 'AST-00001')
        ->assertJsonPath('data.name', 'MacBook Pro 16"')
        ->assertJsonPath('data.status', 'available')
        ->assertJsonPath('data.assignedToId', null);

    $assetId = $createResponse->json('data.id');

    $this->getJson("/api/v1/assets/{$assetId}")
        ->assertOk()
        ->assertJsonPath('data.serialNumber', 'LAP-M3MAX-001');

    // Assigning must go through /assign, and metadata updates keep assignment intact.
    $this->postJson("/api/v1/assets/{$assetId}/assign", [
        'employeeId' => $employee->id,
        'notes' => 'Assigned for engineering lead',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', 'assigned')
        ->assertJsonPath('data.assignedToId', (string) $employee->id);

    $this->patchJson("/api/v1/assets/{$assetId}", [
        'notes' => 'Updated note while assigned',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', 'assigned')
        ->assertJsonPath('data.assignedToId', (string) $employee->id)
        ->assertJsonPath('data.notes', 'Updated note while assigned');

    // Direct bypass to maintenance while assigned is rejected with 422.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'status' => AssetStatus::Maintenance->value,
        'notes' => 'Keyboard repair',
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['status']]]);

    // Returning through /return allows moving to maintenance and deleting afterwards.
    $this->postJson("/api/v1/assets/{$assetId}/return")
        ->assertOk()
        ->assertJsonPath('data.status', 'available')
        ->assertJsonPath('data.assignedToId', null);

    $this->patchJson("/api/v1/assets/{$assetId}", [
        'status' => AssetStatus::Maintenance->value,
        'notes' => 'Keyboard repair',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', 'maintenance')
        ->assertJsonPath('data.assignedToId', null)
        ->assertJsonPath('data.assignedAt', null)
        ->assertJsonPath('data.assignedTo', null);

    $this->deleteJson("/api/v1/assets/{$assetId}")
        ->assertOk()
        ->assertExactJson([
            'success' => true,
            'message' => 'Asset deleted successfully.',
        ]);

    expect(Asset::query()->find($assetId))->toBeNull();

    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'created');
    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'assigned');
    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'updated');
    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'returned');
    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'deleted');
})->with([
    RoleName::InventoryStaff->value,
    RoleName::SuperAdmin->value,
]);

test('asset mutation clears dashboard summary cache and validation rejects direct assigned status on create', function () {
    Cache::put(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY, ['totalAssets' => 0], 600);

    $inventory = User::factory()->create();
    $inventory->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventory);

    $this->postJson('/api/v1/assets', [
        'name' => 'Direct Assigned Asset',
        'category' => AssetCategory::Laptop->value,
        'model' => 'ThinkPad',
        'serialNumber' => 'SN-FAIL-01',
        'status' => AssetStatus::Assigned->value,
        'purchaseDate' => '2026-01-10',
        'purchaseCost' => 20000000,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['status']]]);

    $this->postJson('/api/v1/assets', [
        'name' => 'Valid Available Asset',
        'category' => AssetCategory::Laptop->value,
        'model' => 'ThinkPad',
        'serialNumber' => 'SN-PASS-01',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-01-10',
        'purchaseCost' => 20000000,
    ])->assertCreated();

    expect(Cache::has(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY))->toBeFalse();
});
