<?php

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Events\ApprovalCompleted;
use App\Events\DepartmentMutated;
use App\Listeners\InvalidateDashboardCacheOnDepartmentMutation;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\ApprovalChain;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use App\Notifications\ApprovalCompletedNotification;
use App\Notifications\ApprovalRequestedNotification;
use App\Notifications\ApprovalStepAdvancedNotification;
use App\Notifications\BaseApprovalNotification;
use Database\Seeders\ApprovalChainSeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Database\QueryException;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(ApprovalChainSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('asset_return enforces ownership on submit and completion while allowing authorized submitOnBehalf', function () {
    $dept = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $staffPos = Position::factory()->create(['department_id' => $dept->id, 'title' => 'Developer', 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'title' => 'Team Lead', 'level' => 2]);

    $leadUser = User::factory()->create(['is_active' => true]);
    $leadUser->assignRole(RoleName::Manager->value);
    $leadEmp = Employee::factory()->create([
        'user_id' => $leadUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $inventoryUser = User::factory()->create(['is_active' => true]);
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    Employee::factory()->create([
        'user_id' => $inventoryUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $hrUser = User::factory()->create(['is_active' => true]);
    $hrUser->assignRole(RoleName::HrStaff->value);

    $ownerUser = User::factory()->create(['is_active' => true]);
    $ownerUser->assignRole(RoleName::Employee->value);
    $ownerEmp = Employee::factory()->create([
        'user_id' => $ownerUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $leadEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $otherUser = User::factory()->create(['is_active' => true]);
    $otherUser->assignRole(RoleName::Employee->value);
    $otherEmp = Employee::factory()->create([
        'user_id' => $otherUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $leadEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $ownerAsset = Asset::factory()->assignedTo($ownerEmp)->create();

    // Non-owner cannot submit asset_return for someone else's asset.
    Sanctum::actingAs($otherUser);
    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetReturn->value,
        'targetId' => $ownerAsset->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['targetId']]]);

    // Owner submits asset_return using default seeded 2-step chain.
    Sanctum::actingAs($ownerUser);
    $ownerApprovalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetReturn->value,
        'targetId' => $ownerAsset->id,
        'reason' => 'Upgrading laptop',
    ])
        ->assertCreated()
        ->assertJsonCount(2, 'data.steps')
        ->assertJsonPath('data.payloadSnapshot.submittedOnBehalf', false)
        ->json('data.id');

    // Step 1 approved by manager.
    Sanctum::actingAs($leadUser);
    $this->postJson("/api/v1/approvals/{$ownerApprovalId}/action", ['action' => 'approve'])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::InProgress->value);

    // Asset gets reassigned to someone else before Step 2 -> completion rejects with 422 and rolls back.
    $ownerAsset->update(['assigned_to_id' => $otherEmp->id]);

    Sanctum::actingAs($inventoryUser);
    $this->postJson("/api/v1/approvals/{$ownerApprovalId}/action", ['action' => 'approve'])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['targetId']]]);

    expect(ApprovalRequest::query()->findOrFail($ownerApprovalId)->status)
        ->toBe(ApprovalRequestStatus::InProgress);

    // Restore ownership -> final approval completes and returns asset to available.
    $ownerAsset->update(['assigned_to_id' => $ownerEmp->id]);
    $this->postJson("/api/v1/approvals/{$ownerApprovalId}/action", [
        'action' => 'approve',
        'comments' => 'Device inspected and returned',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::Approved->value);

    expect($ownerAsset->fresh()?->status)->toBe(AssetStatus::Available)
        ->and($ownerAsset->fresh()?->assigned_to_id)->toBeNull();

    // Authorized HR submitOnBehalf can submit & complete asset_return even when requester differs from assignee.
    $otherAsset = Asset::factory()->assignedTo($otherEmp)->create();
    Sanctum::actingAs($hrUser);
    $onBehalfId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetReturn->value,
        'requesterEmployeeId' => $ownerEmp->id,
        'targetId' => $otherAsset->id,
        'reason' => 'HR-initiated asset return',
    ])
        ->assertCreated()
        ->assertJsonPath('data.payloadSnapshot.submittedOnBehalf', true)
        ->json('data.id');

    Sanctum::actingAs($leadUser);
    $this->postJson("/api/v1/approvals/{$onBehalfId}/action", ['action' => 'approve'])->assertOk();

    Sanctum::actingAs($inventoryUser);
    $this->postJson("/api/v1/approvals/{$onBehalfId}/action", ['action' => 'approve'])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::Approved->value);

    expect($otherAsset->fresh()?->status)->toBe(AssetStatus::Available);
});

test('prevents duplicate pending or in_progress requests for the same request_type and target_id while allowing null target and finalized retries', function () {
    $dept = Department::factory()->create();
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $staffPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 3]);

    $leadUser = User::factory()->create(['is_active' => true]);
    $leadUser->assignRole(RoleName::Manager->value);
    $leadEmp = Employee::factory()->create([
        'user_id' => $leadUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $empUser = User::factory()->create(['is_active' => true]);
    $empUser->assignRole(RoleName::Employee->value);
    Employee::factory()->create([
        'user_id' => $empUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $leadEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);

    Sanctum::actingAs($empUser);
    $firstId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
    ])->assertCreated()->json('data.id');

    // Duplicate while pending -> 409 Conflict.
    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
    ])
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');

    // Partial unique index directly rejects duplicate insert on DB level.
    // Wrap in a nested transaction (savepoint) so PostgreSQL does not abort the outer RefreshDatabase transaction.
    expect(fn () => DB::transaction(static fn () => ApprovalRequest::factory()->create([
        'request_type' => ApprovalRequestType::AssetAssignment,
        'target_id' => $asset->id,
        'status' => ApprovalRequestStatus::InProgress,
    ])))->toThrow(QueryException::class);

    // Advance to in_progress -> still blocked with 409.
    Sanctum::actingAs($leadUser);
    $this->postJson("/api/v1/approvals/{$firstId}/action", ['action' => 'approve'])->assertOk();

    Sanctum::actingAs($empUser);
    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
    ])->assertConflict();

    // Multiple leave requests with null targetId remain allowed.
    $this->postJson('/api/v1/approvals', ['requestType' => ApprovalRequestType::Leave->value])->assertCreated();
    $this->postJson('/api/v1/approvals', ['requestType' => ApprovalRequestType::Leave->value])->assertCreated();

    // After cancelling the first request, a new request for the same target is allowed.
    $this->postJson("/api/v1/approvals/{$firstId}/cancel", ['reason' => 'Changed mind'])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::Cancelled->value);

    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
    ])->assertCreated();
});

test('approver resolution skips unlinked or inactive managers, falls back to ancestor or level pool, and handles soft-deleted target or requester with 409', function () {
    $dept = Department::factory()->create();
    $otherDept = Department::factory()->create();
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $staffPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 2]);
    $headPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 4]);

    // Ancestor head has an active user.
    $headUser = User::factory()->create(['is_active' => true]);
    $headUser->assignRole(RoleName::Manager->value);
    $headEmp = Employee::factory()->create([
        'user_id' => $headUser->id,
        'department_id' => $dept->id,
        'position_id' => $headPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    // Direct manager is unlinked (no user account) -> must be skipped to prevent deadlock!
    $unlinkedMgr = Employee::factory()->create([
        'user_id' => null,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'manager_id' => $headEmp->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $empUser = User::factory()->create(['is_active' => true]);
    $empUser->assignRole(RoleName::Employee->value);
    $emp = Employee::factory()->create([
        'user_id' => $empUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $unlinkedMgr->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);

    Sanctum::actingAs($empUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
    ])
        ->assertCreated()
        ->assertJsonPath('data.steps.0.approverEmployeeId', (string) $headEmp->id)
        ->json('data.id');

    // Now test level-only fallback pool (required_role = null, required_position_level = 3) when no dept leader has active user.
    $inactiveHeadUser = User::factory()->inactive()->create();
    $inactiveHeadUser->assignRole(RoleName::Manager->value);
    $isolatedDept = Department::factory()->create();
    $isolatedProj = Project::factory()->create(['department_id' => $isolatedDept->id]);
    $isolatedStaffPos = Position::factory()->create(['department_id' => $isolatedDept->id, 'level' => 1]);
    $isolatedMgrPos = Position::factory()->create(['department_id' => $isolatedDept->id, 'level' => 3]);

    $inactiveMgr = Employee::factory()->create([
        'user_id' => $inactiveHeadUser->id,
        'department_id' => $isolatedDept->id,
        'position_id' => $isolatedMgrPos->id,
        'project_id' => $isolatedProj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $isolatedUser = User::factory()->create(['is_active' => true]);
    $isolatedUser->assignRole(RoleName::Employee->value);
    Employee::factory()->create([
        'user_id' => $isolatedUser->id,
        'department_id' => $isolatedDept->id,
        'position_id' => $isolatedStaffPos->id,
        'project_id' => $isolatedProj->id,
        'manager_id' => $inactiveMgr->id,
        'status' => EmployeeStatus::Active,
    ]);

    ApprovalChain::query()->where('request_type', ApprovalRequestType::Leave->value)->delete();
    ApprovalChain::factory()->create([
        'name' => 'Any Level 3 Leader',
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
        'required_position_level' => 3,
        'required_role' => null,
        'is_active' => true,
    ]);

    Sanctum::actingAs($isolatedUser);
    $poolLeaveId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
    ])
        ->assertCreated()
        ->assertJsonPath('data.steps.0.approverEmployeeId', null)
        ->json('data.id');

    // Cross-department active level 4 manager sees the level-only fallback request in pending-my-approval and can approve it.
    Sanctum::actingAs($headUser);
    $this->getJson('/api/v1/approvals?tab=pending-my-approval')
        ->assertOk()
        ->assertJsonFragment(['id' => $poolLeaveId]);

    $this->postJson("/api/v1/approvals/{$poolLeaveId}/action", ['action' => 'approve'])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::Approved->value);

    // Soft-deleting target asset before final step returns 409 CONFLICT (not 404).
    $inventoryUser = User::factory()->create(['is_active' => true]);
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    Employee::factory()->create([
        'user_id' => $inventoryUser->id,
        'department_id' => $otherDept->id,
        'position_id' => Position::factory()->create(['department_id' => $otherDept->id, 'level' => 1])->id,
        'project_id' => Project::factory()->create(['department_id' => $otherDept->id])->id,
        'status' => EmployeeStatus::Active,
    ]);

    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])->assertOk();
    $asset->delete();

    Sanctum::actingAs($inventoryUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');

    expect(ApprovalRequest::query()->findOrFail($approvalId)->status)
        ->toBe(ApprovalRequestStatus::InProgress);

    // Soft-deleting requester employee before final step also returns 409 CONFLICT (not 404).
    $asset->restore();
    $emp->delete();

    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');
});

test('cancel, reassign (with audit log), and counts endpoints enforce RBAC, validation, and badge scoping', function () {
    $dept = Department::factory()->create();
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $staffPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 3]);

    $mgr1User = User::factory()->create(['is_active' => true]);
    $mgr1User->assignRole(RoleName::Manager->value);
    $mgr1Emp = Employee::factory()->create([
        'user_id' => $mgr1User->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $mgr2User = User::factory()->create(['is_active' => true]);
    $mgr2User->assignRole(RoleName::Manager->value);
    $mgr2Emp = Employee::factory()->create([
        'user_id' => $mgr2User->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $inactiveMgrUser = User::factory()->inactive()->create();
    $inactiveMgrUser->assignRole(RoleName::Manager->value);
    $inactiveMgrEmp = Employee::factory()->create([
        'user_id' => $inactiveMgrUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $employeeNoApproveUser = User::factory()->create(['is_active' => true]);
    $employeeNoApproveUser->assignRole(RoleName::Employee->value);
    $employeeNoApproveEmp = Employee::factory()->create([
        'user_id' => $employeeNoApproveUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $requesterUser = User::factory()->create(['is_active' => true]);
    $requesterUser->assignRole(RoleName::Employee->value);
    $requesterEmp = Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $mgr1Emp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $hrUser = User::factory()->create(['is_active' => true]);
    $hrUser->assignRole(RoleName::HrStaff->value);

    Notification::fake();

    Sanctum::actingAs($requesterUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'reason' => 'Family trip',
    ])->assertCreated()->json('data.id');

    // Counts check for requester, assigned manager, peer manager, and HR.
    $this->getJson('/api/v1/approvals/counts')
        ->assertOk()
        ->assertExactJson([
            'data' => [
                'pendingMyApproval' => 0,
                'myRequestsPending' => 1,
                'allPending' => null,
            ],
        ]);

    Sanctum::actingAs($mgr1User);
    $this->getJson('/api/v1/approvals/counts')
        ->assertOk()
        ->assertExactJson([
            'data' => [
                'pendingMyApproval' => 1,
                'myRequestsPending' => 0,
                'allPending' => null,
            ],
        ]);

    // Non-admin/non-requester cannot cancel or reassign.
    $this->postJson("/api/v1/approvals/{$approvalId}/cancel")->assertForbidden();
    $this->postJson("/api/v1/approvals/{$approvalId}/reassign", [
        'approverEmployeeId' => $mgr2Emp->id,
    ])->assertForbidden();

    // HR can see allPending and reassign step 1.
    Sanctum::actingAs($hrUser);
    $this->getJson('/api/v1/approvals/counts')
        ->assertOk()
        ->assertExactJson([
            'data' => [
                'pendingMyApproval' => 0,
                'myRequestsPending' => 0,
                'allPending' => 1,
            ],
        ]);

    // Reassign validations: inactive user, employee without approvals.approve, and requester self-assignment.
    $this->postJson("/api/v1/approvals/{$approvalId}/reassign", [
        'approverEmployeeId' => $inactiveMgrEmp->id,
    ])->assertUnprocessable();

    $this->postJson("/api/v1/approvals/{$approvalId}/reassign", [
        'approverEmployeeId' => $employeeNoApproveEmp->id,
    ])->assertUnprocessable();

    $this->postJson("/api/v1/approvals/{$approvalId}/reassign", [
        'approverEmployeeId' => $requesterEmp->id,
    ])->assertUnprocessable();

    // Valid reassign writes audit log and notifies new approver.
    Log::spy();
    $this->postJson("/api/v1/approvals/{$approvalId}/reassign", [
        'approverEmployeeId' => $mgr2Emp->id,
        'reason' => 'Manager 1 is on leave',
    ])
        ->assertOk()
        ->assertJsonPath('data.steps.0.approverEmployeeId', (string) $mgr2Emp->id);

    Log::shouldHaveReceived('info')
        ->with('approval.step_reassigned', Mockery::on(function (array $context) use ($approvalId, $mgr1Emp, $mgr2Emp, $hrUser): bool {
            return $context['approvalRequestId'] === $approvalId
                && $context['previousApproverEmployeeId'] === (string) $mgr1Emp->id
                && $context['newApproverEmployeeId'] === (string) $mgr2Emp->id
                && $context['reassignedByUserId'] === (string) $hrUser->id
                && $context['reason'] === 'Manager 1 is on leave';
        }))
        ->once();

    Notification::assertSentTo($mgr2User, ApprovalRequestedNotification::class);

    // Manager 1 lost authority; Manager 2 now sees badge count = 1.
    Sanctum::actingAs($mgr1User);
    $this->getJson('/api/v1/approvals/counts')
        ->assertOk()
        ->assertJsonPath('data.pendingMyApproval', 0);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])->assertForbidden();

    Sanctum::actingAs($mgr2User);
    $this->getJson('/api/v1/approvals/counts')
        ->assertOk()
        ->assertJsonPath('data.pendingMyApproval', 1);

    // HR cancels request -> pending steps become skipped, finalized request cannot be cancelled/reassigned again.
    Sanctum::actingAs($hrUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/cancel", ['reason' => 'Duplicate schedule'])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::Cancelled->value)
        ->assertJsonPath('data.steps.0.status', ApprovalStepStatus::Skipped->value)
        ->assertJsonPath('data.steps.0.comments', 'Duplicate schedule');

    $this->postJson("/api/v1/approvals/{$approvalId}/cancel")->assertUnprocessable();
    $this->postJson("/api/v1/approvals/{$approvalId}/reassign", [
        'approverEmployeeId' => $mgr1Emp->id,
    ])->assertUnprocessable();
});

test('approval chain endpoints validate requestType filter and align requiredPositionLevel to position level 1..4', function () {
    $admin = User::factory()->create(['is_active' => true]);
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    $this->getJson('/api/v1/approval-chains?requestType=invalid_type')
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['requestType']]]);

    $this->postJson('/api/v1/approval-chains', [
        'name' => 'Too High Level',
        'requestType' => ApprovalRequestType::Leave->value,
        'stepOrder' => 10,
        'requiredPositionLevel' => 5,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['requiredPositionLevel']]]);

    $chain = ApprovalChain::query()->where('request_type', ApprovalRequestType::AssetReturn->value)->firstOrFail();

    $this->patchJson("/api/v1/approval-chains/{$chain->id}", [
        'requiredPositionLevel' => 5,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['requiredPositionLevel']]]);
});

test('approval notifications configure retry backoff afterCommit, handle null-safety, skip inactive users, and exclude requester from role pool', function () {
    $request = ApprovalRequest::factory()->create([
        'request_type' => ApprovalRequestType::Leave,
        'status' => ApprovalRequestStatus::Cancelled,
        'payload_snapshot' => [],
    ]);
    $step = ApprovalStep::factory()->create([
        'approval_request_id' => $request->id,
        'step_order' => 1,
        'approver_snapshot' => null,
        'comments' => null,
    ]);

    $requested = new ApprovalRequestedNotification($request, $step);
    $advanced = new ApprovalStepAdvancedNotification($request, $step, $step);
    $completed = new ApprovalCompletedNotification($request, $step);
    $dummyUser = User::factory()->make(['is_active' => true]);
    $inactiveUser = User::factory()->make(['is_active' => false]);

    $queuedJob = new SendQueuedNotifications($dummyUser, $requested);

    expect($requested)->toBeInstanceOf(ShouldQueueAfterCommit::class)
        ->and($requested->tries)->toBe(3)
        ->and($requested->backoff)->toBe([10, 60, 300])
        ->and($requested->afterCommit)->toBeTrue()
        ->and($requested->queue)->toBe(BaseApprovalNotification::QUEUE_NAME)
        ->and($queuedJob->tries)->toBe(3)
        ->and($queuedJob->backoff())->toBe([10, 60, 300])
        ->and($queuedJob->afterCommit)->toBeTrue()
        ->and($requested->shouldSend($dummyUser, 'mail'))->toBeTrue()
        ->and($requested->shouldSend($inactiveUser, 'mail'))->toBeFalse()
        ->and($requested->via($dummyUser))->toBe(['mail', 'database'])
        ->and($advanced->toMail($dummyUser)->subject)->toContain('Step 1')
        ->and($completed->toMail($dummyUser)->subject)->toContain('Request Cancelled');

    // Role pool listener must exclude the requester AND skip inactive assigned approvers.
    Notification::fake();

    $dept = Department::factory()->create();
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 2]);

    ApprovalChain::query()->where('request_type', ApprovalRequestType::Leave->value)->delete();
    ApprovalChain::factory()->create([
        'name' => 'Manager Pool',
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
        'required_position_level' => null,
        'required_role' => RoleName::Manager->value,
        'is_active' => true,
    ]);

    $requesterMgrUser = User::factory()->create(['is_active' => true]);
    $requesterMgrUser->assignRole(RoleName::Manager->value);
    Employee::factory()->create([
        'user_id' => $requesterMgrUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $peerMgrUser = User::factory()->create(['is_active' => true]);
    $peerMgrUser->assignRole(RoleName::Manager->value);
    Employee::factory()->create([
        'user_id' => $peerMgrUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $inactiveMgrUser = User::factory()->inactive()->create();
    $inactiveMgrUser->assignRole(RoleName::Manager->value);

    Sanctum::actingAs($requesterMgrUser);
    $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
    ])->assertCreated();

    Notification::assertSentTo($peerMgrUser, ApprovalRequestedNotification::class);
    Notification::assertNotSentTo($requesterMgrUser, ApprovalRequestedNotification::class);
    Notification::assertNotSentTo($inactiveMgrUser, ApprovalRequestedNotification::class);

    // Inactive requester does NOT receive ApprovalCompletedNotification (no mail route fallback).
    $inactiveReqUser = User::factory()->inactive()->create();
    $inactiveReqEmp = Employee::factory()->create([
        'user_id' => $inactiveReqUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
    ]);
    $inactiveRequest = ApprovalRequest::factory()->create([
        'requester_employee_id' => $inactiveReqEmp->id,
        'status' => ApprovalRequestStatus::Approved,
    ]);
    $inactiveFinalStep = ApprovalStep::factory()->create([
        'approval_request_id' => $inactiveRequest->id,
        'step_order' => 1,
        'status' => ApprovalStepStatus::Approved,
    ]);

    ApprovalCompleted::dispatch($inactiveRequest, $inactiveFinalStep);
    Notification::assertNotSentTo($inactiveReqUser, ApprovalCompletedNotification::class);
    Notification::assertNothingSentTo($inactiveReqUser);
});

test('in-app notifications persist via database channel and support scoped listing, read, and read-all endpoints', function () {
    // Force sync queue so the database channel executes deterministically even when CI sets QUEUE_CONNECTION=redis.
    config()->set('queue.default', 'sync');
    Mail::fake();

    $this->getJson('/api/v1/notifications')->assertUnauthorized();

    $dept = Department::factory()->create();
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $staffPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'level' => 3]);

    $leadUser = User::factory()->create(['is_active' => true]);
    $leadUser->assignRole(RoleName::Manager->value);
    $leadEmp = Employee::factory()->create([
        'user_id' => $leadUser->id,
        'department_id' => $dept->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $empUser = User::factory()->create(['is_active' => true]);
    $empUser->assignRole(RoleName::Employee->value);
    Employee::factory()->create([
        'user_id' => $empUser->id,
        'department_id' => $dept->id,
        'position_id' => $staffPos->id,
        'project_id' => $proj->id,
        'manager_id' => $leadEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    Sanctum::actingAs($empUser);
    $req1Id = $this->postJson('/api/v1/approvals', ['requestType' => ApprovalRequestType::Leave->value])->assertCreated()->json('data.id');
    $req2Id = $this->postJson('/api/v1/approvals', ['requestType' => ApprovalRequestType::Leave->value])->assertCreated()->json('data.id');

    // Sync queue driver creates database notifications immediately for leadUser.
    Sanctum::actingAs($leadUser);
    $list = $this->getJson('/api/v1/notifications')
        ->assertOk()
        ->assertJsonPath('meta.total', 2)
        ->assertJsonPath('meta.unreadCount', 2)
        ->assertJsonPath('data.0.data.eventType', 'approval_requested');

    $firstNotificationId = $list->json('data.0.id');
    expect($list->json('data.0.data.approvalRequestId'))->toBeIn([$req1Id, $req2Id]);

    // Other user cannot read or mark leadUser's notification as read.
    Sanctum::actingAs($empUser);
    $this->getJson('/api/v1/notifications')
        ->assertOk()
        ->assertJsonPath('meta.total', 0)
        ->assertJsonPath('meta.unreadCount', 0);
    $this->patchJson("/api/v1/notifications/{$firstNotificationId}/read")->assertNotFound();
    $this->patchJson('/api/v1/notifications/not-a-uuid/read')->assertNotFound();

    // Mark single notification as read.
    Sanctum::actingAs($leadUser);
    $this->patchJson("/api/v1/notifications/{$firstNotificationId}/read")
        ->assertOk()
        ->assertJsonPath('data.id', $firstNotificationId);

    $this->getJson('/api/v1/notifications?unreadOnly=true')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('meta.unreadCount', 1);

    // Mark all remaining notifications as read.
    $this->patchJson('/api/v1/notifications/read-all')
        ->assertOk()
        ->assertExactJson([
            'success' => true,
            'message' => 'All notifications marked as read.',
            'meta' => [
                'updatedCount' => 1,
                'unreadCount' => 0,
            ],
        ]);

    $this->getJson('/api/v1/notifications?unreadOnly=true')
        ->assertOk()
        ->assertJsonPath('meta.total', 0)
        ->assertJsonPath('meta.unreadCount', 0);
});

test('DepartmentMutated event invalidates dashboard summary cache on create, update, and delete', function () {
    expect(Event::hasListeners(DepartmentMutated::class))->toBeTrue();

    $cacheKey = InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY;
    Cache::put($cacheKey, ['stale' => true], 300);
    Cache::put('unrelated:cache:key', 'keep-me', 300);

    (new InvalidateDashboardCacheOnDepartmentMutation())->handle(new DepartmentMutated(null, 'updated'));

    expect(Cache::has($cacheKey))->toBeFalse()
        ->and(Cache::get('unrelated:cache:key'))->toBe('keep-me');

    $admin = User::factory()->create(['is_active' => true]);
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    // Warm cache.
    $this->getJson('/api/v1/dashboard/summary')->assertOk();
    expect(Cache::has($cacheKey))->toBeTrue();

    // Create invalidates cache.
    $deptId = $this->postJson('/api/v1/departments', [
        'name' => 'Research',
        'code' => 'RND',
    ])->assertCreated()->json('data.id');
    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.departments.0.department', 'Research');

    // Update invalidates cache immediately.
    $this->patchJson("/api/v1/departments/{$deptId}", [
        'name' => 'Research & Innovation',
    ])->assertOk();
    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.departments.0.department', 'Research & Innovation');

    // Delete invalidates cache immediately.
    $this->deleteJson("/api/v1/departments/{$deptId}")->assertOk();
    expect(Cache::has($cacheKey))->toBeFalse();

    $this->getJson('/api/v1/dashboard/summary')
        ->assertOk()
        ->assertJsonPath('data.employees.departments', []);
});

test('reject action requires non-empty comments and exposes accurate canAct canCancel canReassign flags', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $proj = Project::factory()->create(['department_id' => $eng->id]);
    $devPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Developer', 'level' => 1]);
    $mgrPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Manager', 'level' => 3]);

    $mgrUser = User::factory()->create(['is_active' => true]);
    $mgrUser->assignRole(RoleName::Manager->value);
    $mgr = Employee::factory()->create([
        'user_id' => $mgrUser->id,
        'department_id' => $eng->id,
        'position_id' => $mgrPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $empUser = User::factory()->create(['is_active' => true]);
    $empUser->assignRole(RoleName::Employee->value);
    Employee::factory()->create([
        'user_id' => $empUser->id,
        'department_id' => $eng->id,
        'position_id' => $devPos->id,
        'project_id' => $proj->id,
        'manager_id' => $mgr->id,
        'status' => EmployeeStatus::Active,
    ]);

    $hrUser = User::factory()->create(['is_active' => true]);
    $hrUser->assignRole(RoleName::HrStaff->value);

    Sanctum::actingAs($empUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'reason' => 'Annual family trip',
    ])
        ->assertCreated()
        ->assertJsonPath('data.canAct', false)
        ->assertJsonPath('data.canCancel', true)
        ->assertJsonPath('data.canReassign', false)
        ->json('data.id');

    // HR can view, cancel, and reassign, but cannot act on manager step 1.
    Sanctum::actingAs($hrUser);
    $this->getJson("/api/v1/approvals/{$approvalId}")
        ->assertOk()
        ->assertJsonPath('data.canAct', false)
        ->assertJsonPath('data.canCancel', true)
        ->assertJsonPath('data.canReassign', true);

    // Assigned manager can act, but cannot cancel or reassign another employee's request.
    Sanctum::actingAs($mgrUser);
    $this->getJson("/api/v1/approvals/{$approvalId}")
        ->assertOk()
        ->assertJsonPath('data.canAct', true)
        ->assertJsonPath('data.canCancel', false)
        ->assertJsonPath('data.canReassign', false);

    // Reject with missing or whitespace-only comment fails validation.
    $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'reject',
        'comments' => '   ',
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['comments']]]);

    // Reject with reason succeeds and clears all active action capabilities.
    $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'reject',
        'comments' => 'Team release deadline overlaps',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', ApprovalRequestStatus::Rejected->value)
        ->assertJsonPath('data.canAct', false)
        ->assertJsonPath('data.canCancel', false)
        ->assertJsonPath('data.canReassign', false);
});
