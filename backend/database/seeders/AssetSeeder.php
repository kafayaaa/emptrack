<?php

namespace Database\Seeders;

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class AssetSeeder extends Seeder
{
    public const DEFAULT_COUNT = 10000;

    public const CHUNK_SIZE = 1000;

    /**
     * Catalog ported from mock seed.ts per asset category.
     *
     * @return array<string, array{prefix: string, names: list<string>, models: list<string>, minCost: int, maxCost: int}>
     */
    private static function catalog(): array
    {
        return [
            AssetCategory::Laptop->value => [
                'prefix' => 'LAP',
                'names' => [
                    'MacBook Pro 14"',
                    'MacBook Pro 16"',
                    'MacBook Air M2',
                    'ThinkPad X1 Carbon',
                    'Dell XPS 15',
                    'ASUS ROG Zephyrus',
                    'HP EliteBook 840',
                ],
                'models' => [
                    'Apple M3 Pro',
                    'Apple M3 Max',
                    'Apple M2 16GB',
                    'Gen 11 i7-1365U',
                    'Core i7-13700H',
                    'AMD Ryzen 9 7940HS',
                    'Intel i5-1335U',
                ],
                'minCost' => 15_000_000,
                'maxCost' => 45_000_000,
            ],
            AssetCategory::Monitor->value => [
                'prefix' => 'MON',
                'names' => [
                    'Dell UltraSharp 27"',
                    'LG UltraFine 4K 32"',
                    'BenQ PD2705U 27"',
                    'ASUS ProArt 27"',
                    'Samsung Odyssey G7 28"',
                ],
                'models' => ['U2723QE', '32UN880-B', 'PD2705U', 'PA279CV', 'LS28BG700'],
                'minCost' => 4_000_000,
                'maxCost' => 14_000_000,
            ],
            AssetCategory::Peripheral->value => [
                'prefix' => 'PER',
                'names' => [
                    'Logitech MX Master 3S',
                    'Keychron K2 Mechanical Keyboard',
                    'Apple Magic Trackpad',
                    'Logitech StreamCam',
                    'Jabra Evolve2 65 Headset',
                ],
                'models' => ['MX-M3S', 'K2-V2-RGB', 'MK2C3ZA/A', 'C980OW', 'HSC110W'],
                'minCost' => 800_000,
                'maxCost' => 3_500_000,
            ],
            AssetCategory::MobileDevice->value => [
                'prefix' => 'MOB',
                'names' => [
                    'iPhone 15 Pro 128GB',
                    'Samsung Galaxy S24 256GB',
                    'iPad Air 11" M2',
                    'Google Pixel 8 Pro',
                    'iPad Pro 13" M4',
                ],
                'models' => ['A3101', 'SM-S921B', 'A2902', 'GC3VE', 'A2925'],
                'minCost' => 10_000_000,
                'maxCost' => 25_000_000,
            ],
            AssetCategory::Furniture->value => [
                'prefix' => 'FUR',
                'names' => [
                    'Herman Miller Aeron Chair',
                    'Steelcase Gesture Chair',
                    'Standing Desk Electric 160x80',
                    'Ergonomic Mesh Chair Pexio',
                    'Office Cabinet 3-Drawer',
                ],
                'models' => ['Aeron-B-Graphite', 'Gesture-442A40', 'Dual-Motor-Pro', 'Pexio-Fabric-Grey', 'Steel-Cab-White'],
                'minCost' => 2_500_000,
                'maxCost' => 22_000_000,
            ],
            AssetCategory::Vehicle->value => [
                'prefix' => 'VEH',
                'names' => [
                    'Honda Vario 160 ABS',
                    'Yamaha NMAX 155 Connected',
                    'Toyota Avanza 1.5 G',
                    'Toyota Innova Zenix 2.0 G',
                    'Wuling Air EV Long Range',
                ],
                'models' => ['K2SF-ABS', 'SG56-Connect', 'W101RE-G', 'MAGX10-Hybrid', 'E230-LR'],
                'minCost' => 28_000_000,
                'maxCost' => 420_000_000,
            ],
            AssetCategory::Other->value => [
                'prefix' => 'OTH',
                'names' => [
                    'Sony WH-1000XM5 ANC',
                    'DJI Osmo Pocket 3',
                    'APC Smart-UPS 1500VA',
                    'Anker 737 PowerBank 24000mAh',
                    'Starlink Standard Kit',
                ],
                'models' => ['WH1000XM5/B', 'OP-301', 'SMT1500I', 'A1289', 'UTA-211'],
                'minCost' => 1_500_000,
                'maxCost' => 9_000_000,
            ],
        ];
    }

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->seedCount(self::DEFAULT_COUNT);
    }

    /**
     * Seed the specified number of assets and matching initial JSONB assignment histories.
     */
    public function seedCount(int $totalCount = self::DEFAULT_COUNT): void
    {
        if ($totalCount <= 0 || DB::table('assets')->exists()) {
            return;
        }

        if (! DB::table('employees')->exists()) {
            $this->call(EmployeeSeeder::class);
        }

        $employees = $this->loadEmployeesForSnapshot();
        $employeeCount = count($employees);

        $categories = AssetCategory::values();
        $categoryCount = count($categories);
        $catalog = self::catalog();
        $notesOptions = [
            'Alokasi operasional reguler',
            'Perangkat standar engineering',
            'Pengadaan kuartal kedua',
            'Kondisi fisik sangat baik',
            null,
            null,
        ];
        $notesCount = count($notesOptions);

        $now = now()->toDateTimeString();
        $fromTs = strtotime('2015-01-01');
        $toTs = strtotime('2026-09-30');

        DB::disableQueryLog();

        DB::transaction(function () use (
            $totalCount,
            $employees,
            $employeeCount,
            $categories,
            $categoryCount,
            $catalog,
            $notesOptions,
            $notesCount,
            $now,
            $fromTs,
            $toTs,
        ): void {
            if (DB::getDriverName() === 'pgsql') {
                DB::statement('SET LOCAL synchronous_commit = off');
            }

            $assetBatch = [];
            /** @var array<string, array{employeeIndex: int, assignedAt: string, notes: ?string, assetSnapshot: array<string, mixed>}> $assignedMetaByTag */
            $assignedMetaByTag = [];

            for ($i = 1; $i <= $totalCount; $i++) {
                $category = $categories[($i - 1) % $categoryCount];
                $spec = $catalog[$category];
                $nameIndex = ($i - 1) % count($spec['names']);
                $name = $spec['names'][$nameIndex];
                $model = $spec['models'][$nameIndex % count($spec['models'])];
                $assetTag = sprintf('AST-%05d', $i);
                $serialNumber = sprintf('%s-%06d%02X', $spec['prefix'], $i, ($i * 37) % 256);

                $purchaseTs = mt_rand($fromTs, $toTs);
                $purchaseDate = date('Y-m-d', $purchaseTs);
                $minStep = (int) ($spec['minCost'] / 50000);
                $maxStep = (int) ($spec['maxCost'] / 50000);
                $purchaseCost = mt_rand($minStep, $maxStep) * 50000;

                $status = $this->randomStatus($employeeCount > 0);
                $assignedToId = null;
                $assignedAt = null;
                $notes = $notesOptions[($i - 1) % $notesCount];

                if ($status === AssetStatus::Assigned->value && $employeeCount > 0) {
                    $empIndex = mt_rand(0, $employeeCount - 1);
                    $assignedToId = $employees[$empIndex]['id'];
                    $assignedAt = date('Y-m-d', mt_rand($purchaseTs, $toTs));

                    $assignedMetaByTag[$assetTag] = [
                        'employeeIndex' => $empIndex,
                        'assignedAt' => "{$assignedAt} 09:00:00",
                        'notes' => $notes,
                        'assetSnapshot' => [
                            'assetTag' => $assetTag,
                            'name' => $name,
                            'category' => $category,
                            'model' => $model,
                            'serialNumber' => $serialNumber,
                        ],
                    ];
                }

                $assetBatch[] = [
                    'asset_tag' => $assetTag,
                    'name' => $name,
                    'category' => $category,
                    'model' => $model,
                    'serial_number' => $serialNumber,
                    'status' => $status,
                    'purchase_date' => $purchaseDate,
                    'purchase_cost' => $purchaseCost,
                    'assigned_to_id' => $assignedToId,
                    'assigned_at' => $assignedAt,
                    'notes' => $notes,
                    'created_at' => $now,
                    'updated_at' => $now,
                    'deleted_at' => null,
                ];

                if (count($assetBatch) === self::CHUNK_SIZE) {
                    DB::table('assets')->insert($assetBatch);
                    $assetBatch = [];
                }
            }

            if ($assetBatch !== []) {
                DB::table('assets')->insert($assetBatch);
            }

            if ($assignedMetaByTag === []) {
                return;
            }

            $assignmentBatch = [];

            foreach (DB::table('assets')->where('status', AssetStatus::Assigned->value)->get(['id', 'asset_tag']) as $assetRow) {
                $meta = $assignedMetaByTag[$assetRow->asset_tag] ?? null;

                if ($meta === null) {
                    continue;
                }

                $emp = $employees[$meta['employeeIndex']];
                $assetSnapshot = $meta['assetSnapshot'];
                $assetSnapshot['id'] = (string) $assetRow->id;

                $assignmentBatch[] = [
                    'asset_id' => (int) $assetRow->id,
                    'employee_id' => $emp['id'],
                    'assigned_by_id' => null,
                    'assigned_at' => $meta['assignedAt'],
                    'returned_at' => null,
                    'employee_snapshot' => $emp['snapshotJson'],
                    'asset_snapshot' => json_encode($assetSnapshot, JSON_THROW_ON_ERROR),
                    'assigned_by_snapshot' => null,
                    'notes' => $meta['notes'],
                    'created_at' => $now,
                    'updated_at' => $now,
                ];

                if (count($assignmentBatch) === self::CHUNK_SIZE) {
                    DB::table('asset_assignments')->insert($assignmentBatch);
                    $assignmentBatch = [];
                }
            }

            if ($assignmentBatch !== []) {
                DB::table('asset_assignments')->insert($assignmentBatch);
            }
        });
    }

    /**
     * Load employees with pre-encoded JSONB snapshots for rapid assignment history seeding.
     *
     * @return list<array{id: int, snapshotJson: string}>
     */
    private function loadEmployeesForSnapshot(): array
    {
        $rows = DB::table('employees as e')
            ->join('departments as d', 'e.department_id', '=', 'd.id')
            ->join('positions as p', 'e.position_id', '=', 'p.id')
            ->whereNull('e.deleted_at')
            ->where('e.status', EmployeeStatus::Active->value)
            ->limit(5000)
            ->get([
                'e.id',
                'e.employee_number',
                'e.full_name',
                'e.email',
                'd.name as department_name',
                'p.title as position_title',
            ]);

        $employees = [];

        foreach ($rows as $row) {
            $employees[] = [
                'id' => (int) $row->id,
                'snapshotJson' => json_encode([
                    'id' => (string) $row->id,
                    'employeeNumber' => $row->employee_number,
                    'fullName' => $row->full_name,
                    'department' => $row->department_name,
                    'position' => $row->position_title,
                    'email' => $row->email,
                ], JSON_THROW_ON_ERROR),
            ];
        }

        return $employees;
    }

    private function randomStatus(bool $hasEmployees): string
    {
        $roll = mt_rand(1, 100);

        if ($hasEmployees && $roll <= 65) {
            return AssetStatus::Assigned->value;
        }

        if ($roll <= 85) {
            return AssetStatus::Available->value;
        }

        if ($roll <= 95) {
            return AssetStatus::Maintenance->value;
        }

        return AssetStatus::Retired->value;
    }
}
