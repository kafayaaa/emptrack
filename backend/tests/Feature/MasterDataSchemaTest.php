<?php

use App\Enums\ProjectStatus;
use App\Models\Department;
use App\Models\Position;
use App\Models\Project;
use Database\Seeders\MasterDataSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

test('master data tables have required columns', function () {
    expect(Schema::hasColumns('departments', ['id', 'name', 'code', 'created_at', 'updated_at']))->toBeTrue()
        ->and(Schema::hasColumns('positions', ['id', 'department_id', 'title', 'level', 'created_at', 'updated_at']))->toBeTrue()
        ->and(Schema::hasColumns('projects', ['id', 'project_code', 'name', 'department_id', 'status', 'start_date', 'created_at', 'updated_at']))->toBeTrue();

    if (DB::getDriverName() === 'pgsql') {
        $codeGin = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'projects' AND indexname = 'projects_project_code_trgm_idx'"
        );
        $nameGin = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'projects' AND indexname = 'projects_name_trgm_idx'"
        );

        expect($codeGin)->not->toBeNull()
            ->and($codeGin->indexdef)->toContain('USING gin')
            ->and($codeGin->indexdef)->toContain('gin_trgm_ops')
            ->and($nameGin)->not->toBeNull()
            ->and($nameGin->indexdef)->toContain('USING gin')
            ->and($nameGin->indexdef)->toContain('gin_trgm_ops');
    }
});

test('department, position, and project relationships and casts work properly', function () {
    $department = Department::factory()->create(['name' => 'Research', 'code' => 'RND']);
    $position = Position::factory()->create([
        'department_id' => $department->id,
        'title' => 'Staff Engineer',
        'level' => 2,
    ]);
    $project = Project::factory()->create([
        'project_code' => 'PRJ-9999',
        'department_id' => $department->id,
        'status' => ProjectStatus::Active,
        'start_date' => '2026-01-15',
    ]);

    expect($department->positions)->toHaveCount(1)
        ->and($department->projects)->toHaveCount(1)
        ->and($position->department->is($department))->toBeTrue()
        ->and($position->level)->toBe(2)
        ->and($project->department->is($department))->toBeTrue()
        ->and($project->status)->toBe(ProjectStatus::Active)
        ->and($project->start_date?->toDateString())->toBe('2026-01-15');
});

test('unique constraint prevents duplicate department code', function () {
    Department::factory()->create(['code' => 'ENG']);

    expect(fn () => Department::factory()->create(['code' => 'ENG']))
        ->toThrow(QueryException::class);
});

test('unique constraint prevents duplicate project code', function () {
    $department = Department::factory()->create(['code' => 'ENG']);

    Project::factory()->create(['project_code' => 'PRJ-0001', 'department_id' => $department->id]);

    expect(fn () => Project::factory()->create(['project_code' => 'PRJ-0001', 'department_id' => $department->id]))
        ->toThrow(QueryException::class);
});

test('master data seeder populates departments, tiered positions, and 3000 projects idempotently', function () {
    $this->seed(MasterDataSeeder::class);
    $this->seed(MasterDataSeeder::class);

    expect(Department::query()->count())->toBe(8)
        ->and(Position::query()->distinct()->pluck('level')->sort()->values()->all())->toBe([1, 2, 3, 4])
        ->and(Project::query()->count())->toBe(3000)
        ->and(Project::query()->where('project_code', 'PRJ-0001')->exists())->toBeTrue()
        ->and(Project::query()->where('project_code', 'PRJ-3000')->exists())->toBeTrue();
});
