<?php

namespace Tests\Feature;

use App\Models\CoinLoan;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class ModulesAndSyncTest extends TestCase
{
    use RefreshDatabase;

    private function createAnonUser(string $suffix = '1'): array
    {
        $res = $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => 'hmac:'.str_repeat("sync-key-{$suffix}-", 3),
            'name' => "User {$suffix}",
        ])->assertCreated();

        return [
            'token' => $res->json('token'),
            'user' => User::where('uuid', $res->json('user.uuid'))->firstOrFail(),
        ];
    }

    public function test_modules_progression_milestone_vs_direct_unlock(): void
    {
        ['token' => $token] = $this->createAnonUser('mods');

        $list = $this->withToken($token)->getJson('/api/v1/modules')->assertOk();
        $this->assertCount(7, $list->json('modules'));

        // Natural milestone unlock grants bonus coins, XP, and drops a Mystery Chest
        $milestoneUnlock = $this->withToken($token)->postJson('/api/v1/modules/unlock', [
            'slug' => 'habits',
            'unlocked_via' => 'milestone',
        ])->assertOk();

        $this->assertSame(['habits'], $milestoneUnlock->json('newly_unlocked'));
        $this->assertGreaterThan(0, $milestoneUnlock->json('bonus_coins'));
        $this->assertGreaterThan(0, $milestoneUnlock->json('bonus_xp'));
        $this->assertNotEmpty($milestoneUnlock->json('new_chests'));

        // Direct unlock forfeits milestone bonus coins/XP/chests
        $directUnlock = $this->withToken($token)->postJson('/api/v1/modules/unlock', [
            'unlock_all' => true,
            'unlocked_via' => 'direct',
        ])->assertOk();

        $this->assertSame(0, $directUnlock->json('bonus_coins'));
        $this->assertSame(0, $directUnlock->json('bonus_xp'));
        $this->assertEmpty($directUnlock->json('new_chests'));
        $this->assertSame('direct', $directUnlock->json('user.power_mode'));
    }

    public function test_e2ee_sync_batch_lww_tombstones_idempotency_daily_cap_and_loan_auto_repay(): void
    {
        ['token' => $borrowerToken, 'user' => $borrower] = $this->createAnonUser('borrower');
        ['user' => $lender] = $this->createAnonUser('lender');

        // Create an active 100-coin loan to test 25% auto-repayment during /sync/batch
        $loan = CoinLoan::create([
            'uuid' => (string) Str::uuid(),
            'borrow_request_uuid' => (string) Str::uuid(),
            'borrower_id' => $borrower->id,
            'lender_id' => $lender->id,
            'principal_coins' => 100,
            'repaid_coins' => 0,
            'status' => 'active',
        ]);

        // Seed a newer server task to verify LWW conflict detection
        $conflictTaskUuid = (string) Str::uuid();
        Task::create([
            'uuid' => $conflictTaskUuid,
            'user_id' => $borrower->id,
            'ciphertext' => 'newer-server-cipher',
            'encryption_iv' => 'server-iv',
            'status' => 'done',
            'created_at' => now()->subMinutes(10),
            'updated_at' => now()->addMinute(),
        ]);

        $newTaskUuid = (string) Str::uuid();
        $habitUuid = (string) Str::uuid();
        $txUuid = (string) Str::uuid();
        $budgetUuid = (string) Str::uuid();
        $jarUuid = (string) Str::uuid();
        $eventUuid = (string) Str::uuid();

        $res = $this->withToken($borrowerToken)->postJson('/api/v1/sync/batch', [
            'last_synced_at' => null,
            'tasks' => [
                [
                    'uuid' => $newTaskUuid,
                    'ciphertext' => 'encrypted-task-payload',
                    'encryption_iv' => 'iv-task-1',
                    'status' => 'done',
                    'completed_at' => now()->toIso8601String(),
                    'updated_at' => now()->toIso8601String(),
                ],
                [
                    'uuid' => $conflictTaskUuid,
                    'ciphertext' => 'stale-client-cipher',
                    'encryption_iv' => 'iv-stale',
                    'status' => 'todo',
                    'updated_at' => now()->subHour()->toIso8601String(),
                ],
            ],
            'habits' => [
                [
                    'uuid' => $habitUuid,
                    'ciphertext' => 'encrypted-habit-payload',
                    'encryption_iv' => 'iv-habit-1',
                    'current_streak' => 1,
                    'longest_streak' => 1,
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
            'habit_logs' => [
                [
                    'uuid' => (string) Str::uuid(),
                    'habit_uuid' => $habitUuid,
                    'log_date' => now()->toDateString(),
                    'status' => 'done',
                ],
            ],
            'transactions' => [
                [
                    'uuid' => $txUuid,
                    'ciphertext' => 'encrypted-tx-paise',
                    'encryption_iv' => 'iv-tx-1',
                    'type' => 'expense',
                    'transacted_at' => now()->toIso8601String(),
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
            'budgets' => [
                [
                    'uuid' => $budgetUuid,
                    'ciphertext' => 'encrypted-budget',
                    'encryption_iv' => 'iv-budget-1',
                    'month_year' => now()->format('Y-m'),
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
            'savings_jars' => [
                [
                    'uuid' => $jarUuid,
                    'ciphertext' => 'encrypted-jar',
                    'encryption_iv' => 'iv-jar-1',
                    'updated_at' => now()->toIso8601String(),
                ],
            ],
            'gamification_events' => [
                [
                    'uuid' => $eventUuid,
                    'event_type' => 'habit_done', // 15 base coins -> floor(15*0.25)=3 auto-repaid
                    'entity_uuid' => $habitUuid,
                    'occurred_at' => now()->toIso8601String(),
                ],
            ],
        ])->assertOk();

        $this->assertCount(1, $res->json('conflicts'));
        $this->assertSame($conflictTaskUuid, $res->json('conflicts.0.uuid'));
        $this->assertSame(1, $res->json('sync_summary.events_processed'));
        $this->assertSame(15, $res->json('sync_summary.coins_awarded'));
        $this->assertSame(3, $res->json('sync_summary.coins_auto_repaid'));
        $this->assertSame(12, $res->json('user.coins'));
        $this->assertSame(3, $loan->fresh()->repaid_coins);
        $this->assertSame(3, $lender->fresh()->coins);

        // Replay of same gamification event UUID must be ignored idempotently
        $replay = $this->withToken($borrowerToken)->postJson('/api/v1/sync/batch', [
            'last_synced_at' => $res->json('server_time'),
            'gamification_events' => [
                [
                    'uuid' => $eventUuid,
                    'event_type' => 'habit_done',
                    'entity_uuid' => $habitUuid,
                ],
            ],
        ])->assertOk();

        $this->assertSame(0, $replay->json('sync_summary.events_processed'));
        $this->assertSame(12, $replay->json('user.coins'));

        // Daily coin cap (300 coins/day) must cap excess farming
        $bulkEvents = [];
        for ($i = 0; $i < 30; $i++) {
            $bulkEvents[] = [
                'uuid' => (string) Str::uuid(),
                'event_type' => 'habit_done',
                'occurred_at' => now()->toIso8601String(),
            ];
        }

        $cappedRes = $this->withToken($borrowerToken)->postJson('/api/v1/sync/batch', [
            'last_synced_at' => $replay->json('server_time'),
            'gamification_events' => $bulkEvents,
        ])->assertOk();

        $this->assertSame(300, $cappedRes->json('rpg.daily_coins_earned'));
    }

    public function test_sync_edge_cases_reminder_reset_timezone_restore_duplicates_and_streak_order(): void
    {
        ['token' => $token, 'user' => $user] = $this->createAnonUser('edge');

        $taskUuid = (string) Str::uuid();
        $habitUuid = (string) Str::uuid();
        $logUuid = (string) Str::uuid();
        $initialReminder = '2026-12-13T18:00:00+05:30'; // 12:30:00Z

        // Push task with reminder, mark reminder_sent_at on server, then update reminder_at
        $this->withToken($token)->postJson('/api/v1/sync/batch', [
            'tasks' => [
                [
                    'uuid' => $taskUuid,
                    'ciphertext' => 'cipher-r1',
                    'encryption_iv' => 'iv-r1',
                    'status' => 'todo',
                    'reminder_at' => $initialReminder,
                    'updated_at' => '2026-12-13T10:00:00+05:30',
                ],
                // Duplicate UUID in same batch must not crash and LWW applies
                [
                    'uuid' => $taskUuid,
                    'ciphertext' => 'cipher-r2',
                    'encryption_iv' => 'iv-r2',
                    'status' => 'todo',
                    'reminder_at' => $initialReminder,
                    'updated_at' => '2026-12-13T10:05:00+05:30',
                ],
            ],
            'habits' => [
                [
                    'uuid' => $habitUuid,
                    'ciphertext' => 'cipher-h1',
                    'encryption_iv' => 'iv-h1',
                    'updated_at' => '2026-12-13T10:00:00Z',
                ],
            ],
            'habit_logs' => [
                [
                    'uuid' => $logUuid,
                    'habit_uuid' => $habitUuid,
                    'log_date' => '2026-12-13',
                    'status' => 'done',
                ],
                [
                    'uuid' => $logUuid,
                    'habit_uuid' => $habitUuid,
                    'log_date' => '2026-12-13',
                    'status' => 'rest',
                ],
            ],
        ])->assertOk();

        $task = Task::where('uuid', $taskUuid)->firstOrFail();
        $this->assertSame('cipher-r2', $task->ciphertext);
        $this->assertSame('2026-12-13T12:30:00+00:00', $task->reminder_at?->toIso8601String());

        $task->reminder_sent_at = now();
        $task->save();

        // Updating reminder_at must clear reminder_sent_at; also test soft-delete tombstone & restore
        $this->withToken($token)->postJson('/api/v1/sync/batch', [
            'tasks' => [
                [
                    'uuid' => $taskUuid,
                    'ciphertext' => 'cipher-r3',
                    'encryption_iv' => 'iv-r3',
                    'status' => 'todo',
                    'reminder_at' => '2026-12-13T19:00:00+05:30',
                    'deleted_at' => '2026-12-13T11:00:00Z',
                    'updated_at' => '2026-12-13T11:00:00Z',
                ],
            ],
        ])->assertOk();

        $task->refresh();
        $this->assertNull($task->reminder_sent_at);
        $this->assertNotNull($task->deleted_at);

        // Restore tombstoned task
        $this->withToken($token)->postJson('/api/v1/sync/batch', [
            'tasks' => [
                [
                    'uuid' => $taskUuid,
                    'ciphertext' => 'cipher-r4',
                    'encryption_iv' => 'iv-r4',
                    'status' => 'todo',
                    'reminder_at' => '2026-12-13T19:00:00+05:30',
                    'deleted_at' => null,
                    'updated_at' => '2026-12-13T11:05:00Z',
                ],
            ],
        ])->assertOk();
        $this->assertNull($task->fresh()->deleted_at);

        // Out-of-order older offline event must NOT rewind streak or last_active_date
        $todayEvent = ['uuid' => (string) Str::uuid(), 'event_type' => 'task_complete', 'occurred_at' => now()->toIso8601String()];
        $this->withToken($token)->postJson('/api/v1/sync/batch', [
            'gamification_events' => [$todayEvent],
        ])->assertOk();

        $user->refresh();
        $user->current_streak = 4;
        $user->longest_streak = 4;
        $user->save();
        $expectedLastActive = $user->last_active_date?->format('Y-m-d');

        $oldEvent = ['uuid' => (string) Str::uuid(), 'event_type' => 'task_complete', 'occurred_at' => now()->subDays(5)->toIso8601String()];
        $this->withToken($token)->postJson('/api/v1/sync/batch', [
            'gamification_events' => [$oldEvent],
        ])->assertOk();

        $user->refresh();
        $this->assertSame(4, $user->current_streak);
        $this->assertSame($expectedLastActive, $user->last_active_date?->format('Y-m-d'));

        // 10 habit_done events unlock zen-robe outfit
        $habitEvents = [];
        for ($i = 0; $i < 10; $i++) {
            $habitEvents[] = [
                'uuid' => (string) Str::uuid(),
                'event_type' => 'habit_done',
                'occurred_at' => now()->toIso8601String(),
            ];
        }
        $zenRes = $this->withToken($token)->postJson('/api/v1/sync/batch', [
            'gamification_events' => $habitEvents,
        ])->assertOk();
        $this->assertContains('zen-robe', $zenRes->json('settings.unlocked_outfits'));

        // Invalid settings currency in sync batch must be rejected cleanly with 422
        $this->withToken($token)->postJson('/api/v1/sync/batch', [
            'settings' => ['currency' => 'BTC'],
        ])->assertStatus(422);
    }
}
