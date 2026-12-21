<?php

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use App\Enums\ApprovalStepStatus;
use App\Enums\RoleName;
use App\Models\ApprovalChain;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Employee;
use Database\Seeders\ApprovalChainSeeder;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

test('approval tables have required columns, indexes, and jsonb types', function () {
    expect(Schema::hasColumns('approval_chains', [
        'id',
        'name',
        'request_type',
        'step_order',
        'required_position_level',
        'required_role',
        'is_active',
        'created_at',
        'updated_at',
    ]))->toBeTrue();

    expect(Schema::hasColumns('approval_requests', [
        'id',
        'requester_employee_id',
        'request_type',
        'target_id',
        'status',
        'current_step_order',
        'payload_snapshot',
        'submitted_at',
        'completed_at',
        'created_at',
        'updated_at',
    ]))->toBeTrue();

    expect(Schema::hasColumns('approval_steps', [
        'id',
        'approval_request_id',
        'step_order',
        'approver_employee_id',
        'required_role',
        'required_position_level',
        'status',
        'comments',
        'acted_at',
        'approver_snapshot',
        'created_at',
        'updated_at',
    ]))->toBeTrue();

    $chainIndexes = collect(Schema::getIndexes('approval_chains'))->pluck('columns')->all();
    expect($chainIndexes)->toContain(['request_type', 'step_order'])
        ->not->toContain(['request_type']);

    $requestIndexes = collect(Schema::getIndexes('approval_requests'))->pluck('columns')->all();
    expect($requestIndexes)->toContain(['requester_employee_id'])
        ->not->toContain(['request_type'])
        ->not->toContain(['status'])
        ->toContain(['request_type', 'status'])
        ->toContain(['status', 'current_step_order'])
        ->toContain(['submitted_at', 'id']);

    $stepIndexes = collect(Schema::getIndexes('approval_steps'))->pluck('columns')->all();
    expect($stepIndexes)->toContain(['approval_request_id', 'step_order'])
        ->toContain(['approver_employee_id', 'status'])
        ->toContain(['approval_request_id', 'status']);

    if (DB::getDriverName() === 'pgsql') {
        $rolePoolIndex = DB::selectOne(
            "SELECT indexdef FROM pg_indexes WHERE tablename = 'approval_steps' AND indexname = 'approval_steps_role_pool_pending_idx'"
        );

        expect($rolePoolIndex)->not->toBeNull()
            ->and($rolePoolIndex->indexdef)->toContain('approver_employee_id IS NULL')
            ->and($rolePoolIndex->indexdef)->toContain('pending');

        $requestJsonb = DB::table('information_schema.columns')
            ->where('table_name', 'approval_requests')
            ->where('column_name', 'payload_snapshot')
            ->value('data_type');

        $stepJsonb = DB::table('information_schema.columns')
            ->where('table_name', 'approval_steps')
            ->where('column_name', 'approver_snapshot')
            ->value('data_type');

        expect($requestJsonb)->toBe('jsonb')
            ->and($stepJsonb)->toBe('jsonb');
    }
});

test('approval models support enum casts, JSONB array casts, and ordered N-step relationships', function () {
    $requester = Employee::factory()->create();
    $lead = Employee::factory()->create();
    $inventoryApprover = Employee::factory()->create();

    $request = ApprovalRequest::factory()->create([
        'requester_employee_id' => $requester->id,
        'request_type' => ApprovalRequestType::AssetAssignment,
        'target_id' => 42,
        'status' => ApprovalRequestStatus::Pending,
        'current_step_order' => 1,
        'payload_snapshot' => [
            'assetTag' => 'AST-00042',
            'reason' => 'New hire laptop',
        ],
    ]);

    ApprovalStep::factory()->create([
        'approval_request_id' => $request->id,
        'step_order' => 2,
        'approver_employee_id' => $inventoryApprover->id,
        'required_role' => RoleName::InventoryStaff->value,
        'required_position_level' => null,
        'status' => ApprovalStepStatus::Pending,
    ]);

    ApprovalStep::factory()->create([
        'approval_request_id' => $request->id,
        'step_order' => 1,
        'approver_employee_id' => $lead->id,
        'required_role' => RoleName::Manager->value,
        'required_position_level' => 2,
        'status' => ApprovalStepStatus::Approved,
        'comments' => 'Approved by lead',
        'acted_at' => now(),
        'approver_snapshot' => [
            'id' => (string) $lead->id,
            'name' => $lead->full_name,
            'level' => 2,
        ],
    ]);

    $request->refresh()->load(['requester', 'steps.approver']);

    expect($request->request_type)->toBe(ApprovalRequestType::AssetAssignment)
        ->and($request->status)->toBe(ApprovalRequestStatus::Pending)
        ->and($request->target_id)->toBe(42)
        ->and($request->current_step_order)->toBe(1)
        ->and($request->payload_snapshot)->toMatchArray([
            'assetTag' => 'AST-00042',
            'reason' => 'New hire laptop',
        ])
        ->and($request->requester->is($requester))->toBeTrue()
        ->and($request->steps)->toHaveCount(2)
        ->and($request->steps[0]->step_order)->toBe(1)
        ->and($request->steps[0]->status)->toBe(ApprovalStepStatus::Approved)
        ->and($request->steps[0]->approver->is($lead))->toBeTrue()
        ->and($request->steps[0]->approver_snapshot)->toMatchArray([
            'id' => (string) $lead->id,
            'name' => $lead->full_name,
            'level' => 2,
        ])
        ->and($request->steps[1]->step_order)->toBe(2)
        ->and($requester->approvalRequests)->toHaveCount(1)
        ->and($lead->approvalSteps)->toHaveCount(1);
});

test('approval_chains unique constraint prevents duplicate step_order within the same request_type', function () {
    ApprovalChain::factory()->create([
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
    ]);

    expect(fn () => ApprovalChain::factory()->create([
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
    ]))->toThrow(QueryException::class);
});

test('approval_steps unique constraint prevents duplicate step_order within the same approval request', function () {
    $request = ApprovalRequest::factory()->create();

    ApprovalStep::factory()->create([
        'approval_request_id' => $request->id,
        'step_order' => 1,
    ]);

    expect(fn () => ApprovalStep::factory()->create([
        'approval_request_id' => $request->id,
        'step_order' => 1,
    ]))->toThrow(QueryException::class);
});

test('approval chain seeder populates multi-level chains idempotently', function () {
    $this->seed(ApprovalChainSeeder::class);
    $expectedCount = count(ApprovalChainSeeder::chainDefinitions());

    expect(ApprovalChain::query()->count())->toBe($expectedCount)
        ->and(ApprovalChain::query()->where('request_type', ApprovalRequestType::AssetAssignment->value)->count())->toBe(2)
        ->and(ApprovalChain::query()->where('request_type', ApprovalRequestType::AssetReturn->value)->count())->toBe(2)
        ->and(ApprovalChain::query()->where('request_type', ApprovalRequestType::Leave->value)->count())->toBe(2)
        ->and(ApprovalChain::query()->where('request_type', ApprovalRequestType::Promotion->value)->count())->toBe(3)
        ->and(ApprovalChain::query()->where('request_type', ApprovalRequestType::EquipmentPurchase->value)->count())->toBe(3);

    // Running twice must remain idempotent.
    $this->seed(ApprovalChainSeeder::class);

    expect(ApprovalChain::query()->count())->toBe($expectedCount);
});
