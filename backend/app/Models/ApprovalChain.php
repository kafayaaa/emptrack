<?php

namespace App\Models;

use App\Enums\ApprovalRequestType;
use Database\Factories\ApprovalChainFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'name',
    'request_type',
    'step_order',
    'required_position_level',
    'required_role',
    'is_active',
])]
class ApprovalChain extends Model
{
    /** @use HasFactory<ApprovalChainFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'request_type' => ApprovalRequestType::class,
            'step_order' => 'integer',
            'required_position_level' => 'integer',
            'is_active' => 'boolean',
        ];
    }
}
