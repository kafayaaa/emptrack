<?php

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Events\AssetMutated;
use App\Models\ApprovalRequest;
use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\ApprovalChainSeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(ApprovalChainSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('guests receive 401 and invalid action payload receives 422', function () {
    $request = ApprovalRequest::factory()->create();

    $this->postJson("/api/v1/approvals/{$request->id}/action", ['action' => 'approve'])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    $this->postJson("/api/v1/approvals/{$request->id}/action", ['action' => 'invalid'])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['action']]]);
});

test('multi-step approval advances sequentially, prevents out-of-order approvals, and triggers AssignAssetAction on completion', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $proj = Project::factory()->create(['department_id' => $eng->id]);
    $devPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Backend Developer', 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Team Lead', 'level' => 2]);

    $leadUser = User::factory()->create(['name' => 'Lead Budi']);
    $leadUser->assignRole(RoleName::Manager->value);
    $leadEmp = Employee::factory()->create([
        'user_id' => $leadUser->id,
        'full_name' => 'Budi Santoso',
        'department_id' => $eng->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $otherMgrUser = User::factory()->create();
    $otherMgrUser->assignRole(RoleName::Manager->value);
    Employee::factory()->create([
        'user_id' => $otherMgrUser->id,
        'department_id' => $eng->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $inventoryUser = User::factory()->create(['name' => 'Staff Inv']);
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    $inventoryEmp = Employee::factory()->create([
        'user_id' => $inventoryUser->id,
        'full_name' => 'Dina Inventory',
        'department_id' => $eng->id,
        'position_id' => $devPos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $requesterUser = User::factory()->create();
    $requesterUser->assignRole(RoleName::Employee->value);
    $requesterEmp = Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'full_name' => 'Sari Dev',
        'department_id' => $eng->id,
        'position_id' => $devPos->id,
        'project_id' => $proj->id,
        'manager_id' => $leadEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create([
        'asset_tag' => 'AST-40001',
        'name' => 'MacBook Pro 14"',
        'category' => AssetCategory::Laptop,
        'model' => 'Apple M3 Pro',
        'serial_number' => 'LAP-40001',
        'status' => AssetStatus::Available,
    ]);

    Sanctum::actingAs($requesterUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
        'reason' => 'Workstation laptop',
    ])->assertCreated()->json('data.id');

    // Out-of-order: Inventory Staff (Step 2) cannot approve while current_step_order is 1.
    Sanctum::actingAs($inventoryUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    // Self-approval or unrelated manager must also fail with 403.
    Sanctum::actingAs($requesterUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertForbidden();

    Sanctum::actingAs($otherMgrUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertForbidden();

    // Step 1 approval by Team Lead advances request to step 2 (in_progress).
    Sanctum::actingAs($leadUser);
    $step1Response = $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'approve',
        'comments' => 'Approved by direct lead',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::InProgress->value)
        ->assertJsonPath('data.currentStepOrder', 2)
        ->assertJsonPath('data.completedAt', null)
        ->assertJsonPath('data.steps.0.status', ApprovalStepStatus::Approved->value)
        ->assertJsonPath('data.steps.0.comments', 'Approved by direct lead')
        ->assertJsonPath('data.steps.0.approverSnapshot.id', (string) $leadEmp->id)
        ->assertJsonPath('data.steps.0.approverSnapshot.name', 'Budi Santoso')
        ->assertJsonPath('data.steps.0.approverSnapshot.department', 'Engineering')
        ->assertJsonPath('data.steps.0.approverSnapshot.position_title', 'Team Lead')
        ->assertJsonPath('data.steps.0.approverSnapshot.level', 2)
        ->assertJsonPath('data.steps.1.status', ApprovalStepStatus::Pending->value);

    expect($step1Response->json('data.steps.0.actedAt'))->not->toBeNull();

    // Step 1 approver cannot approve Step 2.
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertForbidden();

    // Final Step 2 approval by Inventory Staff finalizes request and assigns the asset!
    Event::fake([AssetMutated::class]);
    Sanctum::actingAs($inventoryUser);

    $step2Response = $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'approve',
        'comments' => 'Handed over laptop',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::Approved->value)
        ->assertJsonPath('data.steps.1.status', ApprovalStepStatus::Approved->value)
        ->assertJsonPath('data.steps.1.approverEmployeeId', (string) $inventoryEmp->id)
        ->assertJsonPath('data.steps.1.approverSnapshot.name', 'Dina Inventory')
        ->assertJsonPath('data.steps.1.approverSnapshot.position_title', 'Backend Developer');

    expect($step2Response->json('data.completedAt'))->not->toBeNull();

    $asset->refresh();
    expect($asset->status)->toBe(AssetStatus::Assigned)
        ->and($asset->assigned_to_id)->toBe($requesterEmp->id)
        ->and(AssetAssignment::query()->where('asset_id', $asset->id)->count())->toBe(1);

    Event::assertDispatched(AssetMutated::class, function (AssetMutated $event) use ($asset): bool {
        return $event->action === 'assigned' && $event->asset?->id === $asset->id;
    });

    // Finalized request cannot be acted upon again.
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');
});

test('early rejection terminates workflow immediately, skips remaining steps, and blocks side effects', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $proj = Project::factory()->create(['department_id' => $eng->id]);
    $staffPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Developer', 'level' => 1]);
    $mgrPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Engineering Manager', 'level' => 3]);
    $headPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'VP Engineering', 'level' => 4]);

    $headUser = User::factory()->create();
    $headUser->assignRole(RoleName::Manager->value);
    $headEmp = Employee::factory()->create([
        'user_id' => $headUser->id,
        'department_id' => $eng->id,
        'position_id' => $headPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $mgrUser = User::factory()->create();
    $mgrUser->assignRole(RoleName::Manager->value);
    $mgrEmp = Employee::factory()->create([
        'user_id' => $mgrUser->id,
        'full_name' => 'Manager Rina',
        'department_id' => $eng->id,
        'position_id' => $mgrPos->id,
        'project_id' => $proj->id,
        'manager_id' => $headEmp->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $requesterUser = User::factory()->create();
    $requesterUser->assignRole(RoleName::Employee->value);
    Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'department_id' => $eng->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $mgrEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    // Promotion chain has 3 steps (Manager lvl 3 -> Dept Head lvl 4 -> HR Staff).
    Sanctum::actingAs($requesterUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Promotion->value,
        'reason' => 'Requesting promotion',
    ])->assertCreated()->json('data.id');

    Sanctum::actingAs($mgrUser);
    $rejectResponse = $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'reject',
        'comments' => 'Not enough tenure yet',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::Rejected->value)
        ->assertJsonPath('data.steps.0.status', ApprovalStepStatus::Rejected->value)
        ->assertJsonPath('data.steps.0.comments', 'Not enough tenure yet')
        ->assertJsonPath('data.steps.0.approverSnapshot.name', 'Manager Rina')
        ->assertJsonPath('data.steps.1.status', ApprovalStepStatus::Skipped->value)
        ->assertJsonPath('data.steps.2.status', ApprovalStepStatus::Skipped->value);

    expect($rejectResponse->json('data.completedAt'))->not->toBeNull();

    // Subsequent step approver cannot act after early rejection.
    Sanctum::actingAs($headUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');
});

test('approver_snapshot remains immutable after approver transfer or promotion and rolls back if asset became unavailable', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $product = Department::factory()->create(['name' => 'Product', 'code' => 'PRD']);
    $proj = Project::factory()->create(['department_id' => $eng->id]);

    $devPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Developer', 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Engineering Lead', 'level' => 2]);
    $directorPos = Position::factory()->create(['department_id' => $product->id, 'title' => 'VP of Product', 'level' => 4]);

    $leadUser = User::factory()->create();
    $leadUser->assignRole(RoleName::Manager->value);
    $leadEmp = Employee::factory()->create([
        'user_id' => $leadUser->id,
        'full_name' => 'Rudi Hartono',
        'department_id' => $eng->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $inventoryUser = User::factory()->create();
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);

    $requesterUser = User::factory()->create();
    $requesterUser->assignRole(RoleName::Employee->value);
    $requesterEmp = Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'department_id' => $eng->id,
        'position_id' => $devPos->id,
        'project_id' => $proj->id,
        'manager_id' => $leadEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);

    Sanctum::actingAs($requesterUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
    ])->assertCreated()->json('data.id');

    Sanctum::actingAs($leadUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'approve',
    ])->assertOk();

    // Transfer & promote approver after Step 1 action.
    $leadEmp->update([
        'full_name' => 'Rudi Hartono VP',
        'department_id' => $product->id,
        'position_id' => $directorPos->id,
    ]);

    $this->getJson("/api/v1/approvals/{$approvalId}")
        ->assertOk()
        ->assertJsonPath('data.steps.0.approverSnapshot.name', 'Rudi Hartono')
        ->assertJsonPath('data.steps.0.approverSnapshot.department', 'Engineering')
        ->assertJsonPath('data.steps.0.approverSnapshot.position_title', 'Engineering Lead')
        ->assertJsonPath('data.steps.0.approverSnapshot.level', 2);

    // If asset was assigned elsewhere before final approval, Step 2 rolls back cleanly.
    $asset->update(['status' => AssetStatus::Maintenance]);

    Sanctum::actingAs($inventoryUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');

    $reloaded = ApprovalRequest::query()->with('steps')->findOrFail($approvalId);
    expect($reloaded->status)->toBe(ApprovalRequestStatus::InProgress)
        ->and($reloaded->steps->firstWhere('step_order', 2)?->status)->toBe(ApprovalStepStatus::Pending);
});
