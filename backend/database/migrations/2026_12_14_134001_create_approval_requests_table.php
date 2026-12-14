<?php

use App\Enums\ApprovalRequestStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration {
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('approval_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('requester_employee_id')->constrained('employees')->restrictOnDelete();
            $table->string('request_type', 50);
            $table->unsignedBigInteger('target_id')->nullable();
            $table->string('status', 30)->default(ApprovalRequestStatus::Pending->value);
            $table->unsignedSmallInteger('current_step_order')->default(1);
            $table->jsonb('payload_snapshot');
            $table->timestamp('submitted_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamps();

            $table->index('requester_employee_id');
            $table->index('request_type');
            $table->index('status');
            $table->index(['request_type', 'status']);
            $table->index(['status', 'current_step_order']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('approval_requests');
    }
};
