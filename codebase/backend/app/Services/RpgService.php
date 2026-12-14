<?php

namespace App\Services;

use App\Models\BossParticipant;
use App\Models\CoinLoan;
use App\Models\DailyQuest;
use App\Models\Follow;
use App\Models\GamificationEvent;
use App\Models\RewardChest;
use App\Models\User;
use App\Models\WeeklyBoss;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

class RpgService
{
    public function __construct(
        private readonly StreakService $streaks,
        private readonly BadgeEvaluatorService $badges,
    ) {}

    public function xpThresholdForLevel(int $level): int
    {
        if ($level <= 1) {
            return 0;
        }

        $thresholds = config('planape.rpg.level_xp_thresholds', []);
        if (isset($thresholds[$level])) {
            return (int) $thresholds[$level];
        }

        $maxDefined = empty($thresholds) ? 1 : max(array_keys($thresholds));
        $xp = (int) ($thresholds[$maxDefined] ?? 0);
        for ($l = $maxDefined + 1; $l <= $level; $l++) {
            $xp += 450 + (($l - 10) * 50);
        }

        return $xp;
    }

    public function levelForXp(int $xp): int
    {
        $level = 1;
        while ($xp >= $this->xpThresholdForLevel($level + 1)) {
            $level++;
            if ($level >= 100) {
                break;
            }
        }

        return $level;
    }

    public function awardXpAndUpdateLevel(User $user, int $xp): array
    {
        $oldLevel = max(1, (int) $user->level);
        $user->xp = max(0, (int) $user->xp + $xp);
        $newLevel = $this->levelForXp($user->xp);
        $leveledUp = $newLevel > $oldLevel;
        $newChests = [];

        if ($leveledUp) {
            $user->level = $newLevel;
            $user->energy = (int) config('planape.rpg.max_energy', 100);

            for ($lvl = $oldLevel + 1; $lvl <= $newLevel; $lvl++) {
                $chest = RewardChest::create([
                    'uuid' => (string) Str::uuid(),
                    'user_id' => $user->id,
                    'source' => "level_up:{$lvl}",
                    'rarity' => $lvl % 3 === 0 ? 'rare' : 'common',
                    'reward_coins' => 20 + ($lvl * 5),
                    'reward_xp' => 30 + ($lvl * 10),
                ]);
                $newChests[] = $chest->toApiArray();
            }
        }

        return [
            'leveled_up' => $leveledUp,
            'old_level' => $oldLevel,
            'new_level' => $newLevel,
            'new_chests' => $newChests,
        ];
    }

    /**
     * Credit earned coins while automatically diverting 25% toward active 0% CoinLoans (FIFO).
     *
     * @return array{user_credited: int, auto_repaid: int}
     */
    public function creditCoinsWithAutoRepay(User $user, int $coinsEarned): array
    {
        if ($coinsEarned <= 0) {
            return ['user_credited' => 0, 'auto_repaid' => 0];
        }

        $rate = (float) config('planape.social.auto_repay_rate', 0.25);
        $repayBudget = (int) floor($coinsEarned * $rate);
        $totalRepaid = 0;

        if ($repayBudget > 0) {
            $activeLoans = CoinLoan::where('borrower_id', $user->id)
                ->where('status', 'active')
                ->orderBy('created_at')
                ->orderBy('id')
                ->lockForUpdate()
                ->get();

            foreach ($activeLoans as $loan) {
                if ($repayBudget <= 0) {
                    break;
                }

                $remaining = $loan->remainingDebt();
                if ($remaining <= 0) {
                    $loan->status = 'repaid';
                    $loan->repaid_at = $loan->repaid_at ?? now();
                    $loan->save();
                    continue;
                }

                $payment = min($repayBudget, $remaining);
                $loan->repaid_coins += $payment;
                if ($loan->repaid_coins >= $loan->principal_coins) {
                    $loan->status = 'repaid';
                    $loan->repaid_at = now();
                }
                $loan->save();

                User::where('id', $loan->lender_id)->increment('coins', $payment);
                $repayBudget -= $payment;
                $totalRepaid += $payment;
            }
        }

        $userCredited = $coinsEarned - $totalRepaid;
        $user->coins += $userCredited;

        return [
            'user_credited' => $userCredited,
            'auto_repaid' => $totalRepaid,
        ];
    }

    public function coinsEarnedToday(User $user): int
    {
        return $this->coinsEarnedForLogicalDate($user, null);
    }

    public function coinsEarnedForLogicalDate(User $user, ?Carbon $moment = null): int
    {
        $tz = $user->safeTimezone();
        $graceHours = (int) config('planape.rpg.night_owl_grace_hours', 2);
        $logicalDate = $user->logicalDate($moment);

        $dayStartUtc = Carbon::parse($logicalDate, $tz)->addHours($graceHours)->utc();
        $dayEndUtc = $dayStartUtc->copy()->addDay();

        return (int) GamificationEvent::where('user_id', $user->id)
            ->where('occurred_at', '>=', $dayStartUtc)
            ->where('occurred_at', '<', $dayEndUtc)
            ->sum('coins_awarded');
    }

    public function currentWeekKey(User $user): string
    {
        $tz = $user->safeTimezone();
        $graceHours = (int) config('planape.rpg.night_owl_grace_hours', 2);

        return now()->setTimezone($tz)->subHours($graceHours)->format('o-\WW');
    }

    public function ensureDailyQuests(User $user, ?string $logicalDate = null): Collection
    {
        $questDate = $logicalDate ?? $user->logicalDate();
        $existing = DailyQuest::where('user_id', $user->id)
            ->whereDate('quest_date', $questDate)
            ->orderBy('id')
            ->get();

        if ($existing->isNotEmpty()) {
            return $existing;
        }

        $templates = $this->questTemplates();
        $created = collect();

        foreach ($templates as $tpl) {
            $created->push(DailyQuest::create([
                'uuid' => (string) Str::uuid(),
                'user_id' => $user->id,
                'quest_date' => $questDate,
                'quest_type' => $tpl['quest_type'],
                'title' => $tpl['title'],
                'target_count' => $tpl['target_count'],
                'progress_count' => 0,
                'reward_coins' => $tpl['reward_coins'],
                'reward_xp' => $tpl['reward_xp'],
            ]));
        }

        return $created;
    }

    public function ensureActiveWeeklyBoss(User $user): WeeklyBoss
    {
        $weekKey = $this->currentWeekKey($user);

        // Prefer active undefeated Co-Op boss (or latest Co-Op boss) if user is participating in one this week
        $coopParticipations = BossParticipant::with('boss')
            ->where('user_id', $user->id)
            ->whereHas('boss', fn ($q) => $q->where('week_key', $weekKey)->where('is_coop', true))
            ->orderByDesc('id')
            ->get();

        $activeCoop = $coopParticipations->first(fn (BossParticipant $bp) => $bp->boss && $bp->boss->defeated_at === null);
        if ($activeCoop && $activeCoop->boss) {
            return $activeCoop->boss;
        }
        $latestCoop = $coopParticipations->first(fn (BossParticipant $bp) => $bp->boss !== null);
        if ($latestCoop && $latestCoop->boss) {
            return $latestCoop->boss;
        }

        $soloBoss = WeeklyBoss::where('owner_user_id', $user->id)
            ->where('week_key', $weekKey)
            ->where('is_coop', false)
            ->first();

        if (! $soloBoss) {
            $names = config('planape.rpg.boss_names', ['Procrastination Hydra']);
            $name = $names[abs(crc32($weekKey.$user->id)) % count($names)];
            $level = max(1, (int) $user->level);
            $maxHp = 100 + (($level - 1) * 40);

            $soloBoss = WeeklyBoss::create([
                'uuid' => (string) Str::uuid(),
                'week_key' => $weekKey,
                'name' => $name,
                'max_hp' => $maxHp,
                'current_hp' => $maxHp,
                'level' => $level,
                'is_coop' => false,
                'owner_user_id' => $user->id,
            ]);
        }

        BossParticipant::firstOrCreate(
            ['boss_uuid' => $soloBoss->uuid, 'user_id' => $user->id],
            ['damage_dealt' => 0]
        );

        return $soloBoss;
    }

    public function applyBossDamage(User $user, int $damage): array
    {
        if ($damage <= 0) {
            return ['damage_dealt' => 0, 'defeated' => false, 'chest' => null];
        }

        $bossRef = $this->ensureActiveWeeklyBoss($user);
        $boss = WeeklyBoss::where('id', $bossRef->id)->lockForUpdate()->firstOrFail();
        if ($boss->defeated_at !== null || $boss->current_hp <= 0) {
            return ['damage_dealt' => 0, 'defeated' => false, 'chest' => null];
        }

        $actualDamage = min($damage, (int) $boss->current_hp);
        $boss->current_hp = max(0, (int) $boss->current_hp - $actualDamage);

        $participant = BossParticipant::firstOrCreate(
            ['boss_uuid' => $boss->uuid, 'user_id' => $user->id],
            ['damage_dealt' => 0]
        );
        $participant->increment('damage_dealt', $actualDamage);

        $defeatedNow = false;
        $userChest = null;

        if ($boss->current_hp === 0) {
            $boss->defeated_at = now();
            $defeatedNow = true;

            $participants = BossParticipant::where('boss_uuid', $boss->uuid)->get();
            foreach ($participants as $part) {
                $chest = RewardChest::create([
                    'uuid' => (string) Str::uuid(),
                    'user_id' => $part->user_id,
                    'source' => "boss_defeat:{$boss->week_key}",
                    'rarity' => $boss->is_coop ? 'epic' : 'rare',
                    'reward_coins' => $boss->is_coop ? 75 : 50,
                    'reward_xp' => $boss->is_coop ? 120 : 80,
                    'unlocked_skin' => 'midnight-arcade',
                    'unlocked_outfit' => 'crown',
                ]);
                if ($part->user_id === $user->id) {
                    $userChest = $chest->toApiArray();
                }
            }
        }

        $boss->save();

        return [
            'damage_dealt' => $actualDamage,
            'defeated' => $defeatedNow,
            'chest' => $userChest,
        ];
    }

    /**
     * Validate and apply a single client gamification event idempotently.
     */
    public function processGamificationEvent(User $user, array $eventData): array
    {
        $uuid = Str::lower((string) ($eventData['uuid'] ?? ''));
        $eventType = (string) ($eventData['event_type'] ?? '');
        $entityUuid = isset($eventData['entity_uuid']) ? Str::lower((string) $eventData['entity_uuid']) : null;
        $occurredAt = isset($eventData['occurred_at'])
            ? Carbon::parse($eventData['occurred_at'])->utc()
            : now()->utc();

        if ($occurredAt->gt(now()->utc()->addMinutes(5))) {
            $occurredAt = now()->utc();
        }

        $rewardsMap = config('planape.rpg.event_rewards', []);
        if (! isset($rewardsMap[$eventType])) {
            throw new InvalidArgumentException("Unsupported gamification event type '{$eventType}'.");
        }

        return DB::transaction(function () use ($user, $uuid, $eventType, $entityUuid, $occurredAt, $rewardsMap) {
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

            if ($uuid !== '' && GamificationEvent::where('uuid', $uuid)->lockForUpdate()->exists()) {
                return [
                    'processed' => false,
                    'duplicate' => true,
                    'coins_awarded' => 0,
                    'coins_auto_repaid' => 0,
                    'xp_awarded' => 0,
                    'boss_damage' => 0,
                    'leveled_up' => false,
                    'new_chests' => [],
                ];
            }

            $base = $rewardsMap[$eventType];

            // Streak & session combo
            $this->streaks->recordActivity($lockedUser, $occurredAt);

            // Exhausted state disables combo multipliers and boss attacks
            $multiplier = 1.0;
            if (! $lockedUser->is_exhausted) {
                if ($lockedUser->combo_count >= 5) {
                    $multiplier = 2.0;
                } elseif ($lockedUser->combo_count >= 3) {
                    $multiplier = 1.5;
                }
            }

            $rawXp = (int) round($base['xp'] * $multiplier);
            $rawCoins = (int) round($base['coins'] * $multiplier);
            $rawBossDamage = $lockedUser->is_exhausted ? 0 : (int) round($base['boss_damage'] * $multiplier);

            $dailyCap = (int) config('planape.rpg.daily_coin_cap', 300);
            $earnedOnDate = $this->coinsEarnedForLogicalDate($lockedUser, $occurredAt);
            $coinsAwarded = min($rawCoins, max(0, $dailyCap - $earnedOnDate));

            // Energy restoration
            $maxEnergy = (int) config('planape.rpg.max_energy', 100);
            $lockedUser->energy = min($maxEnergy, $lockedUser->energy + (int) ($base['energy'] ?? 5));

            // Handle Exhausted recovery via completing 2 real tasks
            if ($lockedUser->is_exhausted && $eventType === 'task_complete') {
                $lockedUser->exhausted_recovery_count = $lockedUser->exhausted_recovery_count + 1;
                $needed = (int) config('planape.rpg.exhausted_recovery_tasks', 2);
                if ($lockedUser->exhausted_recovery_count >= $needed) {
                    $lockedUser->hp = (int) config('planape.rpg.exhausted_recovery_hp', 25);
                    $lockedUser->is_exhausted = false;
                    $lockedUser->exhausted_recovery_count = 0;
                }
            }

            // Credit coins (with 25% auto-repay) and XP
            $coinRes = $this->creditCoinsWithAutoRepay($lockedUser, $coinsAwarded);
            $xpRes = $this->awardXpAndUpdateLevel($lockedUser, $rawXp);
            $newChests = $xpRes['new_chests'];

            // Boss attack
            $bossRes = $this->applyBossDamage($lockedUser, $rawBossDamage);
            if ($bossRes['chest'] !== null) {
                $newChests[] = $bossRes['chest'];
            }

            $lockedUser->save();
            $user->refresh();

            // Persist idempotent ledger record
            GamificationEvent::create([
                'uuid' => $uuid !== '' ? $uuid : (string) Str::uuid(),
                'user_id' => $lockedUser->id,
                'event_type' => $eventType,
                'entity_uuid' => $entityUuid,
                'coins_awarded' => $coinsAwarded,
                'xp_awarded' => $rawXp,
                'boss_damage' => $bossRes['damage_dealt'],
                'occurred_at' => $occurredAt,
            ]);

            // Update Daily Quest progress
            $this->advanceDailyQuests($lockedUser, $eventType);

            return [
                'processed' => true,
                'duplicate' => false,
                'coins_awarded' => $coinsAwarded,
                'coins_auto_repaid' => $coinRes['auto_repaid'],
                'xp_awarded' => $rawXp,
                'boss_damage' => $bossRes['damage_dealt'],
                'leveled_up' => $xpRes['leveled_up'],
                'new_chests' => $newChests,
            ];
        });
    }

    private function advanceDailyQuests(User $user, string $eventType): void
    {
        $quests = $this->ensureDailyQuests($user);

        foreach ($quests as $quest) {
            if ($quest->claimed_at !== null || $quest->progress_count >= $quest->target_count) {
                continue;
            }

            $matches = match ($quest->quest_type) {
                'complete_tasks' => $eventType === 'task_complete',
                'check_habits' => in_array($eventType, ['habit_done', 'habit_rest'], true),
                'expense_log' => $eventType === 'expense_log',
                'focus_bonus' => $eventType === 'focus_bonus',
                'log_actions' => true,
                default => false,
            };

            if ($matches) {
                $quest->progress_count = min($quest->target_count, $quest->progress_count + 1);
                $quest->save();
            }
        }
    }

    public function useItem(User $user, string $itemKey, ?string $questUuid = null): array
    {
        $catalog = config('planape.rpg.items', []);
        if (! isset($catalog[$itemKey])) {
            throw new InvalidArgumentException("Unknown survival item '{$itemKey}'.");
        }

        $item = $catalog[$itemKey];
        $cost = (int) $item['coin_cost'];

        return DB::transaction(function () use ($user, $itemKey, $item, $cost, $questUuid) {
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

            if ($lockedUser->coins < $cost) {
                throw new \DomainException("Insufficient coins: need {$cost} coins for {$item['name']}.");
            }

            $bossData = null;
            $questsData = null;
            $newChests = [];

            if ($itemKey === 'potion') {
                $maxHp = (int) config('planape.rpg.max_hp', 100);
                if ($lockedUser->hp >= $maxHp && ! $lockedUser->is_exhausted) {
                    throw new \DomainException('Your Ape is already at full HP.');
                }
                $restore = (int) ($item['hp_restore'] ?? 35);
                $lockedUser->hp = min($maxHp, $lockedUser->hp + $restore);
                $lockedUser->is_exhausted = false;
                $lockedUser->exhausted_recovery_count = 0;
            } elseif ($itemKey === 'freeze') {
                $maxFreezes = (int) config('planape.rpg.max_freezes', 5);
                if ($lockedUser->freezes_available >= $maxFreezes) {
                    throw new \DomainException("You already hold the maximum {$maxFreezes} Streak Freezes.");
                }
                $lockedUser->freezes_available = $lockedUser->freezes_available + 1;
            } elseif ($itemKey === 'boss_strike') {
                $activeBoss = $this->ensureActiveWeeklyBoss($lockedUser);
                if ($activeBoss->defeated_at !== null || $activeBoss->current_hp <= 0) {
                    throw new \DomainException("This week's Boss has already been defeated!");
                }
                $dmg = (int) ($item['boss_damage'] ?? 45);
                $bossRes = $this->applyBossDamage($lockedUser, $dmg);
                if ($bossRes['chest'] !== null) {
                    $newChests[] = $bossRes['chest'];
                }
                $boss = $this->ensureActiveWeeklyBoss($lockedUser);
                $bossData = $boss->fresh()->toApiArray();
            } elseif ($itemKey === 'boss_shield') {
                $hours = (int) ($item['duration_hours'] ?? 24);
                $baseTime = $lockedUser->boss_shield_until && $lockedUser->boss_shield_until->isFuture()
                    ? $lockedUser->boss_shield_until
                    : now();
                $lockedUser->boss_shield_until = $baseTime->addHours($hours);
            } elseif ($itemKey === 'quest_reroll') {
                $quests = $this->ensureDailyQuests($lockedUser);
                /** @var DailyQuest|null $target */
                $target = $questUuid
                    ? $quests->firstWhere('uuid', Str::lower($questUuid))
                    : $quests->first(fn (DailyQuest $q) => $q->claimed_at === null && $q->progress_count < $q->target_count);

                if (! $target || $target->claimed_at !== null || $target->progress_count >= $target->target_count) {
                    throw new \DomainException('No eligible unclaimed Daily Quest available to reroll.');
                }

                $existingTypes = $quests->pluck('quest_type')->all();
                $pool = collect($this->questTemplates(true))
                    ->filter(fn ($t) => ! in_array($t['quest_type'], $existingTypes, true))
                    ->values();
                if ($pool->isEmpty()) {
                    $pool = collect($this->questTemplates(true))
                        ->filter(fn ($t) => $t['quest_type'] !== $target->quest_type)
                        ->values();
                }
                $replacement = $pool->get(random_int(0, max(0, $pool->count() - 1)));

                $target->quest_type = $replacement['quest_type'];
                $target->title = $replacement['title'];
                $target->target_count = $replacement['target_count'];
                $target->progress_count = 0;
                $target->reward_coins = $replacement['reward_coins'];
                $target->reward_xp = $replacement['reward_xp'];
                $target->save();

                $questsData = $this->ensureDailyQuests($lockedUser)->map->toApiArray()->values()->all();
            }

            $lockedUser->coins -= $cost;
            $lockedUser->save();

            $eval = $this->badges->evaluate($lockedUser);

            return [
                'item' => $itemKey,
                'coins_spent' => $cost,
                'rpg' => $this->buildRpgSnapshot($lockedUser)['rpg'],
                'active_boss' => $bossData,
                'daily_quests' => $questsData,
                'new_chests' => $newChests,
                'new_badges' => $eval['new_badges'],
            ];
        });
    }

    public function claimQuest(User $user, string $questUuid): array
    {
        return DB::transaction(function () use ($user, $questUuid) {
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();
            $quest = DailyQuest::where('uuid', $questUuid)
                ->where('user_id', $lockedUser->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($quest->claimed_at !== null) {
                throw new \DomainException('Daily Quest reward already claimed.');
            }

            if ($quest->progress_count < $quest->target_count) {
                throw new \DomainException('Daily Quest is not completed yet.');
            }

            $quest->claimed_at = now();
            $quest->save();

            $coinRes = $this->creditCoinsWithAutoRepay($lockedUser, $quest->reward_coins);
            $xpRes = $this->awardXpAndUpdateLevel($lockedUser, $quest->reward_xp);
            $newChests = $xpRes['new_chests'];

            // Completing all 3 daily quests drops a bonus Mystery Chest
            $unclaimedToday = DailyQuest::where('user_id', $lockedUser->id)
                ->whereDate('quest_date', $quest->quest_date->format('Y-m-d'))
                ->whereNull('claimed_at')
                ->count();

            if ($unclaimedToday === 0) {
                $bonusChest = RewardChest::create([
                    'uuid' => (string) Str::uuid(),
                    'user_id' => $lockedUser->id,
                    'source' => 'daily_quests_sweep',
                    'rarity' => 'rare',
                    'reward_coins' => 35,
                    'reward_xp' => 50,
                ]);
                $newChests[] = $bonusChest->toApiArray();
            }

            $lockedUser->save();
            $eval = $this->badges->evaluate($lockedUser);

            return [
                'quest' => $quest->toApiArray(),
                'coins_awarded' => $coinRes['user_credited'],
                'coins_auto_repaid' => $coinRes['auto_repaid'],
                'xp_awarded' => $quest->reward_xp,
                'rpg' => $this->buildRpgSnapshot($lockedUser)['rpg'],
                'new_chests' => $newChests,
                'new_badges' => $eval['new_badges'],
                'newly_unlocked_skins' => $eval['newly_unlocked_skins'],
                'newly_unlocked_outfits' => $eval['newly_unlocked_outfits'],
            ];
        });
    }

    public function openChest(User $user, string $chestUuid): array
    {
        return DB::transaction(function () use ($user, $chestUuid) {
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();
            $chest = RewardChest::where('uuid', $chestUuid)
                ->where('user_id', $lockedUser->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($chest->opened_at !== null) {
                throw new \DomainException('Reward chest has already been opened.');
            }

            $chest->opened_at = now();
            $chest->save();

            $coinRes = $this->creditCoinsWithAutoRepay($lockedUser, $chest->reward_coins);
            $xpRes = $this->awardXpAndUpdateLevel($lockedUser, $chest->reward_xp);

            $settings = $lockedUser->settings()->first();
            if ($settings) {
                $skins = $settings->unlocked_skins ?? ['classic-jungle'];
                $outfits = $settings->unlocked_outfits ?? ['starter'];

                if ($chest->unlocked_skin && ! in_array($chest->unlocked_skin, $skins, true)) {
                    $skins[] = $chest->unlocked_skin;
                }
                if ($chest->unlocked_outfit && ! in_array($chest->unlocked_outfit, $outfits, true)) {
                    $outfits[] = $chest->unlocked_outfit;
                }

                $settings->unlocked_skins = array_values(array_unique($skins));
                $settings->unlocked_outfits = array_values(array_unique($outfits));
                $settings->save();
            }

            $lockedUser->save();
            $eval = $this->badges->evaluate($lockedUser);

            return [
                'chest' => $chest->toApiArray(),
                'coins_awarded' => $coinRes['user_credited'],
                'coins_auto_repaid' => $coinRes['auto_repaid'],
                'xp_awarded' => $chest->reward_xp,
                'unlocked_skin' => $chest->unlocked_skin,
                'unlocked_outfit' => $chest->unlocked_outfit,
                'rpg' => $this->buildRpgSnapshot($lockedUser)['rpg'],
                'new_chests' => $xpRes['new_chests'],
                'new_badges' => $eval['new_badges'],
                'newly_unlocked_skins' => $eval['newly_unlocked_skins'],
                'newly_unlocked_outfits' => $eval['newly_unlocked_outfits'],
            ];
        });
    }

    public function joinCoopBoss(User $user, ?string $bossUuid = null, ?string $friendHandle = null): array
    {
        $weekKey = $this->currentWeekKey($user);
        $maxParticipants = (int) config('planape.social.max_coop_boss_participants', 5);
        $cleanFriendHandle = $friendHandle !== null ? Str::lower(ltrim(trim($friendHandle), '@')) : '';

        return DB::transaction(function () use ($user, $bossUuid, $cleanFriendHandle, $weekKey, $maxParticipants) {
            if ($cleanFriendHandle !== '') {
                $friend = User::where('handle', $cleanFriendHandle)->firstOrFail();
                $isMutual = Follow::where('follower_id', $user->id)->where('following_id', $friend->id)->exists()
                    && Follow::where('follower_id', $friend->id)->where('following_id', $user->id)->exists();

                if (! $isMutual && $friend->id !== $user->id) {
                    throw new \DomainException('Co-Op Boss raids require mutual follow with that user.');
                }

                $boss = WeeklyBoss::where('week_key', $weekKey)
                    ->where('is_coop', true)
                    ->whereNull('defeated_at')
                    ->whereHas('participants', fn ($q) => $q->where('user_id', $friend->id))
                    ->lockForUpdate()
                    ->first();

                if (! $boss) {
                    $boss = $this->createCoopBoss($friend, $weekKey);
                    BossParticipant::firstOrCreate(
                        ['boss_uuid' => $boss->uuid, 'user_id' => $friend->id],
                        ['damage_dealt' => 0]
                    );
                }
            } elseif ($bossUuid) {
                $targetBoss = WeeklyBoss::where('uuid', Str::lower($bossUuid))
                    ->where('week_key', $weekKey)
                    ->whereNull('defeated_at')
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($targetBoss->is_coop) {
                    $boss = $targetBoss;
                } elseif ((int) $targetBoss->owner_user_id === (int) $user->id) {
                    // Transition user's own Solo Weekly Boss into an active Co-Op raid
                    $existing = BossParticipant::where('user_id', $user->id)
                        ->whereHas('boss', fn ($q) => $q->where('week_key', $weekKey)->where('is_coop', true)->whereNull('defeated_at'))
                        ->first();

                    $boss = $existing?->boss
                        ? WeeklyBoss::where('id', $existing->boss->id)->lockForUpdate()->firstOrFail()
                        : $this->createCoopBoss($user, $weekKey);
                } else {
                    throw (new \Illuminate\Database\Eloquent\ModelNotFoundException())->setModel(WeeklyBoss::class);
                }
            } else {
                $existing = BossParticipant::where('user_id', $user->id)
                    ->whereHas('boss', fn ($q) => $q->where('week_key', $weekKey)->where('is_coop', true)->whereNull('defeated_at'))
                    ->first();

                $boss = $existing?->boss
                    ? WeeklyBoss::where('id', $existing->boss->id)->lockForUpdate()->firstOrFail()
                    : $this->createCoopBoss($user, $weekKey);
            }

            $alreadyJoined = BossParticipant::where('boss_uuid', $boss->uuid)
                ->where('user_id', $user->id)
                ->exists();

            if (! $alreadyJoined) {
                $count = BossParticipant::where('boss_uuid', $boss->uuid)->count();
                if ($count >= $maxParticipants) {
                    throw new \DomainException("This Co-Op Boss raid already has {$maxParticipants} raiders.");
                }

                BossParticipant::create([
                    'boss_uuid' => $boss->uuid,
                    'user_id' => $user->id,
                    'damage_dealt' => 0,
                ]);
            }

            $participants = BossParticipant::with('user.settings')
                ->where('boss_uuid', $boss->uuid)
                ->orderByDesc('damage_dealt')
                ->get()
                ->map(fn (BossParticipant $p) => [
                    'handle' => $p->user?->handle,
                    'name' => $p->user?->name,
                    'level' => $p->user?->level,
                    'damage_dealt' => $p->damage_dealt,
                    'active_outfit' => $p->user?->settings?->active_outfit ?? 'starter',
                ])
                ->values()
                ->all();

            return [
                'active_boss' => $boss->toApiArray(),
                'boss_participants' => $participants,
            ];
        });
    }

    private function createCoopBoss(User $owner, string $weekKey): WeeklyBoss
    {
        $names = config('planape.rpg.boss_names', ['Procrastination Hydra']);
        $name = 'Mega '.$names[abs(crc32('coop'.$weekKey.$owner->id)) % count($names)];
        $level = max(1, (int) $owner->level);
        $maxHp = 260 + (($level - 1) * 75);

        return WeeklyBoss::create([
            'uuid' => (string) Str::uuid(),
            'week_key' => $weekKey,
            'name' => $name,
            'max_hp' => $maxHp,
            'current_hp' => $maxHp,
            'level' => $level,
            'is_coop' => true,
            'owner_user_id' => $owner->id,
        ]);
    }

    public function buildRpgSnapshot(User $user): array
    {
        $quests = $this->ensureDailyQuests($user);
        $boss = $this->ensureActiveWeeklyBoss($user);
        $participants = BossParticipant::with('user.settings')
            ->where('boss_uuid', $boss->uuid)
            ->orderByDesc('damage_dealt')
            ->get()
            ->map(fn (BossParticipant $p) => [
                'handle' => $p->user?->handle,
                'name' => $p->user?->name,
                'level' => $p->user?->level,
                'damage_dealt' => $p->damage_dealt,
                'active_outfit' => $p->user?->settings?->active_outfit ?? 'starter',
            ])
            ->values()
            ->all();

        $unopenedChests = RewardChest::where('user_id', $user->id)
            ->whereNull('opened_at')
            ->orderBy('created_at')
            ->get()
            ->map->toApiArray()
            ->values()
            ->all();

        $badges = $user->badges()
            ->orderBy('user_badges.earned_at')
            ->get()
            ->map(function ($b) {
                $ts = Carbon::parse($b->pivot->earned_at)->toIso8601String();
                return array_merge($b->toApiArray(), [
                    'earned_at' => $ts,
                    'unlocked_at' => $ts,
                ]);
            })
            ->values()
            ->all();

        $itemCatalog = collect(config('planape.rpg.items', []))
            ->map(fn (array $item) => [
                'item' => $item['key'],
                'key' => $item['key'],
                'name' => $item['name'],
                'cost_coins' => (int) $item['coin_cost'],
                'coin_cost' => (int) $item['coin_cost'],
                'description' => $item['description'],
            ])
            ->values()
            ->all();

        $settings = $user->settings()->first();
        $thresholds = [
            'current' => $this->xpThresholdForLevel((int) $user->level),
            'next' => $this->xpThresholdForLevel((int) $user->level + 1),
        ];

        return [
            'rpg' => [
                'xp' => (int) $user->xp,
                'level' => (int) $user->level,
                'xp_for_current_level' => $thresholds['current'],
                'xp_for_next_level' => $thresholds['next'],
                'coins' => (int) $user->coins,
                'hp' => (int) $user->hp,
                'max_hp' => (int) config('planape.rpg.max_hp', 100),
                'energy' => (int) $user->energy,
                'max_energy' => (int) config('planape.rpg.max_energy', 100),
                'is_exhausted' => (bool) $user->is_exhausted,
                'exhausted_recovery_count' => (int) $user->exhausted_recovery_count,
                'boss_shield_until' => $user->boss_shield_until?->toIso8601String(),
                'rep_plus' => (int) $user->rep_plus,
                'current_streak' => (int) $user->current_streak,
                'longest_streak' => (int) $user->longest_streak,
                'freezes_available' => (int) $user->freezes_available,
                'combo_count' => (int) $user->combo_count,
                'daily_coins_earned' => $this->coinsEarnedToday($user),
                'daily_coin_cap' => (int) config('planape.rpg.daily_coin_cap', 300),
            ],
            'daily_quests' => $quests->map->toApiArray()->values()->all(),
            'active_boss' => $boss->toApiArray(),
            'boss_participants' => $participants,
            'unopened_chests' => $unopenedChests,
            'badges' => $badges,
            'item_catalog' => $itemCatalog,
            'unlocked_skins' => $settings?->unlocked_skins ?? ['classic-jungle'],
            'unlocked_outfits' => $settings?->unlocked_outfits ?? ['starter'],
        ];
    }

    private function questTemplates(bool $includeExtended = false): array
    {
        $base = [
            [
                'quest_type' => 'complete_tasks',
                'title' => 'Complete 3 tasks today',
                'target_count' => 3,
                'reward_coins' => 25,
                'reward_xp' => 40,
            ],
            [
                'quest_type' => 'check_habits',
                'title' => 'Check off 2 habits',
                'target_count' => 2,
                'reward_coins' => 25,
                'reward_xp' => 40,
            ],
            [
                'quest_type' => 'log_actions',
                'title' => 'Score 4 daily wins',
                'target_count' => 4,
                'reward_coins' => 35,
                'reward_xp' => 60,
            ],
        ];

        if ($includeExtended) {
            $base[] = [
                'quest_type' => 'expense_log',
                'title' => 'Log 2 money entries',
                'target_count' => 2,
                'reward_coins' => 20,
                'reward_xp' => 35,
            ];
            $base[] = [
                'quest_type' => 'focus_bonus',
                'title' => 'Complete a Top-3 Focus win',
                'target_count' => 1,
                'reward_coins' => 20,
                'reward_xp' => 30,
            ];
        }

        return $base;
    }
}
