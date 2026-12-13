<?php

namespace App\Http\Resources;

use App\Models\Asset;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Asset
 */
class AssetResource extends JsonResource
{
    /**
     * Transform the resource into an array matching frontend assetSchema (Zod).
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $assignedTo = $this->assignedTo;

        return [
            'id' => (string) $this->id,
            'assetTag' => $this->asset_tag,
            'name' => $this->name,
            'category' => $this->category->value,
            'model' => $this->model,
            'serialNumber' => $this->serial_number,
            'status' => $this->status->value,
            'purchaseDate' => $this->purchase_date->toDateString(),
            'purchaseCost' => $this->purchase_cost,
            'assignedToId' => $this->assigned_to_id !== null ? (string) $this->assigned_to_id : null,
            'assignedAt' => $this->assigned_at?->toDateString(),
            'assignedTo' => $assignedTo !== null ? [
                'id' => (string) $assignedTo->id,
                'employeeNumber' => $assignedTo->employee_number,
                'fullName' => $assignedTo->full_name,
                'department' => $assignedTo->department->name,
                'email' => $assignedTo->email,
            ] : null,
            'notes' => $this->notes,
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
