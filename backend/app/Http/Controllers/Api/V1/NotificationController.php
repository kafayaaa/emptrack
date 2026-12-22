<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Models\User;
use App\Support\ApiPagination;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    /**
     * List paginated in-app notifications scoped strictly to the authenticated user.
     */
    public function index(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'page' => ['sometimes', 'integer', 'min:1'],
            'pageSize' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $page = max((int) ($validated['page'] ?? ApiPagination::DEFAULT_PAGE), 1);
        $pageSize = min(max((int) ($validated['pageSize'] ?? ApiPagination::DEFAULT_PAGE_SIZE), 1), ApiPagination::MAX_PAGE_SIZE);

        $query = $user->notifications()
            ->orderByDesc('created_at')
            ->orderByDesc('id');

        if ($request->has('unreadOnly') && $request->boolean('unreadOnly')) {
            $query->whereNull('read_at');
        }

        $notifications = $query->paginate($pageSize, ['*'], 'page', $page);
        $unreadCount = $user->unreadNotifications()->count();

        return response()->json([
            'data' => NotificationResource::collection($notifications->getCollection())->resolve($request),
            'meta' => ApiPagination::meta($notifications, [
                'unreadCount' => $unreadCount,
            ]),
        ]);
    }

    /**
     * Mark a single notification owned by the authenticated user as read.
     */
    public function markAsRead(Request $request, string $notification): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $record = $user->notifications()
            ->whereKey($notification)
            ->firstOrFail();

        if ($record->read_at === null) {
            $record->markAsRead();
        }

        // Wrap explicitly because NotificationResource includes a nested "data" field,
        // which would otherwise bypass JsonResource's default envelope wrapping.
        return response()->json([
            'data' => (new NotificationResource($record->fresh() ?? $record))->resolve($request),
        ]);
    }

    /**
     * Mark all unread notifications owned by the authenticated user as read.
     */
    public function markAllAsRead(Request $request): JsonResponse
    {
        /** @var User $user */
        $user = $request->user();

        $updatedCount = $user->unreadNotifications()->update([
            'read_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'All notifications marked as read.',
            'meta' => [
                'updatedCount' => $updatedCount,
                'unreadCount' => 0,
            ],
        ]);
    }
}
