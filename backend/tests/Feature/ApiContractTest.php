<?php

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Enums\AssetStatus;
use App\Enums\RoleName;
use App\Http\Resources\ApprovalRequestResource;
use App\Http\Resources\ApprovalStepResource;
use App\Http\Resources\AssetResource;
use App\Http\Resources\EmployeeResource;
use App\Http\Resources\UserResource;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function (): void {
    $this->seed(RoleAndPermissionSeeder::class);
});

test('employee resource returns null projectId when unset and omits unloaded relations without extra queries', function () {
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id]);
    $employee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => null,
    ]);

    $freshEmployee = Employee::query()->findOrFail($employee->id);
    $request = Request::create('/api/v1/employees', 'GET');

    DB::flushQueryLog();
    DB::enableQueryLog();
    $payload = (new EmployeeResource($freshEmployee))->resolve($request);
    $queries = DB::getQueryLog();
    DB::disableQueryLog();

    expect(array_column($queries, 'query'))->toBe([])
        ->and($payload['id'])->toBe((string) $employee->id)
        ->and($payload['projectId'])->toBeNull()
        ->and(array_key_exists('department', $payload))->toBeFalse()
        ->and(array_key_exists('position', $payload))->toBeFalse()
        ->and(array_key_exists('project', $payload))->toBeFalse()
        ->and(array_key_exists('manager', $payload))->toBeFalse();
});

test('asset, approval, and user resources omit unloaded relations without N+1 queries', function () {
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id, 'level' => 3]);
    $employee = Employee::factory()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
    ]);
    $asset = Asset::factory()->create([
        'status' => AssetStatus::Assigned,
        'assigned_to_id' => $employee->id,
        'assigned_at' => now()->toDateString(),
    ]);
    $user = User::factory()->create();
    $user->assignRole(RoleName::SuperAdmin->value);

    $approvalRequest = ApprovalRequest::query()->create([
        'requester_employee_id' => $employee->id,
        'request_type' => ApprovalRequestType::Leave,
        'target_id' => null,
        'status' => ApprovalRequestStatus::Pending,
        'current_step_order' => 1,
        'payload_snapshot' => ['details' => []],
        'submitted_at' => now(),
    ]);
    $approvalStep = ApprovalStep::query()->create([
        'approval_request_id' => $approvalRequest->id,
        'step_order' => 1,
        'approver_employee_id' => $employee->id,
        'required_role' => RoleName::Manager->value,
        'required_position_level' => 3,
        'status' => ApprovalStepStatus::Pending,
    ]);

    $freshAsset = Asset::query()->findOrFail($asset->id);
    $freshRequest = ApprovalRequest::query()->findOrFail($approvalRequest->id);
    $freshStep = ApprovalStep::query()->findOrFail($approvalStep->id);
    $freshUser = User::query()->findOrFail($user->id);

    $user->loadMissing(['roles:id,name', 'employee.position:id,level']);
    app(PermissionRegistrar::class)->getPermissions();
    $request = Request::create('/api/v1/test', 'GET');
    $request->setUserResolver(static fn (): User => $user);

    DB::flushQueryLog();
    DB::enableQueryLog();
    $assetPayload = (new AssetResource($freshAsset))->resolve($request);
    $requestPayload = (new ApprovalRequestResource($freshRequest))->resolve($request);
    $stepPayload = (new ApprovalStepResource($freshStep))->resolve($request);
    $userPayload = (new UserResource($freshUser))->resolve($request);
    $queries = DB::getQueryLog();
    DB::disableQueryLog();

    expect(array_column($queries, 'query'))->toBe([])
        ->and(array_key_exists('assignedTo', $assetPayload))->toBeFalse()
        ->and(array_key_exists('requester', $requestPayload))->toBeFalse()
        ->and(array_key_exists('steps', $requestPayload))->toBeFalse()
        ->and($requestPayload['canAct'])->toBeFalse()
        ->and(array_key_exists('approver', $stepPayload))->toBeFalse()
        ->and($userPayload['id'])->toBe((string) $user->id)
        ->and(array_key_exists('roles', $userPayload))->toBeFalse()
        ->and(array_key_exists('permissions', $userPayload))->toBeFalse();
});

test('standardized list endpoints return pageSize default 20 and totalPages 0 when empty', function () {
    $superAdmin = User::factory()->create();
    $superAdmin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($superAdmin);

    foreach (['/api/v1/departments', '/api/v1/positions', '/api/v1/projects', '/api/v1/employees', '/api/v1/assets'] as $uri) {
        $this->getJson($uri)
            ->assertOk()
            ->assertJsonMissingPath('links')
            ->assertJsonPath('meta.page', 1)
            ->assertJsonPath('meta.pageSize', 20)
            ->assertJsonPath('meta.total', 0)
            ->assertJsonPath('meta.totalPages', 0);
    }

    $this->getJson('/api/v1/users?search=__nonexistent__')
        ->assertOk()
        ->assertJsonMissingPath('links')
        ->assertJsonPath('meta.page', 1)
        ->assertJsonPath('meta.pageSize', 20)
        ->assertJsonPath('meta.total', 0)
        ->assertJsonPath('meta.totalPages', 0);
});
