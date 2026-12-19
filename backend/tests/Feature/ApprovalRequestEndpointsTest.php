<?php

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Models\ApprovalChain;
use App\Models\ApprovalRequest;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\ApprovalChainSeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(ApprovalChainSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('guests receive 401 and users without approval permissions receive 403', function () {
    $this->getJson('/api/v1/approvals')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->postJson('/api/v1/approvals', ['requestType' => ApprovalRequestType::Leave->value])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $userWithoutRole = User::factory()->create();
    Sanctum::actingAs($userWithoutRole);

    $this->getJson('/api/v1/approvals')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->postJson('/api/v1/approvals', ['requestType' => ApprovalRequestType::Leave->value])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
});

test('submitting approval request auto-generates hierarchy and role steps and preserves immutable payload snapshot', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $project = Project::factory()->create(['department_id' => $eng->id]);
    $devPosition = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Backend Developer', 'level' => 1]);
    $leadPosition = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Team Lead', 'level' => 2]);

    $leadUser = User::factory()->create(['name' => 'Lead Budi']);
    $leadUser->assignRole(RoleName::Manager->value);
    $leadEmployee = Employee::factory()->create([
        'user_id' => $leadUser->id,
        'department_id' => $eng->id,
        'position_id' => $leadPosition->id,
        'project_id' => $project->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $requesterUser = User::factory()->create(['name' => 'Dev Sari', 'email' => 'sari@emptrack.test']);
    $requesterUser->assignRole(RoleName::Employee->value);
    $requesterEmployee = Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'employee_number' => 'EMP-30001',
        'full_name' => 'Sari Wijaya',
        'email' => 'sari@emptrack.test',
        'department_id' => $eng->id,
        'position_id' => $devPosition->id,
        'project_id' => $project->id,
        'manager_id' => $leadEmployee->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create([
        'asset_tag' => 'AST-30001',
        'name' => 'MacBook Pro 14"',
        'category' => AssetCategory::Laptop,
        'model' => 'Apple M3 Pro',
        'serial_number' => 'LAP-REQ-001',
        'status' => AssetStatus::Available,
    ]);

    Sanctum::actingAs($requesterUser);

    $response = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
        'reason' => 'Need laptop for backend service work',
        'payload' => ['urgency' => 'high'],
    ])
        ->assertCreated()
        ->assertJsonPath('data.requesterEmployeeId', (string) $requesterEmployee->id)
        ->assertJsonPath('data.requestType', ApprovalRequestType::AssetAssignment->value)
        ->assertJsonPath('data.targetId', (string) $asset->id)
        ->assertJsonPath('data.status', ApprovalRequestStatus::Pending->value)
        ->assertJsonPath('data.currentStepOrder', 1)
        ->assertJsonPath('data.payloadSnapshot.requester.department', 'Engineering')
        ->assertJsonPath('data.payloadSnapshot.requester.position', 'Backend Developer')
        ->assertJsonPath('data.payloadSnapshot.target.assetTag', 'AST-30001')
        ->assertJsonPath('data.payloadSnapshot.details.urgency', 'high')
        ->assertJsonPath('data.payloadSnapshot.details.reason', 'Need laptop for backend service work')
        ->assertJsonCount(2, 'data.steps')
        ->assertJsonPath('data.steps.0.stepOrder', 1)
        ->assertJsonPath('data.steps.0.approverEmployeeId', (string) $leadEmployee->id)
        ->assertJsonPath('data.steps.0.requiredRole', RoleName::Manager->value)
        ->assertJsonPath('data.steps.0.requiredPositionLevel', 2)
        ->assertJsonPath('data.steps.0.status', ApprovalStepStatus::Pending->value)
        ->assertJsonPath('data.steps.1.stepOrder', 2)
        ->assertJsonPath('data.steps.1.approverEmployeeId', null)
        ->assertJsonPath('data.steps.1.requiredRole', RoleName::InventoryStaff->value)
        ->assertJsonPath('data.steps.1.status', ApprovalStepStatus::Pending->value);

    $approvalId = $response->json('data.id');

    // Mutate employee and asset after submission -> snapshot must remain immutable!
    $otherDept = Department::factory()->create(['name' => 'Product', 'code' => 'PRD']);
    $otherPos = Position::factory()->create(['department_id' => $otherDept->id, 'title' => 'Product Manager', 'level' => 3]);
    $requesterEmployee->update(['department_id' => $otherDept->id, 'position_id' => $otherPos->id]);
    $asset->update(['name' => 'Renamed Asset']);

    $this->getJson("/api/v1/approvals/{$approvalId}")
        ->assertOk()
        ->assertJsonPath('data.payloadSnapshot.requester.department', 'Engineering')
        ->assertJsonPath('data.payloadSnapshot.requester.position', 'Backend Developer')
        ->assertJsonPath('data.payloadSnapshot.target.name', 'MacBook Pro 14"');
});

test('submission validates target asset state, active requester, chain availability, and submit-on-behalf RBAC', function () {
    $dept = Department::factory()->create();
    $pos = Position::factory()->create(['department_id' => $dept->id, 'level' => 1]);
    $proj = Project::factory()->create(['department_id' => $dept->id]);

    $empUser = User::factory()->create();
    $empUser->assignRole(RoleName::Employee->value);
    $emp = Employee::factory()->create([
        'user_id' => $empUser->id,
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $otherEmp = Employee::factory()->create([
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $assignedAsset = Asset::factory()->assignedTo($otherEmp)->create();

    Sanctum::actingAs($empUser);

    // Regular employee cannot submit on behalf of another employee.
    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'requesterEmployeeId' => $otherEmp->id,
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    // Cannot request asset_assignment for an already assigned asset.
    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $assignedAsset->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['targetId']]]);

    // Cannot submit for a requestType with no active chain steps.
    ApprovalChain::query()
        ->where('request_type', ApprovalRequestType::AssetReturn->value)
        ->update(['is_active' => false]);

    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetReturn->value,
        'targetId' => $assignedAsset->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['requestType']]]);

    // HR Staff can submit on behalf of an active employee.
    $hrUser = User::factory()->create();
    $hrUser->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hrUser);

    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'requesterEmployeeId' => $emp->id,
        'reason' => 'Annual leave',
    ])
        ->assertCreated()
        ->assertJsonPath('data.requesterEmployeeId', (string) $emp->id);
});

test('scoped listing enforces my-requests, pending-my-approval step authority, and all tab RBAC', function () {
    $dept = Department::factory()->create(['name' => 'Operations', 'code' => 'OPS']);
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $staffPos = Position::factory()->create(['department_id' => $dept->id, 'title' => 'Staff', 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'title' => 'Team Lead', 'level' => 2]);
    $mgrPos = Position::factory()->create(['department_id' => $dept->id, 'title' => 'Manager', 'level' => 3]);

    // Deactivate AssetAssignment extra chains to test a crisp 2-step chain cleanly.
    ApprovalChain::query()->where('request_type', ApprovalRequestType::AssetAssignment->value)->delete();
    ApprovalChain::factory()->create([
        'name' => 'Team Lead Step',
        'request_type' => ApprovalRequestType::AssetAssignment,
        'step_order' => 1,
        'required_position_level' => 2,
        'required_role' => RoleName::Manager->value,
        'is_active' => true,
    ]);
    ApprovalChain::factory()->create([
        'name' => 'Inventory Step',
        'request_type' => ApprovalRequestType::AssetAssignment,
        'step_order' => 2,
        'required_position_level' => null,
        'required_role' => RoleName::InventoryStaff->value,
        'is_active' => true,
    ]);

    $leadUser = User::factory()->create();
    $leadUser->assignRole(RoleName::Manager->value);
    $leadEmp = Employee::factory()->create([
        'user_id' => $leadUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $otherMgrUser = User::factory()->create();
    $otherMgrUser->assignRole(RoleName::Manager->value);
    $otherMgrEmp = Employee::factory()->create([
        'user_id' => $otherMgrUser->id,
        'department_id' => $dept->id,
        'position_id' => $mgrPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $inventoryUser = User::factory()->create();
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    Employee::factory()->create([
        'user_id' => $inventoryUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $requesterUser = User::factory()->create();
    $requesterUser->assignRole(RoleName::Employee->value);
    $requesterEmp = Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $leadEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $otherRequesterUser = User::factory()->create();
    $otherRequesterUser->assignRole(RoleName::Employee->value);
    $otherRequesterEmp = Employee::factory()->create([
        'user_id' => $otherRequesterUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $otherMgrEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset1 = Asset::factory()->create(['status' => AssetStatus::Available]);
    $asset2 = Asset::factory()->create(['status' => AssetStatus::Available]);

    Sanctum::actingAs($requesterUser);
    $req1Id = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset1->id,
    ])->assertCreated()->json('data.id');

    Sanctum::actingAs($otherRequesterUser);
    $req2Id = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset2->id,
    ])->assertCreated()->json('data.id');

    // Requester 1 sees only req1 in my-requests, cannot access tab=all, cannot view req2 detail.
    Sanctum::actingAs($requesterUser);
    $this->getJson('/api/v1/approvals?tab=my-requests')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.id', $req1Id);

    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonPath('meta.total', 0);

    $this->getJson('/api/v1/approvals?tab=all')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->getJson("/api/v1/approvals/{$req2Id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    // Lead 1 sees ONLY req1 in pending-my-approval, not req2 (assigned to otherMgrEmp).
    Sanctum::actingAs($leadUser);
    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.id', $req1Id);

    $this->getJson('/api/v1/approvals?tab=all')
        ->assertForbidden();

    // Inventory Staff sees NOTHING while requests are on step 1!
    Sanctum::actingAs($inventoryUser);
    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonPath('meta.total', 0);

    // Advance req1 to step 2 -> Inventory Staff NOW sees req1 in pending-my-approval, Lead 1 does not!
    $req1 = ApprovalRequest::query()->findOrFail($req1Id);
    $req1->steps()->where('step_order', 1)->update(['status' => ApprovalStepStatus::Approved->value]);
    $req1->update(['current_step_order' => 2]);

    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.id', $req1Id);

    Sanctum::actingAs($leadUser);
    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonPath('meta.total', 0);

    // HR Staff and Super Admin can view tab=all and inspect any detail.
    $hrUser = User::factory()->create();
    $hrUser->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hrUser);

    $this->getJson('/api/v1/approvals?tab=all')
        ->assertOk()
        ->assertJsonPath('meta.total', 2);

    $this->getJson("/api/v1/approvals/{$req2Id}")
        ->assertOk()
        ->assertJsonPath('data.id', $req2Id);
});

test('approval submission enforces payload size, key count, depth, key name, and string caps', function (array $payload) {
    $dept = Department::factory()->create();
    $pos = Position::factory()->create(['department_id' => $dept->id, 'level' => 1]);
    $proj = Project::factory()->create(['department_id' => $dept->id]);

    $empUser = User::factory()->create();
    $empUser->assignRole(RoleName::Employee->value);
    Employee::factory()->create([
        'user_id' => $empUser->id,
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    Sanctum::actingAs($empUser);

    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'payload' => $payload,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['payload']]]);
})->with([
    'oversized payload bytes' => [array_fill_keys(array_map(fn (int $i): string => "k{$i}", range(1, 10)), str_repeat('a', 450))],
    'too many keys' => [array_fill_keys(array_map(fn (int $i): string => "key_{$i}", range(1, 21)), 'ok')],
    'depth exceeds 2' => [['nested' => ['deeper' => ['tooDeep' => true]]]],
    'forbidden proto key' => [['__proto__' => ['admin' => true]]],
    'invalid key characters' => [['bad key!' => 'value']],
    'string value exceeds 500 chars' => [['note' => str_repeat('x', 501)]],
]);
