<?php

namespace App\Notifications;

use App\Enums\ApprovalRequestStatus;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use Illuminate\Notifications\Messages\MailMessage;

class ApprovalCompletedNotification extends BaseApprovalNotification
{
    public function __construct(
        public readonly ApprovalRequest $approvalRequest,
        public readonly ApprovalStep $finalStep,
    ) {
        parent::__construct();
    }

    /**
     * Build the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage
    {
        $typeLabel = $this->requestTypeLabel($this->approvalRequest->request_type);
        $outcomeLabel = $this->outcomeLabel();
        $reviewerName = $this->reviewerName();

        $message = (new MailMessage())
            ->subject("[EmpTrack] Request {$outcomeLabel}: {$typeLabel} #{$this->approvalRequest->id}")
            ->greeting("Your Request Was {$outcomeLabel}")
            ->line("Your {$typeLabel} request (#{$this->approvalRequest->id}) has been {$outcomeLabel} at step {$this->finalStep->step_order} by {$reviewerName}.");

        if ($this->finalStep->comments !== null && $this->finalStep->comments !== '') {
            $message->line("Comments: {$this->finalStep->comments}");
        }

        return $message
            ->action('View Request Details', $this->approvalUrl($this->approvalRequest))
            ->line('Thank you for using EmpTrack.');
    }

    /**
     * Get the array representation of the notification for in-app storage.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $typeLabel = $this->requestTypeLabel($this->approvalRequest->request_type);
        $outcomeLabel = $this->outcomeLabel();
        $reviewerName = $this->reviewerName();

        return [
            'eventType' => 'approval_completed',
            'approvalRequestId' => (string) $this->approvalRequest->id,
            'requestType' => $this->approvalRequest->request_type->value,
            'requestTypeLabel' => $typeLabel,
            'status' => $this->approvalRequest->status->value,
            'stepOrder' => $this->finalStep->step_order,
            'title' => "Request {$outcomeLabel}: {$typeLabel} #{$this->approvalRequest->id}",
            'message' => "Your {$typeLabel} request was {$outcomeLabel} at step {$this->finalStep->step_order} by {$reviewerName}.",
            'comments' => $this->finalStep->comments,
            'actionUrl' => $this->approvalPath($this->approvalRequest),
        ];
    }

    private function outcomeLabel(): string
    {
        return match ($this->approvalRequest->status) {
            ApprovalRequestStatus::Approved => 'Approved',
            ApprovalRequestStatus::Cancelled => 'Cancelled',
            default => 'Rejected',
        };
    }

    private function reviewerName(): string
    {
        $snapshot = $this->finalStep->approver_snapshot;

        if (is_array($snapshot) && is_string($snapshot['name'] ?? null) && $snapshot['name'] !== '') {
            return $snapshot['name'];
        }

        return 'Approver';
    }
}
