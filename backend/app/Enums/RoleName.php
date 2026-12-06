<?php

namespace App\Enums;

enum RoleName: string
{
    case SuperAdmin = 'Super Admin';
    case HrStaff = 'HR Staff';
    case InventoryStaff = 'Inventory Staff';
    case Manager = 'Manager';
    case Employee = 'Employee';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(
            static fn (self $role): string => $role->value,
            self::cases(),
        );
    }
}
