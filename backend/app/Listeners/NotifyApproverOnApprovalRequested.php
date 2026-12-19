<?php

namespace App\Listeners;

use App\Events\ApprovalRequested;
use App\Listeners\Concerns\ResolvesApprovalStepRecipients;
use App\Notifications\ApprovalRequestedNotification;

class NotifyApproverOnApprovalRequested
{
    use ResolvesApprovalStepRecipients;

    public function handle(ApprovalRequested $event): void
    {
        $this->notifyStepApprovers(
            $event->approvalRequest,
            $event->currentStep,
            new ApprovalRequestedNotification($event->approvalRequest, $event->currentStep),
        );
    }
}
