<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('asset_assignments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('asset_id')->constrained('assets')->cascadeOnDelete();
            $table->foreignId('employee_id')->constrained('employees')->restrictOnDelete();
            $table->foreignId('assigned_by_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('assigned_at')->index();
            $table->timestamp('returned_at')->nullable();
            $table->jsonb('employee_snapshot');
            $table->jsonb('asset_snapshot');
            $table->jsonb('assigned_by_snapshot')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index('asset_id');
            $table->index('employee_id');
            $table->index(['asset_id', 'returned_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('asset_assignments');
    }
};
