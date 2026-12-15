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
        $isApproved = $this->approvalRequest->status === ApprovalRequestStatus::Approved;
        $outcomeLabel = $isApproved ? 'Approved' : 'Rejected';
        $reviewerName = is_string($this->finalStep->approver_snapshot['name'] ?? null)
            ? $this->finalStep->approver_snapshot['name']
            : 'Approver';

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
}
