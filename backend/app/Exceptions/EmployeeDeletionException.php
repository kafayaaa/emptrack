<?php

namespace App\Exceptions;

use Symfony\Component\HttpKernel\Exception\ConflictHttpException;

class EmployeeDeletionException extends ConflictHttpException
{
    public static function missingEmployees(): self
    {
        return new self('One or more employees could not be deleted.');
    }

    public static function lastActiveSuperAdmin(): self
    {
        return new self('Cannot delete an employee linked to the last active Super Admin.');
    }
}
