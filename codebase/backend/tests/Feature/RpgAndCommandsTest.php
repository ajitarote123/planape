<?php

namespace Tests\Feature;

use App\Jobs\SendFcmNotificationJob;
use App\Models\FcmToken;
use App\Models\Habit;
use App\Models\RewardChest;
use App\Models\Task;
use App\Models\User;
use App\Models\WeeklyBoss;
use App\Services\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Str;
use Mockery;
use Tests\TestCase;

class RpgAndCommandsTest extends TestCase
{
    use RefreshDatabase;

    private function createAnonUser(string $suffix = '1'): array
    {
        $res = $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => 'hmac:'.str_repeat("rpg-key-{$suffix}-", 3),
            'name' => "RpgUser {$suffix}",
        ])->assertCreated();

        return [
            'token' => $res->json('token'),
            'user' => User::where('uuid', $res->json('user.uuid'))->firstOrFail(),
        ];
    }

    public function test_rpg_items_quest_claim_chest_open_boss_defeat_and_coop_raid(): void
    {
        ['token' => $token1, 'user' => $user1] = $this->createAnonUser('hero1');
        ['token' => $token2, 'user' => $user2] = $this->createAnonUser('hero2');

        $user1->coins = 300;
        $user1->hp = 40;
        $user1->is_exhausted = false;
        $user1->save();

        // Fetch initial RPG snapshot (auto-generates 3 daily quests + weekly solo boss)
        $rpgRes = $this->withToken($token1)->getJson('/api/v1/rpg')->assertOk();
        $this->assertCount(3, $rpgRes->json('daily_quests'));
        $this->assertNotNull($rpgRes->json('active_boss.uuid'));

        // Use Healing Potion (+35 HP, costs 25 coins)
        $potionRes = $this->withToken($token1)->postJson('/api/v1/rpg/use-item', [
            'item' => 'potion',
        ])->assertOk();
        $this->assertSame(75, $potionRes->json('rpg.hp'));
        $this->assertSame(275, $potionRes->json('rpg.coins'));

        // Use Streak Freeze (+1 freeze, costs 30 coins)
        $freezeRes = $this->withToken($token1)->postJson('/api/v1/rpg/use-item', [
            'item' => 'freeze',
        ])->assertOk();
        $this->assertSame(2, $freezeRes->json('rpg.freezes_available'));

        // Use Daily Quest Reroll (costs 15 coins)
        $questUuid = $rpgRes->json('daily_quests.0.uuid');
        $rerollRes = $this->withToken($token1)->postJson('/api/v1/rpg/use-item', [
            'item' => 'quest_reroll',
            'quest_uuid' => $questUuid,
        ])->assertOk();
        $this->assertCount(3, $rerollRes->json('daily_quests'));

        // Use Boss Shield (costs 35 coins)
        $this->withToken($token1)->postJson('/api/v1/rpg/use-item', [
            'item' => 'boss_shield',
        ])->assertOk()->assertJsonPath('rpg.boss_shield_until', fn ($val) => $val !== null);

        // Use Boss Strike (costs 40 coins)
        $shieldRes = $this->withToken($token1)->postJson('/api/v1/rpg/use-item', [
            'item' => 'boss_strike',
        ])->assertOk();
        $this->assertLessThan(100, $shieldRes->json('active_boss.current_hp'));

        // Defeat solo boss via boss_strike (set remaining HP low)
        $boss = WeeklyBoss::where('uuid', $rpgRes->json('active_boss.uuid'))->firstOrFail();
        $boss->current_hp = 20;
        $boss->save();

        $killBossRes = $this->withToken($token1)->postJson('/api/v1/rpg/use-item', [
            'item' => 'boss_strike',
        ])->assertOk();
        $this->assertSame(0, $killBossRes->json('active_boss.current_hp'));
        $this->assertNotNull($killBossRes->json('active_boss.defeated_at'));
        $this->assertNotEmpty($killBossRes->json('new_chests'));

        // Open dropped chest and verify cosmetics unlocked
        $chestUuid = $killBossRes->json('new_chests.0.uuid');
        $openRes = $this->withToken($token1)->postJson("/api/v1/rpg/chests/{$chestUuid}/open")
            ->assertOk()
            ->assertJsonPath('unlocked_skin', 'midnight-arcade')
            ->assertJsonPath('unlocked_outfit', 'crown');

        $this->assertNotNull($openRes->json('chest.opened_at'));

        // Complete a Daily Quest via /sync/batch and claim it
        $this->withToken($token1)->postJson('/api/v1/sync/batch', [
            'gamification_events' => [
                ['uuid' => (string) Str::uuid(), 'event_type' => 'task_complete'],
                ['uuid' => (string) Str::uuid(), 'event_type' => 'task_complete'],
                ['uuid' => (string) Str::uuid(), 'event_type' => 'task_complete'],
                ['uuid' => (string) Str::uuid(), 'event_type' => 'habit_done'],
            ],
        ])->assertOk();

        $freshRpg = $this->withToken($token1)->getJson('/api/v1/rpg')->assertOk();
        $completedQuest = collect($freshRpg->json('daily_quests'))
            ->first(fn ($q) => $q['progress_count'] >= $q['target_count']);
        $this->assertNotNull($completedQuest);

        $this->withToken($token1)->postJson("/api/v1/rpg/quests/{$completedQuest['uuid']}/claim")
            ->assertOk()
            ->assertJsonPath('quest.claimed_at', fn ($val) => $val !== null);

        // Co-Op Boss join: non-mutual blocked, mutual succeeds
        $coop1 = $this->withToken($token1)->postJson('/api/v1/rpg/boss/coop-join')
            ->assertOk();
        $coopBossUuid = $coop1->json('active_boss.uuid');
        $this->assertTrue($coop1->json('active_boss.is_coop'));

        $this->withToken($token2)->postJson('/api/v1/rpg/boss/coop-join', [
            'friend_handle' => $user1->handle,
        ])->assertStatus(422);

        $this->withToken($token1)->postJson("/api/v1/community/follow/{$user2->handle}")->assertOk();
        $this->withToken($token2)->postJson("/api/v1/community/follow/{$user1->handle}")->assertOk();

        $coop2 = $this->withToken($token2)->postJson('/api/v1/rpg/boss/coop-join', [
            'boss_uuid' => $coopBossUuid,
        ])->assertOk();

        $this->assertCount(2, $coop2->json('boss_participants'));

        // User3 on a Solo boss can switch to Co-Op even when sending their own solo boss_uuid (or both boss_uuid + friend_handle)
        ['token' => $token3, 'user' => $user3] = $this->createAnonUser('hero3');
        $solo3 = $this->withToken($token3)->getJson('/api/v1/rpg')->assertOk();
        $solo3Uuid = $solo3->json('active_boss.uuid');
        $this->assertFalse($solo3->json('active_boss.is_coop'));

        // Passing another user's solo boss_uuid without friend_handle remains 404
        $this->withToken($token2)->postJson('/api/v1/rpg/boss/coop-join', [
            'boss_uuid' => $solo3Uuid,
        ])->assertNotFound();

        // Passing own solo boss_uuid + mutual friend_handle prioritizes friend_handle and joins friend's Co-Op boss
        $this->withToken($token1)->postJson("/api/v1/community/follow/{$user3->handle}")->assertOk();
        $this->withToken($token3)->postJson("/api/v1/community/follow/{$user1->handle}")->assertOk();

        $joinFriend = $this->withToken($token3)->postJson('/api/v1/rpg/boss/coop-join', [
            'boss_uuid' => $solo3Uuid,
            'friend_handle' => $user1->handle,
        ])->assertOk();
        $this->assertSame($coopBossUuid, $joinFriend->json('active_boss.uuid'));
        $this->assertCount(3, $joinFriend->json('boss_participants'));

        // Passing own solo boss_uuid alone transitions cleanly to a new Co-Op boss
        ['token' => $token4] = $this->createAnonUser('hero4');
        $solo4 = $this->withToken($token4)->getJson('/api/v1/rpg')->assertOk();
        $solo4Res = $this->withToken($token4)->postJson('/api/v1/rpg/boss/coop-join', [
            'boss_uuid' => $solo4->json('active_boss.uuid'),
        ])->assertOk();
        $this->assertTrue($solo4Res->json('active_boss.is_coop'));
    }

    public function test_nightly_rollover_exhausted_recovery_and_console_notifications(): void
    {
        ['token' => $token, 'user' => $user] = $this->createAnonUser('rollover');

        $this->withToken($token)->postJson('/api/v1/modules/unlock', [
            'slug' => 'habits',
            'unlocked_via' => 'milestone',
        ])->assertOk();

        $user->refresh();
        $user->hp = 15;
        $user->level = 4;
        $user->current_streak = 5;
        $user->last_active_date = now()->subDay()->toDateString();
        $user->save();

        // Yesterday logical date had 1 missed due task (10 dmg) + 1 unskipped habit (8 dmg) = 18 dmg -> 0 HP Exhausted
        $yesterday = now()->setTimezone('Asia/Kolkata')->subHours(2)->subDay()->toDateString();
        $dayStart = Carbon::parse($yesterday, 'Asia/Kolkata')->addHours(4)->utc();

        Task::create([
            'uuid' => (string) Str::uuid(),
            'user_id' => $user->id,
            'ciphertext' => 'due-task',
            'encryption_iv' => 'iv-1',
            'status' => 'todo',
            'due_at' => $dayStart,
            'reminder_at' => now()->subMinutes(5),
            'created_at' => $dayStart,
            'updated_at' => $dayStart,
        ]);

        Habit::create([
            'uuid' => (string) Str::uuid(),
            'user_id' => $user->id,
            'ciphertext' => 'missed-habit',
            'encryption_iv' => 'iv-h',
            'created_at' => $dayStart,
            'updated_at' => $dayStart,
        ]);

        FcmToken::create([
            'user_id' => $user->id,
            'token' => 'test-fcm-token-abc123456',
            'token_hash' => hash('sha256', 'test-fcm-token-abc123456'),
            'platform' => 'web',
        ]);

        Queue::fake();

        $this->artisan('planape:nightly-rpg-rollover', ['--date' => $yesterday, '--force' => true])
            ->assertSuccessful();

        $user->refresh();
        $this->assertSame(0, $user->hp);
        $this->assertTrue($user->is_exhausted);
        // Never drop level or unlocked modules!
        $this->assertSame(4, $user->level);
        $this->assertTrue($user->hasModuleUnlocked('habits'));

        Queue::assertPushed(SendFcmNotificationJob::class);

        // Recover from Exhausted by completing 2 real tasks
        $this->withToken($token)->postJson('/api/v1/sync/batch', [
            'gamification_events' => [
                ['uuid' => (string) Str::uuid(), 'event_type' => 'task_complete'],
                ['uuid' => (string) Str::uuid(), 'event_type' => 'task_complete'],
            ],
        ])->assertOk();

        $user->refresh();
        $this->assertFalse($user->is_exhausted);
        $this->assertSame(25, $user->hp);

        // Verify DispatchDueReminders & SendStreakRiskAlerts
        $this->artisan('planape:dispatch-reminders')->assertSuccessful();
        $this->artisan('planape:streak-risk-alerts', ['--force' => true])->assertSuccessful();

        $notifMock = Mockery::mock(NotificationService::class);
        $notifMock->shouldReceive('sendToUser')->once()->andReturn(1);
        $job = new SendFcmNotificationJob($user->id, 'Test', 'Body', ['type' => 'test']);
        $job->handle($notifMock);

        // Boss shield protects from rollover damage
        $user->hp = 50;
        $user->boss_shield_until = now()->addHours(12);
        $user->save();

        $this->artisan('planape:nightly-rpg-rollover', ['--date' => $yesterday, '--force' => true])
            ->assertSuccessful();
        $this->assertSame(50, $user->fresh()->hp);

        // Open chest untouched assertion to keep RewardChest imported cleanly
        $this->assertGreaterThanOrEqual(0, RewardChest::count());
    }

    public function test_rpg_item_guards_and_notification_missing_credentials_fallback(): void
    {
        ['token' => $token, 'user' => $user] = $this->createAnonUser('guards');
        $user->coins = 300;
        $user->hp = 100;
        $user->is_exhausted = false;
        $user->save();

        // Cannot waste Healing Potion when already at full HP
        $this->withToken($token)->postJson('/api/v1/rpg/use-item', ['item' => 'potion'])
            ->assertStatus(422);

        // Defeat Weekly Boss, then verify Boss Strike cannot waste coins on already-defeated Boss
        $rpg = $this->withToken($token)->getJson('/api/v1/rpg')->assertOk();
        $boss = WeeklyBoss::where('uuid', $rpg->json('active_boss.uuid'))->firstOrFail();
        $boss->current_hp = 0;
        $boss->defeated_at = now();
        $boss->save();

        $this->withToken($token)->postJson('/api/v1/rpg/use-item', ['item' => 'boss_strike'])
            ->assertStatus(422);
        $this->assertSame(300, $user->fresh()->coins);

        // NotificationService skips cleanly when Firebase credentials file does not exist and preserves FCM tokens
        FcmToken::create([
            'user_id' => $user->id,
            'token' => 'keep-this-token-safe-123456',
            'token_hash' => hash('sha256', 'keep-this-token-safe-123456'),
            'platform' => 'web',
        ]);

        config(['firebase.projects.app.credentials' => '/nonexistent/path/firebase-adminsdk.json']);
        $sent = app(NotificationService::class)->sendToUser($user->fresh('settings'), 'Title', 'Body');
        $this->assertSame(0, $sent);
        $this->assertSame(1, FcmToken::where('user_id', $user->id)->count());
    }
}
