<?php

use App\Http\Controllers\Api\V1\ApprovalChainController;
use App\Http\Controllers\Api\V1\ApprovalRequestController;
use App\Http\Controllers\Api\V1\AssetController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DashboardController;
use App\Http\Controllers\Api\V1\DepartmentController;
use App\Http\Controllers\Api\V1\EmployeeController;
use App\Http\Controllers\Api\V1\NotificationController;
use App\Http\Controllers\Api\V1\PositionController;
use App\Http\Controllers\Api\V1\ProjectController;
use App\Http\Controllers\Api\V1\UserController;
use App\Http\Middleware\EnsureTokenAndUserValid;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Route;

Route::get('/health', function (): JsonResponse {
    return response()->json([
        'status' => 'ok',
    ]);
});

Route::prefix('auth')->group(function (): void {
    Route::post('/login', [AuthController::class, 'login'])
        ->middleware('throttle:login');

    Route::middleware(['auth:sanctum', EnsureTokenAndUserValid::class])->group(function (): void {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::post('/logout-all', [AuthController::class, 'logoutAll']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::patch('/me', [AuthController::class, 'updateMe']);
        Route::post('/change-password', [AuthController::class, 'changePassword'])
            ->middleware('throttle:change-password');
        Route::get('/tokens', [AuthController::class, 'tokens']);
        Route::delete('/tokens/{tokenId}', [AuthController::class, 'revokeToken'])
            ->whereNumber('tokenId');
    });
});

Route::middleware(['auth:sanctum', EnsureTokenAndUserValid::class])->group(function (): void {
    Route::prefix('users')->group(function (): void {
        Route::get('/', [UserController::class, 'index']);
        Route::post('/', [UserController::class, 'store']);
        Route::get('/{user}', [UserController::class, 'show'])->whereNumber('user');
        Route::patch('/{user}', [UserController::class, 'update'])->whereNumber('user');
        Route::patch('/{user}/role', [UserController::class, 'updateRole'])->whereNumber('user');
    });

    Route::apiResource('departments', DepartmentController::class)->whereNumber('department');
    Route::apiResource('positions', PositionController::class)->whereNumber('position');
    Route::apiResource('projects', ProjectController::class)->whereNumber('project');
    Route::get('employees/check-email', [EmployeeController::class, 'checkEmail'])->middleware('throttle:20,1');
    Route::post('employees/bulk-delete', [EmployeeController::class, 'bulkDelete']);
    Route::get('employees', [EmployeeController::class, 'index']);
    Route::post('employees', [EmployeeController::class, 'store']);
    Route::get('employees/{employee}', [EmployeeController::class, 'show'])->whereNumber('employee');
    Route::patch('employees/{employee}', [EmployeeController::class, 'update'])->whereNumber('employee');
    Route::delete('employees/{employee}', [EmployeeController::class, 'destroy'])->whereNumber('employee');

    Route::post('assets/bulk-delete', [AssetController::class, 'bulkDelete']);
    Route::apiResource('assets', AssetController::class)->whereNumber('asset');
    Route::post('assets/{asset}/assign', [AssetController::class, 'assign'])->whereNumber('asset');
    Route::post('assets/{asset}/return', [AssetController::class, 'returnAsset'])->whereNumber('asset');
    Route::get('assets/{asset}/history', [AssetController::class, 'history'])->whereNumber('asset');

    Route::get('dashboard/summary', [DashboardController::class, 'summary']);

    Route::match(['post', 'patch'], 'approval-chains/reorder', [ApprovalChainController::class, 'reorder']);
    Route::apiResource('approval-chains', ApprovalChainController::class)->whereNumber('approval_chain');

    Route::get('approvals', [ApprovalRequestController::class, 'index']);
    Route::get('approvals/counts', [ApprovalRequestController::class, 'counts']);
    Route::post('approvals', [ApprovalRequestController::class, 'store']);
    Route::get('approvals/{approval_request}', [ApprovalRequestController::class, 'show'])->whereNumber('approval_request');
    Route::post('approvals/{approval_request}/action', [ApprovalRequestController::class, 'action'])->whereNumber('approval_request');
    Route::post('approvals/{approval_request}/cancel', [ApprovalRequestController::class, 'cancel'])->whereNumber('approval_request');
    Route::post('approvals/{approval_request}/reassign', [ApprovalRequestController::class, 'reassign'])->whereNumber('approval_request');

    Route::get('notifications', [NotificationController::class, 'index']);
    Route::patch('notifications/read-all', [NotificationController::class, 'markAllAsRead']);
    Route::patch('notifications/{notification}/read', [NotificationController::class, 'markAsRead'])->whereUuid('notification');
});
