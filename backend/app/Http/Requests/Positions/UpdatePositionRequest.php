<?php

namespace App\Http\Requests\Positions;

use App\Models\Position;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePositionRequest extends FormRequest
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
        /** @var Position|int|string|null $position */
        $position = $this->route('position');
        $departmentId = $this->input(
            'departmentId',
            $position instanceof Position ? $position->department_id : null,
        );

        return [
            'departmentId' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'title' => [
                'sometimes',
                'required',
                'string',
                'max:255',
                Rule::unique('positions', 'title')
                    ->where(fn ($query) => $query->where('department_id', $departmentId))
                    ->ignore($position),
            ],
            'level' => ['sometimes', 'required', 'integer', 'min:1', 'max:4'],
        ];
    }
}
