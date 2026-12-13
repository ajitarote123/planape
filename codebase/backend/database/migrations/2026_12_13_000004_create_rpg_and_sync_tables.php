<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('gamification_events', function (Blueprint $table) {
            $table->id();
            $table->string('uuid', 36)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('event_type', 32);
            $table->string('entity_uuid', 36)->nullable();
            $table->unsignedInteger('coins_awarded')->default(0);
            $table->unsignedInteger('xp_awarded')->default(0);
            $table->unsignedInteger('boss_damage')->default(0);
            $table->timestamp('occurred_at');
            $table->timestamps();

            $table->index(['user_id', 'occurred_at']);
        });

        Schema::create('badges', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 48)->unique();
            $table->string('name', 80);
            $table->string('description', 255);
            $table->string('icon', 32)->nullable();
            $table->string('category', 32)->default('general');
            $table->string('reward_skin', 40)->nullable();
            $table->string('reward_outfit', 40)->nullable();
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

        Schema::create('daily_quests', function (Blueprint $table) {
            $table->id();
            $table->string('uuid', 36)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('quest_date');
            $table->string('quest_type', 32);
            $table->string('title', 120);
            $table->unsignedInteger('target_count');
            $table->unsignedInteger('progress_count')->default(0);
            $table->unsignedInteger('reward_coins');
            $table->unsignedInteger('reward_xp');
            $table->timestamp('claimed_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'quest_date']);
        });

        Schema::create('reward_chests', function (Blueprint $table) {
            $table->id();
            $table->string('uuid', 36)->unique();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('source', 40);
            $table->string('rarity', 24)->default('common');
            $table->unsignedInteger('reward_coins')->default(0);
            $table->unsignedInteger('reward_xp')->default(0);
            $table->string('unlocked_skin', 40)->nullable();
            $table->string('unlocked_outfit', 40)->nullable();
            $table->timestamp('opened_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'opened_at']);
        });

        Schema::create('weekly_bosses', function (Blueprint $table) {
            $table->id();
            $table->string('uuid', 36)->unique();
            $table->string('week_key', 16)->index();
            $table->string('name', 80);
            $table->unsignedInteger('max_hp');
            $table->unsignedInteger('current_hp');
            $table->unsignedInteger('level')->default(1);
            $table->boolean('is_coop')->default(false);
            $table->foreignId('owner_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('defeated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('boss_participants', function (Blueprint $table) {
            $table->id();
            $table->string('boss_uuid', 36)->index();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('damage_dealt')->default(0);
            $table->timestamps();

            $table->unique(['boss_uuid', 'user_id']);
        });

        Schema::create('sync_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->unsignedInteger('items_pushed')->default(0);
            $table->unsignedInteger('items_pulled')->default(0);
            $table->unsignedInteger('events_processed')->default(0);
            $table->timestamp('synced_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sync_logs');
        Schema::dropIfExists('boss_participants');
        Schema::dropIfExists('weekly_bosses');
        Schema::dropIfExists('reward_chests');
        Schema::dropIfExists('daily_quests');
        Schema::dropIfExists('user_badges');
        Schema::dropIfExists('badges');
        Schema::dropIfExists('gamification_events');
    }
};
