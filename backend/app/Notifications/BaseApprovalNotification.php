<?php

namespace App\Notifications;

use App\Enums\ApprovalRequestType;
use App\Models\ApprovalRequest;
use App\Models\User;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Contracts\Queue\ShouldQueueAfterCommit;
use Illuminate\Notifications\Notification;

abstract class BaseApprovalNotification extends Notification implements ShouldQueue, ShouldQueueAfterCommit
{
    use Queueable;

    public const QUEUE_NAME = 'notifications';

    public int $tries = 3;

    /**
     * @var list<int>
     */
    public array $backoff = [10, 60, 300];

    public function __construct()
    {
        $this->onQueue(self::QUEUE_NAME);
        $this->afterCommit();
    }

    /**
     * Get the notification's delivery channels.
     *
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return $notifiable instanceof User ? ['mail', 'database'] : ['mail'];
    }

    /**
     * Skip delivery at send time if the recipient user has been deactivated.
     */
    public function shouldSend(object $notifiable, string $channel): bool
    {
        return ! ($notifiable instanceof User && ! $notifiable->is_active);
    }

    protected function requestTypeLabel(ApprovalRequestType $type): string
    {
        return match ($type) {
            ApprovalRequestType::AssetAssignment => 'Asset Assignment',
            ApprovalRequestType::AssetReturn => 'Asset Return',
            ApprovalRequestType::Leave => 'Leave Request',
            ApprovalRequestType::Promotion => 'Promotion',
            ApprovalRequestType::EquipmentPurchase => 'Equipment Purchase',
        };
    }

    protected function approvalPath(ApprovalRequest $approvalRequest): string
    {
        return "/approvals/{$approvalRequest->id}";
    }

    protected function approvalUrl(ApprovalRequest $approvalRequest): string
    {
        $baseUrl = rtrim((string) config('app.frontend_url', 'http://localhost:3000'), '/');

        return "{$baseUrl}{$this->approvalPath($approvalRequest)}";
    }

    protected function requesterName(ApprovalRequest $approvalRequest): string
    {
        $snapshotRequester = $approvalRequest->payload_snapshot['requester'] ?? null;

        if (is_array($snapshotRequester) && is_string($snapshotRequester['fullName'] ?? null) && $snapshotRequester['fullName'] !== '') {
            return $snapshotRequester['fullName'];
        }

        $requester = $approvalRequest->requester()->withTrashed()->first();

        return $requester !== null ? $requester->full_name : 'Unknown Employee';
    }

    protected function requesterDepartment(ApprovalRequest $approvalRequest): ?string
    {
        $snapshotRequester = $approvalRequest->payload_snapshot['requester'] ?? null;

        if (is_array($snapshotRequester) && is_string($snapshotRequester['department'] ?? null) && $snapshotRequester['department'] !== '') {
            return $snapshotRequester['department'];
        }

        $requester = $approvalRequest->requester()->withTrashed()->with('department:id,name')->first();

        return $requester?->department->name;
    }
}
