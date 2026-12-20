<?php

namespace App\Http\Requests\Users;

use App\Models\User;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateUserRequest extends FormRequest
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

        if (is_string($this->name)) {
            $updates['name'] = trim($this->name);
        }

        if (is_string($this->email)) {
            $updates['email'] = mb_strtolower(trim($this->email));
        }

        if ($this->exists('employeeId') && $this->input('employeeId') === '') {
            $updates['employeeId'] = null;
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
        /** @var User|int|string|null $targetUser */
        $targetUser = $this->route('user');

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($targetUser)],
            'isActive' => ['sometimes', 'boolean'],
            'employeeId' => ['nullable', 'integer'],
        ];
    }

    /**
     * Configure the validator instance for optional employee link/unlink checks.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if (! $this->exists('employeeId') || $validator->errors()->has('employeeId')) {
                return;
            }

            $employeeId = $this->input('employeeId');

            if ($employeeId === null) {
                return;
            }

            if (! Schema::hasTable('employees')) {
                $validator->errors()->add('employeeId', 'The employee linking module is not available yet.');

                return;
            }

            $employee = DB::table('employees')
                ->select(['id', 'user_id'])
                ->where('id', (int) $employeeId)
                ->whereNull('deleted_at')
                ->first();

            if ($employee === null) {
                $validator->errors()->add('employeeId', 'The selected employeeId is invalid.');

                return;
            }

            /** @var User|int|string|null $targetUser */
            $targetUser = $this->route('user');
            $targetUserId = $targetUser instanceof User ? $targetUser->id : (is_numeric($targetUser) ? (int) $targetUser : null);

            if ($employee->user_id !== null && (int) $employee->user_id !== $targetUserId) {
                $validator->errors()->add('employeeId', 'The selected employee is already linked to another user account.');
            }
        });
    }
}
