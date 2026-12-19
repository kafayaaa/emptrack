<?php

use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Events\EmployeeMutated;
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

test('guests receive 401 on employee detail, check-email, create, and update endpoints', function () {
    $employee = Employee::factory()->create();

    $this->getJson('/api/v1/employees/check-email?email=test@emptrack.test')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->getJson("/api/v1/employees/{$employee->id}")
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->postJson('/api/v1/employees', [])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->patchJson("/api/v1/employees/{$employee->id}", [])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');
});

test('authenticated user can view employee detail with eager-loaded relations and gets 404 when missing', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create(['department_id' => $department->id, 'title' => 'Backend Developer', 'level' => 1]);
    $managerPosition = Position::factory()->create(['department_id' => $department->id, 'title' => 'Manager', 'level' => 3]);
    $project = Project::factory()->create(['department_id' => $department->id, 'project_code' => 'PRJ-0001', 'name' => 'Core API']);

    $manager = Employee::factory()->manager()->create([
        'employee_number' => 'EMP-00001',
        'full_name' => 'Surya Pratama',
        'department_id' => $department->id,
        'position_id' => $managerPosition->id,
        'project_id' => $project->id,
    ]);

    $employee = Employee::factory()->create([
        'employee_number' => 'EMP-00002',
        'full_name' => 'Dewi Lestari',
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'manager_id' => $manager->id,
    ]);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::Employee->value);
    Sanctum::actingAs($viewer);

    $this->getJson("/api/v1/employees/{$employee->id}")
        ->assertOk()
        ->assertJsonPath('data.id', (string) $employee->id)
        ->assertJsonPath('data.department', 'Engineering')
        ->assertJsonPath('data.position', 'Backend Developer')
        ->assertJsonPath('data.project.projectCode', 'PRJ-0001')
        ->assertJsonPath('data.manager.fullName', 'Surya Pratama');

    $this->getJson('/api/v1/employees/999999')
        ->assertNotFound()
        ->assertJsonPath('error.code', 'NOT_FOUND');
});

test('check-email endpoint validates email and handles excludeId and soft-deleted records', function () {
    $existing = Employee::factory()->create(['email' => 'taken@emptrack.test']);
    $softDeleted = Employee::factory()->create(['email' => 'archived@emptrack.test']);
    $softDeleted->delete();

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($viewer);

    $this->getJson('/api/v1/employees/check-email?email=free@emptrack.test')
        ->assertOk()
        ->assertExactJson(['isUnique' => true]);

    $this->getJson('/api/v1/employees/check-email?email=TAKEN@emptrack.test')
        ->assertOk()
        ->assertExactJson(['isUnique' => false]);

    $this->getJson("/api/v1/employees/check-email?email=taken@emptrack.test&excludeId={$existing->id}")
        ->assertOk()
        ->assertExactJson(['isUnique' => true]);

    $this->getJson('/api/v1/employees/check-email?email=archived@emptrack.test')
        ->assertOk()
        ->assertExactJson(['isUnique' => false]);

    $this->getJson('/api/v1/employees/check-email?email=invalid-email')
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR');
});

test('check-email denies roles without employees.create or employees.update permission', function (string $roleName) {
    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $this->getJson('/api/v1/employees/check-email?email=probe@emptrack.test')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
})->with([
    RoleName::InventoryStaff->value,
    RoleName::Manager->value,
    RoleName::Employee->value,
]);

test('check-email enforces throttle limit of 20 requests per minute', function () {
    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    for ($i = 0; $i < 20; $i++) {
        $this->getJson("/api/v1/employees/check-email?email=check{$i}@emptrack.test")
            ->assertOk();
    }

    $this->getJson('/api/v1/employees/check-email?email=check20@emptrack.test')
        ->assertTooManyRequests()
        ->assertJsonPath('error.code', 'RATE_LIMIT_EXCEEDED');
});

test('non-hr non-super-admin roles receive 403 on employee create and update', function (string $roleName) {
    $employee = Employee::factory()->create();

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $this->postJson('/api/v1/employees', [
        'employeeNumber' => 'EMP-99001',
        'fullName' => 'Unauthorized Create',
        'email' => 'unauth@emptrack.test',
        'phone' => '+62 812-3456-7890',
        'departmentId' => $employee->department_id,
        'positionId' => $employee->position_id,
        'status' => EmployeeStatus::Active->value,
        'hireDate' => '2026-01-10',
        'projectId' => $employee->project_id,
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->patchJson("/api/v1/employees/{$employee->id}", [
        'fullName' => 'Unauthorized Update',
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
})->with([
    RoleName::Employee->value,
    RoleName::Manager->value,
    RoleName::InventoryStaff->value,
]);

test('hr staff and super admin can create and update employees and dispatch EmployeeMutated event', function (string $roleName) {
    Event::fake([EmployeeMutated::class]);

    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $devPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Backend Developer', 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Team Lead', 'level' => 2]);
    $project = Project::factory()->create(['department_id' => $eng->id]);

    $manager = Employee::factory()->manager()->create([
        'department_id' => $eng->id,
        'position_id' => $leadPos->id,
        'project_id' => $project->id,
    ]);

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $createResponse = $this->postJson('/api/v1/employees', [
        'employeeNumber' => ' emp-88001 ',
        'fullName' => 'Rizqi Pratama',
        'email' => '  Rizqi.Pratama@EmpTrack.Test ',
        'phone' => '+62 812-9999-8888',
        'department' => 'Engineering',
        'position' => 'Backend Developer',
        'status' => EmployeeStatus::Active->value,
        'hireDate' => '2026-02-01',
        'isManager' => false,
        'managerId' => $manager->id,
        'projectId' => $project->id,
    ]);

    $createResponse->assertCreated()
        ->assertJsonPath('data.employeeNumber', 'EMP-88001')
        ->assertJsonPath('data.email', 'rizqi.pratama@emptrack.test')
        ->assertJsonPath('data.department', 'Engineering')
        ->assertJsonPath('data.position', 'Backend Developer')
        ->assertJsonPath('data.managerId', (string) $manager->id);

    $employeeId = $createResponse->json('data.id');

    $this->patchJson("/api/v1/employees/{$employeeId}", [
        'employeeNumber' => 'EMP-88001',
        'email' => 'rizqi.pratama@emptrack.test',
        'positionId' => $leadPos->id,
        'status' => EmployeeStatus::OnLeave->value,
        'isManager' => true,
        'managerId' => null,
    ])
        ->assertOk()
        ->assertJsonPath('data.position', 'Team Lead')
        ->assertJsonPath('data.status', 'on_leave')
        ->assertJsonPath('data.isManager', true)
        ->assertJsonPath('data.managerId', null);

    Event::assertDispatched(EmployeeMutated::class, fn (EmployeeMutated $event): bool => $event->action === 'created');
    Event::assertDispatched(EmployeeMutated::class, fn (EmployeeMutated $event): bool => $event->action === 'updated');
})->with([
    RoleName::HrStaff->value,
    RoleName::SuperAdmin->value,
]);

test('validates cross-department positions, self-manager guard, and unique rules', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $fin = Department::factory()->create(['name' => 'Finance', 'code' => 'FIN']);

    $engPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Backend Developer', 'level' => 1]);
    $finPos = Position::factory()->create(['department_id' => $fin->id, 'title' => 'Accountant', 'level' => 1]);
    $project = Project::factory()->create(['department_id' => $eng->id]);

    $existing = Employee::factory()->create([
        'employee_number' => 'EMP-50001',
        'email' => 'existing@emptrack.test',
        'department_id' => $eng->id,
        'position_id' => $engPos->id,
        'project_id' => $project->id,
    ]);

    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    // Cross-department position mismatch & duplicate unique fields
    $this->postJson('/api/v1/employees', [
        'employeeNumber' => 'EMP-50001',
        'fullName' => 'Mismatch User',
        'email' => 'existing@emptrack.test',
        'phone' => '+62 812-0000-0000',
        'department' => 'Engineering',
        'position' => 'Accountant',
        'status' => EmployeeStatus::Active->value,
        'hireDate' => '2026-01-01',
        'projectId' => $project->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['employeeNumber', 'email', 'position']]]);

    // Cross-department positionId mismatch & self-manager guard on update
    $this->patchJson("/api/v1/employees/{$existing->id}", [
        'positionId' => $finPos->id,
        'managerId' => $existing->id,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['positionId', 'managerId']]]);
});
