<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('follows', function (Blueprint $table) {
            $table->id();
            $table->foreignId('follower_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('following_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['follower_id', 'following_id']);
        });

        Schema::create('borrow_requests', function (Blueprint $table) {
            $table->id();
            $table->string('uuid', 36)->unique();
            $table->foreignId('borrower_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('amount_coins');
            $table->unsignedInteger('funded_coins')->default(0);
            $table->string('reason', 160);
            $table->string('status', 24)->default('open');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->index(['status', 'created_at']);
            $table->index(['borrower_id', 'status']);
        });

        Schema::create('coin_loans', function (Blueprint $table) {
            $table->id();
            $table->string('uuid', 36)->unique();
            $table->string('borrow_request_uuid', 36)->index();
            $table->foreignId('borrower_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('lender_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('principal_coins');
            $table->unsignedInteger('repaid_coins')->default(0);
            $table->string('status', 24)->default('active');
            $table->timestamp('created_at')->nullable();
            $table->timestamp('repaid_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->index(['borrower_id', 'status']);
            $table->index(['lender_id', 'status']);
        });

        Schema::create('coin_donations', function (Blueprint $table) {
            $table->id();
            $table->string('uuid', 36)->unique();
            $table->foreignId('donor_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('recipient_id')->constrained('users')->cascadeOnDelete();
            $table->unsignedInteger('amount_coins');
            $table->unsignedInteger('rep_awarded')->default(0);
            $table->string('note', 160)->nullable();
            $table->timestamp('created_at')->nullable();
            $table->timestamp('updated_at')->nullable();

            $table->index(['donor_id', 'recipient_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('coin_donations');
        Schema::dropIfExists('coin_loans');
        Schema::dropIfExists('borrow_requests');
        Schema::dropIfExists('follows');
    }
};
