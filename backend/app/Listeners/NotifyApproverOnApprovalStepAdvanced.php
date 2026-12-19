<?php

namespace App\Listeners;

use App\Events\ApprovalStepAdvanced;
use App\Listeners\Concerns\ResolvesApprovalStepRecipients;
use App\Notifications\ApprovalStepAdvancedNotification;

class NotifyApproverOnApprovalStepAdvanced
{
    use ResolvesApprovalStepRecipients;

    public function handle(ApprovalStepAdvanced $event): void
    {
        $this->notifyStepApprovers(
            $event->approvalRequest,
            $event->nextStep,
            new ApprovalStepAdvancedNotification(
                $event->approvalRequest,
                $event->completedStep,
                $event->nextStep,
            ),
        );
    }
}
