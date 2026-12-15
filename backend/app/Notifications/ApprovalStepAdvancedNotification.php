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
}
