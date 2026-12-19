<?php

namespace App\Http\Requests\Employees;

use App\Enums\EmployeeStatus;
use App\Http\Requests\Employees\Concerns\ResolvesEmployeeOrganization;
use App\Http\Requests\Employees\Concerns\ValidatesEmployeeManager;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreEmployeeRequest extends FormRequest
{
    use ResolvesEmployeeOrganization;
    use ValidatesEmployeeManager;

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

        if (is_string($this->employeeNumber)) {
            $updates['employeeNumber'] = mb_strtoupper(trim($this->employeeNumber));
        }

        if (is_string($this->fullName)) {
            $updates['fullName'] = trim($this->fullName);
        }

        if (is_string($this->email)) {
            $updates['email'] = mb_strtolower(trim($this->email));
        }

        if (is_string($this->phone)) {
            $updates['phone'] = trim($this->phone);
        }

        if ($this->input('managerId') === '') {
            $updates['managerId'] = null;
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
        $maxFutureDate = now()->addYear()->toDateString();

        return [
            'employeeNumber' => ['required', 'string', 'min:3', 'max:30', 'regex:/^[A-Za-z0-9-]+$/', 'unique:employees,employee_number'],
            'fullName' => ['required', 'string', 'min:2', 'max:150'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:employees,email'],
            'phone' => ['required', 'string', 'min:9', 'max:30', 'regex:/^(?:\+?[1-9]\d{0,3}|0)[0-9\s\-()]{7,18}$/'],
            'departmentId' => ['required_without:department', 'integer', 'exists:departments,id'],
            'department' => ['required_without:departmentId', 'string', 'max:255'],
            'positionId' => ['required_without:position', 'integer', 'exists:positions,id'],
            'position' => ['required_without:positionId', 'string', 'max:255'],
            'status' => ['required', 'string', Rule::in(EmployeeStatus::values())],
            'hireDate' => ['required', 'date_format:Y-m-d', 'after_or_equal:1970-01-01', "before_or_equal:{$maxFutureDate}"],
            'isManager' => ['sometimes', 'boolean'],
            'managerId' => ['nullable', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'projectId' => ['required', 'integer', 'exists:projects,id'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            $this->resolveAndValidateOrganization($validator);
            $this->validateManagerHierarchy($validator);
        });
    }
}
