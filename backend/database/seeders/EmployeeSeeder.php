<?php

namespace Database\Seeders;

use App\Enums\EmployeeStatus;
use App\Models\Department;
use App\Models\Position;
use App\Models\Project;
use Faker\Factory as FakerFactory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class EmployeeSeeder extends Seeder
{
    public const DEFAULT_COUNT = 50000;

    public const CHUNK_SIZE = 1000;

    private const NAME_POOL_SIZE = 300;

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->seedCount(self::DEFAULT_COUNT);
    }

    /**
     * Seed the specified number of employees in chunked bulk inserts.
     */
    public function seedCount(int $totalCount = self::DEFAULT_COUNT): void
    {
        if ($totalCount <= 0 || DB::table('employees')->exists()) {
            return;
        }

        if (! Department::query()->exists() || ! Position::query()->exists() || ! Project::query()->exists()) {
            $this->call(MasterDataSeeder::class);
        }

        $departmentIds = Department::query()->orderBy('id')->pluck('id')->all();
        $deptCount = count($departmentIds);

        if ($deptCount === 0) {
            return;
        }

        [$staffPositionsByDept, $managerPositionsByDept] = $this->loadPositionsByDepartment();
        $projectsByDept = $this->loadProjectsByDepartment();
        [$firstNames, $lastNames] = $this->buildIndonesianNamePools();

        $now = now()->toDateTimeString();
        $hireFromTs = strtotime('2015-01-01');
        $hireToTs = strtotime('2026-09-30');
        $managerCount = min($totalCount, max($deptCount, (int) round($totalCount * 0.05)));

        DB::disableQueryLog();

        DB::transaction(function () use (
            $totalCount,
            $managerCount,
            $departmentIds,
            $deptCount,
            $staffPositionsByDept,
            $managerPositionsByDept,
            $projectsByDept,
            $firstNames,
            $lastNames,
            $now,
            $hireFromTs,
            $hireToTs,
        ): void {
            if (DB::getDriverName() === 'pgsql') {
                DB::statement('SET LOCAL synchronous_commit = off');
            }

            $batch = [];

            // Phase 1: Seed managers first (~5%, guaranteeing coverage across every department).
            for ($i = 1; $i <= $managerCount; $i++) {
                $departmentId = $departmentIds[($i - 1) % $deptCount];
                $positionPool = $managerPositionsByDept[$departmentId] ?? $staffPositionsByDept[$departmentId];
                $projectPool = $projectsByDept[$departmentId];

                $batch[] = $this->buildEmployeeRow(
                    index: $i,
                    firstNames: $firstNames,
                    lastNames: $lastNames,
                    departmentId: $departmentId,
                    positionId: $this->pickManagerPosition($positionPool),
                    projectId: $projectPool[array_rand($projectPool)],
                    isManager: true,
                    managerId: null,
                    hireFromTs: $hireFromTs,
                    hireToTs: $hireToTs,
                    timestamp: $now,
                );

                if (count($batch) === self::CHUNK_SIZE) {
                    DB::table('employees')->insert($batch);
                    $batch = [];
                }
            }

            if ($batch !== []) {
                DB::table('employees')->insert($batch);
                $batch = [];
            }

            if ($totalCount <= $managerCount) {
                return;
            }

            // Phase 2: Load inserted manager IDs per department and bulk-insert remaining staff.
            /** @var array<int, list<int>> $managersByDept */
            $managersByDept = [];
            foreach (DB::table('employees')->where('is_manager', true)->get(['id', 'department_id']) as $row) {
                $managersByDept[(int) $row->department_id][] = (int) $row->id;
            }

            for ($i = $managerCount + 1; $i <= $totalCount; $i++) {
                $departmentId = $departmentIds[($i - 1) % $deptCount];
                $positionPool = $staffPositionsByDept[$departmentId] ?? $managerPositionsByDept[$departmentId];
                $projectPool = $projectsByDept[$departmentId];
                $managerPool = $managersByDept[$departmentId];

                $batch[] = $this->buildEmployeeRow(
                    index: $i,
                    firstNames: $firstNames,
                    lastNames: $lastNames,
                    departmentId: $departmentId,
                    positionId: $positionPool[array_rand($positionPool)],
                    projectId: $projectPool[array_rand($projectPool)],
                    isManager: false,
                    managerId: $managerPool[array_rand($managerPool)],
                    hireFromTs: $hireFromTs,
                    hireToTs: $hireToTs,
                    timestamp: $now,
                );

                if (count($batch) === self::CHUNK_SIZE) {
                    DB::table('employees')->insert($batch);
                    $batch = [];
                }
            }

            if ($batch !== []) {
                DB::table('employees')->insert($batch);
            }
        });
    }

    /**
     * Pre-generate Indonesian name + slug pairs from Faker id_ID to avoid 50k formatter parses.
     *
     * @return array{0: list<array{0: string, 1: string}>, 1: list<array{0: string, 1: string}>}
     */
    private function buildIndonesianNamePools(): array
    {
        $faker = FakerFactory::create('id_ID');
        $firstNames = [];
        $lastNames = [];

        for ($i = 0; $i < self::NAME_POOL_SIZE; $i++) {
            $first = $faker->firstName();
            $last = $faker->lastName();

            $firstNames[] = [$first, $this->slugifyNamePart($first)];
            $lastNames[] = [$last, $this->slugifyNamePart($last)];
        }

        return [$firstNames, $lastNames];
    }

    private function slugifyNamePart(string $part): string
    {
        $slug = trim((string) preg_replace('/[^a-z0-9]+/', '.', strtolower($part)), '.');

        return $slug !== '' ? $slug : 'staff';
    }

    /**
     * @return array{0: array<int, list<int>>, 1: array<int, list<int>>}
     */
    private function loadPositionsByDepartment(): array
    {
        $staff = [];
        $managers = [];

        foreach (Position::query()->orderBy('level')->get(['id', 'department_id', 'level']) as $position) {
            if ($position->level >= 2) {
                $managers[$position->department_id][] = $position->id;
            } else {
                $staff[$position->department_id][] = $position->id;
            }
        }

        return [$staff, $managers];
    }

    /**
     * @return array<int, list<int>>
     */
    private function loadProjectsByDepartment(): array
    {
        $projects = [];

        foreach (Project::query()->get(['id', 'department_id']) as $project) {
            $projects[$project->department_id][] = $project->id;
        }

        return $projects;
    }

    /**
     * @param  list<int>  $positionPool
     */
    private function pickManagerPosition(array $positionPool): int
    {
        $count = count($positionPool);

        if ($count === 1) {
            return $positionPool[0];
        }

        $roll = mt_rand(1, 100);

        if ($roll <= 70) {
            return $positionPool[0];
        }

        if ($roll <= 95 || $count === 2) {
            return $positionPool[min(1, $count - 1)];
        }

        return $positionPool[$count - 1];
    }

    /**
     * @param  list<array{0: string, 1: string}>  $firstNames
     * @param  list<array{0: string, 1: string}>  $lastNames
     * @return array<string, mixed>
     */
    private function buildEmployeeRow(
        int $index,
        array $firstNames,
        array $lastNames,
        int $departmentId,
        int $positionId,
        int $projectId,
        bool $isManager,
        ?int $managerId,
        int $hireFromTs,
        int $hireToTs,
        string $timestamp,
    ): array {
        $first = $firstNames[mt_rand(0, self::NAME_POOL_SIZE - 1)];
        $last = $lastNames[mt_rand(0, self::NAME_POOL_SIZE - 1)];

        return [
            'user_id' => null,
            'employee_number' => sprintf('EMP-%05d', $index),
            'full_name' => "{$first[0]} {$last[0]}",
            'email' => "{$first[1]}.{$last[1]}.{$index}@emptrack.test",
            'phone' => sprintf('+62 8%02d-%04d-%04d', mt_rand(11, 99), mt_rand(1000, 9999), mt_rand(1000, 9999)),
            'department_id' => $departmentId,
            'position_id' => $positionId,
            'project_id' => $projectId,
            'status' => $this->randomStatus(),
            'hire_date' => date('Y-m-d', mt_rand($hireFromTs, $hireToTs)),
            'is_manager' => $isManager,
            'manager_id' => $managerId,
            'created_at' => $timestamp,
            'updated_at' => $timestamp,
            'deleted_at' => null,
        ];
    }

    private function randomStatus(): string
    {
        $roll = mt_rand(1, 100);

        if ($roll <= 85) {
            return EmployeeStatus::Active->value;
        }

        if ($roll <= 95) {
            return EmployeeStatus::OnLeave->value;
        }

        return EmployeeStatus::Inactive->value;
    }
}
