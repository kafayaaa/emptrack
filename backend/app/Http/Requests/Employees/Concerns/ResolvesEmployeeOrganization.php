<?php

namespace App\Http\Requests\Employees\Concerns;

use App\Models\Department;
use App\Models\Position;
use Illuminate\Validation\Validator;

trait ResolvesEmployeeOrganization
{
    protected ?int $resolvedDepartmentId = null;

    protected ?int $resolvedPositionId = null;

    public function resolvedDepartmentId(): ?int
    {
        return $this->resolvedDepartmentId;
    }

    public function resolvedPositionId(): ?int
    {
        return $this->resolvedPositionId;
    }

    protected function resolveAndValidateOrganization(Validator $validator, ?int $fallbackDepartmentId = null): void
    {
        if ($validator->errors()->hasAny(['departmentId', 'department', 'positionId', 'position'])) {
            return;
        }

        $departmentId = $this->resolveDepartmentId($validator) ?? $fallbackDepartmentId;

        if ($departmentId === null) {
            return;
        }

        $this->resolvePositionId($validator, $departmentId);
    }

    private function resolveDepartmentId(Validator $validator): ?int
    {
        if ($this->filled('departmentId')) {
            $id = (int) $this->input('departmentId');
            if (Department::query()->whereKey($id)->exists()) {
                $this->resolvedDepartmentId = $id;

                return $id;
            }

            return null;
        }

        if ($this->filled('department')) {
            $name = trim($this->string('department')->value());
            $id = Department::query()->where('name', $name)->value('id');

            if ($id === null) {
                $validator->errors()->add('department', 'The selected department is invalid.');

                return null;
            }

            $this->resolvedDepartmentId = (int) $id;

            return $this->resolvedDepartmentId;
        }

        return null;
    }

    private function resolvePositionId(Validator $validator, int $departmentId): void
    {
        if ($this->filled('positionId')) {
            $position = Position::query()->find((int) $this->input('positionId'));

            if ($position === null) {
                return;
            }

            if ($position->department_id !== $departmentId) {
                $validator->errors()->add('positionId', 'The selected position does not belong to the chosen department.');

                return;
            }

            $this->resolvedPositionId = $position->id;

            return;
        }

        if ($this->filled('position')) {
            $title = trim($this->string('position')->value());
            $position = Position::query()
                ->where('department_id', $departmentId)
                ->where('title', $title)
                ->first();

            if ($position === null) {
                $validator->errors()->add('position', 'The selected position is not available in the chosen department.');

                return;
            }

            $this->resolvedPositionId = $position->id;
        }
    }
}
