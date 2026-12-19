<?php

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\ApprovalChain;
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
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function (): void {
    Cache::flush();
    app(PermissionRegistrar::class)->forgetCachedPermissions();
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(ApprovalChainSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('5-role permission matrix matches RoleAndPermissionSeeder across read and write endpoints', function (
    string $roleName,
    bool $canManageUsers,
    bool $canViewDepartments,
    bool $canManageDepartments,
    bool $canViewPositions,
    bool $canManagePositions,
    bool $canViewProjects,
    bool $canManageProjects,
    bool $canManageEmployees,
    bool $canManageAssets,
    bool $canManageApprovals,
    bool $canApprove,
) {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create(['department_id' => $department->id, 'title' => 'Developer', 'level' => 1]);
    $project = Project::factory()->create(['department_id' => $department->id]);
    $chain = ApprovalChain::factory()->create([
        'request_type' => ApprovalRequestType::AssetReturn,
        'step_order' => 1,
        'required_role' => RoleName::Manager->value,
    ]);

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    $actorEmployee = Employee::factory()->create([
        'user_id' => $actor->id,
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);

    $otherEmployee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);

    Sanctum::actingAs($actor);

    $this->getJson('/api/v1/users')->assertStatus($canManageUsers ? 200 : 403);
    $this->getJson('/api/v1/departments')->assertStatus($canViewDepartments ? 200 : 403);
    $this->postJson('/api/v1/departments', ['name' => 'New Dept', 'code' => 'NWD'])
        ->assertStatus($canManageDepartments ? 201 : 403);
    $this->getJson('/api/v1/positions')->assertStatus($canViewPositions ? 200 : 403);
    $this->postJson('/api/v1/positions', ['departmentId' => $department->id, 'title' => 'QA', 'level' => 1])
        ->assertStatus($canManagePositions ? 201 : 403);
    $this->getJson('/api/v1/projects')->assertStatus($canViewProjects ? 200 : 403);
    $this->postJson('/api/v1/projects', [
        'projectCode' => 'PRJ-9991',
        'name' => 'Matrix Project',
        'departmentId' => $department->id,
        'startDate' => '2026-01-01',
    ])->assertStatus($canManageProjects ? 201 : 403);

    $this->getJson('/api/v1/employees')->assertOk();
    $this->getJson('/api/v1/employees/check-email?email=matrix@emptrack.test')
        ->assertStatus($canManageEmployees ? 200 : 403);
    $this->postJson('/api/v1/employees', [
        'employeeNumber' => 'EMP-99991',
        'fullName' => 'Matrix Employee',
        'email' => 'matrix.emp@emptrack.test',
        'phone' => '+62 812-0000-1111',
        'departmentId' => $department->id,
        'positionId' => $position->id,
        'status' => EmployeeStatus::Active->value,
        'hireDate' => '2026-01-01',
        'projectId' => $project->id,
    ])->assertStatus($canManageEmployees ? 201 : 403);

    $this->getJson('/api/v1/assets')->assertOk();
    $this->postJson('/api/v1/assets', [
        'name' => 'Matrix Laptop',
        'category' => AssetCategory::Laptop->value,
        'model' => 'ThinkPad',
        'serialNumber' => 'SN-MTX-001',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-01-01',
        'purchaseCost' => 20000000,
    ])->assertStatus($canManageAssets ? 201 : 403);
    $this->postJson("/api/v1/assets/{$asset->id}/assign", ['employeeId' => $actorEmployee->id])
        ->assertStatus($canManageAssets ? 200 : 403);

    $this->getJson('/api/v1/approval-chains')->assertOk();
    $this->patchJson("/api/v1/approval-chains/{$chain->id}", ['name' => 'Updated Chain'])
        ->assertStatus($canManageApprovals ? 200 : 403);
    $this->getJson('/api/v1/approvals?tab=all')->assertStatus($canManageApprovals ? 200 : 403);
    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'requesterEmployeeId' => $otherEmployee->id,
    ])->assertStatus($canManageApprovals ? 201 : 403);

    // Confirm Gate::authorize('approve', ...) enforces approvals.approve on action endpoint.
    $requesterUser = User::factory()->create();
    $requesterUser->assignRole(RoleName::Employee->value);
    $requesterEmp = Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
    ]);
    Sanctum::actingAs($requesterUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'reason' => 'Test leave',
    ])->assertCreated()->json('data.id');

    Sanctum::actingAs($actor);
    $actionResponse = $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve']);
    if (! $canApprove) {
        $actionResponse->assertForbidden()->assertJsonPath('error.code', 'FORBIDDEN');
    } else {
        // Callers with approvals.approve pass the permission gate (either succeeding or failing step-level authority check).
        expect($actionResponse->status())->toBeIn([200, 403]);
    }
})->with([
    'Super Admin' => [RoleName::SuperAdmin->value, true, true, true, true, true, true, true, true, true, true, true],
    'HR Staff' => [RoleName::HrStaff->value, false, true, true, true, true, true, true, true, false, true, true],
    'Inventory Staff' => [RoleName::InventoryStaff->value, false, true, false, false, false, true, false, false, true, false, true],
    'Manager' => [RoleName::Manager->value, false, true, false, true, false, true, false, false, false, false, true],
    'Employee' => [RoleName::Employee->value, false, false, false, false, false, false, false, false, false, false, false],
]);

test('employee role is strictly self-scoped on employees, assets, history, and dashboard and masks sensitive fields', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $fin = Department::factory()->create(['name' => 'Finance', 'code' => 'FIN']);
    $engPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Developer', 'level' => 1]);
    $finPos = Position::factory()->create(['department_id' => $fin->id, 'title' => 'Accountant', 'level' => 1]);
    $engProj = Project::factory()->create(['department_id' => $eng->id]);
    $finProj = Project::factory()->create(['department_id' => $fin->id]);

    $admin = User::factory()->create(['name' => 'Inventory Admin', 'email' => 'secret.admin@emptrack.test']);
    $admin->assignRole(RoleName::InventoryStaff->value);

    $employeeUser = User::factory()->create(['email' => 'self@emptrack.test']);
    $employeeUser->assignRole(RoleName::Employee->value);
    $selfEmployee = Employee::factory()->create([
        'user_id' => $employeeUser->id,
        'email' => 'self@emptrack.test',
        'full_name' => 'Self Employee',
        'department_id' => $eng->id,
        'position_id' => $engPos->id,
        'project_id' => $engProj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $otherEmployee = Employee::factory()->create([
        'email' => 'other@emptrack.test',
        'full_name' => 'Other Employee',
        'department_id' => $fin->id,
        'position_id' => $finPos->id,
        'project_id' => $finProj->id,
        'status' => EmployeeStatus::OnLeave,
    ]);

    $ownAsset = Asset::factory()->assignedTo($selfEmployee)->create([
        'asset_tag' => 'AST-SELF-1',
        'purchase_cost' => 35000000,
        'notes' => 'Confidential procurement note',
    ]);
    $otherAsset = Asset::factory()->assignedTo($otherEmployee)->create([
        'asset_tag' => 'AST-OTHER-1',
        'purchase_cost' => 99000000,
    ]);
    $availableAsset = Asset::factory()->create([
        'asset_tag' => 'AST-FREE-1',
        'status' => AssetStatus::Available,
        'purchase_cost' => 15000000,
    ]);

    // Previous assignment on ownAsset belonging to otherEmployee must stay hidden from selfEmployee.
    AssetAssignment::query()->create([
        'asset_id' => $ownAsset->id,
        'employee_id' => $otherEmployee->id,
        'assigned_by_id' => $admin->id,
        'assigned_at' => now()->subMonths(6),
        'returned_at' => now()->subMonths(1),
        'employee_snapshot' => [
            'id' => (string) $otherEmployee->id,
            'employeeNumber' => $otherEmployee->employee_number,
            'fullName' => $otherEmployee->full_name,
            'email' => $otherEmployee->email,
            'department' => 'Finance',
            'position' => 'Accountant',
        ],
        'asset_snapshot' => ['id' => (string) $ownAsset->id, 'assetTag' => $ownAsset->asset_tag],
        'assigned_by_snapshot' => ['id' => (string) $admin->id, 'name' => $admin->name, 'email' => $admin->email],
        'notes' => 'Previous internal handoff',
    ]);

    AssetAssignment::query()->create([
        'asset_id' => $ownAsset->id,
        'employee_id' => $selfEmployee->id,
        'assigned_by_id' => $admin->id,
        'assigned_at' => now()->subDays(5),
        'returned_at' => null,
        'employee_snapshot' => [
            'id' => (string) $selfEmployee->id,
            'employeeNumber' => $selfEmployee->employee_number,
            'fullName' => $selfEmployee->full_name,
            'email' => $selfEmployee->email,
            'department' => 'Engineering',
            'position' => 'Developer',
        ],
        'asset_snapshot' => ['id' => (string) $ownAsset->id, 'assetTag' => $ownAsset->asset_tag],
        'assigned_by_snapshot' => ['id' => (string) $admin->id, 'name' => $admin->name, 'email' => $admin->email],
        'notes' => 'Internal inventory note',
    ]);

    Sanctum::actingAs($employeeUser);

    // Employees scoping & IDOR checks.
    $this->getJson('/api/v1/employees')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.id', (string) $selfEmployee->id);

    $this->getJson('/api/v1/employees?filter[department]=Finance')
        ->assertOk()
        ->assertJsonPath('meta.total', 0);

    $this->getJson("/api/v1/employees/{$selfEmployee->id}")
        ->assertOk()
        ->assertJsonPath('data.id', (string) $selfEmployee->id);

    $this->getJson("/api/v1/employees/{$otherEmployee->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    // Assets scoping, sorting guard, IDOR, and masking checks.
    $assetsResponse = $this->getJson('/api/v1/assets')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.id', (string) $ownAsset->id)
        ->assertJsonMissingPath('data.0.purchaseCost')
        ->assertJsonMissingPath('data.0.notes');

    expect($assetsResponse->json('data.0'))->not->toHaveKey('purchaseCost')
        ->and($assetsResponse->json('data.0'))->not->toHaveKey('notes');

    $this->getJson("/api/v1/assets?filter[assignedToId]={$otherEmployee->id}")
        ->assertOk()
        ->assertJsonPath('meta.total', 0);

    $this->getJson('/api/v1/assets?sort=-purchaseCost')
        ->assertBadRequest()
        ->assertJsonPath('error.code', 'BAD_REQUEST');

    $this->getJson("/api/v1/assets/{$ownAsset->id}")
        ->assertOk()
        ->assertJsonPath('data.id', (string) $ownAsset->id)
        ->assertJsonMissingPath('data.purchaseCost')
        ->assertJsonMissingPath('data.notes');

    $this->getJson("/api/v1/assets/{$otherAsset->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->getJson("/api/v1/assets/{$availableAsset->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    // History IDOR & snapshot masking checks.
    $this->getJson("/api/v1/assets/{$otherAsset->id}/history")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $historyResponse = $this->getJson("/api/v1/assets/{$ownAsset->id}/history")
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.employeeId', (string) $selfEmployee->id)
        ->assertJsonPath('data.0.assignedBySnapshot.name', 'Inventory Admin')
        ->assertJsonMissingPath('data.0.assignedBySnapshot.email')
        ->assertJsonMissingPath('data.0.notes');

    expect($historyResponse->json('data.0.assignedBySnapshot'))->not->toHaveKey('email')
        ->and($historyResponse->json('data.0'))->not->toHaveKey('notes');

    // Dashboard scoping & financial masking (must not touch global cache).
    $dashboard = $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 1)
        ->assertJsonPath('data.employees.active', 1)
        ->assertJsonPath('data.employees.onLeave', 0)
        ->assertJsonCount(1, 'data.employees.departments')
        ->assertJsonPath('data.employees.departments.0.department', 'Engineering')
        ->assertJsonPath('data.assets.total', 1)
        ->assertJsonPath('data.assets.assigned', 1)
        ->assertJsonPath('data.assets.available', 0)
        ->assertJsonPath('data.assets.totalValue', 0)
        ->assertJsonCount(1, 'data.recentAssets')
        ->assertJsonPath('data.recentAssets.0.id', (string) $ownAsset->id)
        ->assertJsonMissingPath('data.recentAssets.0.purchaseCost');

    expect(Cache::has(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY))->toBeFalse()
        ->and($dashboard->json('data.recentAssets.0'))->not->toHaveKey('purchaseCost');
});

test('unlinked employee sees empty lists and 403 on individual employee and asset records', function () {
    $otherEmployee = Employee::factory()->create();
    $otherAsset = Asset::factory()->assignedTo($otherEmployee)->create();

    $unlinkedEmployee = User::factory()->create();
    $unlinkedEmployee->assignRole(RoleName::Employee->value);
    Sanctum::actingAs($unlinkedEmployee);

    $this->getJson('/api/v1/employees')->assertOk()->assertJsonPath('meta.total', 0);
    $this->getJson("/api/v1/employees/{$otherEmployee->id}")->assertForbidden();
    $this->getJson('/api/v1/assets')->assertOk()->assertJsonPath('meta.total', 0);
    $this->getJson("/api/v1/assets/{$otherAsset->id}")->assertForbidden();
    $this->getJson("/api/v1/assets/{$otherAsset->id}/history")->assertForbidden();
});

test('approval snapshots mask admin and approver emails when viewed by self-scoped employee', function () {
    $dept = Department::factory()->create();
    $pos = Position::factory()->create(['department_id' => $dept->id, 'level' => 1]);
    $proj = Project::factory()->create(['department_id' => $dept->id]);

    $hrUser = User::factory()->create(['name' => 'HR Admin', 'email' => 'hr.secret@emptrack.test']);
    $hrUser->assignRole(RoleName::HrStaff->value);

    $empUser = User::factory()->create(['email' => 'worker@emptrack.test']);
    $empUser->assignRole(RoleName::Employee->value);
    $emp = Employee::factory()->create([
        'user_id' => $empUser->id,
        'email' => 'worker@emptrack.test',
        'department_id' => $dept->id,
        'position_id' => $pos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    ApprovalChain::query()->where('request_type', ApprovalRequestType::Leave->value)->delete();
    ApprovalChain::factory()->create([
        'name' => 'HR Leave Step',
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
        'required_position_level' => null,
        'required_role' => RoleName::HrStaff->value,
        'is_active' => true,
    ]);

    // HR submits on behalf of employee and approves step 1.
    Sanctum::actingAs($hrUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'requesterEmployeeId' => $emp->id,
        'reason' => 'Annual leave',
    ])->assertCreated()->json('data.id');

    $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'approve',
        'comments' => 'Approved',
    ])->assertOk()->assertJsonPath('data.status', ApprovalRequestStatus::Approved->value);

    // HR still sees full snapshot emails.
    $this->getJson("/api/v1/approvals/{$approvalId}")
        ->assertOk()
        ->assertJsonPath('data.payloadSnapshot.submittedBy.email', 'hr.secret@emptrack.test')
        ->assertJsonPath('data.steps.0.approverSnapshot.email', 'hr.secret@emptrack.test');

    // Employee sees own request, but HR's emails inside snapshots are stripped.
    Sanctum::actingAs($empUser);
    $employeeView = $this->getJson("/api/v1/approvals/{$approvalId}")
        ->assertOk()
        ->assertJsonPath('data.payloadSnapshot.requester.email', 'worker@emptrack.test')
        ->assertJsonMissingPath('data.payloadSnapshot.submittedBy.email')
        ->assertJsonMissingPath('data.steps.0.approverSnapshot.email');

    expect($employeeView->json('data.payloadSnapshot.submittedBy'))->not->toHaveKey('email')
        ->and($employeeView->json('data.steps.0.approverSnapshot'))->not->toHaveKey('email');
});

test('pending-my-approval inbox excludes requests submitted by the actor and blocks self-approval', function () {
    $dept = Department::factory()->create();
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 2]);
    $proj = Project::factory()->create(['department_id' => $dept->id]);

    ApprovalChain::query()->where('request_type', ApprovalRequestType::Leave->value)->delete();
    ApprovalChain::factory()->create([
        'name' => 'Any Manager Pool',
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
        'required_position_level' => null,
        'required_role' => RoleName::Manager->value,
        'is_active' => true,
    ]);

    $requesterMgrUser = User::factory()->create();
    $requesterMgrUser->assignRole(RoleName::Manager->value);
    Employee::factory()->create([
        'user_id' => $requesterMgrUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $peerMgrUser = User::factory()->create();
    $peerMgrUser->assignRole(RoleName::Manager->value);
    Employee::factory()->create([
        'user_id' => $peerMgrUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    Sanctum::actingAs($requesterMgrUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'reason' => 'Manager leave',
    ])->assertCreated()->json('data.id');

    $this->getJson('/api/v1/approvals?tab=my-requests')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.id', $approvalId);

    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonPath('meta.total', 0);

    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    Sanctum::actingAs($peerMgrUser);
    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.id', $approvalId);
});

test('changing Spatie role permissions takes effect immediately without editing policy code', function () {
    $department = Department::factory()->create();

    $employeeUser = User::factory()->create();
    $employeeUser->assignRole(RoleName::Employee->value);

    $hrUser = User::factory()->create();
    $hrUser->assignRole(RoleName::HrStaff->value);

    $managerUser = User::factory()->create();
    $managerUser->assignRole(RoleName::Manager->value);
    $posForApproval = Position::factory()->create(['department_id' => $department->id, 'level' => 1]);
    $projForApproval = Project::factory()->create(['department_id' => $department->id]);
    Employee::factory()->create([
        'user_id' => $employeeUser->id,
        'department_id' => $department->id,
        'position_id' => $posForApproval->id,
        'project_id' => $projForApproval->id,
        'status' => EmployeeStatus::Active,
    ]);

    // Initially Employee cannot read departments, HR cannot read users or lose approvals.manage.
    Sanctum::actingAs($employeeUser);
    $this->getJson('/api/v1/departments')->assertForbidden();
    $leaveApprovalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'reason' => 'Dynamic permission check',
    ])->assertCreated()->json('data.id');

    Sanctum::actingAs($hrUser);
    $this->getJson('/api/v1/users')->assertForbidden();
    $this->getJson('/api/v1/approvals?tab=all')->assertOk();

    // Grant departments.view to Employee, grant users.view to HR Staff, revoke approvals.manage from HR Staff, revoke approvals.approve from Manager.
    $employeeRole = Role::findByName(RoleName::Employee->value, 'web');
    $hrRole = Role::findByName(RoleName::HrStaff->value, 'web');
    $managerRole = Role::findByName(RoleName::Manager->value, 'web');

    $employeeRole->givePermissionTo('departments.view');
    $hrRole->givePermissionTo('users.view');
    $hrRole->revokePermissionTo('approvals.manage');
    $managerRole->revokePermissionTo('approvals.approve');
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    $employeeUser->refresh()->unsetRelation('roles')->unsetRelation('permissions');
    $hrUser->refresh()->unsetRelation('roles')->unsetRelation('permissions');
    $managerUser->refresh()->unsetRelation('roles')->unsetRelation('permissions');

    Sanctum::actingAs($employeeUser);
    $this->getJson('/api/v1/departments')
        ->assertOk()
        ->assertJsonPath('data.0.id', $department->id);

    Sanctum::actingAs($hrUser);
    $this->getJson('/api/v1/users')->assertOk();
    $this->getJson('/api/v1/approvals?tab=all')->assertForbidden();

    Sanctum::actingAs($managerUser);
    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonPath('meta.total', 0);
    $this->postJson("/api/v1/approvals/{$leaveApprovalId}/action", ['action' => 'approve'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    // Revoking dashboard assets/employees view scopes dashboard summary without exposing cached org metrics.
    $managerRole->revokePermissionTo('employees.view');
    app(PermissionRegistrar::class)->forgetCachedPermissions();
    $managerUser->refresh()->unsetRelation('roles')->unsetRelation('permissions');
    Employee::factory()->create();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.total', 0);
});

test('dual-role employee and manager user retains organization-wide read visibility', function () {
    $otherEmployee = Employee::factory()->create();
    $otherAsset = Asset::factory()->assignedTo($otherEmployee)->create(['purchase_cost' => 12000000]);

    $dualRoleUser = User::factory()->create();
    $dualRoleUser->assignRole([RoleName::Employee->value, RoleName::Manager->value]);
    Sanctum::actingAs($dualRoleUser);

    $this->getJson('/api/v1/employees')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.id', (string) $otherEmployee->id);

    $this->getJson("/api/v1/assets/{$otherAsset->id}")
        ->assertOk()
        ->assertJsonPath('data.purchaseCost', 12000000);
});
