<?php

use App\Enums\ApprovalRequestType;
use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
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

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(ApprovalChainSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('backend blocks duplicate employee, asset, and approval chain submissions with 422', function () {
    $dept = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $pos = Position::factory()->create(['department_id' => $dept->id, 'title' => 'Developer', 'level' => 1]);
    $proj = Project::factory()->create(['department_id' => $dept->id]);

    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    // 1. Duplicate Employee employeeNumber / email blocked cleanly with 422.
    $empPayload = [
        'employeeNumber' => 'EMP-99001',
        'fullName' => 'Andi Wijaya',
        'email' => 'andi.dup@emptrack.test',
        'phone' => '+6281234567890',
        'departmentId' => $dept->id,
        'positionId' => $pos->id,
        'projectId' => $proj->id,
        'status' => EmployeeStatus::Active->value,
        'hireDate' => '2026-01-10',
    ];
    $this->postJson('/api/v1/employees', $empPayload)->assertCreated();
    $this->postJson('/api/v1/employees', $empPayload)
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');

    expect(Employee::query()->where('employee_number', 'EMP-99001')->count())->toBe(1);

    // 2. Duplicate Asset serialNumber / assetTag blocked cleanly with 422.
    $assetPayload = [
        'assetTag' => 'AST-99001',
        'name' => 'MacBook Pro 14',
        'category' => AssetCategory::Laptop->value,
        'model' => 'Apple M3 Pro',
        'serialNumber' => 'SN-DUP-99001',
        'status' => AssetStatus::Available->value,
        'purchaseDate' => '2026-01-10',
        'purchaseCost' => 30000000,
    ];
    $this->postJson('/api/v1/assets', $assetPayload)->assertCreated();
    $this->postJson('/api/v1/assets', $assetPayload)
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');

    expect(Asset::query()->where('serial_number', 'SN-DUP-99001')->count())->toBe(1);

    // 3. Duplicate ApprovalChain stepOrder in same requestType blocked cleanly with 422.
    $this->postJson('/api/v1/approval-chains', [
        'name' => 'Duplicate Step',
        'requestType' => ApprovalRequestType::Leave->value,
        'stepOrder' => 1,
        'requiredRole' => RoleName::Manager->value,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');

    expect(
        ApprovalChain::query()
            ->where('request_type', ApprovalRequestType::Leave->value)
            ->where('step_order', 1)
            ->count()
    )->toBe(1);
});

test('backend prevents double asset assignment and double approval step execution', function () {
    $dept = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $proj = Project::factory()->create(['department_id' => $dept->id]);
    $staffPos = Position::factory()->create(['department_id' => $dept->id, 'title' => 'Developer', 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $dept->id, 'title' => 'Team Lead', 'level' => 2]);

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

    $inventoryUser = User::factory()->create();
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);

    // 1. Double assign protection.
    $assetForDirectAssign = Asset::factory()->create(['status' => AssetStatus::Available]);
    Sanctum::actingAs($inventoryUser);

    $this->postJson("/api/v1/assets/{$assetForDirectAssign->id}/assign", [
        'employeeId' => $requesterEmp->id,
    ])->assertOk();

    $this->postJson("/api/v1/assets/{$assetForDirectAssign->id}/assign", [
        'employeeId' => $requesterEmp->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');

    expect(AssetAssignment::query()->where('asset_id', $assetForDirectAssign->id)->count())->toBe(1);

    // 2. Double approval step action protection.
    $assetForApproval = Asset::factory()->create(['status' => AssetStatus::Available]);
    Sanctum::actingAs($requesterUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $assetForApproval->id,
    ])->assertCreated()->json('data.id');

    // Step 1 actor approves once -> second immediate click fails 403 (step already moved to step 2).
    Sanctum::actingAs($leadUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])->assertOk();
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])->assertForbidden();

    // Step 2 actor approves once -> second immediate click fails 422 (request finalized).
    Sanctum::actingAs($inventoryUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])->assertOk();
    $this->postJson("/api/v1/approvals/{$approvalId}/action", ['action' => 'approve'])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');

    expect(AssetAssignment::query()->where('asset_id', $assetForApproval->id)->count())->toBe(1);
});
