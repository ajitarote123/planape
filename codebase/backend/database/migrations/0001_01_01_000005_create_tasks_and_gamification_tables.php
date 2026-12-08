<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 500);
            $table->text('notes')->nullable();
            $table->string('priority', 8)->default('p2');
            $table->string('status', 16)->default('todo');
            $table->boolean('is_mit')->default(false);
            $table->date('mit_date')->nullable();
            $table->json('tags')->nullable();
            $table->string('flair_label', 64)->nullable();
            $table->timestamp('due_at')->nullable();
            $table->timestamp('reminder_at')->nullable();
            $table->timestamp('reminder_sent_at')->nullable();
            $table->boolean('is_recurring')->default(false);
            $table->string('recurrence_rule', 32)->nullable();
            $table->integer('sort_order')->default(0);
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('client_updated_at');
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['user_id', 'client_updated_at']);
            $table->index(['reminder_at', 'reminder_sent_at']);
        });

        Schema::create('task_subtasks', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->uuid('task_uuid');
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title', 500);
            $table->boolean('is_done')->default(false);
            $table->integer('sort_order')->default(0);
            $table->timestamp('client_updated_at');
            $table->timestamp('deleted_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'task_uuid']);
        });

        Schema::create('gamification_events', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('event_type', 64);
            $table->uuid('entity_uuid')->nullable();
            $table->integer('coins_awarded')->default(0);
            $table->integer('gems_awarded')->default(0);
            $table->integer('xp_awarded')->default(0);
            $table->timestamp('occurred_at');
            $table->timestamps();

            $table->index(['user_id', 'occurred_at']);
        });

        Schema::create('sync_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('client_batch_id', 128);
            $table->unsignedInteger('processed_count')->default(0);
            $table->timestamp('synced_at');
            $table->timestamps();

            $table->index(['user_id', 'synced_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sync_logs');
        Schema::dropIfExists('gamification_events');
        Schema::dropIfExists('task_subtasks');
        Schema::dropIfExists('tasks');
    }
};
