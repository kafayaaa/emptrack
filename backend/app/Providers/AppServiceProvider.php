<?php

namespace App\Providers;

use App\Enums\RoleName;
use App\Models\ApprovalChain;
use App\Models\ApprovalRequest;
use App\Models\Asset;
use App\Models\Department;
use App\Models\Employee;
use App\Models\Position;
use App\Models\Project;
use App\Models\User;
use App\Policies\ApprovalChainPolicy;
use App\Policies\ApprovalRequestPolicy;
use App\Policies\AssetPolicy;
use App\Policies\DepartmentPolicy;
use App\Policies\EmployeePolicy;
use App\Policies\PositionPolicy;
use App\Policies\ProjectPolicy;
use App\Policies\UserPolicy;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Events\ConnectionEstablished;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureExecutionGuard();
        $this->configureDatabaseTimeout();
        $this->configureRateLimiting();
        $this->configureAuthorization();
    }

    private function configureAuthorization(): void
    {
        Gate::policy(User::class, UserPolicy::class);
        Gate::policy(Department::class, DepartmentPolicy::class);
        Gate::policy(Position::class, PositionPolicy::class);
        Gate::policy(Project::class, ProjectPolicy::class);
        Gate::policy(Employee::class, EmployeePolicy::class);
        Gate::policy(Asset::class, AssetPolicy::class);
        Gate::policy(ApprovalChain::class, ApprovalChainPolicy::class);
        Gate::policy(ApprovalRequest::class, ApprovalRequestPolicy::class);

        Gate::before(function ($user, string $ability): ?bool {
            if ($user instanceof User && ! $user->is_active) {
                return false;
            }

            if ($user instanceof User && $user->hasRole(RoleName::SuperAdmin->value)) {
                return true;
            }

            return null;
        });
    }

    private function configureExecutionGuard(): void
    {
        if (! $this->app->runningInConsole()) {
            set_time_limit(15);
        }
    }

    private function configureDatabaseTimeout(): void
    {
        if ($this->app->runningInConsole()) {
            return;
        }

        Event::listen(ConnectionEstablished::class, function (ConnectionEstablished $event): void {
            if ($event->connection->getDriverName() === 'pgsql') {
                $event->connection->statement('SET statement_timeout = 5000');
            }
        });
    }

    private function configureRateLimiting(): void
    {
        RateLimiter::for('api', function (Request $request): Limit {
            return Limit::perMinute(60)->by($request->user()?->id ?: $request->ip());
        });

        RateLimiter::for('login', function (Request $request): array {
            $email = mb_strtolower(trim((string) $request->input('email', '')));
            $ip = (string) ($request->ip() ?? 'unknown');

            return [
                Limit::perMinute(5)->by("login:{$ip}:{$email}"),
                Limit::perMinute(30)->by("login-ip:{$ip}"),
            ];
        });

        RateLimiter::for('change-password', function (Request $request): Limit {
            return Limit::perMinute(10)->by("change-password:".($request->user()?->id ?: $request->ip()));
        });
    }
}
