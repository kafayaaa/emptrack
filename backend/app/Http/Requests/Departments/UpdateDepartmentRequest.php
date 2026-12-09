<?php

namespace App\Http\Requests\Departments;

use App\Models\Department;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateDepartmentRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $updates = [];

        if (is_string($this->name)) {
            $updates['name'] = trim($this->name);
        }

        if (is_string($this->code)) {
            $updates['code'] = mb_strtoupper(trim($this->code));
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        /** @var Department|int|string|null $department */
        $department = $this->route('department');

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255', Rule::unique('departments', 'name')->ignore($department)],
            'code' => ['sometimes', 'required', 'string', 'max:20', Rule::unique('departments', 'code')->ignore($department)],
        ];
    }
}
