<?php

use App\Enums\EmployeeStatus;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

test('employees table has required columns and indexes', function () {
    expect(Schema::hasColumns('employees', [
        'id',
        'user_id',
        'employee_number',
        'full_name',
        'email',
        'phone',
        'department_id',
        'position_id',
        'project_id',
        'status',
        'hire_date',
        'is_manager',
        'manager_id',
        'created_at',
        'updated_at',
        'deleted_at',
    ]))->toBeTrue();

    $indexedColumns = collect(Schema::getIndexes('employees'))
        ->pluck('columns')
        ->all();

    expect($indexedColumns)->toContain(['status'])
        ->toContain(['full_name'])
        ->not->toContain(['department_id'])
        ->toContain(['position_id'])
        ->toContain(['project_id'])
        ->toContain(['manager_id'])
        ->toContain(['is_manager'])
        ->toContain(['hire_date'])
        ->toContain(['department_id', 'status']);

    if (DB::getDriverName() === 'pgsql') {
        $ginIndex = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'employees' AND indexname = 'employees_full_name_trgm_idx'"
        );
        $lowerEmailIndex = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'employees' AND indexname = 'employees_email_lower_unique'"
        );

        expect($ginIndex)->not->toBeNull()
            ->and($ginIndex->indexdef)->toContain('USING gin')
            ->and($ginIndex->indexdef)->toContain('gin_trgm_ops')
            ->and($lowerEmailIndex)->not->toBeNull()
            ->and($lowerEmailIndex->indexdef)->toContain('UNIQUE')
            ->and(strtolower($lowerEmailIndex->indexdef))->toContain('lower((email)::text)');
    }
});

test('employee relationships, casts, and soft deletes work properly', function () {
    $user = User::factory()->create();
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id, 'level' => 3]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    $manager = Employee::factory()->manager()->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
    ]);

    $employee = Employee::factory()->create([
        'user_id' => $user->id,
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'manager_id' => $manager->id,
        'status' => EmployeeStatus::OnLeave,
        'hire_date' => '2024-07-15',
        'is_manager' => false,
    ]);

    expect($employee->user?->is($user))->toBeTrue()
        ->and($user->employee?->is($employee))->toBeTrue()
        ->and($employee->department->is($department))->toBeTrue()
        ->and($employee->position->is($position))->toBeTrue()
        ->and($employee->project?->is($project))->toBeTrue()
        ->and($employee->manager?->is($manager))->toBeTrue()
        ->and($manager->subordinates)->toHaveCount(1)
        ->and($department->employees)->toHaveCount(2)
        ->and($position->employees)->toHaveCount(2)
        ->and($project->employees)->toHaveCount(2)
        ->and($employee->status)->toBe(EmployeeStatus::OnLeave)
        ->and($employee->hire_date->toDateString())->toBe('2024-07-15')
        ->and($employee->is_manager)->toBeFalse()
        ->and($manager->is_manager)->toBeTrue();

    $employee->delete();

    expect($employee->trashed())->toBeTrue()
        ->and(Employee::query()->find($employee->id))->toBeNull()
        ->and(Employee::withTrashed()->find($employee->id))->not->toBeNull();

    $employee->restore();
    expect($employee->fresh()?->trashed())->toBeFalse();
});

test('unique constraint prevents duplicate employee number', function () {
    Employee::factory()->create(['employee_number' => 'EMP-00001']);

    expect(fn () => Employee::factory()->create(['employee_number' => 'EMP-00001']))
        ->toThrow(QueryException::class);
});

test('unique constraint prevents duplicate employee email', function () {
    Employee::factory()->create(['email' => 'dup@emptrack.test']);

    expect(fn () => Employee::factory()->create(['email' => 'dup@emptrack.test']))
        ->toThrow(QueryException::class);

    expect(fn () => Employee::factory()->create(['email' => 'DUP@EMPTRACK.TEST']))
        ->toThrow(QueryException::class);
});

test('unique constraint prevents linking same user to multiple employees', function () {
    $user = User::factory()->create();
    Employee::factory()->create(['user_id' => $user->id]);

    expect(fn () => Employee::factory()->create(['user_id' => $user->id]))
        ->toThrow(QueryException::class);
});
