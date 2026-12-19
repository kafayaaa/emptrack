<?php

namespace App\Http\Requests\Assets;

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Http\Requests\Assets\Concerns\NormalizesAssetInput;
use App\Models\Asset;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateAssetRequest extends FormRequest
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
        /** @var Asset|null $asset */
        $asset = $this->route('asset');

        return [
            'assetTag' => [
                'sometimes',
                'required',
                'string',
                'max:30',
                'regex:/^[A-Za-z0-9-]+$/',
                Rule::unique('assets', 'asset_tag')->whereNull('deleted_at')->ignore($asset),
            ],
            'name' => ['sometimes', 'required', 'string', 'min:3', 'max:100'],
            'category' => ['sometimes', 'required', 'string', Rule::in(AssetCategory::values())],
            'model' => ['sometimes', 'required', 'string', 'min:2', 'max:100'],
            'serialNumber' => ['sometimes', 'required', 'string', 'min:3', 'max:50', 'regex:/^[A-Za-z0-9\/_-]+$/', Rule::unique('assets', 'serial_number')->ignore($asset)],
            'status' => ['sometimes', 'required', 'string', Rule::in(AssetStatus::values())],
            'purchaseDate' => ['sometimes', 'required', 'date_format:Y-m-d'],
            'purchaseCost' => ['sometimes', 'required', 'integer', 'min:0', 'max:1000000000000'],
            'assignedToId' => ['nullable', 'integer', Rule::exists('employees', 'id')->whereNull('deleted_at')],
            'notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            /** @var Asset|null $asset */
            $asset = $this->route('asset');

            if ($asset === null) {
                return;
            }

            $isCurrentlyAssigned = $asset->status === AssetStatus::Assigned || $asset->assigned_to_id !== null;

            if ($this->has('status') && ! $validator->errors()->has('status')) {
                $nextStatus = $this->input('status');

                if (! $isCurrentlyAssigned && $nextStatus === AssetStatus::Assigned->value) {
                    $validator->errors()->add('status', "Asset status cannot be changed to 'assigned' directly. Use the assign endpoint.");
                } elseif ($isCurrentlyAssigned && $nextStatus !== AssetStatus::Assigned->value) {
                    $validator->errors()->add('status', "Assigned asset status cannot be changed directly. Use the return endpoint first.");
                }
            }

            if ($this->has('assignedToId') && ! $validator->errors()->has('assignedToId')) {
                $rawAssignedToId = $this->input('assignedToId');
                $nextAssignedToId = $rawAssignedToId === null ? null : (int) $rawAssignedToId;

                if ($nextAssignedToId !== $asset->assigned_to_id) {
                    $validator->errors()->add('assignedToId', 'assignedToId cannot be modified directly. Use the assign or return endpoint.');
                }
            }
        });
    }
}
