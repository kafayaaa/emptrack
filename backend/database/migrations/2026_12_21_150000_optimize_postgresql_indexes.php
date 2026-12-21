<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $driver = DB::getDriverName();

        if (in_array($driver, ['pgsql', 'sqlite'], true)) {
            DB::statement('CREATE UNIQUE INDEX employees_email_lower_unique ON employees (LOWER(email))');
            DB::statement('CREATE UNIQUE INDEX users_email_lower_unique ON users (LOWER(email))');
            DB::statement(
                "CREATE INDEX approval_steps_role_pool_pending_idx ON approval_steps (required_role, required_position_level, approval_request_id, step_order) WHERE approver_employee_id IS NULL AND status = 'pending'",
            );
            DB::statement(
                'CREATE UNIQUE INDEX asset_assignments_asset_id_active_unique ON asset_assignments (asset_id) WHERE returned_at IS NULL',
            );
        }

        if ($driver === 'pgsql') {
            DB::statement('CREATE INDEX projects_project_code_trgm_idx ON projects USING gin (project_code gin_trgm_ops)');
            DB::statement('CREATE INDEX projects_name_trgm_idx ON projects USING gin (name gin_trgm_ops)');
        }

        Schema::table('assets', function (Blueprint $table): void {
            $table->index(['created_at', 'id']);
        });

        Schema::table('employees', function (Blueprint $table): void {
            $table->index('full_name');
            $table->dropIndex(['department_id']);
        });

        Schema::table('asset_assignments', function (Blueprint $table): void {
            $table->dropIndex(['asset_id']);
        });

        Schema::table('approval_chains', function (Blueprint $table): void {
            $table->dropIndex(['request_type']);
        });

        Schema::table('approval_requests', function (Blueprint $table): void {
            $table->index(['submitted_at', 'id']);
            $table->dropIndex(['request_type']);
            $table->dropIndex(['status']);
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->index('is_active');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $driver = DB::getDriverName();

        Schema::table('users', function (Blueprint $table): void {
            $table->dropIndex(['is_active']);
        });

        Schema::table('approval_requests', function (Blueprint $table): void {
            $table->index('status');
            $table->index('request_type');
            $table->dropIndex(['submitted_at', 'id']);
        });

        Schema::table('approval_chains', function (Blueprint $table): void {
            $table->index('request_type');
        });

        Schema::table('asset_assignments', function (Blueprint $table): void {
            $table->index('asset_id');
        });

        Schema::table('employees', function (Blueprint $table): void {
            $table->index('department_id');
            $table->dropIndex(['full_name']);
        });

        Schema::table('assets', function (Blueprint $table): void {
            $table->dropIndex(['created_at', 'id']);
        });

        if ($driver === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS projects_name_trgm_idx');
            DB::statement('DROP INDEX IF EXISTS projects_project_code_trgm_idx');
        }

        if (in_array($driver, ['pgsql', 'sqlite'], true)) {
            DB::statement('DROP INDEX IF EXISTS asset_assignments_asset_id_active_unique');
            DB::statement('DROP INDEX IF EXISTS approval_steps_role_pool_pending_idx');
            DB::statement('DROP INDEX IF EXISTS users_email_lower_unique');
            DB::statement('DROP INDEX IF EXISTS employees_email_lower_unique');
        }
    }
};
