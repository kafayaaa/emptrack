<?php

namespace App\Notifications;

use App\Enums\ApprovalRequestType;
use App\Models\ApprovalRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Notification;

abstract class BaseApprovalNotification extends Notification implements ShouldQueue
{
    use Queueable;

    public const QUEUE_NAME = 'notifications';

    public function __construct()
    {
        $this->onQueue(self::QUEUE_NAME);
    }

    /**
     * Get the notification's delivery channels.
     *
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['mail'];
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

    protected function approvalUrl(ApprovalRequest $approvalRequest): string
    {
        $baseUrl = rtrim((string) config('app.frontend_url', 'http://localhost:3000'), '/');

        return "{$baseUrl}/approvals/{$approvalRequest->id}";
    }

    protected function requesterName(ApprovalRequest $approvalRequest): string
    {
        $snapshotRequester = $approvalRequest->payload_snapshot['requester'] ?? null;

        if (is_array($snapshotRequester) && is_string($snapshotRequester['fullName'] ?? null)) {
            return $snapshotRequester['fullName'];
        }

        return $approvalRequest->requester->full_name;
    }

    protected function requesterDepartment(ApprovalRequest $approvalRequest): ?string
    {
        $snapshotRequester = $approvalRequest->payload_snapshot['requester'] ?? null;

        if (is_array($snapshotRequester) && is_string($snapshotRequester['department'] ?? null)) {
            return $snapshotRequester['department'];
        }

        return $approvalRequest->requester->department->name;
    }
}
