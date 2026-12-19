<?php

namespace App\Notifications;

use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use Illuminate\Notifications\Messages\MailMessage;

class ApprovalRequestedNotification extends BaseApprovalNotification
{
    public function __construct(
        public readonly ApprovalRequest $approvalRequest,
        public readonly ApprovalStep $currentStep,
    ) {
        parent::__construct();
    }

    /**
     * Build the mail representation of the notification.
     */
    public function toMail(object $notifiable): MailMessage
    {
        $typeLabel = $this->requestTypeLabel($this->approvalRequest->request_type);
        $requesterName = $this->requesterName($this->approvalRequest);
        $department = $this->requesterDepartment($this->approvalRequest);
        $departmentSuffix = $department !== null ? " ({$department})" : '';

        return (new MailMessage())
            ->subject("[EmpTrack] Approval Required: {$typeLabel} #{$this->approvalRequest->id}")
            ->greeting('Approval Action Required')
            ->line("{$requesterName}{$departmentSuffix} submitted a {$typeLabel} request (#{$this->approvalRequest->id}).")
            ->line("It is currently awaiting your review at step {$this->currentStep->step_order}.")
            ->action('Review Approval Request', $this->approvalUrl($this->approvalRequest))
            ->line('Please review and approve or reject this request in EmpTrack.');
    }

    /**
     * Get the array representation of the notification for in-app storage.
     *
     * @return array<string, mixed>
     */
    public function toArray(object $notifiable): array
    {
        $typeLabel = $this->requestTypeLabel($this->approvalRequest->request_type);
        $requesterName = $this->requesterName($this->approvalRequest);

        return [
            'eventType' => 'approval_requested',
            'approvalRequestId' => (string) $this->approvalRequest->id,
            'requestType' => $this->approvalRequest->request_type->value,
            'requestTypeLabel' => $typeLabel,
            'status' => $this->approvalRequest->status->value,
            'stepOrder' => $this->currentStep->step_order,
            'title' => "Approval Required: {$typeLabel} #{$this->approvalRequest->id}",
            'message' => "{$requesterName} has a {$typeLabel} request awaiting your review at step {$this->currentStep->step_order}.",
            'actionUrl' => $this->approvalPath($this->approvalRequest),
        ];
    }
}
