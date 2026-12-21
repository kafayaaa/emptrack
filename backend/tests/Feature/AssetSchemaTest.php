<?php

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

test('assets and asset_assignments tables have required columns, indexes, and jsonb types', function () {
    expect(Schema::hasColumns('assets', [
        'id',
        'asset_tag',
        'name',
        'category',
        'model',
        'serial_number',
        'status',
        'purchase_date',
        'purchase_cost',
        'assigned_to_id',
        'assigned_at',
        'notes',
        'created_at',
        'updated_at',
        'deleted_at',
    ]))->toBeTrue();

    expect(Schema::hasColumns('asset_assignments', [
        'id',
        'asset_id',
        'employee_id',
        'assigned_by_id',
        'assigned_at',
        'returned_at',
        'employee_snapshot',
        'asset_snapshot',
        'assigned_by_snapshot',
        'notes',
        'created_at',
        'updated_at',
    ]))->toBeTrue();

    $assetIndexes = collect(Schema::getIndexes('assets'))->pluck('columns')->all();
    expect($assetIndexes)->toContain(['category'])
        ->toContain(['status'])
        ->toContain(['assigned_to_id'])
        ->toContain(['category', 'status'])
        ->toContain(['created_at', 'id']);

    $assignmentIndexMeta = collect(Schema::getIndexes('asset_assignments'));
    $assignmentIndexNames = $assignmentIndexMeta->pluck('name')->all();
    $assignmentIndexes = $assignmentIndexMeta->pluck('columns')->all();
    expect($assignmentIndexNames)->not->toContain('asset_assignments_asset_id_index')
        ->toContain('asset_assignments_asset_id_active_unique')
        ->and($assignmentIndexes)->toContain(['employee_id'])
        ->toContain(['asset_id', 'returned_at']);

    if (DB::getDriverName() === 'pgsql') {
        $nameGin = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'assets' AND indexname = 'assets_name_trgm_idx'"
        );
        $tagGin = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'assets' AND indexname = 'assets_asset_tag_trgm_idx'"
        );
        $activeUnique = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'asset_assignments' AND indexname = 'asset_assignments_asset_id_active_unique'"
        );

        expect($nameGin)->not->toBeNull()
            ->and($nameGin->indexdef)->toContain('USING gin')
            ->and($nameGin->indexdef)->toContain('gin_trgm_ops')
            ->and($tagGin)->not->toBeNull()
            ->and($tagGin->indexdef)->toContain('USING gin')
            ->and($tagGin->indexdef)->toContain('gin_trgm_ops')
            ->and($activeUnique)->not->toBeNull()
            ->and($activeUnique->indexdef)->toContain('UNIQUE')
            ->and($activeUnique->indexdef)->toContain('returned_at IS NULL');

        $jsonbColumns = DB::table('information_schema.columns')
            ->where('table_name', 'asset_assignments')
            ->whereIn('column_name', ['employee_snapshot', 'asset_snapshot', 'assigned_by_snapshot'])
            ->pluck('data_type', 'column_name')
            ->all();

        expect($jsonbColumns)->toEqual([
            'employee_snapshot' => 'jsonb',
            'asset_snapshot' => 'jsonb',
            'assigned_by_snapshot' => 'jsonb',
        ]);
    }
});

test('asset and asset assignment relationships, array casts, and soft deletes work properly', function () {
    $employee = Employee::factory()->create();
    $assigner = User::factory()->create();

    $asset = Asset::factory()->assignedTo($employee, '2026-03-01')->create([
        'category' => AssetCategory::Laptop,
        'purchase_cost' => 25000000,
    ]);

    $assignment = AssetAssignment::factory()->create([
        'asset_id' => $asset->id,
        'employee_id' => $employee->id,
        'assigned_by_id' => $assigner->id,
        'returned_at' => null,
        'employee_snapshot' => [
            'id' => $employee->id,
            'fullName' => $employee->full_name,
            'department' => 'Engineering',
            'position' => 'Backend Developer',
        ],
        'asset_snapshot' => [
            'id' => $asset->id,
            'assetTag' => $asset->asset_tag,
            'name' => $asset->name,
        ],
        'assigned_by_snapshot' => [
            'id' => $assigner->id,
            'name' => $assigner->name,
        ],
    ]);

    $freshAssignment = $assignment->fresh();

    expect($asset->assignedTo?->is($employee))->toBeTrue()
        ->and($asset->assignments)->toHaveCount(1)
        ->and($asset->activeAssignment?->is($assignment))->toBeTrue()
        ->and($employee->assignedAssets)->toHaveCount(1)
        ->and($employee->assetAssignments)->toHaveCount(1)
        ->and($asset->category)->toBe(AssetCategory::Laptop)
        ->and($asset->status)->toBe(AssetStatus::Assigned)
        ->and($asset->purchase_cost)->toBe(25000000)
        ->and($asset->assigned_at?->toDateString())->toBe('2026-03-01')
        ->and($assignment->asset->is($asset))->toBeTrue()
        ->and($assignment->employee->is($employee))->toBeTrue()
        ->and($assignment->assignedBy?->is($assigner))->toBeTrue()
        ->and($freshAssignment?->employee_snapshot)->toBeArray()
        ->and($freshAssignment?->employee_snapshot['department'])->toBe('Engineering')
        ->and($freshAssignment?->asset_snapshot['assetTag'])->toBe($asset->asset_tag);

    $asset->delete();
    expect($asset->trashed())->toBeTrue();
});

test('unique constraint prevents duplicate asset_tag', function () {
    Asset::factory()->create(['asset_tag' => 'AST-00001']);

    expect(fn () => Asset::factory()->create(['asset_tag' => 'AST-00001']))
        ->toThrow(QueryException::class);
});

test('unique constraint prevents duplicate serial_number', function () {
    Asset::factory()->create(['serial_number' => 'SN-12345678']);

    expect(fn () => Asset::factory()->create(['serial_number' => 'SN-12345678']))
        ->toThrow(QueryException::class);
});

test('partial unique index prevents multiple active assignments for the same asset', function () {
    $employee = Employee::factory()->create();
    $asset = Asset::factory()->assignedTo($employee)->create();

    // Historical returned assignment is allowed alongside an active assignment.
    AssetAssignment::factory()->create([
        'asset_id' => $asset->id,
        'employee_id' => $employee->id,
        'returned_at' => now()->subDay(),
    ]);

    AssetAssignment::factory()->create([
        'asset_id' => $asset->id,
        'employee_id' => $employee->id,
        'returned_at' => null,
    ]);

    expect(fn () => AssetAssignment::factory()->create([
        'asset_id' => $asset->id,
        'employee_id' => $employee->id,
        'returned_at' => null,
    ]))->toThrow(QueryException::class);
});
