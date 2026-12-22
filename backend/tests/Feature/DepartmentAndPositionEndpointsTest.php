<?php

use App\Enums\RoleName;
use App\Models\Department;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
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

test('guests receive 401 unauthenticated on department and position endpoints', function () {
    $this->getJson('/api/v1/departments')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->getJson('/api/v1/positions')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');
});

test('roles with view permissions can read departments and positions in camelCase while unauthorized roles receive 403', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create([
        'department_id' => $department->id,
        'title' => 'Backend Developer',
        'level' => 1,
    ]);

    foreach ([RoleName::Manager->value, RoleName::HrStaff->value, RoleName::SuperAdmin->value] as $roleName) {
        $user = User::factory()->create();
        $user->assignRole($roleName);
        Sanctum::actingAs($user);

        $this->getJson('/api/v1/departments')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'name', 'code', 'positionsCount', 'projectsCount', 'createdAt', 'updatedAt'],
                ],
                'meta' => ['page', 'pageSize', 'total', 'totalPages'],
            ])
            ->assertJsonPath('data.0.id', (string) $department->id)
            ->assertJsonPath('data.0.positionsCount', 1);

        $this->getJson("/api/v1/departments/{$department->id}")
            ->assertOk()
            ->assertJsonPath('data.id', (string) $department->id)
            ->assertJsonPath('data.code', 'ENG');

        $this->getJson('/api/v1/positions')
            ->assertOk()
            ->assertJsonStructure([
                'data' => [
                    '*' => ['id', 'departmentId', 'title', 'level', 'department', 'createdAt', 'updatedAt'],
                ],
                'meta' => ['page', 'pageSize', 'total', 'totalPages'],
            ])
            ->assertJsonPath('data.0.id', (string) $position->id)
            ->assertJsonPath('data.0.departmentId', (string) $department->id)
            ->assertJsonPath('data.0.department.id', (string) $department->id)
            ->assertJsonPath('data.0.department.code', 'ENG');

        $this->getJson("/api/v1/positions/{$position->id}")
            ->assertOk()
            ->assertJsonPath('data.id', (string) $position->id)
            ->assertJsonPath('data.title', 'Backend Developer');
    }

    // Inventory Staff has departments.view, not positions.view.
    $inventoryUser = User::factory()->create();
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    Sanctum::actingAs($inventoryUser);

    $this->getJson('/api/v1/departments')->assertOk();
    $this->getJson("/api/v1/departments/{$department->id}")->assertOk();
    $this->getJson('/api/v1/positions')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
    $this->getJson("/api/v1/positions/{$position->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    // Employee has neither departments.view nor positions.view.
    $employeeUser = User::factory()->create();
    $employeeUser->assignRole(RoleName::Employee->value);
    Sanctum::actingAs($employeeUser);

    $this->getJson('/api/v1/departments')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
    $this->getJson("/api/v1/departments/{$department->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
    $this->getJson('/api/v1/positions')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
    $this->getJson("/api/v1/positions/{$position->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
});

test('non-hr non-super-admin roles receive 403 forbidden on write endpoints', function (string $roleName) {
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id]);

    $user = User::factory()->create();
    $user->assignRole($roleName);
    Sanctum::actingAs($user);

    $this->postJson('/api/v1/departments', ['name' => 'Design', 'code' => 'DSN'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->patchJson("/api/v1/departments/{$department->id}", ['name' => 'Updated'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->deleteJson("/api/v1/departments/{$department->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->postJson('/api/v1/positions', [
        'departmentId' => $department->id,
        'title' => 'Product Designer',
        'level' => 1,
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->patchJson("/api/v1/positions/{$position->id}", ['title' => 'Updated'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->deleteJson("/api/v1/positions/{$position->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
})->with([
    RoleName::Employee->value,
    RoleName::Manager->value,
    RoleName::InventoryStaff->value,
]);

test('hr staff and super admin can perform full crud on departments', function (string $roleName) {
    $user = User::factory()->create();
    $user->assignRole($roleName);
    Sanctum::actingAs($user);

    $createResponse = $this->postJson('/api/v1/departments', [
        'name' => '  Product Management ',
        'code' => ' pm ',
    ]);

    $createResponse->assertCreated()
        ->assertJsonPath('data.name', 'Product Management')
        ->assertJsonPath('data.code', 'PM');

    $departmentId = $createResponse->json('data.id');

    $this->patchJson("/api/v1/departments/{$departmentId}", [
        'name' => 'Product & Strategy',
        'code' => 'PM',
    ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Product & Strategy')
        ->assertJsonPath('data.code', 'PM');

    $this->getJson('/api/v1/departments?search=Strategy')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->deleteJson("/api/v1/departments/{$departmentId}")
        ->assertOk()
        ->assertExactJson(['message' => 'Department deleted successfully.']);

    $this->assertDatabaseMissing('departments', ['id' => $departmentId]);
})->with([
    RoleName::HrStaff->value,
    RoleName::SuperAdmin->value,
]);

test('deleting department with associated projects returns 409 conflict', function () {
    $department = Department::factory()->create();
    Project::factory()->create(['department_id' => $department->id]);

    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    $this->deleteJson("/api/v1/departments/{$department->id}")
        ->assertConflict()
        ->assertJsonPath('error.code', 'CONFLICT');
});

test('hr staff and super admin can perform full crud on positions and filter by department or level', function (string $roleName) {
    $engineering = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $finance = Department::factory()->create(['name' => 'Finance', 'code' => 'FIN']);

    $user = User::factory()->create();
    $user->assignRole($roleName);
    Sanctum::actingAs($user);

    $createResponse = $this->postJson('/api/v1/positions', [
        'departmentId' => $engineering->id,
        'title' => 'Senior Backend Engineer',
        'level' => 2,
    ]);

    $createResponse->assertCreated()
        ->assertJsonPath('data.departmentId', (string) $engineering->id)
        ->assertJsonPath('data.title', 'Senior Backend Engineer')
        ->assertJsonPath('data.level', 2);

    $positionId = $createResponse->json('data.id');

    $this->postJson('/api/v1/positions', [
        'departmentId' => $finance->id,
        'title' => 'Senior Backend Engineer',
        'level' => 2,
    ])->assertCreated();

    $this->getJson("/api/v1/positions?departmentId={$engineering->id}&level=2")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.id', (string) $positionId);

    $this->patchJson("/api/v1/positions/{$positionId}", [
        'title' => 'Principal Engineer',
        'level' => 4,
    ])
        ->assertOk()
        ->assertJsonPath('data.title', 'Principal Engineer')
        ->assertJsonPath('data.level', 4);

    $this->deleteJson("/api/v1/positions/{$positionId}")
        ->assertOk()
        ->assertExactJson(['message' => 'Position deleted successfully.']);

    $this->assertDatabaseMissing('positions', ['id' => $positionId]);
})->with([
    RoleName::HrStaff->value,
    RoleName::SuperAdmin->value,
]);

test('validates uniqueness and hierarchy level bounds on departments and positions', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    Position::factory()->create([
        'department_id' => $department->id,
        'title' => 'QA Engineer',
        'level' => 1,
    ]);

    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    $this->postJson('/api/v1/departments', [
        'name' => 'Engineering',
        'code' => 'eng',
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['name', 'code']]]);

    $this->postJson('/api/v1/positions', [
        'departmentId' => $department->id,
        'title' => 'QA Engineer',
        'level' => 5,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['title', 'level']]]);

    $this->postJson('/api/v1/positions', [
        'departmentId' => 999999,
        'title' => 'Ghost Role',
        'level' => 1,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['departmentId']]]);
});
