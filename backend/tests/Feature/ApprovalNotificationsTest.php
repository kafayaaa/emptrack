<?php

use App\Enums\ApprovalRequestType;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Models\ApprovalChain;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use App\Notifications\ApprovalCompletedNotification;
use App\Notifications\ApprovalRequestedNotification;
use App\Notifications\ApprovalStepAdvancedNotification;
use App\Notifications\BaseApprovalNotification;
use Database\Seeders\ApprovalChainSeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\SendQueuedNotifications;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(ApprovalChainSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('approval notifications implement ShouldQueue on notifications queue supervised by dedicated Horizon supervisor', function () {
    expect(is_subclass_of(ApprovalRequestedNotification::class, ShouldQueue::class))->toBeTrue()
        ->and(is_subclass_of(ApprovalStepAdvancedNotification::class, ShouldQueue::class))->toBeTrue()
        ->and(is_subclass_of(ApprovalCompletedNotification::class, ShouldQueue::class))->toBeTrue()
        ->and(config('horizon.memory_limit'))->toBe(128)
        ->and(config('horizon.waits'))->toHaveKey('redis:notifications')
        ->and(config('horizon.defaults.supervisor-1.connection'))->toBe('redis')
        ->and(config('horizon.defaults.supervisor-1.queue'))->toBe(['default'])
        ->and(config('horizon.defaults.supervisor-1.tries'))->toBe(3)
        ->and(config('horizon.defaults.supervisor-1.backoff'))->toBe([10, 60, 300])
        ->and(config('horizon.defaults.supervisor-notifications.connection'))->toBe('redis')
        ->and(config('horizon.defaults.supervisor-notifications.queue'))->toBe([BaseApprovalNotification::QUEUE_NAME])
        ->and(config('horizon.defaults.supervisor-notifications.tries'))->toBe(3)
        ->and(config('horizon.defaults.supervisor-notifications.backoff'))->toBe([10, 60, 300])
        ->and(config('queue.connections.redis.after_commit'))->toBeTrue()
        ->and(config('queue.connections.database.after_commit'))->toBeTrue();
});

test('approval lifecycle dispatches ApprovalRequested, ApprovalStepAdvanced, and ApprovalCompleted notifications to exact recipients', function () {
    Notification::fake();

    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $proj = Project::factory()->create(['department_id' => $eng->id]);
    $devPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Backend Developer', 'level' => 1]);
    $leadPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Team Lead', 'level' => 2]);

    $leadUser = User::factory()->create(['name' => 'Lead Budi', 'email' => 'budi.lead@emptrack.test', 'is_active' => true]);
    $leadUser->assignRole(RoleName::Manager->value);
    $leadEmp = Employee::factory()->create([
        'user_id' => $leadUser->id,
        'full_name' => 'Budi Santoso',
        'email' => 'budi.lead@emptrack.test',
        'department_id' => $eng->id,
        'position_id' => $leadPos->id,
        'project_id' => $proj->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $inventoryUser = User::factory()->create(['name' => 'Staff Inv', 'email' => 'inv@emptrack.test', 'is_active' => true]);
    $inventoryUser->assignRole(RoleName::InventoryStaff->value);
    Employee::factory()->create([
        'user_id' => $inventoryUser->id,
        'full_name' => 'Dina Inventory',
        'department_id' => $eng->id,
        'position_id' => $devPos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    $inactiveInventoryUser = User::factory()->create(['is_active' => false]);
    $inactiveInventoryUser->assignRole(RoleName::InventoryStaff->value);

    $requesterUser = User::factory()->create(['name' => 'Sari Dev', 'email' => 'sari@emptrack.test', 'is_active' => true]);
    $requesterUser->assignRole(RoleName::Employee->value);
    Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'full_name' => 'Sari Wijaya',
        'email' => 'sari@emptrack.test',
        'department_id' => $eng->id,
        'position_id' => $devPos->id,
        'project_id' => $proj->id,
        'manager_id' => $leadEmp->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create(['status' => AssetStatus::Available]);

    // 1. Submit request -> notifies Step 1 approver (Team Lead) only.
    Sanctum::actingAs($requesterUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::AssetAssignment->value,
        'targetId' => $asset->id,
        'reason' => 'Workstation needed',
    ])->assertCreated()->json('data.id');

    Notification::assertSentTo(
        $leadUser,
        ApprovalRequestedNotification::class,
        function (ApprovalRequestedNotification $notification) use ($leadUser, $approvalId): bool {
            $mail = $notification->toMail($leadUser);

            return (string) $notification->approvalRequest->id === $approvalId
                && $notification->queue === BaseApprovalNotification::QUEUE_NAME
                && str_contains((string) $mail->subject, "Asset Assignment #{$approvalId}");
        },
    );
    Notification::assertNotSentTo($inventoryUser, ApprovalRequestedNotification::class);
    Notification::assertNotSentTo($requesterUser, ApprovalRequestedNotification::class);

    // 2. Step 1 approval -> notifies active Step 2 role-pool (Inventory Staff), skips inactive users.
    Sanctum::actingAs($leadUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'approve',
        'comments' => 'Proceed to inventory',
    ])->assertOk();

    Notification::assertSentTo(
        $inventoryUser,
        ApprovalStepAdvancedNotification::class,
        function (ApprovalStepAdvancedNotification $notification) use ($inventoryUser, $approvalId): bool {
            $mail = $notification->toMail($inventoryUser);

            return (string) $notification->approvalRequest->id === $approvalId
                && $notification->nextStep->step_order === 2
                && str_contains((string) $mail->subject, 'Step 2');
        },
    );
    Notification::assertNotSentTo($inactiveInventoryUser, ApprovalStepAdvancedNotification::class);

    // 3. Step 2 final approval -> notifies requester with ApprovalCompletedNotification.
    Sanctum::actingAs($inventoryUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'approve',
        'comments' => 'Ready for pickup',
    ])->assertOk();

    Notification::assertSentTo(
        $requesterUser,
        ApprovalCompletedNotification::class,
        function (ApprovalCompletedNotification $notification) use ($requesterUser, $approvalId): bool {
            $mail = $notification->toMail($requesterUser);

            return (string) $notification->approvalRequest->id === $approvalId
                && str_contains((string) $mail->subject, 'Request Approved')
                && in_array('Comments: Ready for pickup', $mail->introLines, true);
        },
    );
});

test('early rejection sends ApprovalCompletedNotification and notifications push onto Redis queue via Queue::fake()', function () {
    Queue::fake();

    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $proj = Project::factory()->create(['department_id' => $eng->id]);
    $devPos = Position::factory()->create(['department_id' => $eng->id, 'level' => 1]);

    // Configure single-step role-pool Leave chain for clear queue testing.
    ApprovalChain::query()->where('request_type', ApprovalRequestType::Leave->value)->delete();
    ApprovalChain::factory()->create([
        'name' => 'HR Leave Review',
        'request_type' => ApprovalRequestType::Leave,
        'step_order' => 1,
        'required_position_level' => null,
        'required_role' => RoleName::HrStaff->value,
        'is_active' => true,
    ]);

    $hrUser = User::factory()->create(['is_active' => true]);
    $hrUser->assignRole(RoleName::HrStaff->value);

    $requesterUser = User::factory()->create(['is_active' => true]);
    $requesterUser->assignRole(RoleName::Employee->value);
    Employee::factory()->create([
        'user_id' => $requesterUser->id,
        'department_id' => $eng->id,
        'position_id' => $devPos->id,
        'project_id' => $proj->id,
        'status' => EmployeeStatus::Active,
    ]);

    Sanctum::actingAs($requesterUser);
    $approvalId = $this->postJson('/api/v1/approvals', [
        'requestType' => ApprovalRequestType::Leave->value,
        'reason' => 'Personal leave',
    ])->assertCreated()->json('data.id');

    Queue::assertPushedOn(
        BaseApprovalNotification::QUEUE_NAME,
        SendQueuedNotifications::class,
        fn (SendQueuedNotifications $job): bool => $job->notification instanceof ApprovalRequestedNotification,
    );

    Sanctum::actingAs($hrUser);
    $this->postJson("/api/v1/approvals/{$approvalId}/action", [
        'action' => 'reject',
        'comments' => 'Insufficient leave balance',
    ])->assertOk();

    Queue::assertPushedOn(
        BaseApprovalNotification::QUEUE_NAME,
        SendQueuedNotifications::class,
        fn (SendQueuedNotifications $job): bool => $job->notification instanceof ApprovalCompletedNotification,
    );
});
