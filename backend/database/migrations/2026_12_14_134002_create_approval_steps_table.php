<?php

use App\Enums\ApprovalStepStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('approval_steps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('approval_request_id')->constrained('approval_requests')->cascadeOnDelete();
            $table->unsignedSmallInteger('step_order');
            $table->foreignId('approver_employee_id')->nullable()->constrained('employees')->nullOnDelete();
            $table->string('required_role', 50)->nullable();
            $table->unsignedSmallInteger('required_position_level')->nullable();
            $table->string('status', 30)->default(ApprovalStepStatus::Pending->value);
            $table->text('comments')->nullable();
            $table->timestamp('acted_at')->nullable();
            $table->jsonb('approver_snapshot')->nullable();
            $table->timestamps();

            $table->unique(['approval_request_id', 'step_order']);
            $table->index(['approver_employee_id', 'status']);
            $table->index(['approval_request_id', 'status']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('approval_steps');
    }
};
