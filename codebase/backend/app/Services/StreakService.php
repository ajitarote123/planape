<?php

namespace App\Services;

use App\Models\Streak;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonInterface;

class StreakService
{
    /**
     * Resolve effective local calendar date using a 2:00 AM late-night grace window.
     */
    public function resolveEffectiveDate(CarbonInterface $timestamp, string $timezone = 'Asia/Kolkata'): Carbon
    {
        $local = Carbon::instance($timestamp)->setTimezone($timezone);

        if ($local->hour < 2) {
            $local->subDay();
        }

        return $local->startOfDay();
    }

    /**
     * Record a qualifying activity for the user, applying streak freezes if days were missed.
     */
    public function recordActivity(User $user, CarbonInterface $occurredAt): Streak
    {
        $streak = Streak::firstOrCreate(
            ['user_id' => $user->id],
            ['freezes_available' => (int) config('planape.gamification.default_freezes', 1)]
        );

        $effectiveDate = $this->resolveEffectiveDate($occurredAt, $user->timezone ?: 'Asia/Kolkata');
        $effectiveDateStr = $effectiveDate->toDateString();

        if ($streak->last_active_date === null) {
            $streak->current_streak = 1;
            $streak->longest_streak = max(1, $streak->longest_streak);
            $streak->last_active_date = $effectiveDateStr;
            $streak->save();

            return $streak;
        }

        $lastActive = Carbon::createFromFormat('Y-m-d', $streak->last_active_date->toDateString(), 'UTC')->startOfDay();
        $currentDay = Carbon::createFromFormat('Y-m-d', $effectiveDateStr, 'UTC')->startOfDay();
        $gapDays = (int) $lastActive->diffInDays($currentDay, false);

        if ($gapDays <= 0) {
            // Already active on this date (or out-of-order historical sync)
            return $streak;
        }

        if ($gapDays === 1) {
            $streak->current_streak += 1;
        } else {
            $missedDays = $gapDays - 1;
            if ($streak->freezes_available >= $missedDays) {
                $streak->freezes_available -= $missedDays;
                $streak->freezes_used_total += $missedDays;
                $streak->current_streak += 1;
            } else {
                $streak->current_streak = 1;
            }
        }

        // Award 1 freeze every 30 days of continuous streak (max 3 held)
        $maxFreezes = (int) config('planape.gamification.max_freezes', 3);
        if ($streak->current_streak > 0 && $streak->current_streak % 30 === 0 && $streak->freezes_available < $maxFreezes) {
            $streak->freezes_available += 1;
        }

        $streak->longest_streak = max($streak->longest_streak, $streak->current_streak);
        $streak->last_active_date = $effectiveDateStr;
        $streak->save();

        return $streak;
    }
}
