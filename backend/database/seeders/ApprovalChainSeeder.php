<?php

namespace Database\Seeders;

use App\Enums\ApprovalRequestType;
use App\Enums\RoleName;
use App\Models\ApprovalChain;
use Illuminate\Database\Seeder;

class ApprovalChainSeeder extends Seeder
{
    /**
     * Default multi-level approval chain definitions keyed by request type.
     *
     * @return list<array{
     *     name: string,
     *     request_type: string,
     *     step_order: int,
     *     required_position_level: int|null,
     *     required_role: string|null,
     *     is_active: bool
     * }>
     */
    public static function chainDefinitions(): array
    {
        return [
            [
                'name' => 'Manager Approval',
                'request_type' => ApprovalRequestType::AssetAssignment->value,
                'step_order' => 1,
                'required_position_level' => 2,
                'required_role' => RoleName::Manager->value,
                'is_active' => true,
            ],
            [
                'name' => 'Inventory Staff Fulfillment',
                'request_type' => ApprovalRequestType::AssetAssignment->value,
                'step_order' => 2,
                'required_position_level' => null,
                'required_role' => RoleName::InventoryStaff->value,
                'is_active' => true,
            ],
            [
                'name' => 'Manager Return Approval',
                'request_type' => ApprovalRequestType::AssetReturn->value,
                'step_order' => 1,
                'required_position_level' => 2,
                'required_role' => RoleName::Manager->value,
                'is_active' => true,
            ],
            [
                'name' => 'Inventory Staff Inspection & Return',
                'request_type' => ApprovalRequestType::AssetReturn->value,
                'step_order' => 2,
                'required_position_level' => null,
                'required_role' => RoleName::InventoryStaff->value,
                'is_active' => true,
            ],
            [
                'name' => 'Direct Manager Approval',
                'request_type' => ApprovalRequestType::Leave->value,
                'step_order' => 1,
                'required_position_level' => 3,
                'required_role' => RoleName::Manager->value,
                'is_active' => true,
            ],
            [
                'name' => 'HR Verification',
                'request_type' => ApprovalRequestType::Leave->value,
                'step_order' => 2,
                'required_position_level' => null,
                'required_role' => RoleName::HrStaff->value,
                'is_active' => true,
            ],
            [
                'name' => 'Department Manager Endorsement',
                'request_type' => ApprovalRequestType::Promotion->value,
                'step_order' => 1,
                'required_position_level' => 3,
                'required_role' => RoleName::Manager->value,
                'is_active' => true,
            ],
            [
                'name' => 'Department Head Approval',
                'request_type' => ApprovalRequestType::Promotion->value,
                'step_order' => 2,
                'required_position_level' => 4,
                'required_role' => RoleName::Manager->value,
                'is_active' => true,
            ],
            [
                'name' => 'HR Final Review',
                'request_type' => ApprovalRequestType::Promotion->value,
                'step_order' => 3,
                'required_position_level' => null,
                'required_role' => RoleName::HrStaff->value,
                'is_active' => true,
            ],
            [
                'name' => 'Department Head Approval',
                'request_type' => ApprovalRequestType::EquipmentPurchase->value,
                'step_order' => 1,
                'required_position_level' => 4,
                'required_role' => RoleName::Manager->value,
                'is_active' => true,
            ],
            [
                'name' => 'Inventory Procurement Check',
                'request_type' => ApprovalRequestType::EquipmentPurchase->value,
                'step_order' => 2,
                'required_position_level' => null,
                'required_role' => RoleName::InventoryStaff->value,
                'is_active' => true,
            ],
            [
                'name' => 'Super Admin Budget Sign-off',
                'request_type' => ApprovalRequestType::EquipmentPurchase->value,
                'step_order' => 3,
                'required_position_level' => null,
                'required_role' => RoleName::SuperAdmin->value,
                'is_active' => true,
            ],
        ];
    }

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach (self::chainDefinitions() as $definition) {
            ApprovalChain::query()->updateOrCreate(
                [
                    'request_type' => $definition['request_type'],
                    'step_order' => $definition['step_order'],
                ],
                [
                    'name' => $definition['name'],
                    'required_position_level' => $definition['required_position_level'],
                    'required_role' => $definition['required_role'],
                    'is_active' => $definition['is_active'],
                ],
            );
        }
    }
}
