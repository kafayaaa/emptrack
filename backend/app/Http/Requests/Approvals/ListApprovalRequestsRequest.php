<?php

namespace App\Http\Requests\Approvals;

use App\Enums\ApprovalRequestStatus;
use App\Enums\ApprovalRequestType;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListApprovalRequestsRequest extends FormRequest
{
    /**
     * @var list<string>
     */
    public const SCOPES = [
        'my-requests',
        'pending-my-approval',
        'all',
    ];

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
            'tab' => ['sometimes', 'string', Rule::in(self::SCOPES)],
            'requestType' => ['sometimes', 'string', Rule::in(ApprovalRequestType::values())],
            'status' => ['sometimes', 'string', Rule::in(ApprovalRequestStatus::values())],
            'page' => ['sometimes', 'integer', 'min:1'],
            'pageSize' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ];
    }
}
