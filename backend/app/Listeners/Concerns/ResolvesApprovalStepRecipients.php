<?php

namespace App\Listeners\Concerns;

use App\Models\ApprovalStep;
use App\Models\Employee;
use App\Models\User;
use App\Notifications\BaseApprovalNotification;
use Illuminate\Support\Facades\Notification;

trait ResolvesApprovalStepRecipients
{
    protected function notifyStepApprovers(ApprovalStep $step, BaseApprovalNotification $notification): void
    {
        if ($step->approver_employee_id !== null) {
            $approver = $step->approver()->with('user')->first();

            if (! $approver instanceof Employee) {
                return;
            }

            if ($approver->user instanceof User && $approver->user->is_active) {
                $approver->user->notify($notification);

                return;
            }

            Notification::route('mail', [$approver->email => $approver->full_name])
                ->notify($notification);

            return;
        }

        if ($step->required_role === null) {
            return;
        }

        $recipients = User::role($step->required_role)
            ->where('is_active', true)
            ->with('employee.position:id,level')
            ->get()
            ->filter(static function (User $user) use ($step): bool {
                if ($step->required_position_level === null) {
                    return true;
                }

                return $user->employee !== null
                    && $user->employee->position->level >= $step->required_position_level;
            })
            ->values();

        if ($recipients->isNotEmpty()) {
            Notification::send($recipients, $notification);
        }
    }
}
