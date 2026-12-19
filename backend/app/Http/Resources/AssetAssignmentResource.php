<?php

namespace App\Http\Resources;

use App\Models\AssetAssignment;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin AssetAssignment
 */
class AssetAssignmentResource extends JsonResource
{
    /**
     * Transform the asset assignment resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $user = $request->user();
        $maskSensitive = $user instanceof User && $user->isEmployeeSelfScoped();
        $employeeSnapshot = $this->employee_snapshot;
        $assignedBySnapshot = $this->assigned_by_snapshot;

        if ($maskSensitive) {
            if (is_array($assignedBySnapshot) && (string) ($assignedBySnapshot['id'] ?? '') !== (string) $user->id) {
                unset($assignedBySnapshot['email']);
            }

            if ($this->employee_id !== $user->resolveEmployeeId()) {
                unset($employeeSnapshot['email']);
            }
        }

        return [
            'id' => (string) $this->id,
            'assetId' => (string) $this->asset_id,
            'employeeId' => (string) $this->employee_id,
            'assignedById' => $this->assigned_by_id !== null ? (string) $this->assigned_by_id : null,
            'assignedAt' => $this->assigned_at->toISOString(),
            'returnedAt' => $this->returned_at?->toISOString(),
            'employeeSnapshot' => $employeeSnapshot,
            'assetSnapshot' => $this->asset_snapshot,
            'assignedBySnapshot' => $assignedBySnapshot,
            'notes' => $this->when(! $maskSensitive, $this->notes),
            'returnNotes' => $this->when(! $maskSensitive, $this->return_notes),
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}
