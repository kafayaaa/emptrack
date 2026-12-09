<?php

namespace App\Http\Requests\Projects;

use App\Enums\ProjectStatus;
use App\Models\Project;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateProjectRequest extends FormRequest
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

        if (is_string($this->projectCode)) {
            $updates['projectCode'] = mb_strtoupper(trim($this->projectCode));
        }

        if (is_string($this->name)) {
            $updates['name'] = trim($this->name);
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
        /** @var Project|int|string|null $project */
        $project = $this->route('project');

        return [
            'projectCode' => ['sometimes', 'required', 'string', 'max:30', Rule::unique('projects', 'project_code')->ignore($project)],
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'departmentId' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'status' => ['sometimes', 'required', 'string', Rule::in(ProjectStatus::values())],
            'startDate' => ['sometimes', 'required', 'date_format:Y-m-d'],
        ];
    }
}
