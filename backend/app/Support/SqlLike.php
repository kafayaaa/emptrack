<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

final class SqlLike
{
    public static function operator(): string
    {
        return DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';
    }

    /**
     * Escape LIKE/ILIKE wildcard characters (backslash, percent, underscore).
     */
    public static function escape(string $value): string
    {
        return addcslashes($value, '\\%_');
    }

    public static function containsPattern(string $value): string
    {
        return '%'.self::escape($value).'%';
    }

    /**
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $query
     */
    public static function applyContains(Builder $query, string $column, string $term): void
    {
        $operator = self::operator();
        $query->whereRaw("{$column} {$operator} ? ESCAPE '\\'", [self::containsPattern($term)]);
    }

    /**
     * @template TModel of Model
     *
     * @param  Builder<TModel>  $query
     */
    public static function orApplyContains(Builder $query, string $column, string $term): void
    {
        $operator = self::operator();
        $query->orWhereRaw("{$column} {$operator} ? ESCAPE '\\'", [self::containsPattern($term)]);
    }
}
