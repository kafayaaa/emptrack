<?php

namespace App\Http\Requests\Assets;

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Http\Requests\Assets\Concerns\NormalizesAssetInput;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreAssetRequest extends FormRequest
{
    use NormalizesAssetInput;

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
        $this->normalizeAssetInputs();
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, list<mixed>>
     */
    public function rules(): array
    {
        return [
            'assetTag' => [
                'nullable',
                'string',
                'max:30',
                'regex:/^[A-Za-z0-9-]+$/',
                Rule::unique('assets', 'asset_tag')->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'min:3', 'max:100'],
            'category' => ['required', 'string', Rule::in(AssetCategory::values())],
            'model' => ['required', 'string', 'min:2', 'max:100'],
            'serialNumber' => ['required', 'string', 'min:3', 'max:50', 'regex:/^[A-Za-z0-9\/_-]+$/', 'unique:assets,serial_number'],
            'status' => ['required', 'string', Rule::in(AssetStatus::values())],
            'purchaseDate' => ['required', 'date_format:Y-m-d'],
            'purchaseCost' => ['required', 'integer', 'min:0', 'max:1000000000000'],
            'assignedToId' => ['nullable', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($this->input('status') === AssetStatus::Assigned->value) {
                $validator->errors()->add('status', "Assets cannot be created with status 'assigned'. Use the assign endpoint after creating the asset.");
            }

            if ($this->input('assignedToId') !== null && ! $validator->errors()->has('assignedToId')) {
                $validator->errors()->add('assignedToId', 'assignedToId cannot be set directly when creating an asset. Use the assign endpoint.');
            }
        });
    }
}
