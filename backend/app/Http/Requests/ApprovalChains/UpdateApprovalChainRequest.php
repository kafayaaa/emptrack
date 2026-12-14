<?php

namespace App\Http\Requests\ApprovalChains;

use App\Enums\ApprovalRequestType;
use App\Enums\RoleName;
use App\Http\Requests\ApprovalChains\Concerns\NormalizesApprovalChainInput;
use App\Models\ApprovalChain;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateApprovalChainRequest extends FormRequest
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
        /** @var ApprovalChain|null $chain */
        $chain = $this->route('approval_chain');
        $effectiveRequestType = $this->input('requestType', $chain?->request_type->value);

        return [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:100'],
            'requestType' => ['sometimes', 'required', 'string', Rule::in(ApprovalRequestType::values())],
            'stepOrder' => [
                'sometimes',
                'required',
                'integer',
                'min:1',
                'max:50',
                Rule::unique('approval_chains', 'step_order')
                    ->where(fn ($query) => $query->where('request_type', $effectiveRequestType))
                    ->ignore($chain?->id),
            ],
            'requiredPositionLevel' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:10'],
            'requiredRole' => ['sometimes', 'nullable', 'string', Rule::in(RoleName::values())],
            'isActive' => ['sometimes', 'boolean'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var ApprovalChain|null $chain */
            $chain = $this->route('approval_chain');

            $effectiveLevel = $this->has('requiredPositionLevel')
                ? $this->input('requiredPositionLevel')
                : $chain?->required_position_level;
            $effectiveRole = $this->has('requiredRole')
                ? $this->input('requiredRole')
                : $chain?->required_role;

            if ($effectiveLevel === null && ($effectiveRole === null || $effectiveRole === '')) {
                $validator->errors()->add(
                    'requiredRole',
                    'An approval chain step requires at least a required position level or a required role.',
                );
            }
        });
    }
}
