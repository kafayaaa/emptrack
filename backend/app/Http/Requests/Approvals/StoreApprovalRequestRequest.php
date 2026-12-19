<?php

namespace App\Http\Requests\Approvals;

use App\Enums\ApprovalRequestType;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreApprovalRequestRequest extends FormRequest
{
    private const MAX_PAYLOAD_BYTES = 4096;

    private const MAX_PAYLOAD_KEYS = 20;

    private const MAX_PAYLOAD_DEPTH = 2;

    private const MAX_KEY_LENGTH = 64;

    private const MAX_STRING_LENGTH = 500;

    /**
     * @var list<string>
     */
    private const FORBIDDEN_PAYLOAD_KEYS = ['__proto__', 'constructor', 'prototype'];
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
            'payload' => ['nullable', 'array', 'max:'.self::MAX_PAYLOAD_KEYS, $this->payloadSchemaRule()],
            'reason' => ['nullable', 'string', 'max:1000'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    /**
     * Enforce payload size, key whitelist pattern, depth, and value type limits.
     */
    private function payloadSchemaRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail): void {
            if (! is_array($value)) {
                return;
            }

            $encoded = json_encode($value);
            if ($encoded === false) {
                $fail("The {$attribute} field must be JSON-encodable.");

                return;
            }

            if (strlen($encoded) > self::MAX_PAYLOAD_BYTES) {
                $fail("The {$attribute} field may not exceed ".self::MAX_PAYLOAD_BYTES.' bytes.');

                return;
            }

            $error = $this->validatePayloadNode($value, 1);
            if ($error !== null) {
                $fail($error);
            }
        };
    }

    /**
     * @param  array<array-key, mixed>  $node
     */
    private function validatePayloadNode(array $node, int $depth): ?string
    {
        if (count($node) > self::MAX_PAYLOAD_KEYS) {
            return 'The payload may not contain more than '.self::MAX_PAYLOAD_KEYS.' entries per level.';
        }

        foreach ($node as $key => $item) {
            if (is_string($key)) {
                if ($key === '' || strlen($key) > self::MAX_KEY_LENGTH || ! preg_match('/^[A-Za-z0-9_.-]+$/', $key)) {
                    return 'The payload contains an invalid key.';
                }

                if (in_array(strtolower($key), self::FORBIDDEN_PAYLOAD_KEYS, true)) {
                    return 'The payload contains a forbidden key.';
                }
            }

            if (is_array($item)) {
                if ($depth >= self::MAX_PAYLOAD_DEPTH) {
                    return 'The payload nesting depth may not exceed '.self::MAX_PAYLOAD_DEPTH.'.';
                }

                $nestedError = $this->validatePayloadNode($item, $depth + 1);
                if ($nestedError !== null) {
                    return $nestedError;
                }

                continue;
            }

            if ($item === null || is_bool($item) || is_int($item)) {
                continue;
            }

            if (is_float($item)) {
                if (! is_finite($item)) {
                    return 'The payload may not contain non-finite numeric values.';
                }

                continue;
            }

            if (is_string($item)) {
                if (mb_strlen($item) > self::MAX_STRING_LENGTH) {
                    return 'String values in payload may not exceed '.self::MAX_STRING_LENGTH.' characters.';
                }

                continue;
            }

            return 'The payload may only contain scalar values or flat arrays.';
        }

        return null;
    }
}
