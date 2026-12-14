<?php

use App\Enums\ApprovalRequestType;
use App\Enums\RoleName;
use App\Models\ApprovalChain;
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

test('guests receive 401 and non-admin non-hr roles receive 403 on approval chain write endpoints', function (string $roleName) {
    $chain = ApprovalChain::factory()->create([
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
    ]);

    $this->getJson('/api/v1/approval-chains')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $userWithoutPermission = User::factory()->create();
    Sanctum::actingAs($userWithoutPermission);

    $this->getJson('/api/v1/approval-chains')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    $this->getJson('/api/v1/approval-chains')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->postJson('/api/v1/approval-chains', [
        'name' => 'Manager Approval',
        'requestType' => ApprovalRequestType::Leave->value,
        'requiredPositionLevel' => 3,
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->patchJson("/api/v1/approval-chains/{$chain->id}", ['name' => 'Edited'])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->postJson('/api/v1/approval-chains/reorder', [
        'requestType' => ApprovalRequestType::Leave->value,
        'orderedIds' => [$chain->id],
    ])
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');

    $this->deleteJson("/api/v1/approval-chains/{$chain->id}")
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
})->with([
    RoleName::Employee->value,
    RoleName::Manager->value,
    RoleName::InventoryStaff->value,
]);

test('super admin and hr staff can perform full CRUD on approval chains with sequential step compaction', function (string $roleName) {
    $actor = User::factory()->create();
    $actor->assignRole($roleName);
    Sanctum::actingAs($actor);

    // 1. Create step 1 (explicit stepOrder).
    $step1 = $this->postJson('/api/v1/approval-chains', [
        'name' => '  Team Lead Check  ',
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'stepOrder' => 1,
        'requiredPositionLevel' => 2,
        'requiredRole' => RoleName::Manager->value,
    ])
        ->assertCreated()
        ->assertJsonPath('data.name', 'Team Lead Check')
        ->assertJsonPath('data.stepOrder', 1)
        ->assertJsonPath('data.isActive', true)
        ->json('data');

    // 2. Create step 2 & 3 (auto stepOrder when omitted).
    $step2 = $this->postJson('/api/v1/approval-chains', [
        'name' => 'Department Manager Check',
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'requiredPositionLevel' => 3,
        'requiredRole' => RoleName::Manager->value,
    ])
        ->assertCreated()
        ->assertJsonPath('data.stepOrder', 2)
        ->json('data');

    $step3 = $this->postJson('/api/v1/approval-chains', [
        'name' => 'Inventory Fulfillment',
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'requiredRole' => RoleName::InventoryStaff->value,
        'isActive' => false,
    ])
        ->assertCreated()
        ->assertJsonPath('data.stepOrder', 3)
        ->assertJsonPath('data.isActive', false)
        ->json('data');

    // Create unrelated chain under Leave to verify filtering.
    ApprovalChain::factory()->create([
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
        'is_active' => true,
    ]);

    $this->getJson('/api/v1/approval-chains?requestType=asset_assignment&isActive=true')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $step1['id'])
        ->assertJsonPath('data.1.id', $step2['id']);

    $this->getJson("/api/v1/approval-chains/{$step2['id']}")
        ->assertOk()
        ->assertJsonPath('data.name', 'Department Manager Check');

    // 3. Update step 3 to active.
    $this->patchJson("/api/v1/approval-chains/{$step3['id']}", [
        'name' => 'Inventory Final Fulfillment',
        'isActive' => true,
    ])
        ->assertOk()
        ->assertJsonPath('data.name', 'Inventory Final Fulfillment')
        ->assertJsonPath('data.isActive', true);

    // 4. Delete middle step 2 -> step 3 compacts to stepOrder 2 automatically.
    $this->deleteJson("/api/v1/approval-chains/{$step2['id']}")
        ->assertOk()
        ->assertExactJson([
            'success' => true,
            'message' => 'Approval chain step deleted successfully.',
        ]);

    $this->getJson('/api/v1/approval-chains?requestType=asset_assignment')
        ->assertOk()
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('data.0.id', $step1['id'])
        ->assertJsonPath('data.0.stepOrder', 1)
        ->assertJsonPath('data.1.id', $step3['id'])
        ->assertJsonPath('data.1.stepOrder', 2);
})->with([
    RoleName::SuperAdmin->value,
    RoleName::HrStaff->value,
]);

test('approval chain validation enforces step approver rules and prevents duplicate stepOrder', function () {
    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    // Reject creating a step with neither requiredPositionLevel nor requiredRole.
    $this->postJson('/api/v1/approval-chains', [
        'name' => 'Empty Approver Step',
        'requestType' => ApprovalRequestType::Leave->value,
        'stepOrder' => 1,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['requiredRole']]]);

    $created = $this->postJson('/api/v1/approval-chains', [
        'name' => 'Manager Approval',
        'requestType' => ApprovalRequestType::Leave->value,
        'stepOrder' => 1,
        'requiredRole' => RoleName::Manager->value,
    ])->assertCreated()->json('data');

    // Reject duplicate stepOrder in same requestType.
    $this->postJson('/api/v1/approval-chains', [
        'name' => 'Duplicate Step',
        'requestType' => ApprovalRequestType::Leave->value,
        'stepOrder' => 1,
        'requiredRole' => RoleName::HrStaff->value,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['stepOrder']]]);

    // Reject updating the only approver constraint to null.
    $this->patchJson("/api/v1/approval-chains/{$created['id']}", [
        'requiredRole' => '',
        'requiredPositionLevel' => null,
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['requiredRole']]]);
});

test('approval chain steps can be reordered atomically and rejects partial or cross-type orderedIds', function () {
    $hr = User::factory()->create();
    $hr->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($hr);

    $step1 = ApprovalChain::factory()->create([
        'name' => 'Step One',
        'request_type' => ApprovalRequestType::Promotion,
        'step_order' => 1,
    ]);
    $step2 = ApprovalChain::factory()->create([
        'name' => 'Step Two',
        'request_type' => ApprovalRequestType::Promotion,
        'step_order' => 2,
    ]);
    $step3 = ApprovalChain::factory()->create([
        'name' => 'Step Three',
        'request_type' => ApprovalRequestType::Promotion,
        'step_order' => 3,
    ]);
    $otherChain = ApprovalChain::factory()->create([
        'name' => 'Other Leave Step',
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
    ]);

    // Reject partial list (missing step3).
    $this->postJson('/api/v1/approval-chains/reorder', [
        'requestType' => ApprovalRequestType::Promotion->value,
        'orderedIds' => [$step2->id, $step1->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['orderedIds']]]);

    // Reject cross-type ID included in orderedIds.
    $this->postJson('/api/v1/approval-chains/reorder', [
        'requestType' => ApprovalRequestType::Promotion->value,
        'orderedIds' => [$step1->id, $step2->id, $otherChain->id],
    ])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['orderedIds']]]);

    // Reorder via PATCH: [step3, step1, step2] -> stepOrder becomes 1, 2, 3 cleanly.
    $this->patchJson('/api/v1/approval-chains/reorder', [
        'requestType' => ApprovalRequestType::Promotion->value,
        'orderedIds' => [$step3->id, $step1->id, $step2->id],
    ])
        ->assertOk()
        ->assertJsonCount(3, 'data')
        ->assertJsonPath('data.0.id', (string) $step3->id)
        ->assertJsonPath('data.0.stepOrder', 1)
        ->assertJsonPath('data.1.id', (string) $step1->id)
        ->assertJsonPath('data.1.stepOrder', 2)
        ->assertJsonPath('data.2.id', (string) $step2->id)
        ->assertJsonPath('data.2.stepOrder', 3);
});
