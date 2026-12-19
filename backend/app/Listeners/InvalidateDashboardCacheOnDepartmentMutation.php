<?php

namespace App\Listeners;

use App\Events\DepartmentMutated;
use Illuminate\Support\Facades\Cache;

class InvalidateDashboardCacheOnDepartmentMutation
{
    /**
     * Handle the department mutation event by clearing cached dashboard summaries.
     */
    public function handle(DepartmentMutated $event): void
    {
        Cache::forget(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY);
    }
}
