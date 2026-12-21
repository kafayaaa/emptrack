<?php

namespace App\Actions\Dashboard;

use App\Enums\AssetCategory;
use App\Enums\AssetStatus;
use App\Enums\EmployeeStatus;
use App\Listeners\InvalidateDashboardCacheOnEmployeeMutation;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\User;
use Illuminate\Contracts\Cache\LockTimeoutException;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;

class GetDashboardSummaryAction
{
    public const CACHE_TTL_SECONDS = 300;

    public const CACHE_LOCK_SECONDS = 10;

    public const CACHE_LOCK_WAIT_SECONDS = 5;

    /**
     * Retrieve aggregated employee and asset dashboard KPIs using SQL aggregates,
     * serving the global Redis cache only for full-visibility callers.
     *
     * @return array<string, mixed>
     */
    public function execute(?User $actor = null): array
    {
        $isEmployeeSelfScoped = $actor instanceof User && $actor->isEmployeeSelfScoped();
        $canViewEmployees = ! $actor instanceof User || Gate::forUser($actor)->allows('employees.view');
        $canViewAssets = ! $actor instanceof User || Gate::forUser($actor)->allows('assets.view');

        if (! $isEmployeeSelfScoped && $canViewEmployees && $canViewAssets) {
            return $this->rememberWithLock();
        }

        $employeeId = $isEmployeeSelfScoped ? $actor->resolveEmployeeId() : null;

        return [
            'employees' => $canViewEmployees
                ? $this->buildEmployeeMetrics($isEmployeeSelfScoped ? $actor->id : null)
                : $this->emptyEmployeeMetrics(),
            'assets' => $canViewAssets && (! $isEmployeeSelfScoped || $employeeId !== null)
                ? $this->buildAssetMetrics($employeeId, $isEmployeeSelfScoped)
                : $this->emptyAssetMetrics(),
            'recentAssets' => $canViewAssets && (! $isEmployeeSelfScoped || $employeeId !== null)
                ? $this->fetchRecentAssets($employeeId, $isEmployeeSelfScoped)
                : [],
        ];
    }

    /**
     * Serve the global dashboard summary with double-checked Cache::lock() protection
     * to prevent cache stampedes on cold misses or immediately after invalidation.
     *
     * @return array<string, mixed>
     */
    private function rememberWithLock(): array
    {
        $cacheKey = InvalidateDashboardCacheOnEmployeeMutation::DASHBOARD_SUMMARY_CACHE_KEY;

        /** @var mixed $cached */
        $cached = Cache::get($cacheKey);
        if (is_array($cached)) {
            /** @var array<string, mixed> $cached */
            return $cached;
        }

        $lock = Cache::lock("{$cacheKey}:lock", self::CACHE_LOCK_SECONDS);

        try {
            /** @var array<string, mixed> $summary */
            $summary = $lock->block(self::CACHE_LOCK_WAIT_SECONDS, function () use ($cacheKey): array {
                /** @var mixed $rechecked */
                $rechecked = Cache::get($cacheKey);
                if (is_array($rechecked)) {
                    /** @var array<string, mixed> $rechecked */
                    return $rechecked;
                }

                $computed = $this->computeSummary();
                Cache::put($cacheKey, $computed, self::CACHE_TTL_SECONDS);

                return $computed;
            });

            return $summary;
        } catch (LockTimeoutException) {
            /** @var mixed $rechecked */
            $rechecked = Cache::get($cacheKey);
            if (is_array($rechecked)) {
                /** @var array<string, mixed> $rechecked */
                return $rechecked;
            }

            // Avoid overwriting the cache if the lock holder is still completing a newer snapshot.
            return $this->computeSummary();
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function computeSummary(): array
    {
        return [
            'employees' => $this->buildEmployeeMetrics(),
            'assets' => $this->buildAssetMetrics(),
            'recentAssets' => $this->fetchRecentAssets(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function emptyEmployeeMetrics(): array
    {
        return [
            'total' => 0,
            'active' => 0,
            'onLeave' => 0,
            'inactive' => 0,
            'departments' => [],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function emptyAssetMetrics(): array
    {
        return [
            'total' => 0,
            'assigned' => 0,
            'available' => 0,
            'maintenance' => 0,
            'retired' => 0,
            'allocationRate' => 0,
            'totalValue' => 0,
            'categories' => array_map(static fn (AssetCategory $category): array => [
                'category' => $category->value,
                'count' => 0,
                'percentage' => 0,
            ], AssetCategory::cases()),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function buildEmployeeMetrics(?int $scopedUserId = null): array
    {
        $statusQuery = Employee::query()
            ->toBase()
            ->whereNull('deleted_at');

        if ($scopedUserId !== null) {
            $statusQuery->where('user_id', $scopedUserId);
        }

        $statusCounts = $statusQuery
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $active = (int) ($statusCounts[EmployeeStatus::Active->value] ?? 0);
        $onLeave = (int) ($statusCounts[EmployeeStatus::OnLeave->value] ?? 0);
        $inactive = (int) ($statusCounts[EmployeeStatus::Inactive->value] ?? 0);
        $total = $active + $onLeave + $inactive;

        $departmentsQuery = Department::query()->toBase();

        if ($scopedUserId !== null) {
            $departmentsQuery->join('employees', function (JoinClause $join) use ($scopedUserId): void {
                $join->on('departments.id', '=', 'employees.department_id')
                    ->whereNull('employees.deleted_at')
                    ->where('employees.user_id', '=', $scopedUserId);
            });
        } else {
            $departmentsQuery->leftJoin('employees', function (JoinClause $join): void {
                $join->on('departments.id', '=', 'employees.department_id')
                    ->whereNull('employees.deleted_at');
            });
        }

        $departments = $departmentsQuery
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
    private function buildAssetMetrics(?int $scopedEmployeeId = null, bool $maskFinancials = false): array
    {
        $statusQuery = Asset::query()
            ->toBase()
            ->whereNull('deleted_at');

        if ($scopedEmployeeId !== null) {
            $statusQuery->where('assigned_to_id', $scopedEmployeeId);
        }

        $statusRows = $statusQuery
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
        if (! $maskFinancials) {
            foreach ($statusRows as $row) {
                /** @var object{total_cost: int|string} $row */
                $totalValue += (int) $row->total_cost;
            }
        }

        $allocationRate = $total > 0 ? min(100, round(($assigned / $total) * 100, 1)) : 0;

        $categoryQuery = Asset::query()
            ->toBase()
            ->whereNull('deleted_at');

        if ($scopedEmployeeId !== null) {
            $categoryQuery->where('assigned_to_id', $scopedEmployeeId);
        }

        $categoryCounts = $categoryQuery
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
    private function fetchRecentAssets(?int $scopedEmployeeId = null, bool $maskFinancials = false): array
    {
        $query = Asset::query()
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(5);

        if ($scopedEmployeeId !== null) {
            $query->where('assigned_to_id', $scopedEmployeeId);
        }

        return $query
            ->get(['id', 'asset_tag', 'name', 'category', 'status', 'purchase_date', 'purchase_cost'])
            ->map(static function (Asset $asset) use ($maskFinancials): array {
                $item = [
                    'id' => (string) $asset->id,
                    'assetTag' => $asset->asset_tag,
                    'name' => $asset->name,
                    'category' => $asset->category->value,
                    'status' => $asset->status->value,
                    'purchaseDate' => $asset->purchase_date->toDateString(),
                ];

                if (! $maskFinancials) {
                    $item['purchaseCost'] = $asset->purchase_cost;
                }

                return $item;
            })
            ->values()
            ->all();
    }
}
