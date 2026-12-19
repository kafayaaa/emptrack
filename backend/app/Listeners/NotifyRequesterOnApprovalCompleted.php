<?php

namespace App\Listeners;

use App\Events\ApprovalCompleted;
use App\Models\Employee;
use App\Models\User;
use App\Notifications\ApprovalCompletedNotification;

class NotifyRequesterOnApprovalCompleted
{
    public function handle(ApprovalCompleted $event): void
    {
        $requester = $event->approvalRequest->requester()->with('user')->first();

        if (! $requester instanceof Employee || ! $requester->user instanceof User || ! $requester->user->is_active) {
            return;
        }

        $requester->user->notify(
            new ApprovalCompletedNotification($event->approvalRequest, $event->finalStep),
        );
    }
}
