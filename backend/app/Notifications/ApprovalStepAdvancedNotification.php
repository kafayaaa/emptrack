<?php

namespace App\Notifications;

use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use Illuminate\Notifications\Messages\MailMessage;

class ApprovalStepAdvancedNotification extends BaseApprovalNotification
{
    public function __construct(
        public readonly ApprovalRequest $approvalRequest,
        public readonly ApprovalStep $completedStep,
        public readonly ApprovalStep $nextStep,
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

        return (new MailMessage())
            ->subject("[EmpTrack] Your Approval Needed (Step {$this->nextStep->step_order}): {$typeLabel} #{$this->approvalRequest->id}")
            ->greeting('Next Approval Step Ready')
            ->line("Step {$this->completedStep->step_order} for {$requesterName}'s {$typeLabel} request (#{$this->approvalRequest->id}) has been approved.")
            ->line("The request has advanced to step {$this->nextStep->step_order} and now requires your decision.")
            ->action('Review Approval Request', $this->approvalUrl($this->approvalRequest))
            ->line('Please review and submit your decision in EmpTrack.');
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
            'eventType' => 'approval_step_advanced',
            'approvalRequestId' => (string) $this->approvalRequest->id,
            'requestType' => $this->approvalRequest->request_type->value,
            'requestTypeLabel' => $typeLabel,
            'status' => $this->approvalRequest->status->value,
            'stepOrder' => $this->nextStep->step_order,
            'title' => "Your Approval Needed (Step {$this->nextStep->step_order}): {$typeLabel} #{$this->approvalRequest->id}",
            'message' => "Step {$this->completedStep->step_order} for {$requesterName}'s {$typeLabel} request was approved and now awaits your decision.",
            'actionUrl' => $this->approvalPath($this->approvalRequest),
        ];
    }
}
