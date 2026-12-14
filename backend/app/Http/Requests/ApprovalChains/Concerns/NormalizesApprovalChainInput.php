<?php

namespace App\Http\Requests\ApprovalChains\Concerns;

trait NormalizesApprovalChainInput
{
    protected function normalizeApprovalChainInputs(): void
    {
        $updates = [];

        if (is_string($this->name)) {
            $updates['name'] = trim($this->name);
        }

        if ($this->has('requiredRole') && $this->input('requiredRole') === '') {
            $updates['requiredRole'] = null;
        }

        if ($this->has('requiredPositionLevel') && $this->input('requiredPositionLevel') === '') {
            $updates['requiredPositionLevel'] = null;
        }

        if ($updates !== []) {
            $this->merge($updates);
        }
    }
}
