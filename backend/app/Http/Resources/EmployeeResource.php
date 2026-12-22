<?php

namespace App\Http\Resources;

use App\Models\Employee;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Employee
 */
class EmployeeResource extends JsonResource
{
    /**
     * Transform the resource into an array matching frontend employeeSchema (Zod).
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => (string) $this->id,
            'employeeNumber' => $this->employee_number,
            'fullName' => $this->full_name,
            'email' => $this->email,
            'phone' => $this->phone,
            'department' => $this->whenLoaded('department', fn (): string => $this->department->name),
            'position' => $this->whenLoaded('position', fn (): string => $this->position->title),
            'status' => $this->status->value,
            'hireDate' => $this->hire_date->toDateString(),
            'isManager' => $this->is_manager,
            'managerId' => $this->manager_id !== null ? (string) $this->manager_id : null,
            'projectId' => $this->project_id !== null ? (string) $this->project_id : null,
            'project' => $this->whenLoaded('project', fn () => $this->project !== null ? [
                'id' => (string) $this->project->id,
                'projectCode' => $this->project->project_code,
                'name' => $this->project->name,
            ] : null),
            'manager' => $this->whenLoaded('manager', fn () => $this->manager !== null ? [
                'id' => (string) $this->manager->id,
                'employeeNumber' => $this->manager->employee_number,
                'fullName' => $this->manager->full_name,
            ] : null),
        ];
    }
}
