<?php

namespace App\Listeners;

use App\Events\EmployeeMutated;
use Illuminate\Support\Facades\Cache;

class InvalidateDashboardCacheOnEmployeeMutation
{
    public const DASHBOARD_SUMMARY_CACHE_KEY = 'dashboard:summary';

    /**
     * Handle the employee mutation event by clearing cached dashboard summaries.
     */
    public function handle(EmployeeMutated $event): void
    {
        Cache::forget(self::DASHBOARD_SUMMARY_CACHE_KEY);
    }
}
