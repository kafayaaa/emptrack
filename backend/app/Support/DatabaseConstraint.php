<?php

namespace App\Support;

use Illuminate\Database\QueryException;

class DatabaseConstraint
{
    /**
     * Determine whether a QueryException represents a unique constraint violation across PostgreSQL, SQLite, and MySQL.
     */
    public static function isUniqueViolation(QueryException $e): bool
    {
        $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
        $driverCode = isset($e->errorInfo[1]) ? (int) $e->errorInfo[1] : null;
        $message = strtolower($e->getMessage());

        if ($sqlState === '23505') {
            return true;
        }

        if ($sqlState === '23000') {
            return $driverCode === 1062 || str_contains($message, 'unique constraint');
        }

        return false;
    }

    /**
     * Determine whether a QueryException represents a foreign key constraint violation across PostgreSQL, SQLite, and MySQL.
     */
    public static function isForeignKeyViolation(QueryException $e): bool
    {
        $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
        $driverCode = isset($e->errorInfo[1]) ? (int) $e->errorInfo[1] : null;
        $message = strtolower($e->getMessage());

        if ($sqlState === '23503') {
            return true;
        }

        if ($sqlState === '23000') {
            return in_array($driverCode, [1451, 1452], true) || str_contains($message, 'foreign key constraint');
        }

        return false;
    }

    /**
     * Map a unique constraint QueryException to an API field name based on column/constraint name substrings.
     *
     * @param  array<string, string>  $columnToFieldMap
     */
    public static function resolveUniqueField(QueryException $e, array $columnToFieldMap, string $fallback): string
    {
        $message = strtolower($e->getMessage());

        foreach ($columnToFieldMap as $column => $field) {
            if (str_contains($message, strtolower($column))) {
                return $field;
            }
        }

        return $fallback;
    }
}
