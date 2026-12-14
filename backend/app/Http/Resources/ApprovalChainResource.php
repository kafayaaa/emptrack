<?php

namespace App\Http\Resources;

use App\Models\ApprovalChain;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin ApprovalChain
 */
class ApprovalChainResource extends JsonResource
{
    /**
     * Transform the approval chain step resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'requestType' => $this->request_type->value,
            'stepOrder' => $this->step_order,
            'requiredPositionLevel' => $this->required_position_level,
            'requiredRole' => $this->required_role,
            'isActive' => $this->is_active,
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
