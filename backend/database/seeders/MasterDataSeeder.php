<?php

namespace Database\Seeders;

use App\Enums\ProjectStatus;
use App\Models\Department;
use App\Models\Position;
use App\Models\Project;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;

class MasterDataSeeder extends Seeder
{
    public const PROJECT_COUNT = 3000;

    /**
     * @return list<array{name: string, code: string, positions: list<array{title: string, level: int}>}>
     */
    public static function departmentDefinitions(): array
    {
        $leadershipTiers = [
            ['title' => 'Team Lead', 'level' => 2],
            ['title' => 'Manager', 'level' => 3],
            ['title' => 'Head of Department', 'level' => 4],
        ];

        return [
            [
                'name' => 'Engineering',
                'code' => 'ENG',
                'positions' => [
                    ['title' => 'Frontend Developer', 'level' => 1],
                    ['title' => 'Backend Developer', 'level' => 1],
                    ['title' => 'QA Engineer', 'level' => 1],
                    ['title' => 'DevOps Engineer', 'level' => 1],
                    ...$leadershipTiers,
                ],
            ],
            [
                'name' => 'Finance',
                'code' => 'FIN',
                'positions' => [
                    ['title' => 'Accountant', 'level' => 1],
                    ['title' => 'Financial Analyst', 'level' => 1],
                    ['title' => 'Tax Specialist', 'level' => 1],
                    ...$leadershipTiers,
                ],
            ],
            [
                'name' => 'Human Resources',
                'code' => 'HR',
                'positions' => [
                    ['title' => 'Recruiter', 'level' => 1],
                    ['title' => 'HR Generalist', 'level' => 1],
                    ['title' => 'Payroll Officer', 'level' => 1],
                    ...$leadershipTiers,
                ],
            ],
            [
                'name' => 'Marketing',
                'code' => 'MKT',
                'positions' => [
                    ['title' => 'Content Writer', 'level' => 1],
                    ['title' => 'SEO Specialist', 'level' => 1],
                    ['title' => 'Brand Executive', 'level' => 1],
                    ...$leadershipTiers,
                ],
            ],
            [
                'name' => 'Operations',
                'code' => 'OPS',
                'positions' => [
                    ['title' => 'Operations Staff', 'level' => 1],
                    ['title' => 'Logistics Coordinator', 'level' => 1],
                    ['title' => 'Procurement Officer', 'level' => 1],
                    ...$leadershipTiers,
                ],
            ],
            [
                'name' => 'Sales',
                'code' => 'SLS',
                'positions' => [
                    ['title' => 'Sales Executive', 'level' => 1],
                    ['title' => 'Account Manager', 'level' => 1],
                    ['title' => 'Business Developer', 'level' => 1],
                    ...$leadershipTiers,
                ],
            ],
            [
                'name' => 'Legal',
                'code' => 'LGL',
                'positions' => [
                    ['title' => 'Legal Officer', 'level' => 1],
                    ['title' => 'Compliance Officer', 'level' => 1],
                    ['title' => 'Paralegal', 'level' => 1],
                    ...$leadershipTiers,
                ],
            ],
            [
                'name' => 'Customer Support',
                'code' => 'CS',
                'positions' => [
                    ['title' => 'Support Agent', 'level' => 1],
                    ['title' => 'Customer Success', 'level' => 1],
                    ['title' => 'Support Lead', 'level' => 2],
                    ['title' => 'Manager', 'level' => 3],
                    ['title' => 'Head of Department', 'level' => 4],
                ],
            ],
        ];
    }

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $departmentIds = $this->seedDepartmentsAndPositions();
        $this->seedProjects($departmentIds);
    }

    /**
     * @return list<int>
     */
    private function seedDepartmentsAndPositions(): array
    {
        $departmentIds = [];

        foreach (self::departmentDefinitions() as $definition) {
            $department = Department::query()->firstOrCreate(
                ['code' => $definition['code']],
                ['name' => $definition['name']],
            );

            $departmentIds[] = $department->id;

            foreach ($definition['positions'] as $position) {
                Position::query()->firstOrCreate(
                    [
                        'department_id' => $department->id,
                        'title' => $position['title'],
                    ],
                    [
                        'level' => $position['level'],
                    ],
                );
            }
        }

        return $departmentIds;
    }

    /**
     * @param  list<int>  $departmentIds
     */
    private function seedProjects(array $departmentIds): void
    {
        $projectTypes = [
            'Implementasi ERP',
            'Migrasi Cloud',
            'Audit Internal',
            'Kampanye Digital',
            'Optimasi Logistik',
            'Pengembangan Portal',
            'Rekrutmen Massal',
            'Integrasi Payment',
            'Renovasi Kantor',
            'Pelatihan Karyawan',
        ];

        $cities = [
            'Jakarta',
            'Surabaya',
            'Bandung',
            'Medan',
            'Semarang',
            'Yogyakarta',
            'Makassar',
            'Denpasar',
        ];

        $statuses = [
            ProjectStatus::Active->value,
            ProjectStatus::Active->value,
            ProjectStatus::Active->value,
            ProjectStatus::Planning->value,
            ProjectStatus::OnHold->value,
            ProjectStatus::Completed->value,
            ProjectStatus::Completed->value,
        ];

        $baseDate = CarbonImmutable::create(2018, 1, 1);
        $now = now()->toDateTimeString();
        $deptCount = count($departmentIds);
        $typeCount = count($projectTypes);
        $cityCount = count($cities);
        $statusCount = count($statuses);

        $rows = [];

        for ($i = 1; $i <= self::PROJECT_COUNT; $i++) {
            $startDate = $baseDate->addDays(($i * 3) % 3000);
            $type = $projectTypes[($i - 1) % $typeCount];
            $city = $cities[(int) (($i - 1) / $typeCount) % $cityCount];
            $code = sprintf('PRJ-%04d', $i);

            $rows[] = [
                'project_code' => $code,
                'name' => "{$type} {$city} {$startDate->year}",
                'department_id' => $departmentIds[($i - 1) % $deptCount],
                'status' => $statuses[($i - 1) % $statusCount],
                'start_date' => $startDate->toDateString(),
                'created_at' => $now,
                'updated_at' => $now,
            ];

            if (count($rows) === 100) {
                Project::query()->upsert(
                    $rows,
                    ['project_code'],
                    ['name', 'department_id', 'status', 'start_date', 'updated_at'],
                );
                $rows = [];
            }
        }

        if ($rows !== []) {
            Project::query()->upsert(
                $rows,
                ['project_code'],
                ['name', 'department_id', 'status', 'start_date', 'updated_at'],
            );
        }
    }
}
