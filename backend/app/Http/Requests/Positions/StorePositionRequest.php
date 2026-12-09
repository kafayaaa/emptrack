<?php

namespace App\Http\Requests\Positions;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StorePositionRequest extends FormRequest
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
        if (is_string($this->title)) {
            $this->merge([
                'title' => trim($this->title),
            ]);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        $departmentId = $this->input('departmentId');

        return [
            'departmentId' => ['required', 'integer', 'exists:departments,id'],
            'title' => [
                'required',
                'string',
                'max:255',
                Rule::unique('positions', 'title')->where(
                    fn ($query) => $query->where('department_id', $departmentId),
                ),
            ],
            'level' => ['required', 'integer', 'min:1', 'max:4'],
        ];
    }
}
