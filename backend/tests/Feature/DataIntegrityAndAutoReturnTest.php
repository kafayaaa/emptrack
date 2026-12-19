<?php

use App\Actions\Assets\AssignAssetAction;
use App\Actions\Employees\BulkDeleteEmployeesAction;
use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Events\AssetMutated;
use App\Events\EmployeeMutated;
use App\Exceptions\EmployeeDeletionException;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('POST and PATCH /assets block direct assignment bypasses and preserve valid metadata edits', function () {
    $employee = Employee::factory()->create(['status' => EmployeeStatus::Active]);
    $otherEmployee = Employee::factory()->create(['status' => EmployeeStatus::Active]);

    $inventory = User::factory()->create();
    $inventory->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventory);

    // POST rejects status=assigned with or without assignedToId.
    $this->postJson('/api/v1/assets', [
        'name' => 'Laptop Bypass Test',
        'category' => AssetCategory::Laptop->value,
        'model' => 'ThinkPad X1',
        'serialNumber' => 'SN-BYPASS-01',
        'status' => AssetStatus::Assigned->value,
        'purchaseDate' => '2026-01-10',
        'purchaseCost' => 20000000,
        'assignedToId' => $employee->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['status', 'assignedToId']]]);

    // POST rejects assignedToId even when status=available.
    $this->postJson('/api/v1/assets', [
        'name' => 'Laptop Bypass Test 2',
        'category' => AssetCategory::Laptop->value,
        'model' => 'ThinkPad X1',
        'serialNumber' => 'SN-BYPASS-02',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-01-10',
        'purchaseCost' => 20000000,
        'assignedToId' => $employee->id,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['assignedToId']]]);

    // POST with assignedToId=null succeeds.
    $assetId = $this->postJson('/api/v1/assets', [
        'name' => 'Clean Available Laptop',
        'category' => AssetCategory::Laptop->value,
        'model' => 'ThinkPad X1',
        'serialNumber' => 'SN-BYPASS-03',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-01-10',
        'purchaseCost' => 20000000,
        'assignedToId' => null,
    ])->assertCreated()->json('data.id');

    // PATCH available -> assigned or setting assignedToId is rejected.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'status' => AssetStatus::Assigned->value,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['status']]]);

    $this->patchJson("/api/v1/assets/{$assetId}", [
        'assignedToId' => $employee->id,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['assignedToId']]]);

    // Transition available -> maintenance is allowed.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'status' => AssetStatus::Maintenance->value,
    ])
        ->assertOk()
        ->assertJsonPath('data.status', 'maintenance');

    // Transition maintenance -> assigned is rejected.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'status' => AssetStatus::Assigned->value,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['status']]]);

    // Move back to available and assign properly via workflow endpoint.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'status' => AssetStatus::Available->value,
    ])->assertOk();

    $this->postJson("/api/v1/assets/{$assetId}/assign", [
        'employeeId' => $employee->id,
        'notes' => 'Checkout note',
    ])->assertOk();

    // PATCH assigned -> available / maintenance / retired is rejected.
    foreach ([AssetStatus::Available, AssetStatus::Maintenance, AssetStatus::Retired] as $blockedStatus) {
        $this->patchJson("/api/v1/assets/{$assetId}", [
            'status' => $blockedStatus->value,
        ])
            ->assertUnprocessable()
            ->assertJsonStructure(['error' => ['details' => ['status']]]);
    }

    // PATCH assigned with cleared or changed assignedToId is rejected.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'assignedToId' => null,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['assignedToId']]]);

    $this->patchJson("/api/v1/assets/{$assetId}", [
        'assignedToId' => '',
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['assignedToId']]]);

    $this->patchJson("/api/v1/assets/{$assetId}", [
        'assignedToId' => $otherEmployee->id,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['assignedToId']]]);

    // PATCH assigned with unchanged status/assignedToId + metadata update succeeds.
    $this->patchJson("/api/v1/assets/{$assetId}", [
        'name' => 'Clean Assigned Laptop Renamed',
        'status' => AssetStatus::Assigned->value,
        'assignedToId' => (string) $employee->id,
    ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Clean Assigned Laptop Renamed')
        ->assertJsonPath('data.status', 'assigned')
        ->assertJsonPath('data.assignedToId', (string) $employee->id);

    expect(AssetAssignment::query()->where('asset_id', $assetId)->count())->toBe(1);
});

test('PATCH /assets maps unique constraint QueryException to the matching field error key', function () {
    $first = Asset::factory()->create([
        'asset_tag' => 'AST-10001',
        'serial_number' => 'SN-10001',
    ]);
    $second = Asset::factory()->create([
        'asset_tag' => 'AST-10002',
        'serial_number' => 'SN-10002',
    ]);

    $inventory = User::factory()->create();
    $inventory->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventory);

    // Trigger a real DB unique violation past FormRequest validation by swapping value in updating hook.
    Asset::updating(static function (Asset $model) use ($second, $first): void {
        if ($model->id === $second->id && $model->isDirty('name')) {
            $model->asset_tag = $first->asset_tag;
        }
    });

    try {
        $this->patchJson("/api/v1/assets/{$second->id}", [
            'name' => 'Trigger Tag Collision',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('error.code', 'VALIDATION_ERROR')
            ->assertJsonStructure(['error' => ['details' => ['assetTag']]]);
    } finally {
        Asset::getEventDispatcher()?->forget('eloquent.updating: '.Asset::class);
    }

    Asset::updating(static function (Asset $model) use ($second, $first): void {
        if ($model->id === $second->id && $model->isDirty('name')) {
            $model->serial_number = $first->serial_number;
        }
    });

    try {
        $this->patchJson("/api/v1/assets/{$second->id}", [
            'name' => 'Trigger Serial Collision',
        ])
            ->assertUnprocessable()
            ->assertJsonPath('error.code', 'VALIDATION_ERROR')
            ->assertJsonStructure(['error' => ['details' => ['serialNumber']]]);
    } finally {
        Asset::getEventDispatcher()?->forget('eloquent.updating: '.Asset::class);
    }
});

test('auto-tag generation skips higher existing AST tags and retries on tag collision', function () {
    Asset::factory()->create(['asset_tag' => 'AST-00010']);
    Asset::factory()->create(['asset_tag' => 'AST-99999XX']); // non-numeric suffix ignored

    $inventory = User::factory()->create();
    $inventory->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventory);

    $this->postJson('/api/v1/assets', [
        'name' => 'Auto Tag Asset',
        'category' => AssetCategory::Laptop->value,
        'model' => 'Latitude',
        'serialNumber' => 'SN-AUTO-01',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-01-10',
        'purchaseCost' => 15000000,
    ])
        ->assertCreated()
        ->assertJsonPath('data.assetTag', 'AST-00011');

    // Simulate a real asset_tag unique collision on the first attempt (rolled back with savepoint);
    // retry loop catches the violation and succeeds on attempt 2.
    $collisionTriggered = false;
    $attempts = 0;
    Asset::creating(static function (Asset $model) use (&$collisionTriggered, &$attempts): void {
        $attempts++;
        if (! $collisionTriggered && $model->asset_tag === 'AST-00012') {
            $collisionTriggered = true;
            $model->asset_tag = 'AST-00010';
        }
    });

    try {
        $this->postJson('/api/v1/assets', [
            'name' => 'Retry Asset After Race',
            'category' => AssetCategory::Laptop->value,
            'model' => 'Latitude',
            'serialNumber' => 'SN-AUTO-02',
            'status' => AssetStatus::Available->value,
            'purchaseDate' => '2026-01-10',
            'purchaseCost' => 15000000,
        ])
            ->assertCreated()
            ->assertJsonPath('data.assetTag', 'AST-00012');
    } finally {
        Asset::getEventDispatcher()?->forget('eloquent.creating: '.Asset::class);
    }

    expect($collisionTriggered)->toBeTrue()
        ->and($attempts)->toBe(2);
});

test('asset_tag can be reused after soft-delete while serial_number, employee email, and employee_number remain permanently unique', function () {
    $softDeletedAsset = Asset::factory()->create([
        'asset_tag' => 'AST-REUSE-01',
        'serial_number' => 'SN-PERM-01',
    ]);
    $softDeletedAsset->delete();

    $inventory = User::factory()->create();
    $inventory->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventory);

    // Reusing asset_tag with a new serial number succeeds via API.
    $reusedId = $this->postJson('/api/v1/assets', [
        'assetTag' => 'AST-REUSE-01',
        'name' => 'Reused Tag Asset',
        'category' => AssetCategory::Monitor->value,
        'model' => 'Dell U2723QE',
        'serialNumber' => 'SN-NEW-01',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-02-01',
        'purchaseCost' => 9000000,
    ])
        ->assertCreated()
        ->assertJsonPath('data.assetTag', 'AST-REUSE-01')
        ->json('data.id');

    // Second ACTIVE asset with same asset_tag is still blocked by validation and DB index.
    $this->postJson('/api/v1/assets', [
        'assetTag' => 'AST-REUSE-01',
        'name' => 'Duplicate Active Tag',
        'category' => AssetCategory::Monitor->value,
        'model' => 'Dell U2723QE',
        'serialNumber' => 'SN-NEW-02',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-02-01',
        'purchaseCost' => 9000000,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['assetTag']]]);

    expect(fn () => DB::transaction(static fn () => Asset::factory()->create(['asset_tag' => 'AST-REUSE-01'])))
        ->toThrow(QueryException::class);

    // Updating another asset to reuse a soft-deleted asset_tag works too.
    $otherAsset = Asset::factory()->create(['asset_tag' => 'AST-OTHER-01']);
    Asset::query()->findOrFail($reusedId)->delete();
    $this->patchJson("/api/v1/assets/{$otherAsset->id}", ['assetTag' => 'AST-REUSE-01'])
        ->assertOk()
        ->assertJsonPath('data.assetTag', 'AST-REUSE-01');

    // Reusing soft-deleted serial_number is still rejected.
    $this->postJson('/api/v1/assets', [
        'assetTag' => 'AST-FRESH-99',
        'name' => 'Blocked Serial Reuse',
        'category' => AssetCategory::Laptop->value,
        'model' => 'MacBook Air',
        'serialNumber' => 'SN-PERM-01',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-02-01',
        'purchaseCost' => 18000000,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['serialNumber']]]);

    // Soft-deleted employee email and employee_number cannot be reused.
    $dept = Department::factory()->create();
    $pos = Position::factory()->create(['department_id' => $dept->id]);
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $deletedEmployee = Employee::factory()->create([
        'employee_number' => 'EMP-PERM-01',
        'email' => 'perm@emptrack.test',
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
    ]);
    $deletedEmployee->delete();

    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    $this->postJson('/api/v1/employees', [
        'employeeNumber' => 'EMP-PERM-01',
        'fullName' => 'Reuse Attempt',
        'email' => 'perm@emptrack.test',
        'phone' => '+6281234567890',
        'departmentId' => $dept->id,
        'positionId' => $pos->id,
        'projectId' => $proj->id,
        'status' => EmployeeStatus::Active->value,
        'hireDate' => '2026-02-01',
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['employeeNumber', 'email']]]);

    expect(fn () => DB::transaction(static fn () => Employee::factory()->create(['email' => 'perm@emptrack.test'])))
        ->toThrow(QueryException::class);
    expect(fn () => DB::transaction(static fn () => Employee::factory()->create(['employee_number' => 'EMP-PERM-01'])))
        ->toThrow(QueryException::class);
});

test('deleting an employee auto-returns assets, preserves checkout notes, handles approvals, and deactivates/unlinks user', function () {
    Event::fake([AssetMutated::class, EmployeeMutated::class]);

    $dept = Department::factory()->create();
    $pos = Position::factory()->create(['department_id' => $dept->id, 'level' => 2]);
    $proj = Project::factory()->create(['department_id' => $dept->id]);

    $userToOffboard = User::factory()->create(['is_active' => true]);
    $userToOffboard->assignRole(RoleName::Manager->value);
    $offboardToken = $userToOffboard->createToken('session-1')->plainTextToken;

    $employee = Employee::factory()->manager()->create([
        'user_id' => $userToOffboard->id,
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $otherEmployee = Employee::factory()->create([
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'manager_id' => $employee->id,
        'status' => EmployeeStatus::Active,
    ]);

    $inventoryUser = User::factory()->create();
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);

    $asset1 = Asset::factory()->create(['status' => AssetStatus::Available]);
    $asset2 = Asset::factory()->create(['status' => AssetStatus::Available]);
    $assignAction = app(AssignAssetAction::class);
    $assignAction->execute($asset1, $employee, $inventoryUser, 'Issued laptop');
    $assignAction->execute($asset2, $employee, $inventoryUser, 'Issued monitor');

    // Open approval submitted by the deleted employee (should be cancelled + steps skipped).
    $ownRequest = ApprovalRequest::factory()->create([
        'requester_employee_id' => $employee->id,
        'request_type' => ApprovalRequestType::Leave,
        'target_id' => null,
        'status' => ApprovalRequestStatus::Pending,
        'current_step_order' => 1,
        'completed_at' => null,
    ]);
    $ownStep = ApprovalStep::factory()->create([
        'approval_request_id' => $ownRequest->id,
        'step_order' => 1,
        'approver_employee_id' => $otherEmployee->id,
        'status' => ApprovalStepStatus::Pending,
    ]);

    // Other employee's active request with a pending step assigned to deleted employee (should unassign to pool).
    $otherRequest = ApprovalRequest::factory()->create([
        'requester_employee_id' => $otherEmployee->id,
        'request_type' => ApprovalRequestType::Leave,
        'target_id' => null,
        'status' => ApprovalRequestStatus::InProgress,
        'current_step_order' => 2,
        'completed_at' => null,
    ]);
    $alreadyApprovedStep = ApprovalStep::factory()->create([
        'approval_request_id' => $otherRequest->id,
        'step_order' => 1,
        'approver_employee_id' => $employee->id,
        'status' => ApprovalStepStatus::Approved,
        'approver_snapshot' => ['name' => 'Preserved Approver'],
    ]);
    $pendingStepOnDeleted = ApprovalStep::factory()->create([
        'approval_request_id' => $otherRequest->id,
        'step_order' => 2,
        'approver_employee_id' => $employee->id,
        'required_role' => RoleName::Manager->value,
        'status' => ApprovalStepStatus::Pending,
    ]);

    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    $this->deleteJson("/api/v1/employees/{$employee->id}")
        ->assertOk()
        ->assertJsonPath('success', true);

    $trashedEmployee = Employee::withTrashed()->findOrFail($employee->id);
    expect($trashedEmployee->trashed())->toBeTrue()
        ->and($trashedEmployee->user_id)->toBeNull()
        ->and($otherEmployee->fresh()?->manager_id)->toBeNull();

    // Linked user is deactivated and tokens revoked.
    expect($userToOffboard->fresh()?->is_active)->toBeFalse();
    $this->assertDatabaseMissing('personal_access_tokens', ['tokenable_id' => $userToOffboard->id]);

    // Both assets are auto-returned with checkout notes preserved and return_notes recorded.
    foreach ([$asset1, $asset2] as $asset) {
        $freshAsset = $asset->fresh();
        expect($freshAsset?->status)->toBe(AssetStatus::Available)
            ->and($freshAsset?->assigned_to_id)->toBeNull()
            ->and($freshAsset?->assigned_at)->toBeNull();
    }

    $assignment1 = AssetAssignment::query()->where('asset_id', $asset1->id)->firstOrFail();
    expect($assignment1->returned_at)->not->toBeNull()
        ->and($assignment1->notes)->toBe('Issued laptop')
        ->and($assignment1->return_notes)->toBe('Auto-returned upon employee deletion.');

    // Pending approvals handled properly.
    expect($ownRequest->fresh()?->status)->toBe(ApprovalRequestStatus::Cancelled)
        ->and($ownRequest->fresh()?->completed_at)->not->toBeNull()
        ->and($ownStep->fresh()?->status)->toBe(ApprovalStepStatus::Skipped)
        ->and($pendingStepOnDeleted->fresh()?->approver_employee_id)->toBeNull()
        ->and($alreadyApprovedStep->fresh()?->approver_employee_id)->toBe($employee->id)
        ->and($alreadyApprovedStep->fresh()?->approver_snapshot)->toBe(['name' => 'Preserved Approver']);

    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'returned' && $e->asset?->id === $asset1->id);
    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'returned' && $e->asset?->id === $asset2->id);
    Event::assertDispatched(EmployeeMutated::class, fn (EmployeeMutated $e): bool => $e->action === 'deleted');

    // Old token can no longer authenticate.
    app('auth')->forgetGuards();
    $this->withToken($offboardToken)->getJson('/api/v1/auth/me')->assertUnauthorized();
});

test('bulk deleting employees auto-returns assets, handles approvals/users, and rolls back atomically on failure', function () {
    $emp1User = User::factory()->create(['is_active' => true]);
    $emp1User->assignRole(RoleName::Employee->value);
    $emp1 = Employee::factory()->create(['user_id' => $emp1User->id]);
    $emp2 = Employee::factory()->create();

    $assigner = User::factory()->create();
    $assigner->assignRole(RoleName::InventoryStaff->value);
    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);
    app(AssignAssetAction::class)->execute($asset, $emp1, $assigner, 'Bulk test checkout');

    $request = ApprovalRequest::factory()->create([
        'requester_employee_id' => $emp2->id,
        'status' => ApprovalRequestStatus::Pending,
    ]);
    ApprovalStep::factory()->create([
        'approval_request_id' => $request->id,
        'step_order' => 1,
        'status' => ApprovalStepStatus::Pending,
    ]);

    // Rollback check with missing ID in direct action call.
    Event::fake([AssetMutated::class, EmployeeMutated::class]);
    expect(fn () => app(BulkDeleteEmployeesAction::class)->execute([$emp1->id, $emp2->id, 999999]))
        ->toThrow(EmployeeDeletionException::class);

    expect($emp1->fresh()?->trashed())->toBeFalse()
        ->and($emp1User->fresh()?->is_active)->toBeTrue()
        ->and($asset->fresh()?->status)->toBe(AssetStatus::Assigned)
        ->and($asset->fresh()?->assigned_to_id)->toBe($emp1->id)
        ->and($request->fresh()?->status)->toBe(ApprovalRequestStatus::Pending);

    Event::assertNotDispatched(AssetMutated::class);
    Event::assertNotDispatched(EmployeeMutated::class);

    // Valid bulk delete succeeds and cleans up everything.
    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    $this->postJson('/api/v1/employees/bulk-delete', [
        'ids' => [$emp1->id, $emp2->id],
    ])
        ->assertOk()
        ->assertJsonPath('deletedCount', 2);

    expect($emp1->fresh()?->trashed())->toBeTrue()
        ->and($emp2->fresh()?->trashed())->toBeTrue()
        ->and($emp1User->fresh()?->is_active)->toBeFalse()
        ->and($asset->fresh()?->status)->toBe(AssetStatus::Available)
        ->and($asset->fresh()?->assigned_to_id)->toBeNull()
        ->and($request->fresh()?->status)->toBe(ApprovalRequestStatus::Cancelled);

    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'returned');
    Event::assertDispatched(EmployeeMutated::class, fn (EmployeeMutated $e): bool => $e->action === 'bulk_deleted');
});

test('deleting an employee linked to the last active super admin is rejected with 409', function () {
    $onlyAdmin = User::factory()->create(['is_active' => true]);
    $onlyAdmin->assignRole(RoleName::SuperAdmin->value);
    $adminEmployee = Employee::factory()->create(['user_id' => $onlyAdmin->id]);

    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);
    app(AssignAssetAction::class)->execute($asset, $adminEmployee, $onlyAdmin, 'Admin laptop');

    Sanctum::actingAs($onlyAdmin);

    $this->deleteJson("/api/v1/employees/{$adminEmployee->id}")
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');

    expect($adminEmployee->fresh()?->trashed())->toBeFalse()
        ->and($onlyAdmin->fresh()?->is_active)->toBeTrue()
        ->and($asset->fresh()?->status)->toBe(AssetStatus::Assigned);
});

test('master data and assigned asset deletes return 409 without silent cascade or nullification', function () {
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    // Department with position cannot be silently cascaded.
    $this->deleteJson("/api/v1/departments/{$department->id}")
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');
    expect(Position::query()->find($position->id))->not->toBeNull();

    // DB-level FK restricts raw delete on department with position.
    expect(fn () => DB::transaction(static fn () => DB::table('departments')->where('id', $department->id)->delete()))
        ->toThrow(QueryException::class);

    $employee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
    ]);

    // Position and project with employee return 409 and keep project_id intact.
    $this->deleteJson("/api/v1/positions/{$position->id}")
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');

    $this->deleteJson("/api/v1/projects/{$project->id}")
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');
    expect($employee->fresh()?->project_id)->toBe($project->id);

    // DB-level FK restricts raw delete on project with employee.
    expect(fn () => DB::transaction(static fn () => DB::table('projects')->where('id', $project->id)->delete()))
        ->toThrow(QueryException::class);

    // Soft-deleted employee still protects position/project/department FK integrity.
    $employee->delete();
    $this->deleteJson("/api/v1/positions/{$position->id}")->assertConflict();
    $this->deleteJson("/api/v1/projects/{$project->id}")->assertConflict();
    $this->deleteJson("/api/v1/departments/{$department->id}")->assertConflict();

    // Assigned asset cannot be deleted until returned.
    $activeEmployee = Employee::factory()->create();
    $assignedAsset = Asset::factory()->assignedTo($activeEmployee)->create();

    $inventory = User::factory()->create();
    $inventory->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventory);

    $this->deleteJson("/api/v1/assets/{$assignedAsset->id}")
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');
    expect($assignedAsset->fresh()?->trashed())->toBeFalse();
});

test('POST /api/v1/assets/bulk-delete enforces auth, validation, assigned 409 guard, and atomicity', function () {
    $available1 = Asset::factory()->create(['status' => AssetStatus::Available]);
    $available2 = Asset::factory()->create(['status' => AssetStatus::Available]);
    $employee = Employee::factory()->create();
    $assigned = Asset::factory()->assignedTo($employee)->create();

    $this->postJson('/api/v1/assets/bulk-delete', ['ids' => [$available1->id]])
        ->assertUnauthorized();

    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    $this->postJson('/api/v1/assets/bulk-delete', ['ids' => [$available1->id]])
        ->assertForbidden();

    $inventory = User::factory()->create();
    $inventory->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventory);

    // Assigned asset in batch rejects entire batch with 409 and deletes nothing.
    $this->postJson('/api/v1/assets/bulk-delete', ['ids' => [$available1->id, $assigned->id]])
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');

    expect($available1->fresh()?->trashed())->toBeFalse()
        ->and($assigned->fresh()?->trashed())->toBeFalse();

    // Max 100 IDs validation.
    $this->postJson('/api/v1/assets/bulk-delete', ['ids' => range(1, 101)])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['ids']]]);

    // Non-existent ID validation.
    $this->postJson('/api/v1/assets/bulk-delete', ['ids' => [$available1->id, 999999]])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['ids.1']]]);

    // Valid bulk delete removes all targets, clears cache, and dispatches AssetMutated.
    Cache::put(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY, ['totalAssets' => 3], 600);
    Event::fake([AssetMutated::class]);

    $this->postJson('/api/v1/assets/bulk-delete', ['ids' => [$available1->id, $available2->id]])
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('deletedCount', 2);

    expect($available1->fresh()?->trashed())->toBeTrue()
        ->and($available2->fresh()?->trashed())->toBeTrue();

    Event::assertDispatched(AssetMutated::class, fn (AssetMutated $e): bool => $e->action === 'bulk_deleted');
});

test('user creation ignores soft-deleted employees and manager validation rejects inactive and cyclic hierarchies', function () {
    $dept = Department::factory()->create();
    $pos = Position::factory()->create(['department_id' => $dept->id]);
    $proj = Project::factory()->create(['department_id' => $dept->id]);

    $deletedEmp = Employee::factory()->create([
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
    ]);
    $deletedEmp->delete();

    $linkedUser = User::factory()->create();
    $deletedLinkedEmp = Employee::factory()->create([
        'user_id' => $linkedUser->id,
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
    ]);
    $deletedLinkedEmp->delete();

    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    // Cannot link user to soft-deleted employee.
    $this->postJson('/api/v1/users', [
        'name' => 'Soft Deleted Link',
        'email' => 'softlink@emptrack.test',
        'password' => 'StrongPass123!',
        'role' => RoleName::Employee->value,
        'employeeId' => $deletedEmp->id,
    ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['employeeId']]]);

    // GET /api/v1/users excludes soft-deleted employee links.
    $usersResponse = $this->getJson('/api/v1/users?search='.urlencode($linkedUser->email))->assertOk();
    expect($usersResponse->json('data.0.employeeId'))->toBeNull();

    // Manager validation: store & update reject inactive or on_leave managers.
    $inactiveManager = Employee::factory()->manager()->create([
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Inactive,
    ]);
    $onLeaveManager = Employee::factory()->manager()->create([
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::OnLeave,
    ]);

    foreach ([$inactiveManager, $onLeaveManager] as $badManager) {
        $this->postJson('/api/v1/employees', [
            'employeeNumber' => 'EMP-MGR-'.fake()->unique()->numerify('####'),
            'fullName' => 'New Report',
            'email' => fake()->unique()->safeEmail(),
            'phone' => '+6281234567890',
            'departmentId' => $dept->id,
            'positionId' => $pos->id,
            'projectId' => $proj->id,
            'status' => EmployeeStatus::Active->value,
            'hireDate' => '2026-01-10',
            'managerId' => $badManager->id,
        ])
            ->assertUnprocessable()
            ->assertJsonStructure(['error' => ['details' => ['managerId']]]);
    }

    // Build active chain A -> B -> C (C reports to B, B reports to A).
    $empA = Employee::factory()->manager()->create([
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);
    $empB = Employee::factory()->manager()->create([
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
        'manager_id' => $empA->id,
    ]);
    $empC = Employee::factory()->create([
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
        'manager_id' => $empB->id,
    ]);

    // Self-cycle A -> A rejected.
    $this->patchJson("/api/v1/employees/{$empA->id}", ['managerId' => $empA->id])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['managerId']]]);

    // 2-node cycle A -> B -> A rejected.
    $this->patchJson("/api/v1/employees/{$empA->id}", ['managerId' => $empB->id])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['managerId']]]);

    // 3-node cycle A -> C -> B -> A rejected.
    $this->patchJson("/api/v1/employees/{$empA->id}", ['managerId' => $empC->id])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['managerId']]]);

    // Updating C to inactive manager rejected.
    $this->patchJson("/api/v1/employees/{$empC->id}", ['managerId' => $inactiveManager->id])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['managerId']]]);

    // Unrelated update on C succeeds even if B later becomes inactive.
    $empB->update(['status' => EmployeeStatus::Inactive]);
    $this->patchJson("/api/v1/employees/{$empC->id}", ['fullName' => 'Renamed Report'])
        ->assertOk()
        ->assertJsonPath('data.fullName', 'Renamed Report');
});

test('returnNotes is exposed on assignment history and masked for self-scoped Employee role', function () {
    $employeeUser = User::factory()->create();
    $employeeUser->assignRole(RoleName::Employee->value);
    $employee = Employee::factory()->create(['user_id' => $employeeUser->id]);

    $inventoryUser = User::factory()->create();
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventoryUser);

    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);
    $this->postJson("/api/v1/assets/{$asset->id}/assign", [
        'employeeId' => $employee->id,
        'notes' => 'Original checkout note',
    ])->assertOk();

    $this->postJson("/api/v1/assets/{$asset->id}/return", [
        'notes' => 'Screen intact on return',
    ])->assertOk();

    $this->getJson("/api/v1/assets/{$asset->id}/history")
        ->assertOk()
        ->assertJsonPath('data.0.notes', 'Original checkout note')
        ->assertJsonPath('data.0.returnNotes', 'Screen intact on return');

    // Re-assign to verify Employee self-scoped history omits both notes and returnNotes.
    $this->postJson("/api/v1/assets/{$asset->id}/assign", [
        'employeeId' => $employee->id,
        'notes' => 'Second checkout',
    ])->assertOk();

    Sanctum::actingAs($employeeUser);
    $history = $this->getJson("/api/v1/assets/{$asset->id}/history")->assertOk();
    expect($history->json('data.1'))->not->toHaveKey('notes')
        ->and($history->json('data.1'))->not->toHaveKey('returnNotes');
});

test('AssetMutated is not dispatched when an outer transaction rolls back after AssignAssetAction', function () {
    Event::fake([AssetMutated::class]);

    $employee = Employee::factory()->create(['status' => EmployeeStatus::Active]);
    $inventoryUser = User::factory()->create();
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);

    try {
        DB::transaction(static function () use ($asset, $employee, $inventoryUser): void {
            app(AssignAssetAction::class)->execute($asset, $employee, $inventoryUser, 'Should roll back');
            throw new RuntimeException('Simulated outer transaction failure');
        });
    } catch (RuntimeException) {
        // Expected rollback.
    }

    expect($asset->fresh()?->status)->toBe(AssetStatus::Available)
        ->and(AssetAssignment::query()->where('asset_id', $asset->id)->count())->toBe(0);

    Event::assertNotDispatched(AssetMutated::class);
});
