<?php

namespace App\Listeners\Concerns;

use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Employee;
use App\Models\User;
use App\Notifications\BaseApprovalNotification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Notification;

trait ResolvesApprovalStepRecipients
{
    protected function notifyStepApprovers(
        ApprovalRequest $approvalRequest,
        ApprovalStep $step,
        BaseApprovalNotification $notification,
    ): void {
        if ($step->approver_employee_id !== null) {
            $approver = $step->approver()->with('user')->first();

            if (! $approver instanceof Employee || ! $approver->user instanceof User || ! $approver->user->is_active) {
                return;
            }

            if ($approver->id === $approvalRequest->requester_employee_id) {
                return;
            }

            $approver->user->notify($notification);

            return;
        }

        if ($step->required_role === null && $step->required_position_level === null) {
            return;
        }

        $requesterUserId = Employee::query()
            ->withTrashed()
            ->whereKey($approvalRequest->requester_employee_id)
            ->value('user_id');

        $query = $step->required_role !== null
            ? User::role($step->required_role)
            : User::query()->whereHas('employee', static function (Builder $employeeQuery) use ($step): void {
                $employeeQuery->whereHas('position', static function (Builder $positionQuery) use ($step): void {
                    $positionQuery->where('level', '>=', $step->required_position_level);
                });
            });

        $recipients = $query
            ->where('is_active', true)
            ->with(['roles:id,name', 'employee.position:id,level'])
            ->get()
            ->filter(static function (User $user) use ($approvalRequest, $step, $requesterUserId): bool {
                if ($requesterUserId !== null && $user->id === (int) $requesterUserId) {
                    return false;
                }

                if ($user->employee !== null && $user->employee->id === $approvalRequest->requester_employee_id) {
                    return false;
                }

                if ($step->required_position_level !== null) {
                    if ($user->employee === null || $user->employee->position->level < $step->required_position_level) {
                        return false;
                    }
                }

                return Gate::forUser($user)->allows('approvals.approve');
            })
            ->values();

        if ($recipients->isNotEmpty()) {
            Notification::send($recipients, $notification);
        }
    }
}
