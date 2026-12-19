<?php

use App\Enums\RoleName;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use App\Support\SqlLike;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('non-numeric route parameters return 404 instead of 500 on guarded resources', function (string $uri, string $method) {
    $admin = User::factory()->create();
    $admin->assignRole(RoleName::SuperAdmin->value);
    Sanctum::actingAs($admin);

    $this->json($method, $uri, ['role' => RoleName::Employee->value])
        ->assertNotFound()
        ->assertJsonPath('error.code', 'NOT_FOUND');
})->with([
    'assets show' => ['/api/v1/assets/abc', 'GET'],
    'assets update' => ['/api/v1/assets/abc', 'PATCH'],
    'assets delete' => ['/api/v1/assets/abc', 'DELETE'],
    'departments show' => ['/api/v1/departments/abc', 'GET'],
    'departments update' => ['/api/v1/departments/abc', 'PATCH'],
    'departments delete' => ['/api/v1/departments/abc', 'DELETE'],
    'positions show' => ['/api/v1/positions/abc', 'GET'],
    'positions update' => ['/api/v1/positions/abc', 'PATCH'],
    'positions delete' => ['/api/v1/positions/abc', 'DELETE'],
    'projects show' => ['/api/v1/projects/abc', 'GET'],
    'projects update' => ['/api/v1/projects/abc', 'PATCH'],
    'projects delete' => ['/api/v1/projects/abc', 'DELETE'],
    'users updateRole' => ['/api/v1/users/abc/role', 'PATCH'],
]);

test('sql like helper escapes wildcard characters and picks driver-appropriate operator', function () {
    $expectedOperator = DB::getDriverName() === 'pgsql' ? 'ilike' : 'like';

    expect(SqlLike::escape('100%_match\\test'))->toBe('100\\%\\_match\\\\test')
        ->and(SqlLike::containsPattern('a%b_c\\d'))->toBe('%a\\%b\\_c\\\\d%')
        ->and(SqlLike::operator())->toBe($expectedOperator);
});

test('search endpoints escape LIKE wildcards so literal percent and underscore do not match everything', function () {
    $admin = User::factory()->create(['name' => 'Literal 100% Admin', 'email' => 'literal@emptrack.test']);
    $admin->assignRole(RoleName::SuperAdmin->value);
    User::factory()->create(['name' => 'Ordinary User', 'email' => 'ordinary@emptrack.test']);

    $deptA = Department::factory()->create(['name' => 'Ops_Team', 'code' => 'OPS1']);
    Department::factory()->create(['name' => 'OpsXTeam', 'code' => 'OPS2']);

    Position::factory()->create(['department_id' => $deptA->id, 'title' => 'Lead_QA', 'level' => 2]);
    Position::factory()->create(['department_id' => $deptA->id, 'title' => 'LeadXQA', 'level' => 3]);

    Project::factory()->create(['department_id' => $deptA->id, 'project_code' => 'PRJ-100%', 'name' => 'Bonus 100%']);
    Project::factory()->create(['department_id' => $deptA->id, 'project_code' => 'PRJ-1000', 'name' => 'Bonus 1000']);

    Employee::factory()->create(['department_id' => $deptA->id, 'full_name' => 'Alice_Smith']);
    Employee::factory()->create(['department_id' => $deptA->id, 'full_name' => 'AliceXSmith']);

    Asset::factory()->create(['name' => 'Drive 50% Full', 'asset_tag' => 'AST-90001']);
    Asset::factory()->create(['name' => 'Drive 500 Full', 'asset_tag' => 'AST-90002']);

    Sanctum::actingAs($admin);

    $this->getJson('/api/v1/users?search='.urlencode('100%'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.email', 'literal@emptrack.test');

    $this->getJson('/api/v1/users?search='.urlencode('%'))
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->getJson('/api/v1/departments?search='.urlencode('Ops_'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Ops_Team');

    $this->getJson('/api/v1/positions?search='.urlencode('Lead_'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.title', 'Lead_QA');

    $this->getJson('/api/v1/projects?filter[search]='.urlencode('100%'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.projectCode', 'PRJ-100%');

    $this->getJson('/api/v1/employees?filter[search]='.urlencode('Alice_'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.fullName', 'Alice_Smith');

    $this->getJson('/api/v1/assets?filter[search]='.urlencode('50%'))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.assetTag', 'AST-90001');
});

test('api responses include baseline security headers and strict csp', function () {
    $response = $this->getJson('/api/v1/health')
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff')
        ->assertHeader('X-Frame-Options', 'DENY')
        ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
        ->assertHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        ->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");

    expect($response->headers->get('X-Powered-By'))->toBeNull();

    $this->get('https://localhost/api/v1/health')
        ->assertOk()
        ->assertHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
});

test('cors and trustedproxy configs use hardened defaults', function () {
    expect(config('cors.supports_credentials'))->toBeFalse()
        ->and(config('cors.paths'))->toBe(['api/*'])
        ->and(config('cors.allowed_methods'))->not->toContain('*')
        ->and(config('cors.allowed_headers'))->not->toContain('*')
        ->and(config('trustedproxy.proxies'))->toBe(['127.0.0.1', '::1']);
});
