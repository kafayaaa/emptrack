<?php

namespace App\Listeners;

use App\Events\ApprovalCompleted;
use App\Models\Employee;
use App\Models\User;
use App\Notifications\ApprovalCompletedNotification;
use Illuminate\Support\Facades\Notification;

class NotifyRequesterOnApprovalCompleted
{
    public function handle(ApprovalCompleted $event): void
    {
        $requester = $event->approvalRequest->requester()->with('user')->first();

        if (! $requester instanceof Employee) {
            return;
        }

        $notification = new ApprovalCompletedNotification($event->approvalRequest, $event->finalStep);

        if ($requester->user instanceof User && $requester->user->is_active) {
            $requester->user->notify($notification);

            return;
        }

        Notification::route('mail', [$requester->email => $requester->full_name])
            ->notify($notification);
    }
}
