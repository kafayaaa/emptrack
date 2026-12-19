<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Dashboard\GetDashboardSummaryAction;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class DashboardController extends Controller
{
    /**
     * Return cached or role-scoped dashboard KPI summary across employees and assets.
     */
    public function summary(Request $request, GetDashboardSummaryAction $action): JsonResponse
    {
        Gate::authorize('dashboard.view');

        /** @var User $actor */
        $actor = $request->user();
        $actor->loadMissing(['roles:id,name', 'employee:id,user_id']);

        return response()->json([
            'data' => $action->execute($actor),
        ]);
    }
}
