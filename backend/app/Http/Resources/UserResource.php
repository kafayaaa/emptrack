<?php

namespace App\Http\Resources;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $employeeId = $this->getAttribute('employee_id');

        if ($employeeId === null && $this->relationLoaded('employee')) {
            $employeeId = $this->employee?->id;
        }

        $employeeSummary = $this->getAttribute('employee_summary');

        $rolesLoaded = $this->relationLoaded('roles');
        $permissionsLoaded = $this->relationLoaded('permissions')
            && $rolesLoaded
            && $this->roles->every(static fn ($role): bool => $role->relationLoaded('permissions'));

        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'isActive' => $this->is_active,
            'employeeId' => $employeeId !== null ? (string) $employeeId : null,
            'employee' => $this->when($employeeSummary !== null || array_key_exists('employee_summary', $this->getAttributes()), $employeeSummary),
            'roles' => $this->when($rolesLoaded, fn (): array => $this->getRoleNames()->values()->all()),
            'permissions' => $this->when($permissionsLoaded, fn (): array => $this->getAllPermissions()->pluck('name')->values()->all()),
            'createdAt' => $this->created_at?->toISOString(),
            'updatedAt' => $this->updated_at?->toISOString(),
        ];
    }
}
