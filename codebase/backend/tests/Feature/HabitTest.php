<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\ModuleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class HabitTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ModuleSeeder::class);
    }

    public function test_habit_creation_and_daily_toggle_updates_streak_and_coins(): void
    {
        $user = User::factory()->create(['timezone' => 'Asia/Kolkata']);
        Sanctum::actingAs($user);

        $uuid = (string) Str::uuid();
        $this->postJson('/api/v1/habits', [
            'uuid' => $uuid,
            'name' => 'LeetCode 45 mins',
            'category' => 'Learning',
            'target_frequency' => 'daily',
        ])->assertCreated();

        $today = now('Asia/Kolkata')->toDateString();
        $yesterday = now('Asia/Kolkata')->subDay()->toDateString();

        $this->postJson("/api/v1/habits/{$uuid}/toggle", ['log_date' => $yesterday])
            ->assertOk()
            ->assertJsonPath('checked_in', true);

        $this->postJson("/api/v1/habits/{$uuid}/toggle", ['log_date' => $today])
            ->assertOk()
            ->assertJsonPath('checked_in', true)
            ->assertJsonPath('habit.current_streak', 2);

        $this->assertSame(10, $user->fresh()->coins);
    }
}
