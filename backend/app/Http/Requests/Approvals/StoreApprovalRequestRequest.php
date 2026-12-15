<?php

namespace App\Http\Requests\Approvals;

use App\Enums\ApprovalRequestType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreApprovalRequestRequest extends FormRequest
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

        if ($this->has('requesterEmployeeId') && $this->input('requesterEmployeeId') === '') {
            $updates['requesterEmployeeId'] = null;
        }

        if ($this->has('targetId') && $this->input('targetId') === '') {
            $updates['targetId'] = null;
        }

        if (is_string($this->reason)) {
            $trimmed = trim($this->reason);
            $updates['reason'] = $trimmed === '' ? null : $trimmed;
        }

        if (is_string($this->notes)) {
            $trimmed = trim($this->notes);
            $updates['notes'] = $trimmed === '' ? null : $trimmed;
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
        $requiresAssetTarget = in_array(
            $this->input('requestType'),
            [ApprovalRequestType::AssetAssignment->value, ApprovalRequestType::AssetReturn->value],
            true,
        );

        return [
            'requestType' => ['required', 'string', Rule::in(ApprovalRequestType::values())],
            'requesterEmployeeId' => ['nullable', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'targetId' => $requiresAssetTarget
                ? ['required', 'integer', Rule::exists('assets', 'id')->whereNull('deleted_at')]
                : ['nullable', 'integer', 'min:1'],
            'payload' => ['nullable', 'array'],
            'reason' => ['nullable', 'string', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
