<?php

namespace App\Http\Requests\Assets\Concerns;

trait NormalizesAssetInput
{
    protected function normalizeAssetInputs(): void
    {
        $updates = [];

        if (is_string($this->assetTag)) {
            $trimmed = trim($this->assetTag);
            $updates['assetTag'] = $trimmed === '' ? null : mb_strtoupper($trimmed);
        }

        if (is_string($this->name)) {
            $updates['name'] = trim($this->name);
        }

        if (is_string($this->model)) {
            $updates['model'] = trim($this->model);
        }

        if (is_string($this->serialNumber)) {
            $updates['serialNumber'] = trim($this->serialNumber);
        }

        if ($this->has('assignedToId') && $this->input('assignedToId') === '') {
            $updates['assignedToId'] = null;
        }

        if (is_string($this->notes)) {
            $trimmedNotes = trim($this->notes);
            $updates['notes'] = $trimmedNotes === '' ? null : $trimmedNotes;
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }
}
