<?php

namespace App\Events;

use App\Models\Department;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DepartmentMutated
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(
        public readonly ?Department $department,
        public readonly string $action,
    ) {
        //
    }
}
