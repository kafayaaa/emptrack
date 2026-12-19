<?php

namespace App\Http\Requests\Users;

use App\Enums\RoleName;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

class StoreUserRequest extends FormRequest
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
        if (is_string($this->email)) {
            $this->merge([
                'email' => mb_strtolower(trim($this->email)),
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
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => [
                'required',
                'string',
                'max:128',
                Password::min(8)->letters()->mixedCase()->numbers()->symbols(),
            ],
            'role' => ['required', 'string', Rule::in(RoleName::values()), Rule::exists('roles', 'name')],
            'isActive' => ['sometimes', 'boolean'],
            'employeeId' => ['nullable', 'integer'],
        ];
    }

    /**
     * Configure the validator instance for optional employee linking checks.
     */
    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $employeeId = $this->input('employeeId');

            if ($employeeId === null || $validator->errors()->has('employeeId')) {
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

            if ($employee->user_id !== null) {
                $validator->errors()->add('employeeId', 'The selected employee is already linked to a user account.');
            }
        });
    }
}
