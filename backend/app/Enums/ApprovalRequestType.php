<?php

namespace App\Enums;

enum ApprovalRequestType: string
{
    case AssetAssignment = 'asset_assignment';
    case AssetReturn = 'asset_return';
    case Leave = 'leave';
    case Promotion = 'promotion';
    case EquipmentPurchase = 'equipment_purchase';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(
            static fn (self $type): string => $type->value,
            self::cases(),
        );
    }
}
