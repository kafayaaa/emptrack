<?php

namespace App\Events;

use App\Models\Employee;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class EmployeeMutated
{
    use Dispatchable;
    use SerializesModels;

    public function __construct(
        public readonly ?Employee $employee,
        public readonly string $action,
    ) {
        //
    }
}
