<?php

namespace App\Http\Requests\ApprovalChains;

use App\Enums\ApprovalRequestType;
use App\Enums\RoleName;
use App\Http\Requests\ApprovalChains\Concerns\NormalizesApprovalChainInput;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreApprovalChainRequest extends FormRequest
{
    use NormalizesApprovalChainInput;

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
        $this->normalizeApprovalChainInputs();
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:100'],
            'requestType' => ['required', 'string', Rule::in(ApprovalRequestType::values())],
            'stepOrder' => [
                'nullable',
                'integer',
                'min:1',
                'max:50',
                Rule::unique('approval_chains', 'step_order')
                    ->where(fn ($query) => $query->where('request_type', $this->input('requestType'))),
            ],
            'requiredPositionLevel' => ['nullable', 'integer', 'min:1', 'max:10'],
            'requiredRole' => ['nullable', 'string', Rule::in(RoleName::values())],
            'isActive' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if (! $this->filled('requiredPositionLevel') && ! $this->filled('requiredRole')) {
                $validator->errors()->add(
                    'requiredRole',
                    'An approval chain step requires at least a required position level or a required role.',
                );
            }
        });
    }
}
