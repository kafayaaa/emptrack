<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Dashboard\GetDashboardSummaryAction;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class DashboardController extends Controller
{
    /**
     * Return cached dashboard KPI summary across employees and assets.
     */
    public function summary(GetDashboardSummaryAction $action): JsonResponse
    {
        Gate::authorize('dashboard.view');

        return response()->json([
            'data' => $action->execute(),
        ]);
    }
}
