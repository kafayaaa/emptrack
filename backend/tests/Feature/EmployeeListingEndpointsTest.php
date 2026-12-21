<?php

use App\Enums\EmployeeStatus;
use App\Enums\RoleName;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use Database\Seeders\EmployeeSeeder;
use Database\Seeders\MasterDataSeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Cache;
use Laravel\Sanctum\Sanctum;

beforeEach(function (): void {
    Cache::flush();
    $this->seed(RoleAndPermissionSeeder::class);
});

afterEach(function (): void {
    Cache::flush();
});

test('guests receive 401 and users without employees.view receive 403', function () {
    $this->getJson('/api/v1/employees')
        ->assertUnauthorized()
        ->assertJsonPath('error.code', 'UNAUTHENTICATED');

    $userWithoutPermission = User::factory()->create();
    Sanctum::actingAs($userWithoutPermission);

    $this->getJson('/api/v1/employees')
        ->assertForbidden()
        ->assertJsonPath('error.code', 'FORBIDDEN');
});

test('employee listing strictly satisfies frontend Zod employeeListResponseSchema contract', function () {
    $department = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $position = Position::factory()->create(['department_id' => $department->id, 'title' => 'Backend Developer', 'level' => 1]);
    $managerPosition = Position::factory()->create(['department_id' => $department->id, 'title' => 'Manager', 'level' => 3]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    $manager = Employee::factory()->manager()->create([
        'employee_number' => 'EMP-00001',
        'full_name' => 'Agus Wijaya',
        'department_id' => $department->id,
        'position_id' => $managerPosition->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::Active,
        'hire_date' => '2020-01-15',
    ]);

    Employee::factory()->create([
        'employee_number' => 'EMP-00002',
        'full_name' => 'Budi Santoso',
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
        'status' => EmployeeStatus::OnLeave,
        'hire_date' => '2022-06-20',
        'is_manager' => false,
        'manager_id' => $manager->id,
    ]);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::Manager->value);
    Sanctum::actingAs($viewer);

    $response = $this->getJson('/api/v1/employees?page=1&pageSize=20');

    $response->assertOk()
        ->assertExactJsonStructure([
            'data' => [
                '*' => [
                    'id',
                    'employeeNumber',
                    'fullName',
                    'email',
                    'phone',
                    'department',
                    'position',
                    'status',
                    'hireDate',
                    'isManager',
                    'managerId',
                    'projectId',
                ],
            ],
            'meta' => ['page', 'pageSize', 'total', 'totalPages'],
        ])
        ->assertJsonPath('meta.page', 1)
        ->assertJsonPath('meta.pageSize', 20)
        ->assertJsonPath('meta.total', 2)
        ->assertJsonPath('meta.totalPages', 1);

    $first = $response->json('data.0');
    $second = $response->json('data.1');

    expect($first['id'])->toBeString()
        ->and($first['department'])->toBe('Engineering')
        ->and($first['position'])->toBe('Manager')
        ->and($first['isManager'])->toBeTrue()
        ->and($first['managerId'])->toBeNull()
        ->and($first['projectId'])->toBe((string) $project->id)
        ->and($second['managerId'])->toBe((string) $manager->id)
        ->and($second['hireDate'])->toMatch('/^\d{4}-\d{2}-\d{2}$/');
});

test('enforces pagination bounds for page and pageSize', function () {
    $department = Department::factory()->create();
    $position = Position::factory()->create(['department_id' => $department->id]);
    $project = Project::factory()->create(['department_id' => $department->id]);

    Employee::factory()->count(3)->create([
        'department_id' => $department->id,
        'position_id' => $position->id,
        'project_id' => $project->id,
    ]);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($viewer);

    $this->getJson('/api/v1/employees?page=0&pageSize=500')
        ->assertOk()
        ->assertJsonPath('meta.page', 1)
        ->assertJsonPath('meta.pageSize', 100);

    $this->getJson('/api/v1/employees?page=2&pageSize=2')
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.page', 2)
        ->assertJsonPath('meta.pageSize', 2)
        ->assertJsonPath('meta.total', 3)
        ->assertJsonPath('meta.totalPages', 2);
});

test('supports whitelisted filters, sorts, and rejects invalid filter or sort parameters', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $fin = Department::factory()->create(['name' => 'Finance', 'code' => 'FIN']);

    $devPos = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Backend Developer', 'level' => 1]);
    $accPos = Position::factory()->create(['department_id' => $fin->id, 'title' => 'Accountant', 'level' => 1]);

    $engProject = Project::factory()->create(['department_id' => $eng->id]);
    $finProject = Project::factory()->create(['department_id' => $fin->id]);

    Employee::factory()->create([
        'employee_number' => 'EMP-00010',
        'full_name' => 'Citra Dewi',
        'department_id' => $eng->id,
        'position_id' => $devPos->id,
        'project_id' => $engProject->id,
        'status' => EmployeeStatus::Active,
        'hire_date' => '2024-01-10',
        'is_manager' => false,
    ]);

    Employee::factory()->manager()->create([
        'employee_number' => 'EMP-00005',
        'full_name' => 'Andi Pratama',
        'department_id' => $fin->id,
        'position_id' => $accPos->id,
        'project_id' => $finProject->id,
        'status' => EmployeeStatus::Inactive,
        'hire_date' => '2021-03-01',
    ]);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::Manager->value);
    Sanctum::actingAs($viewer);

    $this->getJson("/api/v1/employees?filter[department]=Engineering&filter[position]=Backend+Developer&filter[status]=active&filter[projectId]={$engProject->id}&filter[isManager]=false&filter[search]=Citra")
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.employeeNumber', 'EMP-00010');

    $this->getJson('/api/v1/employees?filter[department]=NonExistent')
        ->assertOk()
        ->assertJsonCount(0, 'data')
        ->assertJsonPath('meta.total', 0);

    $this->getJson('/api/v1/employees?sort=-hireDate')
        ->assertOk()
        ->assertJsonPath('data.0.employeeNumber', 'EMP-00010')
        ->assertJsonPath('data.1.employeeNumber', 'EMP-00005');

    $this->getJson('/api/v1/employees?sort=department')
        ->assertOk()
        ->assertJsonPath('data.0.department', 'Engineering')
        ->assertJsonPath('data.1.department', 'Finance');

    $this->getJson('/api/v1/employees?sort=-position')
        ->assertOk()
        ->assertJsonPath('data.0.position', 'Backend Developer')
        ->assertJsonPath('data.1.position', 'Accountant');

    $this->getJson('/api/v1/employees?filter[unknown]=foo')
        ->assertBadRequest()
        ->assertJsonPath('error.code', 'BAD_REQUEST');

    $this->getJson('/api/v1/employees?sort=unknown')
        ->assertBadRequest()
        ->assertJsonPath('error.code', 'BAD_REQUEST');
});

test('executes filtered and trigram-searched listing under 100ms across 50,000 employees', function () {
    $this->seed(MasterDataSeeder::class);
    $this->seed(EmployeeSeeder::class);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($viewer);

    // Warm up application/auth/connection state before measuring endpoint query latency.
    $this->getJson('/api/v1/employees?page=1&pageSize=20')->assertOk();

    $start = microtime(true);
    $response = $this->getJson('/api/v1/employees?page=1&pageSize=20&filter[department]=Engineering&filter[status]=active&filter[search]=Putri&sort=employeeNumber');
    $elapsedMs = (microtime(true) - $start) * 1000;

    $response->assertOk()
        ->assertJsonStructure([
            'data',
            'meta' => ['page', 'pageSize', 'total', 'totalPages'],
        ]);

    expect($elapsedMs)->toBeLessThan(100.0);
});

test('supports optional cursor pagination across default and joined department/position sorts without gaps', function () {
    $eng = Department::factory()->create(['name' => 'Engineering', 'code' => 'ENG']);
    $fin = Department::factory()->create(['name' => 'Finance', 'code' => 'FIN']);
    $ops = Department::factory()->create(['name' => 'Operations', 'code' => 'OPS']);

    $posAlpha = Position::factory()->create(['department_id' => $eng->id, 'title' => 'Alpha Lead', 'level' => 2]);
    $posBeta = Position::factory()->create(['department_id' => $fin->id, 'title' => 'Beta Analyst', 'level' => 1]);
    $posGamma = Position::factory()->create(['department_id' => $ops->id, 'title' => 'Gamma Specialist', 'level' => 1]);

    $projEng = Project::factory()->create(['department_id' => $eng->id]);
    $projFin = Project::factory()->create(['department_id' => $fin->id]);
    $projOps = Project::factory()->create(['department_id' => $ops->id]);

    $emp1 = Employee::factory()->create([
        'employee_number' => 'EMP-00001',
        'full_name' => 'Budi Satu',
        'department_id' => $ops->id,
        'position_id' => $posGamma->id,
        'project_id' => $projOps->id,
    ]);
    $emp2 = Employee::factory()->create([
        'employee_number' => 'EMP-00002',
        'full_name' => 'Budi Dua',
        'department_id' => $eng->id,
        'position_id' => $posAlpha->id,
        'project_id' => $projEng->id,
    ]);
    $emp3 = Employee::factory()->create([
        'employee_number' => 'EMP-00003',
        'full_name' => 'Budi Tiga',
        'department_id' => $fin->id,
        'position_id' => $posBeta->id,
        'project_id' => $projFin->id,
    ]);
    $emp4 = Employee::factory()->create([
        'employee_number' => 'EMP-00004',
        'full_name' => 'Budi Empat',
        'department_id' => $eng->id,
        'position_id' => $posAlpha->id,
        'project_id' => $projEng->id,
    ]);

    $viewer = User::factory()->create();
    $viewer->assignRole(RoleName::HrStaff->value);
    Sanctum::actingAs($viewer);

    // 1. Default sort cursor traversal.
    $page1 = $this->getJson('/api/v1/employees?pagination=cursor&pageSize=2')
        ->assertOk()
        ->assertJsonPath('meta.pagination', 'cursor')
        ->assertJsonPath('meta.pageSize', 2)
        ->assertJsonPath('meta.hasMore', true)
        ->assertJsonCount(2, 'data');

    $nextCursor = $page1->json('meta.nextCursor');
    expect($nextCursor)->toBeString()->not->toBeEmpty();

    $page2 = $this->getJson('/api/v1/employees?pagination=cursor&pageSize=2&cursor='.urlencode($nextCursor))
        ->assertOk()
        ->assertJsonPath('meta.pagination', 'cursor')
        ->assertJsonPath('meta.hasMore', false)
        ->assertJsonCount(2, 'data');

    $collectedNumbers = array_merge(
        array_column($page1->json('data'), 'employeeNumber'),
        array_column($page2->json('data'), 'employeeNumber'),
    );
    expect($collectedNumbers)->toBe(['EMP-00001', 'EMP-00002', 'EMP-00003', 'EMP-00004']);

    // 2. Joined department sort cursor traversal (with duplicate department names relying on id tie-breaker).
    $deptPage1 = $this->getJson('/api/v1/employees?pagination=cursor&pageSize=2&sort=department')
        ->assertOk()
        ->assertJsonPath('meta.hasMore', true);
    $deptPage2 = $this->getJson('/api/v1/employees?pagination=cursor&pageSize=2&sort=department&cursor='.urlencode((string) $deptPage1->json('meta.nextCursor')))
        ->assertOk()
        ->assertJsonPath('meta.hasMore', false);

    $deptIds = array_merge(
        array_column($deptPage1->json('data'), 'id'),
        array_column($deptPage2->json('data'), 'id'),
    );
    expect($deptIds)->toBe([(string) $emp2->id, (string) $emp4->id, (string) $emp3->id, (string) $emp1->id]);

    // 3. Joined position descending sort cursor traversal.
    $posPage1 = $this->getJson('/api/v1/employees?pagination=cursor&pageSize=2&sort=-position')
        ->assertOk()
        ->assertJsonPath('meta.hasMore', true);
    $posPage2 = $this->getJson('/api/v1/employees?pagination=cursor&pageSize=2&sort=-position&cursor='.urlencode((string) $posPage1->json('meta.nextCursor')))
        ->assertOk()
        ->assertJsonPath('meta.hasMore', false);

    $posIds = array_merge(
        array_column($posPage1->json('data'), 'id'),
        array_column($posPage2->json('data'), 'id'),
    );
    expect($posIds)->toBe([(string) $emp1->id, (string) $emp3->id, (string) $emp4->id, (string) $emp2->id]);
});
