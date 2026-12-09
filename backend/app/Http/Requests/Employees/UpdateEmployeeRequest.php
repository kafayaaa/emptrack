<?php

namespace App\Http\Requests\Employees;

use App\Enums\EmployeeStatus;
use App\Http\Requests\Employees\Concerns\ResolvesEmployeeOrganization;
use App\Models\Employee;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateEmployeeRequest extends FormRequest
{
    use ResolvesEmployeeOrganization;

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

        if ($this->has('managerId') && $this->input('managerId') === '') {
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
        /** @var Employee|null $employee */
        $employee = $this->route('employee');
        $maxFutureDate = now()->addYear()->toDateString();

        return [
            'employeeNumber' => ['sometimes', 'required', 'string', 'min:3', 'max:30', 'regex:/^[A-Za-z0-9-]+$/', Rule::unique('employees', 'employee_number')->ignore($employee)],
            'fullName' => ['sometimes', 'required', 'string', 'min:2', 'max:150'],
            'email' => ['sometimes', 'required', 'string', 'email', 'max:255', Rule::unique('employees', 'email')->ignore($employee)],
            'phone' => ['sometimes', 'required', 'string', 'min:9', 'max:30', 'regex:/^(?:\+?[1-9]\d{0,3}|0)[0-9\s\-()]{7,18}$/'],
            'departmentId' => ['sometimes', 'required', 'integer', 'exists:departments,id'],
            'department' => ['sometimes', 'required', 'string', 'max:255'],
            'positionId' => ['sometimes', 'required', 'integer', 'exists:positions,id'],
            'position' => ['sometimes', 'required', 'string', 'max:255'],
            'status' => ['sometimes', 'required', 'string', Rule::in(EmployeeStatus::values())],
            'hireDate' => ['sometimes', 'required', 'date_format:Y-m-d', 'after_or_equal:1970-01-01', "before_or_equal:{$maxFutureDate}"],
            'isManager' => ['sometimes', 'boolean'],
            'managerId' => ['nullable', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'projectId' => ['sometimes', 'required', 'integer', 'exists:projects,id'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Employee|null $employee */
            $employee = $this->route('employee');

            $this->resolveAndValidateOrganization($validator, $employee?->department_id);

            $managerId = $this->input('managerId');
            if ($employee !== null && $managerId !== null && (int) $managerId === $employee->id) {
                $validator->errors()->add('managerId', 'An employee cannot be their own manager.');
            }
        });
    }
}
