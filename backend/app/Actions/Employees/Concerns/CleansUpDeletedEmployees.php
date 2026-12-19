<?php

namespace App\Actions\Employees\Concerns;

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalStepStatus;
use App\Enums\AssetStatus;
use App\Enums\RoleName;
use App\Events\AssetMutated;
use App\Exceptions\EmployeeDeletionException;
use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use App\Models\Asset;
use App\Models\AssetAssignment;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

trait CleansUpDeletedEmployees
{
    private const AUTO_RETURN_NOTE = 'Auto-returned upon employee deletion.';

    /**
     * Lock, auto-return assigned assets, resolve dangling approvals, deactivate/unlink users,
     * clear subordinate manager references, and soft-delete the given employees inside the current transaction.
     *
     * @param  list<int>  $uniqueIds
     */
    protected function lockAndSoftDeleteEmployees(array $uniqueIds): int
    {
        sort($uniqueIds);

        $lockedEmployees = Employee::query()
            ->whereIn('id', $uniqueIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        if ($lockedEmployees->count() !== count($uniqueIds)) {
            throw EmployeeDeletionException::missingEmployees();
        }

        $linkedUserIds = $lockedEmployees
            ->pluck('user_id')
            ->filter(static fn (mixed $id): bool => $id !== null)
            ->map(static fn (mixed $id): int => (int) $id)
            ->unique()
            ->sort()
            ->values()
            ->all();

        $this->deactivateAndUnlinkUsers($uniqueIds, $linkedUserIds);
        $this->autoReturnAssignedAssets($uniqueIds);
        $this->resolveDanglingApprovals($uniqueIds);

        Employee::query()
            ->whereIn('id', $uniqueIds)
            ->update(['manager_id' => null]);

        Employee::query()
            ->whereIn('manager_id', $uniqueIds)
            ->update(['manager_id' => null]);

        $deleted = Employee::query()
            ->whereIn('id', $uniqueIds)
            ->delete();

        if ($deleted !== count($uniqueIds)) {
            throw EmployeeDeletionException::missingEmployees();
        }

        return $deleted;
    }

    /**
     * Deactivate and revoke tokens for linked user accounts while preventing removal of the last active Super Admin.
     *
     * @param  list<int>  $employeeIds
     * @param  list<int>  $linkedUserIds
     */
    private function deactivateAndUnlinkUsers(array $employeeIds, array $linkedUserIds): void
    {
        if ($linkedUserIds === []) {
            return;
        }

        $linkedUsers = User::query()
            ->with('roles:id,name')
            ->whereIn('id', $linkedUserIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $activeSuperAdminIdsToDeactivate = $linkedUsers
            ->filter(static fn (User $user): bool => $user->is_active && $user->hasRole(RoleName::SuperAdmin->value))
            ->pluck('id')
            ->all();

        if ($activeSuperAdminIdsToDeactivate !== []) {
            // Lock ordered rows without aggregate FOR UPDATE (PostgreSQL rejects FOR UPDATE with COUNT).
            $activeSuperAdminIds = User::role(RoleName::SuperAdmin->value)
                ->where('is_active', true)
                ->orderBy('users.id')
                ->lockForUpdate()
                ->pluck('users.id')
                ->all();

            $remainingActiveSuperAdmins = array_diff($activeSuperAdminIds, $activeSuperAdminIdsToDeactivate);

            if ($remainingActiveSuperAdmins === []) {
                throw EmployeeDeletionException::lastActiveSuperAdmin();
            }
        }

        User::query()
            ->whereIn('id', $linkedUserIds)
            ->update(['is_active' => false]);

        DB::table('personal_access_tokens')
            ->where('tokenable_type', (new User())->getMorphClass())
            ->whereIn('tokenable_id', $linkedUserIds)
            ->delete();

        Employee::query()
            ->whereIn('id', $employeeIds)
            ->update(['user_id' => null]);
    }

    /**
     * Auto-return all assets currently assigned to the employees and close their open assignment records.
     *
     * @param  list<int>  $employeeIds
     */
    private function autoReturnAssignedAssets(array $employeeIds): void
    {
        $lockedAssets = Asset::query()
            ->whereIn('assigned_to_id', $employeeIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $assetIds = $lockedAssets->pluck('id')->all();
        $returnedAt = now();

        AssetAssignment::query()
            ->whereNull('returned_at')
            ->where(function (Builder $query) use ($employeeIds, $assetIds): void {
                $query->whereIn('employee_id', $employeeIds);

                if ($assetIds !== []) {
                    $query->orWhereIn('asset_id', $assetIds);
                }
            })
            ->update([
                'returned_at' => $returnedAt,
                'return_notes' => self::AUTO_RETURN_NOTE,
            ]);

        foreach ($lockedAssets as $lockedAsset) {
            $lockedAsset->update([
                'status' => AssetStatus::Available,
                'assigned_to_id' => null,
                'assigned_at' => null,
            ]);

            $freshAsset = $lockedAsset->fresh() ?? $lockedAsset;

            DB::afterCommit(static function () use ($freshAsset): void {
                AssetMutated::dispatch($freshAsset, 'returned');
            });
        }
    }

    /**
     * Cancel pending/in-progress approval requests owned by deleted employees and unassign pending steps targeting them.
     *
     * @param  list<int>  $employeeIds
     */
    private function resolveDanglingApprovals(array $employeeIds): void
    {
        $now = now();

        $openRequestIds = ApprovalRequest::query()
            ->whereIn('requester_employee_id', $employeeIds)
            ->whereIn('status', [
                ApprovalRequestStatus::Pending->value,
                ApprovalRequestStatus::InProgress->value,
            ])
            ->orderBy('id')
            ->lockForUpdate()
            ->pluck('id')
            ->all();

        if ($openRequestIds !== []) {
            ApprovalStep::query()
                ->whereIn('approval_request_id', $openRequestIds)
                ->where('status', ApprovalStepStatus::Pending->value)
                ->update([
                    'status' => ApprovalStepStatus::Skipped->value,
                    'comments' => 'Skipped automatically because the requester employee was deleted.',
                ]);

            ApprovalRequest::query()
                ->whereIn('id', $openRequestIds)
                ->update([
                    'status' => ApprovalRequestStatus::Cancelled->value,
                    'completed_at' => $now,
                ]);
        }

        $activeOtherRequestIds = ApprovalRequest::query()
            ->whereIn('status', [
                ApprovalRequestStatus::Pending->value,
                ApprovalRequestStatus::InProgress->value,
            ])
            ->whereHas('steps', static function (Builder $stepQuery) use ($employeeIds): void {
                $stepQuery->whereIn('approver_employee_id', $employeeIds)
                    ->where('status', ApprovalStepStatus::Pending->value);
            })
            ->orderBy('id')
            ->lockForUpdate()
            ->pluck('id')
            ->all();

        if ($activeOtherRequestIds !== []) {
            ApprovalStep::query()
                ->whereIn('approval_request_id', $activeOtherRequestIds)
                ->whereIn('approver_employee_id', $employeeIds)
                ->where('status', ApprovalStepStatus::Pending->value)
                ->update([
                    'approver_employee_id' => null,
                ]);
        }
    }
}
