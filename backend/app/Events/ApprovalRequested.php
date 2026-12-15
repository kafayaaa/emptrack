<?php

namespace App\Events;

use App\Models\ApprovalRequest;
use App\Models\ApprovalStep;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ApprovalRequested
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(
        public ApprovalRequest $approvalRequest,
        public ApprovalStep $currentStep,
    ) {
    }
}
