<?php

namespace App\Http\Requests\ApprovalChains;

use App\Enums\ApprovalRequestType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReorderApprovalChainsRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'requestType' => ['required', 'string', Rule::in(ApprovalRequestType::values())],
            'orderedIds' => ['required', 'array', 'min:1'],
            'orderedIds.*' => ['required', 'integer', 'distinct', 'exists:approval_chains,id'],
        ];
    }
}
