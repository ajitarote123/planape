<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('habits', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name', 200);
            $table->string('category', 64)->default('Health');
            $table->string('target_frequency', 32)->default('daily');
            $table->unsignedInteger('current_streak')->default(0);
            $table->unsignedInteger('longest_streak')->default(0);
            $table->timestamp('client_updated_at');
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'deleted_at']);
        });

        Schema::create('habit_logs', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('habit_uuid');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('log_date');
            $table->timestamp('completed_at');
            $table->timestamp('client_updated_at');
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->unique(['habit_uuid', 'log_date']);
            $table->index(['user_id', 'log_date']);
        });

        Schema::create('transactions', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 16); // income | expense
            $table->bigInteger('amount_paise');
            $table->string('category', 100);
            $table->string('payment_method', 16)->nullable(); // upi | bank | card | cash
            $table->string('note', 500)->nullable();
            $table->boolean('is_recurring')->default(false);
            $table->string('recurrence_rule', 32)->nullable();
            $table->timestamp('transacted_at');
            $table->timestamp('client_updated_at');
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'transacted_at']);
            $table->index(['user_id', 'type', 'category']);
        });

        Schema::create('budgets', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('category', 100);
            $table->bigInteger('amount_paise');
            $table->string('month_year', 7); // YYYY-MM
            $table->timestamp('alert_80_sent_at')->nullable();
            $table->timestamp('client_updated_at');
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'category', 'month_year']);
        });

        Schema::create('badges', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 64)->unique();
            $table->string('name', 120);
            $table->string('description', 255);
            $table->string('icon', 32);
            $table->timestamps();
        });

        Schema::create('user_badges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('badge_id')->constrained()->cascadeOnDelete();
            $table->timestamp('earned_at');
            $table->timestamps();

            $table->unique(['user_id', 'badge_id']);
        });

        Schema::create('purchased_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('item_type', 32); // skin | label | freeze
            $table->string('item_slug', 64);
            $table->string('currency', 16); // coins | gems
            $table->unsignedInteger('cost');
            $table->timestamp('purchased_at');
            $table->timestamps();

            $table->index(['user_id', 'item_type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('purchased_items');
        Schema::dropIfExists('user_badges');
        Schema::dropIfExists('badges');
        Schema::dropIfExists('budgets');
        Schema::dropIfExists('transactions');
        Schema::dropIfExists('habit_logs');
        Schema::dropIfExists('habits');
    }
};
