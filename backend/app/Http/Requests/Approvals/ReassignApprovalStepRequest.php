<?php

namespace App\Http\Requests\Approvals;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReassignApprovalStepRequest extends FormRequest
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

        if ($this->has('stepOrder') && $this->input('stepOrder') === '') {
            $updates['stepOrder'] = null;
        }

        if (is_string($this->reason)) {
            $trimmed = trim($this->reason);
            $updates['reason'] = $trimmed === '' ? null : $trimmed;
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
        return [
            'approverEmployeeId' => ['required', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'stepOrder' => ['nullable', 'integer', 'min:1', 'max:50'],
            'reason' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
