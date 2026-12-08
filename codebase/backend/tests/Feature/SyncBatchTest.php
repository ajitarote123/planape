<?php

namespace Tests\Feature;

use App\Models\Streak;
use App\Models\User;
use App\Services\StreakService;
use Database\Seeders\ModuleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SyncBatchTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ModuleSeeder::class);
    }

    public function test_guest_offline_uuid_batch_syncs_idempotently_with_daily_coin_cap(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $taskUuid = (string) Str::uuid();
        $eventUuid = (string) Str::uuid();

        $payload = [
            'client_batch_id' => 'batch-1',
            'modules' => ['finance'],
            'tasks' => [
                [
                    'uuid' => $taskUuid,
                    'title' => 'Offline Guest Task',
                    'priority' => 'p1',
                    'status' => 'done',
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
            'gamification_events' => [
                [
                    'uuid' => $eventUuid,
                    'event_type' => 'task_done_p1',
                    'entity_uuid' => $taskUuid,
                    'occurred_at' => now()->toIso8601String(),
                ],
            ],
        ];

        $this->postJson('/api/v1/sync/batch', $payload)
            ->assertOk()
            ->assertJsonPath('user.coins', 15);

        // Retry same batch -> idempotent, must NOT double-award coins
        $this->postJson('/api/v1/sync/batch', $payload)
            ->assertOk()
            ->assertJsonPath('user.coins', 15);

        $this->assertContains('finance', $user->modules()->pluck('slug')->all());
    }

    public function test_streak_freeze_auto_applies_for_one_missed_day(): void
    {
        $user = User::factory()->create(['timezone' => 'Asia/Kolkata']);
        Streak::create([
            'user_id' => $user->id,
            'current_streak' => 5,
            'longest_streak' => 5,
            'last_active_date' => now('Asia/Kolkata')->subDays(2)->toDateString(),
            'freezes_available' => 1,
            'freezes_used_total' => 0,
        ]);

        $streak = app(StreakService::class)->recordActivity($user, now('Asia/Kolkata'));

        $this->assertSame(6, $streak->current_streak);
        $this->assertSame(0, $streak->freezes_available);
        $this->assertSame(1, $streak->freezes_used_total);
    }

    public function test_sync_batch_reconciles_habits_transactions_and_budgets(): void
    {
        $user = User::factory()->create();
        Sanctum::actingAs($user);

        $habitUuid = (string) Str::uuid();
        $logUuid = (string) Str::uuid();
        $txUuid = (string) Str::uuid();
        $budgetUuid = (string) Str::uuid();

        $this->postJson('/api/v1/sync/batch', [
            'habits' => [
                [
                    'uuid' => $habitUuid,
                    'name' => 'Morning Walk',
                    'category' => 'Health',
                    'target_frequency' => 'daily',
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
            'habit_logs' => [
                [
                    'uuid' => $logUuid,
                    'habit_uuid' => $habitUuid,
                    'log_date' => now()->toDateString(),
                    'completed_at' => now()->toIso8601String(),
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
            'transactions' => [
                [
                    'uuid' => $txUuid,
                    'type' => 'expense',
                    'amount_paise' => 45000,
                    'category' => 'Food & Delivery',
                    'payment_method' => 'upi',
                    'transacted_at' => now()->toIso8601String(),
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
            'budgets' => [
                [
                    'uuid' => $budgetUuid,
                    'category' => 'Food & Delivery',
                    'amount_paise' => 500000,
                    'month_year' => now()->format('Y-m'),
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
        ])->assertOk()
            ->assertJsonCount(1, 'habits')
            ->assertJsonCount(1, 'habit_logs')
            ->assertJsonCount(1, 'transactions')
            ->assertJsonCount(1, 'budgets');
    }
}
