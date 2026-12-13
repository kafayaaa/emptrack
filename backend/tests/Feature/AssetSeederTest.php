<?php

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\Employee;
use Database\Seeders\AssetSeeder;
use Illuminate\Support\Facades\DB;

test('asset seeder seeds 10,000 assets and matching assignment histories with jsonb snapshots', function () {
    Employee::factory()->count(20)->create();

    $start = microtime(true);
    $this->seed(AssetSeeder::class);
    $elapsedSeconds = microtime(true) - $start;

    $maxSeconds = filter_var(env('CI', false), FILTER_VALIDATE_BOOL) ? 10.0 : 3.0;

    $assignedCount = Asset::query()->where('status', AssetStatus::Assigned)->count();
    $assignmentCount = AssetAssignment::query()->count();

    expect($elapsedSeconds)->toBeLessThan($maxSeconds)
        ->and(Asset::query()->count())->toBe(10000)
        ->and($assignedCount)->toBeGreaterThan(5500)
        ->and($assignmentCount)->toBe($assignedCount)
        ->and(Asset::query()->distinct()->pluck('category')->count())->toBe(count(AssetCategory::cases()))
        ->and(Asset::query()->where('asset_tag', 'AST-00001')->exists())->toBeTrue()
        ->and(Asset::query()->where('asset_tag', 'AST-10000')->exists())->toBeTrue();

    // Every assigned asset has an active assignment row matching assigned_to_id and valid JSONB snapshots.
    $mismatchedAssignments = DB::table('assets as a')
        ->leftJoin('asset_assignments as aa', function ($join): void {
            $join->on('a.id', '=', 'aa.asset_id')
                ->whereNull('aa.returned_at');
        })
        ->where('a.status', AssetStatus::Assigned->value)
        ->where(function ($q): void {
            $q->whereNull('aa.id')
                ->orWhereColumn('a.assigned_to_id', '!=', 'aa.employee_id');
        })
        ->count();

    expect($mismatchedAssignments)->toBe(0);

    $sampleAssignment = AssetAssignment::query()->with(['asset', 'employee.department', 'employee.position'])->first();

    expect($sampleAssignment)->not->toBeNull()
        ->and($sampleAssignment?->employee_snapshot['fullName'])->toBe($sampleAssignment?->employee->full_name)
        ->and($sampleAssignment?->employee_snapshot['department'])->toBe($sampleAssignment?->employee->department->name)
        ->and($sampleAssignment?->employee_snapshot['position'])->toBe($sampleAssignment?->employee->position->title)
        ->and($sampleAssignment?->asset_snapshot['assetTag'])->toBe($sampleAssignment?->asset->asset_tag);

    // Calling seeder again when assets already exist should remain a safe no-op.
    $this->seed(AssetSeeder::class);
    expect(Asset::query()->count())->toBe(10000);
});
