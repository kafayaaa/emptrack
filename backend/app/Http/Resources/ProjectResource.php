<?php

namespace App\Http\Resources;

use App\Models\Project;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Project
 */
class ProjectResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'projectCode' => $this->project_code,
            'name' => $this->name,
            'departmentId' => (string) $this->department_id,
            'status' => $this->status->value,
            'startDate' => $this->start_date->toDateString(),
            'department' => $this->whenLoaded('department', fn () => new DepartmentResource($this->department)),
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
