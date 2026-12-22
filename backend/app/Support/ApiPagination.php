<?php

namespace App\Support;

use Illuminate\Contracts\Pagination\CursorPaginator;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Http\Request;

final class ApiPagination
{
    public const DEFAULT_PAGE = 1;

    public const DEFAULT_PAGE_SIZE = 20;

    public const MAX_PAGE_SIZE = 100;

    /**
     * Resolve standardized `page` and `pageSize` pagination parameters from the request.
     *
     * @return array{page: int, pageSize: int}
     */
    public static function resolve(Request $request): array
    {
        $page = max($request->integer('page', self::DEFAULT_PAGE), 1);
        $pageSize = min(max($request->integer('pageSize', self::DEFAULT_PAGE_SIZE), 1), self::MAX_PAGE_SIZE);

        return [
            'page' => $page,
            'pageSize' => $pageSize,
        ];
    }

    /**
     * Build the standardized offset pagination metadata envelope.
     *
     * @param  LengthAwarePaginator<int, mixed>  $paginator
     * @param  array<string, mixed>  $extra
     * @return array<string, mixed>
     */
    public static function meta(LengthAwarePaginator $paginator, array $extra = []): array
    {
        $total = $paginator->total();

        return [
            'page' => $paginator->currentPage(),
            'pageSize' => $paginator->perPage(),
            'total' => $total,
            'totalPages' => $total === 0 ? 0 : $paginator->lastPage(),
            ...$extra,
        ];
    }

    /**
     * Build the standardized cursor pagination metadata envelope.
     *
     * @param  CursorPaginator<int, mixed>  $paginator
     * @return array<string, mixed>
     */
    public static function cursorMeta(CursorPaginator $paginator): array
    {
        return [
            'pagination' => 'cursor',
            'pageSize' => $paginator->perPage(),
            'nextCursor' => $paginator->nextCursor()?->encode(),
            'prevCursor' => $paginator->previousCursor()?->encode(),
            'hasMore' => $paginator->hasMorePages(),
        ];
    }
}
