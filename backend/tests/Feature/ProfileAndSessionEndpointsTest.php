<?php

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

function buildSyntheticPassword(string $tag): string
{
    return 'Aa1!'.substr(hash('sha256', $tag), 0, 10).Str::upper(substr($tag, 0, 2));
}

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('me with include=profile returns linked employee info and non-sensitive assigned assets', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create(['department_id' => $department->id, 'title' => 'Staff Engineer', 'level' => 3]);
    $project = Project::factory()->create(['department_id' => $department->id, 'project_code' => 'PRJ-CORE', 'name' => 'Core Platform']);
    $manager = Employee::factory()->create([
        'full_name' => 'Budi Santoso',
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'is_manager' => true,
        'status' => EmployeeStatus::Active,
    ]);

    $user = User::factory()->create(['name' => 'Dina Sari', 'email' => 'dina@emptrack.test']);
    $user->assignRole(RoleName::Employee->value);

    $employee = Employee::factory()->create([
        'user_id' => $user->id,
        'full_name' => 'Dina Sari',
        'email' => 'dina@emptrack.test',
        'phone' => '081234567890',
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'manager_id' => $manager->id,
        'status' => EmployeeStatus::Active,
    ]);

    $asset = Asset::factory()->create([
        'asset_tag' => 'AST-00101',
        'name' => 'MacBook Pro 14',
        'category' => AssetCategory::Laptop,
        'model' => 'M4 Pro',
        'serial_number' => 'SN-MBP-101',
        'status' => AssetStatus::Assigned,
        'purchase_cost' => 32000000,
        'notes' => 'Confidential internal note',
        'assigned_to_id' => $employee->id,
        'assigned_at' => '2026-12-01',
    ]);

    $deletedAsset = Asset::factory()->create([
        'assigned_to_id' => $employee->id,
        'status' => AssetStatus::Assigned,
    ]);
    $deletedAsset->delete();

    $token = $user->createToken('web-app')->plainTextToken;

    $response = $this->withToken($token)->getJson('/api/v1/auth/me?include=profile');

    $response->assertOk()
        ->assertJsonPath('data.id', (string) $user->id)
        ->assertJsonPath('data.employeeId', (string) $employee->id)
        ->assertJsonPath('data.employee.id', (string) $employee->id)
        ->assertJsonPath('data.employee.employeeNumber', $employee->employee_number)
        ->assertJsonPath('data.employee.department', 'Engineering')
        ->assertJsonPath('data.employee.position', 'Staff Engineer')
        ->assertJsonPath('data.employee.project.projectCode', 'PRJ-CORE')
        ->assertJsonPath('data.employee.manager.fullName', 'Budi Santoso')
        ->assertJsonCount(1, 'data.employee.assignedAssets')
        ->assertJsonPath('data.employee.assignedAssets.0.id', (string) $asset->id)
        ->assertJsonPath('data.employee.assignedAssets.0.assetTag', 'AST-00101')
        ->assertJsonPath('data.employee.assignedAssets.0.assignedAt', '2026-12-01');

    $assetPayload = $response->json('data.employee.assignedAssets.0');
    expect($assetPayload)->not->toHaveKey('purchaseCost')
        ->and($assetPayload)->not->toHaveKey('notes');
});

test('me with include=profile returns null employee when user is unlinked or employee is soft-deleted', function () {
    $user = User::factory()->create();
    $employee = Employee::factory()->create(['user_id' => $user->id]);
    $employee->delete();

    $token = $user->createToken('web-app')->plainTextToken;

    $this->withToken($token)
        ->getJson('/api/v1/auth/me?include=profile')
        ->assertOk()
        ->assertJsonPath('data.employeeId', null)
        ->assertJsonPath('data.employee', null);
});

test('patch me updates only user name safely and ignores privilege tampering fields', function () {
    $this->patchJson('/api/v1/auth/me', ['name' => 'Anon'])
        ->assertUnauthorized();

    $initialPassword = buildSyntheticPassword('profile-initial');
    $tamperedPassword = buildSyntheticPassword('profile-tampered');

    $user = User::factory()->create([
        'name' => 'Original Name',
        'email' => 'employee@emptrack.test',
        'is_active' => true,
        'password' => Hash::make($initialPassword),
    ]);
    $user->assignRole(RoleName::Employee->value);
    $token = $user->createToken('web-app')->plainTextToken;

    $response = $this->withToken($token)->patchJson('/api/v1/auth/me?include=profile', [
        'name' => '  Updated Name  ',
        'email' => 'hacked@emptrack.test',
        'roles' => [RoleName::SuperAdmin->value],
        'permissions' => ['users.delete'],
        'isActive' => false,
        'password' => $tamperedPassword,
        'employeeId' => 999,
    ]);

    $response->assertOk()
        ->assertJsonPath('data.name', 'Updated Name')
        ->assertJsonPath('data.email', 'employee@emptrack.test')
        ->assertJsonPath('data.isActive', true)
        ->assertJsonPath('data.roles', [RoleName::Employee->value])
        ->assertJsonPath('data.employee', null)
        ->assertJsonPath('meta.idleTimeoutMinutes', 60);

    $freshUser = $user->fresh();
    expect($freshUser?->name)->toBe('Updated Name')
        ->and($freshUser?->email)->toBe('employee@emptrack.test')
        ->and($freshUser?->is_active)->toBeTrue()
        ->and(Hash::check($initialPassword, (string) $freshUser?->password))->toBeTrue()
        ->and($freshUser?->hasRole(RoleName::SuperAdmin->value))->toBeFalse();
});

test('patch me rejects invalid names and XSS payloads', function () {
    $user = User::factory()->create();
    $token = $user->createToken('web-app')->plainTextToken;

    $this->withToken($token)
        ->patchJson('/api/v1/auth/me', ['name' => 'A'])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['name']]]);

    $this->withToken($token)
        ->patchJson('/api/v1/auth/me', ['name' => '<script>alert(1)</script>'])
        ->assertUnprocessable()
        ->assertJsonPath('error.code', 'VALIDATION_ERROR')
        ->assertJsonStructure(['error' => ['details' => ['name']]]);
});

test('change-password validates current password, updates hash, and revokes all other sessions', function () {
    $this->postJson('/api/v1/auth/change-password', [])
        ->assertUnauthorized();

    $currentPass = buildSyntheticPassword('change-current');
    $wrongPass = buildSyntheticPassword('change-wrong');
    $nextPass = buildSyntheticPassword('change-next');
    $mismatchPass = buildSyntheticPassword('change-mismatch');

    $user = User::factory()->create([
        'email' => 'secure@emptrack.test',
        'password' => Hash::make($currentPass),
        'remember_token' => 'old-remember-token',
    ]);
    $currentToken = $user->createToken('current-browser')->plainTextToken;
    $otherTokenA = $user->createToken('mobile-device')->plainTextToken;
    $otherTokenB = $user->createToken('tablet-device')->plainTextToken;

    $otherUser = User::factory()->create();
    $otherUserToken = $otherUser->createToken('other-user-web')->plainTextToken;

    // Wrong current password
    $this->withToken($currentToken)
        ->postJson('/api/v1/auth/change-password', [
            'currentPassword' => $wrongPass,
            'newPassword' => $nextPass,
            'newPasswordConfirmation' => $nextPass,
        ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['currentPassword']]]);

    // Weak / mismatched / reused password
    $this->withToken($currentToken)
        ->postJson('/api/v1/auth/change-password', [
            'currentPassword' => $currentPass,
            'newPassword' => $currentPass,
            'newPasswordConfirmation' => $mismatchPass,
        ])
        ->assertUnprocessable()
        ->assertJsonStructure(['error' => ['details' => ['newPassword', 'newPasswordConfirmation']]]);

    // Valid password change
    $this->withToken($currentToken)
        ->postJson('/api/v1/auth/change-password', [
            'currentPassword' => $currentPass,
            'newPassword' => $nextPass,
            'newPasswordConfirmation' => $nextPass,
        ])
        ->assertOk()
        ->assertJsonPath('meta.revokedSessionsCount', 2);

    $freshUser = $user->fresh();
    expect(Hash::check($nextPass, (string) $freshUser?->password))->toBeTrue()
        ->and($freshUser?->remember_token)->toBeNull();

    // Current session and other user's session stay valid; other devices are revoked.
    app('auth')->forgetGuards();
    $this->withToken($currentToken)->getJson('/api/v1/auth/me')->assertOk();
    app('auth')->forgetGuards();
    $this->withToken($otherTokenA)->getJson('/api/v1/auth/me')->assertUnauthorized();
    app('auth')->forgetGuards();
    $this->withToken($otherTokenB)->getJson('/api/v1/auth/me')->assertUnauthorized();
    app('auth')->forgetGuards();
    $this->withToken($otherUserToken)->getJson('/api/v1/auth/me')->assertOk();
});

test('change-password enforces rate limit of 10 requests per minute', function () {
    $currentPass = buildSyntheticPassword('throttle-current');
    $wrongPass = buildSyntheticPassword('throttle-wrong');
    $nextPass = buildSyntheticPassword('throttle-next');

    $user = User::factory()->create([
        'password' => Hash::make($currentPass),
    ]);
    $token = $user->createToken('web')->plainTextToken;

    for ($i = 0; $i < 10; $i++) {
        $this->withToken($token)
            ->postJson('/api/v1/auth/change-password', [
                'currentPassword' => $wrongPass,
                'newPassword' => $nextPass,
                'newPasswordConfirmation' => $nextPass,
            ])
            ->assertUnprocessable();
    }

    $this->withToken($token)
        ->postJson('/api/v1/auth/change-password', [
            'currentPassword' => $wrongPass,
            'newPassword' => $nextPass,
            'newPasswordConfirmation' => $nextPass,
        ])
        ->assertTooManyRequests()
        ->assertJsonPath('error.code', 'RATE_LIMIT_EXCEEDED');
});

test('tokens endpoint lists only active non-expired sessions of current user without exposing token hash', function () {
    Carbon::setTestNow(Carbon::parse('2026-12-20 10:00:00'));

    try {
        $this->getJson('/api/v1/auth/tokens')->assertUnauthorized();

        $user = User::factory()->create();
        $otherUser = User::factory()->create();

        $otherUser->createToken('other-user-token', ['*'], now()->addHours(12));

        $activeOther = $user->createToken('mobile-session', ['*'], now()->addHours(12));
        $activeOther->accessToken->forceFill(['last_used_at' => now()->subMinutes(5)])->save();

        $current = $user->createToken('desktop-session', ['*'], now()->addHours(12));
        $current->accessToken->forceFill(['last_used_at' => now()->subMinutes(20)])->save();

        $expired = $user->createToken('expired-session', ['*'], now()->subMinute());
        $expired->accessToken->forceFill(['last_used_at' => now()->subMinutes(5)])->save();

        $idle = $user->createToken('idle-session', ['*'], now()->addHours(12));
        $idle->accessToken->forceFill(['last_used_at' => now()->subMinutes(61)])->save();

        $response = $this->withToken($current->plainTextToken)
            ->getJson('/api/v1/auth/tokens')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.id', (string) $current->accessToken->id)
            ->assertJsonPath('data.0.name', 'desktop-session')
            ->assertJsonPath('data.0.isCurrent', true)
            ->assertJsonPath('data.1.id', (string) $activeOther->accessToken->id)
            ->assertJsonPath('data.1.name', 'mobile-session')
            ->assertJsonPath('data.1.isCurrent', false);

        expect($response->json('data.0'))->not->toHaveKey('token')
            ->and($response->json('data.1'))->not->toHaveKey('token');
    } finally {
        Carbon::setTestNow();
    }
});

test('delete token revokes only owned sessions and handles current token cleanly', function () {
    $user = User::factory()->create();
    $otherUser = User::factory()->create();

    $current = $user->createToken('desktop');
    $otherDevice = $user->createToken('phone');
    $foreignToken = $otherUser->createToken('foreign');

    // Unauthenticated
    $this->deleteJson("/api/v1/auth/tokens/{$otherDevice->accessToken->id}")
        ->assertUnauthorized();

    // IDOR attempt -> 404
    $this->withToken($current->plainTextToken)
        ->deleteJson("/api/v1/auth/tokens/{$foreignToken->accessToken->id}")
        ->assertNotFound();

    // Invalid ID format -> 404 (whereNumber constraint)
    $this->withToken($current->plainTextToken)
        ->deleteJson('/api/v1/auth/tokens/not-a-number')
        ->assertNotFound();

    // Revoke another session owned by user
    $this->withToken($current->plainTextToken)
        ->deleteJson("/api/v1/auth/tokens/{$otherDevice->accessToken->id}")
        ->assertOk()
        ->assertJsonPath('meta.revokedTokenId', (string) $otherDevice->accessToken->id)
        ->assertJsonPath('meta.revokedCurrent', false);

    app('auth')->forgetGuards();
    $this->withToken($otherDevice->plainTextToken)->getJson('/api/v1/auth/me')->assertUnauthorized();
    app('auth')->forgetGuards();
    $this->withToken($current->plainTextToken)->getJson('/api/v1/auth/me')->assertOk();

    // Revoke current session
    $this->withToken($current->plainTextToken)
        ->deleteJson("/api/v1/auth/tokens/{$current->accessToken->id}")
        ->assertOk()
        ->assertJsonPath('meta.revokedTokenId', (string) $current->accessToken->id)
        ->assertJsonPath('meta.revokedCurrent', true);

    app('auth')->forgetGuards();
    $this->withToken($current->plainTextToken)->getJson('/api/v1/auth/me')->assertUnauthorized();

    // Foreign user's token remains intact
    app('auth')->forgetGuards();
    $this->withToken($foreignToken->plainTextToken)->getJson('/api/v1/auth/me')->assertOk();
});
