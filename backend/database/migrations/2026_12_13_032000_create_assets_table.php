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
        Schema::create('assets', function (Blueprint $table) {
            $table->id();
            $table->string('asset_tag', 30)->unique();
            $table->string('name', 100);
            $table->string('category', 50)->index();
            $table->string('model', 100);
            $table->string('serial_number', 50)->unique();
            $table->string('status', 30)->default('available')->index();
            $table->date('purchase_date')->index();
            $table->unsignedBigInteger('purchase_cost');
            $table->foreignId('assigned_to_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->date('assigned_at')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('assigned_to_id');
            $table->index(['category', 'status']);
        });

        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE INDEX assets_name_trgm_idx ON assets USING gin (name gin_trgm_ops)');
            DB::statement('CREATE INDEX assets_asset_tag_trgm_idx ON assets USING gin (asset_tag gin_trgm_ops)');
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('DROP INDEX IF EXISTS assets_asset_tag_trgm_idx');
            DB::statement('DROP INDEX IF EXISTS assets_name_trgm_idx');
        }

        Schema::dropIfExists('assets');
    }
};
