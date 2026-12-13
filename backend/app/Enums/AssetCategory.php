<?php

namespace App\Enums;

enum AssetCategory: string
{
    case Laptop = 'Laptop';
    case Monitor = 'Monitor';
    case Peripheral = 'Peripheral';
    case MobileDevice = 'Mobile Device';
    case Furniture = 'Furniture';
    case Vehicle = 'Vehicle';
    case Other = 'Other';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(
            static fn (self $category): string => $category->value,
            self::cases(),
        );
    }
}
