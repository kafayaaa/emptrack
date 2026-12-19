<?php

use App\Actions\Employees\BulkDeleteEmployeesAction;
use App\Enums\RoleName;
use App\Events\EmployeeMutated;
use App\Exceptions\EmployeeDeletionException;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\Employee;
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

test('guests receive 401 on single and bulk delete employee endpoints', function () {
    $employee = Employee::factory()->create();

    $this->deleteJson("/api/v1/employees/{$employee->id}")
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $this->postJson('/api/v1/employees/bulk-delete', ['ids' => [$employee->id]])
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');
});

test('non-hr non-super-admin roles receive 403 on single and bulk delete endpoints', function (string $roleName) {
    $employee = Employee::factory()->create();

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $this->deleteJson("/api/v1/employees/{$employee->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->postJson('/api/v1/employees/bulk-delete', ['ids' => [$employee->id]])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    expect($employee->fresh()?->trashed())->toBeFalse();
})->with([
    RoleName::Employee->value,
    RoleName::Manager->value,
    RoleName::InventoryStaff->value,
]);

test('hr staff and super admin can single-delete an employee, clear subordinate manager references, and invalidate cache', function (string $roleName) {
    $manager = Employee::factory()->manager()->create();
    $subordinate = Employee::factory()->create([
        'department_id' => $manager->department_id,
        'position_id' => $manager->position_id,
        'project_id' => $manager->project_id,
        'manager_id' => $manager->id,
    ]);

    Cache::put(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY, ['totalEmployees' => 2], 600);

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $this->deleteJson("/api/v1/employees/{$manager->id}")
        ->assertOk()
        ->assertExactJson([
            'success' => true,
            'message' => 'Employee deleted successfully.',
        ]);

    expect($manager->fresh()?->trashed())->toBeTrue()
        ->and($subordinate->fresh()?->manager_id)->toBeNull()
        ->and(Cache::has(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY))->toBeFalse();
})->with([
    RoleName::HrStaff->value,
    RoleName::SuperAdmin->value,
]);

test('single delete returns 404 when employee is missing or already deleted', function () {
    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    $this->deleteJson('/api/v1/employees/999999')
        ->assertNotFound()
        ->assertJsonPath('error.code', 'NOT_FOUND');
});

test('hr staff and super admin can bulk-delete employees atomically, clean up manager refs, and dispatch EmployeeMutated', function (string $roleName) {
    Event::fake([EmployeeMutated::class]);

    $manager = Employee::factory()->manager()->create();
    $otherTarget = Employee::factory()->create([
        'department_id' => $manager->department_id,
        'position_id' => $manager->position_id,
        'project_id' => $manager->project_id,
    ]);
    $subordinate = Employee::factory()->create([
        'department_id' => $manager->department_id,
        'position_id' => $manager->position_id,
        'project_id' => $manager->project_id,
        'manager_id' => $manager->id,
    ]);

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $this->postJson('/api/v1/employees/bulk-delete', [
        'ids' => [$manager->id, $otherTarget->id],
    ])
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('deletedCount', 2);

    expect($manager->fresh()?->trashed())->toBeTrue()
        ->and($otherTarget->fresh()?->trashed())->toBeTrue()
        ->and($subordinate->fresh()?->trashed())->toBeFalse()
        ->and($subordinate->fresh()?->manager_id)->toBeNull();

    Event::assertDispatched(EmployeeMutated::class, fn (EmployeeMutated $event): bool => $event->action === 'bulk_deleted');
})->with([
    RoleName::HrStaff->value,
    RoleName::SuperAdmin->value,
]);

test('bulk delete validates ids and rolls back atomically on failure', function () {
    $employee = Employee::factory()->create();
    $subordinate = Employee::factory()->create([
        'department_id' => $employee->department_id,
        'position_id' => $employee->position_id,
        'project_id' => $employee->project_id,
        'manager_id' => $employee->id,
    ]);

    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    // Invalid/missing ID fails validation without deleting existing employees
    $this->postJson('/api/v1/employees/bulk-delete', [
        'ids' => [$employee->id, 999999],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['ids.1']]]);

    expect($employee->fresh()?->trashed())->toBeFalse();

    // Direct action invocation with a missing ID inside the batch rolls back manager cleanup & deletes
    Cache::put(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY, ['totalEmployees' => 2], 600);

    expect(fn () => app(BulkDeleteEmployeesAction::class)->execute([$employee->id, 999999]))
        ->toThrow(EmployeeDeletionException::class);

    expect($employee->fresh()?->trashed())->toBeFalse()
        ->and($subordinate->fresh()?->manager_id)->toBe($employee->id)
        ->and(Cache::has(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY))->toBeTrue();
});
