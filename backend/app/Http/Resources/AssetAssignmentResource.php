<?php

namespace App\Http\Resources;

use App\Models\AssetAssignment;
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
        return [
            'id' => (string) $this->id,
            'assetId' => (string) $this->asset_id,
            'employeeId' => (string) $this->employee_id,
            'assignedById' => $this->assigned_by_id !== null ? (string) $this->assigned_by_id : null,
            'assignedAt' => $this->assigned_at->toISOString(),
            'returnedAt' => $this->returned_at?->toISOString(),
            'employeeSnapshot' => $this->employee_snapshot,
            'assetSnapshot' => $this->asset_snapshot,
            'assignedBySnapshot' => $this->assigned_by_snapshot,
            'notes' => $this->notes,
            'createdAt' => $this->created_at?->toISOString(),
        ];
    }
}
