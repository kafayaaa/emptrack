<?php

namespace App\Listeners;

use App\Events\AssetMutated;
use Illuminate\Support\Facades\Cache;

class InvalidateDashboardCacheOnAssetMutation
{
    /**
     * Handle the asset mutation event by clearing cached dashboard summaries.
     */
    public function handle(AssetMutated $event): void
    {
        Cache::forget(InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY);
    }
}
