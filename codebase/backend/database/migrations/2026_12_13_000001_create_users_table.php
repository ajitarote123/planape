<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('uuid', 36)->unique();
            $table->string('firebase_uid', 128)->nullable()->unique();
            $table->text('anonymous_public_key')->nullable();
            $table->string('auth_source', 32)->default('anonymous');
            $table->string('handle', 64)->unique();
            $table->string('name', 120);
            $table->string('email', 255)->nullable()->unique();
            $table->string('avatar', 512)->nullable();

            $table->unsignedInteger('xp')->default(0);
            $table->unsignedInteger('level')->default(1);
            $table->unsignedInteger('coins')->default(0);
            $table->unsignedTinyInteger('hp')->default(100);
            $table->unsignedTinyInteger('energy')->default(100);
            $table->boolean('is_exhausted')->default(false);
            $table->unsignedTinyInteger('exhausted_recovery_count')->default(0);
            $table->timestamp('boss_shield_until')->nullable();
            $table->unsignedInteger('rep_plus')->default(0);

            $table->unsignedInteger('current_streak')->default(0);
            $table->unsignedInteger('longest_streak')->default(0);
            $table->date('last_active_date')->nullable();
            $table->unsignedTinyInteger('freezes_available')->default(1);
            $table->unsignedInteger('combo_count')->default(0);

            $table->boolean('is_public_profile')->default(false);
            $table->string('power_mode', 24)->default('normal');
            $table->string('timezone', 64)->default('Asia/Kolkata');

            $table->timestamp('email_verified_at')->nullable();
            $table->string('password')->nullable();
            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('user_settings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('color_mode', 16)->default('light');
            $table->string('active_skin', 40)->default('classic-jungle');
            $table->string('active_outfit', 40)->default('starter');
            $table->boolean('sound_enabled')->default(true);
            $table->boolean('haptics_enabled')->default(true);
            $table->boolean('privacy_blur')->default(false);
            $table->string('currency', 8)->default('INR');
            $table->unsignedBigInteger('monthly_spend_limit_paise')->nullable();
            $table->unsignedTinyInteger('money_tier')->default(1);
            $table->boolean('today_power_up')->default(false);
            $table->boolean('power_up_hidden')->default(false);
            $table->boolean('notifications_enabled')->default(true);
            $table->json('unlocked_skins')->nullable();
            $table->json('unlocked_outfits')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('user_settings');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('users');
    }
};
