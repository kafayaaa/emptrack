<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use App\Enums\RoleName;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\Contracts\HasAbilities;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

#[Fillable(['name', 'email', 'password', 'is_active'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    use HasApiTokens;
    /** @use HasFactory<UserFactory> */
    use HasFactory;
    use HasRoles;
    use Notifiable;

    protected string $guard_name = 'web';

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'is_active' => 'boolean',
            'password' => 'hashed',
        ];
    }

    /**
     * @return HasOne<Employee, $this>
     */
    public function employee(): HasOne
    {
        return $this->hasOne(Employee::class);
    }

    /**
     * Determine whether the user is strictly scoped to their own employee record and assigned assets.
     */
    public function isEmployeeSelfScoped(): bool
    {
        return $this->hasRole(RoleName::Employee->value)
            && ! $this->hasAnyRole([
                RoleName::SuperAdmin->value,
                RoleName::HrStaff->value,
                RoleName::InventoryStaff->value,
                RoleName::Manager->value,
            ]);
    }

    /**
     * Resolve the linked employee ID without loading the full employee record when unnecessary.
     */
    public function resolveEmployeeId(): ?int
    {
        if ($this->relationLoaded('employee')) {
            return $this->employee?->id;
        }

        $employeeId = $this->employee()->value('id');

        return $employeeId !== null ? (int) $employeeId : null;
    }

    /**
     * Get the access token currently associated with the user.
     *
     * Sanctum's HasApiTokens PHPDoc narrows this to PersonalAccessToken, but at
     * runtime Guard and Sanctum::actingAs() can also attach a TransientToken.
     */
    public function currentAccessToken(): ?HasAbilities
    {
        return $this->accessToken;
    }
}
