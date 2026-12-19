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
        Schema::table('positions', function (Blueprint $table): void {
            $table->dropForeign(['department_id']);
            $table->foreign('department_id')->references('id')->on('departments')->restrictOnDelete();
        });

        Schema::table('employees', function (Blueprint $table): void {
            $table->dropForeign(['project_id']);
            $table->foreign('project_id')->references('id')->on('projects')->restrictOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('positions', function (Blueprint $table): void {
            $table->dropForeign(['department_id']);
            $table->foreign('department_id')->references('id')->on('departments')->cascadeOnDelete();
        });

        Schema::table('employees', function (Blueprint $table): void {
            $table->dropForeign(['project_id']);
            $table->foreign('project_id')->references('id')->on('projects')->nullOnDelete();
        });
    }
};
