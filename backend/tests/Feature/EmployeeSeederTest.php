<?php

use App\Models\Employee;
use Database\Seeders\EmployeeSeeder;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Support\Facades\DB;

test('employee seeder seeds 50,000 employees under 5 seconds with valid relational integrity', function () {
    $this->seed(MasterDataSeeder::class);

    $start = microtime(true);
    $this->seed(EmployeeSeeder::class);
    $elapsedSeconds = microtime(true) - $start;

    $maxSeconds = filter_var(env('CI', false), FILTER_VALIDATE_BOOL) ? 15.0 : 5.0;

    expect($elapsedSeconds)->toBeLessThan($maxSeconds)
        ->and(Employee::query()->count())->toBe(50000)
        ->and(Employee::query()->where('is_manager', true)->count())->toBe(2500)
        ->and(Employee::query()->where('is_manager', true)->whereNotNull('manager_id')->count())->toBe(0)
        ->and(Employee::query()->where('is_manager', false)->whereNull('manager_id')->count())->toBe(0)
        ->and(Employee::query()->where('employee_number', 'EMP-00001')->exists())->toBeTrue()
        ->and(Employee::query()->where('employee_number', 'EMP-50000')->exists())->toBeTrue();

    $mismatchedManagers = DB::table('employees as e')
        ->join('employees as m', 'e.manager_id', '=', 'm.id')
        ->whereColumn('e.department_id', '!=', 'm.department_id')
        ->count();

    $mismatchedProjects = DB::table('employees as e')
        ->join('projects as p', 'e.project_id', '=', 'p.id')
        ->whereColumn('e.department_id', '!=', 'p.department_id')
        ->count();

    $mismatchedPositions = DB::table('employees as e')
        ->join('positions as pos', 'e.position_id', '=', 'pos.id')
        ->whereColumn('e.department_id', '!=', 'pos.department_id')
        ->count();

    expect($mismatchedManagers)->toBe(0)
        ->and($mismatchedProjects)->toBe(0)
        ->and($mismatchedPositions)->toBe(0);

    // Calling seeder again when employees already exist should remain a safe no-op.
    $this->seed(EmployeeSeeder::class);
    expect(Employee::query()->count())->toBe(50000);
});
