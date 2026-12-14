<?php

namespace App\Actions\Dashboard;

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Facades\Cache;

class GetDashboardSummaryAction
{
    public const CACHE_TTL_SECONDS = 300;

    /**
     * Retrieve aggregated employee and asset dashboard KPIs using SQL aggregates and Redis cache.
     *
     * @return array<string, mixed>
     */
    public function execute(): array
    {
        /** @var array<string, mixed> $summary */
        $summary = Cache::remember(
            InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY,
            self::CACHE_TTL_SECONDS,
            fn (): array => [
                'employees' => $this->buildEmployeeMetrics(),
                'assets' => $this->buildAssetMetrics(),
                'recentAssets' => $this->fetchRecentAssets(),
            ],
        );

        return $summary;
    }

    /**
     * @return array<string, mixed>
     */
    private function buildEmployeeMetrics(): array
    {
        $statusCounts = Employee::query()
            ->toBase()
            ->whereNull('deleted_at')
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $active = (int) ($statusCounts[EmployeeStatus::Active->value] ?? 0);
        $onLeave = (int) ($statusCounts[EmployeeStatus::OnLeave->value] ?? 0);
        $inactive = (int) ($statusCounts[EmployeeStatus::Inactive->value] ?? 0);
        $total = $active + $onLeave + $inactive;

        $departments = Department::query()
            ->toBase()
            ->leftJoin('employees', function (JoinClause $join): void {
                $join->on('departments.id', '=', 'employees.department_id')
                    ->whereNull('employees.deleted_at');
            })
            ->select('departments.name')
            ->selectRaw('COUNT(employees.id) as aggregate')
            ->groupBy('departments.id', 'departments.name')
            ->orderByDesc('aggregate')
            ->orderBy('departments.name')
            ->get()
            ->map(static function (object $row) use ($total): array {
                /** @var object{name: string, aggregate: int|string} $row */
                $count = (int) $row->aggregate;

                return [
                    'department' => $row->name,
                    'count' => $count,
                    'percentage' => $total > 0 ? round(($count / $total) * 100, 1) : 0,
                ];
            })
            ->values()
            ->all();

        return [
            'total' => $total,
            'active' => $active,
            'onLeave' => $onLeave,
            'inactive' => $inactive,
            'departments' => $departments,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildAssetMetrics(): array
    {
        $statusRows = Asset::query()
            ->toBase()
            ->whereNull('deleted_at')
            ->selectRaw('status, COUNT(*) as aggregate, COALESCE(SUM(purchase_cost), 0) as total_cost')
            ->groupBy('status')
            ->get()
            ->keyBy('status');

        $assigned = (int) ($statusRows[AssetStatus::Assigned->value]->aggregate ?? 0);
        $available = (int) ($statusRows[AssetStatus::Available->value]->aggregate ?? 0);
        $maintenance = (int) ($statusRows[AssetStatus::Maintenance->value]->aggregate ?? 0);
        $retired = (int) ($statusRows[AssetStatus::Retired->value]->aggregate ?? 0);
        $total = $assigned + $available + $maintenance + $retired;

        $totalValue = 0;
        foreach ($statusRows as $row) {
            /** @var object{total_cost: int|string} $row */
            $totalValue += (int) $row->total_cost;
        }

        $allocationRate = $total > 0 ? min(100, round(($assigned / $total) * 100, 1)) : 0;

        $categoryCounts = Asset::query()
            ->toBase()
            ->whereNull('deleted_at')
            ->selectRaw('category, COUNT(*) as aggregate')
            ->groupBy('category')
            ->pluck('aggregate', 'category');

        $categories = array_map(static function (AssetCategory $category) use ($categoryCounts, $total): array {
            $count = (int) ($categoryCounts[$category->value] ?? 0);

            return [
                'category' => $category->value,
                'count' => $count,
                'percentage' => $total > 0 ? round(($count / $total) * 100, 1) : 0,
            ];
        }, AssetCategory::cases());

        return [
            'total' => $total,
            'assigned' => $assigned,
            'available' => $available,
            'maintenance' => $maintenance,
            'retired' => $retired,
            'allocationRate' => $allocationRate,
            'totalValue' => $totalValue,
            'categories' => $categories,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function fetchRecentAssets(): array
    {
        return Asset::query()
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(5)
            ->get(['id', 'asset_tag', 'name', 'category', 'status', 'purchase_date', 'purchase_cost'])
            ->map(static fn (Asset $asset): array => [
                'id' => (string) $asset->id,
                'assetTag' => $asset->asset_tag,
                'name' => $asset->name,
                'category' => $asset->category->value,
                'status' => $asset->status->value,
                'purchaseDate' => $asset->purchase_date->toDateString(),
                'purchaseCost' => $asset->purchase_cost,
            ])
            ->values()
            ->all();
    }
}
