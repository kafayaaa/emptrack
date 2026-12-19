<?php

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Events\AssetMutated;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\Asset;
use App\Models\AssetAssignment;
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

test('guests receive 401 and unauthorized roles receive 403 on asset workflow endpoints', function () {
    $asset = Asset::factory()->create();
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id]);
    $project = Project::factory()->create(['department_id' => $department->id]);
    $employee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);

    $this->postJson("/api/v1/assets/{$asset->id}/assign", ['employeeId' => $employee->id])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->postJson("/api/v1/assets/{$asset->id}/return")
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->getJson("/api/v1/assets/{$asset->id}/history")
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $userWithoutRole = User::factory()->create();
    Sanctum::actingAs($userWithoutRole);

    $this->getJson("/api/v1/assets/{$asset->id}/history")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $hrStaff = User::factory()->create();
    $hrStaff->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hrStaff);

    $this->postJson("/api/v1/assets/{$asset->id}/assign", ['employeeId' => $employee->id])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->postJson("/api/v1/assets/{$asset->id}/return")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->getJson("/api/v1/assets/{$asset->id}/history")
        ->assertOk()
        ->assertJsonPath('meta.total', 0);
});

test('inventory staff can assign an available asset to an active employee and dispatches AssetMutated', function () {
    Event::fake([AssetMutated::class]);

    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create([
        'department_id' => $department->id,
        'title' => 'Senior Backend Engineer',
    ]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    $employee = Employee::factory()->create([
        'employee_number' => 'EMP-01001',
        'full_name' => 'Dewi Kartika',
        'email' => 'dewi@emptrack.test',
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create([
        'asset_tag' => 'AST-90001',
        'name' => 'ThinkPad X1 Carbon',
        'category' => AssetCategory::Laptop,
        'model' => 'Gen 12',
        'serial_number' => 'LAP-SN90001',
    ]);

    $inventoryStaff = User::factory()->create([
        'name' => 'Budi Santoso',
        'email' => 'budi.inventory@emptrack.test',
    ]);
    $inventoryStaff->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventoryStaff);

    $this->postJson("/api/v1/assets/{$asset->id}/assign", [
        'employeeId' => $employee->id,
        'notes' => '  Issued for Q1 onboarding  ',
    ])
        ->assertOk()
        ->assertJsonPath('data.id', (string) $asset->id)
        ->assertJsonPath('data.status', 'assigned')
        ->assertJsonPath('data.assignedToId', (string) $employee->id)
        ->assertJsonPath('data.assignedTo.fullName', 'Dewi Kartika')
        ->assertJsonPath('data.assignedTo.department', 'Engineering');

    $asset->refresh();
    expect($asset->status)->toBe(AssetStatus::Assigned)
        ->and($asset->assigned_to_id)->toBe($employee->id)
        ->and($asset->assigned_at)->not->toBeNull();

    $assignment = AssetAssignment::query()->where('asset_id', $asset->id)->first();
    expect($assignment)->not->toBeNull()
        ->and($assignment->returned_at)->toBeNull()
        ->and($assignment->notes)->toBe('Issued for Q1 onboarding')
        ->and($assignment->employee_snapshot)->toMatchArray([
            'id' => (string) $employee->id,
            'employeeNumber' => 'EMP-01001',
            'fullName' => 'Dewi Kartika',
            'department' => 'Engineering',
            'position' => 'Senior Backend Engineer',
            'email' => 'dewi@emptrack.test',
        ])
        ->and($assignment->asset_snapshot)->toMatchArray([
            'id' => (string) $asset->id,
            'assetTag' => 'AST-90001',
            'name' => 'ThinkPad X1 Carbon',
            'category' => 'Laptop',
            'model' => 'Gen 12',
            'serialNumber' => 'LAP-SN90001',
        ])
        ->and($assignment->assigned_by_snapshot)->toMatchArray([
            'id' => (string) $inventoryStaff->id,
            'name' => 'Budi Santoso',
            'email' => 'budi.inventory@emptrack.test',
        ]);

    Event::assertDispatched(AssetMutated::class, function (AssetMutated $event) use ($asset): bool {
        return $event->action === 'assigned' && $event->asset?->id === $asset->id;
    });
});

test('assign rejects unavailable assets and non-active or deleted employees', function () {
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    $activeEmployee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);
    $onLeaveEmployee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::OnLeave,
    ]);
    $inactiveEmployee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Inactive,
    ]);
    $deletedEmployee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);
    $deletedEmployee->delete();

    $maintenanceAsset = Asset::factory()->create(['status' => AssetStatus::Maintenance]);
    $assignedAsset = Asset::factory()->assignedTo($activeEmployee)->create();
    $availableAsset = Asset::factory()->create();

    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    $this->postJson("/api/v1/assets/{$maintenanceAsset->id}/assign", ['employeeId' => $activeEmployee->id])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['status']]]);

    $this->postJson("/api/v1/assets/{$assignedAsset->id}/assign", ['employeeId' => $activeEmployee->id])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['status']]]);

    $this->postJson("/api/v1/assets/{$availableAsset->id}/assign", ['employeeId' => $onLeaveEmployee->id])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['employeeId']]]);

    $this->postJson("/api/v1/assets/{$availableAsset->id}/assign", ['employeeId' => $inactiveEmployee->id])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['employeeId']]]);

    $this->postJson("/api/v1/assets/{$availableAsset->id}/assign", ['employeeId' => $deletedEmployee->id])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['employeeId']]]);

    expect(AssetAssignment::query()->count())->toBe(0);
});

test('return transitions assigned asset to available, sets returned_at, and invalidates dashboard cache', function () {
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    $employee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create();

    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    // Reject returning an available asset.
    $this->postJson("/api/v1/assets/{$asset->id}/return")
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['status']]]);

    $this->postJson("/api/v1/assets/{$asset->id}/assign", [
        'employeeId' => $employee->id,
        'notes' => 'Initial assignment',
    ])->assertOk();

    Cache::put(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY, ['cached' => true], 60);
    expect(Cache::has(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY))->toBeTrue();

    $dispatchedEvents = [];
    Event::listen(AssetMutated::class, static function (AssetMutated $event) use (&$dispatchedEvents): void {
        $dispatchedEvents[] = $event;
    });

    $this->postJson("/api/v1/assets/{$asset->id}/return", [
        'notes' => 'Returned without damage',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', 'available')
        ->assertJsonPath('data.assignedToId', null)
        ->assertJsonPath('data.assignedAt', null)
        ->assertJsonPath('data.assignedTo', null);

    expect($dispatchedEvents)->toHaveCount(1)
        ->and($dispatchedEvents[0]->action)->toBe('returned')
        ->and($dispatchedEvents[0]->asset?->id)->toBe($asset->id)
        ->and(Cache::has(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY))->toBeFalse();

    $assignment = AssetAssignment::query()->where('asset_id', $asset->id)->firstOrFail();
    expect($assignment->returned_at)->not->toBeNull()
        ->and($assignment->notes)->toBe('Initial assignment')
        ->and($assignment->return_notes)->toBe('Returned without damage');
});

test('assignment history preserves immutable JSONB snapshots after employee transfer, promotion, and asset edits', function () {
    $engineering = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $product = Department::factory()->create(['name' => 'Product', 'code' => 'PRD']);

    $backendRole = Position::factory()->create(['department_id' => $engineering->id, 'title' => 'Backend Developer']);
    $pmRole = Position::factory()->create(['department_id' => $product->id, 'title' => 'Product Manager']);

    $project = Project::factory()->create(['department_id' => $engineering->id]);

    $employee = Employee::factory()->create([
        'employee_number' => 'EMP-05555',
        'full_name' => 'Andi Pratama',
        'email' => 'andi.eng@emptrack.test',
        'department_id' => $engineering->id,
        'position_id' => $backendRole->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create([
        'asset_tag' => 'AST-55555',
        'name' => 'MacBook Pro 14"',
        'category' => AssetCategory::Laptop,
        'model' => 'Apple M3 Pro',
        'serial_number' => 'LAP-SNAP01',
    ]);

    $inventoryUser = User::factory()->create(['name' => 'Staff Satu', 'email' => 'staff1@emptrack.test']);
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventoryUser);

    $this->postJson("/api/v1/assets/{$asset->id}/assign", [
        'employeeId' => $employee->id,
        'notes' => 'Assigned as Backend Developer',
    ])->assertOk();

    $this->postJson("/api/v1/assets/{$asset->id}/return")->assertOk();

    // Mutate employee (transfer department + promotion + rename), asset metadata, and actor user.
    $employee->update([
        'full_name' => 'Andi Pratama Lead',
        'email' => 'andi.pm@emptrack.test',
        'department_id' => $product->id,
        'position_id' => $pmRole->id,
    ]);
    $asset->update([
        'name' => 'MacBook Pro 16" Upgraded',
        'model' => 'Apple M4 Max',
    ]);
    $inventoryUser->update(['name' => 'Staff Satu Updated']);

    $this->postJson("/api/v1/assets/{$asset->id}/assign", [
        'employeeId' => $employee->id,
        'notes' => 'Re-assigned after promotion',
    ])->assertOk();

    $historyResponse = $this->getJson("/api/v1/assets/{$asset->id}/history?page=1&pageSize=10")
        ->assertOk()
        ->assertJsonPath('meta.page', 1)
        ->assertJsonPath('meta.pageSize', 10)
        ->assertJsonPath('meta.total', 2)
        ->assertJsonPath('meta.totalPages', 1);

    // Index 0 is latest assignment (after promotion/edits).
    $historyResponse->assertJsonPath('data.0.returnedAt', null)
        ->assertJsonPath('data.0.notes', 'Re-assigned after promotion')
        ->assertJsonPath('data.0.employeeSnapshot.fullName', 'Andi Pratama Lead')
        ->assertJsonPath('data.0.employeeSnapshot.department', 'Product')
        ->assertJsonPath('data.0.employeeSnapshot.position', 'Product Manager')
        ->assertJsonPath('data.0.assetSnapshot.name', 'MacBook Pro 16" Upgraded')
        ->assertJsonPath('data.0.assetSnapshot.model', 'Apple M4 Max')
        ->assertJsonPath('data.0.assignedBySnapshot.name', 'Staff Satu Updated');

    // Index 1 is earlier assignment — must retain original snapshots before edits!
    $historyResponse->assertJsonPath('data.1.notes', 'Assigned as Backend Developer')
        ->assertJsonPath('data.1.employeeSnapshot.fullName', 'Andi Pratama')
        ->assertJsonPath('data.1.employeeSnapshot.email', 'andi.eng@emptrack.test')
        ->assertJsonPath('data.1.employeeSnapshot.department', 'Engineering')
        ->assertJsonPath('data.1.employeeSnapshot.position', 'Backend Developer')
        ->assertJsonPath('data.1.assetSnapshot.name', 'MacBook Pro 14"')
        ->assertJsonPath('data.1.assetSnapshot.model', 'Apple M3 Pro')
        ->assertJsonPath('data.1.assignedBySnapshot.name', 'Staff Satu');

    expect($historyResponse->json('data.1.returnedAt'))->not->toBeNull();
});
