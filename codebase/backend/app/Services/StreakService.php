<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Carbon;

class StreakService
{
    /**
     * Record daily activity on the user's PlanApe logical date (respecting 2 AM night-owl grace).
     * Automatically consumes 1 Streak Freeze if exactly 1 day was missed and a freeze is available.
     */
    public function recordActivity(User $user, ?Carbon $moment = null): array
    {
        $effectiveMoment = $moment ? $moment->copy()->utc() : now()->utc();
        if ($effectiveMoment->gt(now()->utc()->addMinutes(5))) {
            $effectiveMoment = now()->utc();
        }

        $today = $user->logicalDate($effectiveMoment);
        $last = $user->last_active_date?->format('Y-m-d');
        $freezeUsed = false;

        if ($last === null) {
            $user->current_streak = 1;
            $user->combo_count = 1;
            $user->last_active_date = $today;
        } elseif ($last === $today) {
            // Same logical day: keep streak, bump session/daily combo
            $user->combo_count = max(1, $user->combo_count + 1);
            $user->last_active_date = $today;
        } else {
            $gapDays = Carbon::parse($last)->diffInDays(Carbon::parse($today), false);

            if ($gapDays < 0) {
                // Out-of-order older offline event: preserve newer streak & last_active_date
                return [
                    'logical_date' => $today,
                    'current_streak' => $user->current_streak,
                    'longest_streak' => $user->longest_streak,
                    'freeze_used' => false,
                ];
            }

            if ($gapDays === 1) {
                $user->current_streak = $user->current_streak + 1;
                $user->combo_count = 1;
            } elseif ($gapDays === 2 && $user->freezes_available > 0) {
                $user->freezes_available = $user->freezes_available - 1;
                $user->current_streak = $user->current_streak + 1;
                $user->combo_count = 1;
                $freezeUsed = true;
            } elseif ($gapDays > 1) {
                $user->current_streak = 1;
                $user->combo_count = 1;
            }

            $user->last_active_date = $today;
        }

        if ($user->current_streak > $user->longest_streak) {
            $user->longest_streak = $user->current_streak;
        }

        return [
            'logical_date' => $today,
            'current_streak' => $user->current_streak,
            'longest_streak' => $user->longest_streak,
            'freeze_used' => $freezeUsed,
        ];
    }
}
