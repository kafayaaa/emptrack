<?php

use App\Enums\ProjectStatus;
use App\Enums\RoleName;
use App\Models\Department;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\MasterDataSeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('guests receive 401 unauthenticated on project endpoints', function () {
    $this->getJson('/api/v1/projects')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');
});

test('authenticated users can list and show projects in camelCase with pagination envelope', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $project = Project::factory()->create([
        'project_code' => 'PRJ-0100',
        'name' => 'Cloud Migration',
        'department_id' => $department->id,
        'status' => ProjectStatus::Active,
        'start_date' => '2025-03-10',
    ]);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::Manager->value);
    Sanctum::actingAs($viewer);

    $this->getJson('/api/v1/projects')
        ->assertOk()
        ->assertJsonStructure([
            'data' => [
                '*' => ['id', 'projectCode', 'name', 'departmentId', 'status', 'startDate', 'department', 'createdAt', 'updatedAt'],
            ],
            'meta' => ['page', 'pageSize', 'total', 'totalPages'],
        ])
        ->assertJsonPath('data.0.id', (string) $project->id)
        ->assertJsonPath('data.0.projectCode', 'PRJ-0100')
        ->assertJsonPath('data.0.departmentId', (string) $department->id)
        ->assertJsonPath('data.0.status', 'active')
        ->assertJsonPath('data.0.startDate', '2025-03-10')
        ->assertJsonPath('data.0.department.id', (string) $department->id)
        ->assertJsonPath('data.0.department.code', 'ENG');

    $this->getJson("/api/v1/projects/{$project->id}")
        ->assertOk()
        ->assertJsonPath('data.projectCode', 'PRJ-0100');

    // Employee lacks projects.view in RoleAndPermissionSeeder.
    $employee = User::factory()->create();
    $employee->assignRole(RoleName::Employee->value);
    Sanctum::actingAs($employee);

    $this->getJson('/api/v1/projects')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->getJson("/api/v1/projects/{$project->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
});

test('projects endpoint supports filtering by departmentId, status, and search', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $fin = Department::factory()->create(['name' => 'Finance', 'code' => 'FIN']);

    Project::factory()->create([
        'project_code' => 'PRJ-0001',
        'name' => 'ERP Rollout',
        'department_id' => $eng->id,
        'status' => ProjectStatus::Active,
        'start_date' => '2024-01-01',
    ]);
    Project::factory()->create([
        'project_code' => 'PRJ-0002',
        'name' => 'Legacy Audit',
        'department_id' => $eng->id,
        'status' => ProjectStatus::Completed,
        'start_date' => '2023-01-01',
    ]);
    Project::factory()->create([
        'project_code' => 'PRJ-0003',
        'name' => 'Tax Automation',
        'department_id' => $fin->id,
        'status' => ProjectStatus::Active,
        'start_date' => '2025-01-01',
    ]);

    $user = User::factory()->create();
    $user->assignRole(RoleName::Manager->value);
    Sanctum::actingAs($user);

    $this->getJson("/api/v1/projects?filter[departmentId]={$eng->id}&filter[status]=active")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.projectCode', 'PRJ-0001');

    $this->getJson('/api/v1/projects?filter[search]=Tax')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.projectCode', 'PRJ-0003');
});

test('projects endpoint supports sorting by projectCode, name, and startDate and rejects invalid sort', function () {
    $department = Department::factory()->create();

    Project::factory()->create([
        'project_code' => 'PRJ-0020',
        'name' => 'Beta Portal',
        'department_id' => $department->id,
        'start_date' => '2023-05-01',
    ]);
    Project::factory()->create([
        'project_code' => 'PRJ-0010',
        'name' => 'Alpha ERP',
        'department_id' => $department->id,
        'start_date' => '2025-08-15',
    ]);

    $user = User::factory()->create();
    $user->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($user);

    $this->getJson('/api/v1/projects?sort=projectCode')
        ->assertOk()
        ->assertJsonPath('data.0.projectCode', 'PRJ-0010')
        ->assertJsonPath('data.1.projectCode', 'PRJ-0020');

    $this->getJson('/api/v1/projects?sort=-name')
        ->assertOk()
        ->assertJsonPath('data.0.name', 'Beta Portal')
        ->assertJsonPath('data.1.name', 'Alpha ERP');

    $this->getJson('/api/v1/projects?sort=-startDate')
        ->assertOk()
        ->assertJsonPath('data.0.startDate', '2025-08-15')
        ->assertJsonPath('data.1.startDate', '2023-05-01');

    $this->getJson('/api/v1/projects?sort=unknownField')
        ->assertBadRequest()
        ->assertJsonPath('error.code', 'BAD_REQUEST');
});

test('projects endpoint paginates 3000 seeded projects efficiently', function () {
    $this->seed(MasterDataSeeder::class);

    $user = User::factory()->create();
    $user->assignRole(RoleName::Manager->value);
    Sanctum::actingAs($user);

    $this->getJson('/api/v1/projects?pageSize=25&page=2&sort=projectCode')
        ->assertOk()
        ->assertJsonCount(25, 'data')
        ->assertJsonPath('meta.total', 3000)
        ->assertJsonPath('meta.page', 2)
        ->assertJsonPath('meta.pageSize', 25)
        ->assertJsonPath('meta.totalPages', 120)
        ->assertJsonPath('data.0.projectCode', 'PRJ-0026');
});

test('non-hr non-super-admin roles receive 403 forbidden on project write endpoints', function (string $roleName) {
    $project = Project::factory()->create();

    $user = User::factory()->create();
    $user->assignRole($roleName);
    Sanctum::actingAs($user);

    $this->postJson('/api/v1/projects', [
        'projectCode' => 'PRJ-9000',
        'name' => 'Unauthorized',
        'departmentId' => $project->department_id,
        'startDate' => '2026-01-01',
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->patchJson("/api/v1/projects/{$project->id}", ['name' => 'Nope'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->deleteJson("/api/v1/projects/{$project->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
})->with([
    RoleName::Employee->value,
    RoleName::Manager->value,
    RoleName::InventoryStaff->value,
]);

test('hr staff and super admin can perform full crud on projects and validation rejects invalid input', function (string $roleName) {
    $department = Department::factory()->create();

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $createResponse = $this->postJson('/api/v1/projects', [
        'projectCode' => ' prj-7777 ',
        'name' => ' NextGen HRIS ',
        'departmentId' => $department->id,
        'status' => ProjectStatus::Planning->value,
        'startDate' => '2026-02-01',
    ]);

    $createResponse->assertCreated()
        ->assertJsonPath('data.projectCode', 'PRJ-7777')
        ->assertJsonPath('data.name', 'NextGen HRIS')
        ->assertJsonPath('data.status', 'planning');

    $projectId = $createResponse->json('data.id');

    $this->postJson('/api/v1/projects', [
        'projectCode' => 'PRJ-7777',
        'name' => 'Duplicate Code',
        'departmentId' => 999999,
        'status' => 'invalid_status',
        'startDate' => '01-02-2026',
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['projectCode', 'departmentId', 'status', 'startDate']]]);

    $this->patchJson("/api/v1/projects/{$projectId}", [
        'projectCode' => 'PRJ-7777',
        'status' => ProjectStatus::Active->value,
        'name' => 'NextGen HRIS v2',
    ])
        ->assertOk()
        ->assertJsonPath('data.status', 'active')
        ->assertJsonPath('data.name', 'NextGen HRIS v2');

    $this->deleteJson("/api/v1/projects/{$projectId}")
        ->assertOk()
        ->assertExactJson(['message' => 'Project deleted successfully.']);

    $this->assertDatabaseMissing('projects', ['id' => $projectId]);
})->with([
    RoleName::HrStaff->value,
    RoleName::SuperAdmin->value,
]);
