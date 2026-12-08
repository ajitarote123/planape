<?php

namespace App\Services;

use App\Models\GamificationEvent;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonInterface;

class GamificationService
{
    public const LEVEL_THRESHOLDS = [
        1 => 0,
        2 => 150,
        3 => 500,
        4 => 1200,
        5 => 2800,
        6 => 6000,
        7 => 15000,
    ];

    public function __construct(
        private readonly StreakService $streaks,
        private readonly BadgeEvaluatorService $badges,
    ) {}

    public function calculateLevel(int $xp): int
    {
        $level = 1;
        foreach (self::LEVEL_THRESHOLDS as $lvl => $threshold) {
            if ($xp >= $threshold) {
                $level = $lvl;
            }
        }

        return $level;
    }

    /**
     * Award coins, gems, and XP idempotently by event UUID with daily earn caps.
     */
    public function awardAction(
        User $user,
        string $eventUuid,
        string $eventType,
        ?string $entityUuid,
        CarbonInterface $occurredAt,
        bool $countsForStreak = true
    ): ?GamificationEvent {
        $existing = GamificationEvent::where('uuid', $eventUuid)->first();
        if ($existing) {
            return $existing;
        }

        [$baseCoins, $gems, $xp] = $this->rewardTable($eventType);

        // Enforce daily coin cap in user's local timezone
        $timezone = $user->timezone ?: 'Asia/Kolkata';
        $dayStartUtc = Carbon::instance($occurredAt)->setTimezone($timezone)->startOfDay()->utc();
        $dayEndUtc = Carbon::instance($occurredAt)->setTimezone($timezone)->endOfDay()->utc();

        $dailyCap = (int) config('planape.gamification.daily_coin_cap', 250);
        $coinsToday = (int) GamificationEvent::where('user_id', $user->id)
            ->whereBetween('occurred_at', [$dayStartUtc, $dayEndUtc])
            ->sum('coins_awarded');

        $remainingCap = max(0, $dailyCap - $coinsToday);
        $coinsAwarded = min($baseCoins, $remainingCap);

        $event = GamificationEvent::create([
            'uuid' => $eventUuid,
            'user_id' => $user->id,
            'event_type' => $eventType,
            'entity_uuid' => $entityUuid,
            'coins_awarded' => $coinsAwarded,
            'gems_awarded' => $gems,
            'xp_awarded' => $xp,
            'occurred_at' => $occurredAt,
        ]);

        $user->coins += $coinsAwarded;
        $user->gems += $gems;
        $user->xp += $xp;
        $user->level = $this->calculateLevel((int) $user->xp);
        $user->save();

        if ($countsForStreak) {
            $streak = $this->streaks->recordActivity($user, $occurredAt);
            $this->checkStreakMilestones($user, $streak->current_streak, $occurredAt);
        }

        $this->badges->evaluate($user);

        return $event;
    }

    /**
     * @return array{0: int, 1: int, 2: int} [coins, gems, xp]
     */
    private function rewardTable(string $eventType): array
    {
        return match ($eventType) {
            'task_done_p1' => [15, 0, 15],
            'task_done' => [5, 0, 10],
            'mit_all_done' => [25, 0, 30],
            'habit_checkin' => [5, 0, 8],
            'transaction_logged' => [3, 0, 5],
            'module_unlocked' => [15, 1, 25],
            'first_task_gem' => [0, 1, 20],
            'first_transaction_gem' => [0, 1, 20],
            'streak_7_milestone' => [50, 2, 50],
            'streak_30_milestone' => [150, 5, 150],
            'streak_100_milestone' => [250, 15, 400],
            default => [0, 0, 0],
        };
    }

    private function checkStreakMilestones(User $user, int $currentStreak, CarbonInterface $occurredAt): void
    {
        $milestones = [
            7 => 'streak_7_milestone',
            30 => 'streak_30_milestone',
            100 => 'streak_100_milestone',
        ];

        foreach ($milestones as $days => $eventType) {
            if ($currentStreak >= $days) {
                $already = GamificationEvent::where('user_id', $user->id)
                    ->where('event_type', $eventType)
                    ->exists();

                if (!$already) {
                    $deterministicUuid = vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(md5("{$eventType}:{$user->id}:{$days}"), 4));
                    $this->awardAction(
                        $user,
                        $deterministicUuid,
                        $eventType,
                        null,
                        $occurredAt,
                        false
                    );
                }
            }
        }
    }
}
