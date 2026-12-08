<?php

namespace App\Services;

use App\Models\Badge;
use App\Models\HabitLog;
use App\Models\PurchasedItem;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class BadgeEvaluatorService
{
    public function evaluate(User $user): void
    {
        $earnedSlugs = $user->badges()->pluck('slug')->all();
        $candidates = [];

        if (!in_array('first-step', $earnedSlugs, true)
            && Task::where('user_id', $user->id)->where('status', 'done')->whereNull('deleted_at')->exists()) {
            $candidates[] = 'first-step';
        }

        if (!in_array('money-moves', $earnedSlugs, true)
            && Transaction::where('user_id', $user->id)->whereNull('deleted_at')->exists()) {
            $candidates[] = 'money-moves';
        }

        if (!in_array('creature-of-habit', $earnedSlugs, true)
            && HabitLog::where('user_id', $user->id)->whereNull('deleted_at')->exists()) {
            $candidates[] = 'creature-of-habit';
        }

        $streak = $user->streak()->first();
        if ($streak) {
            if (!in_array('seven-day-warrior', $earnedSlugs, true) && $streak->longest_streak >= 7) {
                $candidates[] = 'seven-day-warrior';
            }
            if (!in_array('month-strong', $earnedSlugs, true) && $streak->longest_streak >= 30) {
                $candidates[] = 'month-strong';
            }
        }

        if (!in_array('lakh-club', $earnedSlugs, true)) {
            $totalIncomePaise = (int) Transaction::where('user_id', $user->id)
                ->whereNull('deleted_at')
                ->where('type', 'income')
                ->sum('amount_paise');
            if ($totalIncomePaise >= 10000000) { // ₹1,00,000 = 10,000,000 paise
                $candidates[] = 'lakh-club';
            }
        }

        if (!in_array('skin-collector', $earnedSlugs, true)) {
            $ownedSkinsCount = PurchasedItem::where('user_id', $user->id)
                ->where('item_type', 'skin')
                ->distinct('item_slug')
                ->count('item_slug');
            if ($ownedSkinsCount >= 1) { // classic-jungle (free) + 1 purchased = 2+ skins
                $candidates[] = 'skin-collector';
            }
        }

        if (empty($candidates)) {
            return;
        }

        $badgeIds = Badge::whereIn('slug', $candidates)->pluck('id')->all();
        foreach ($badgeIds as $badgeId) {
            DB::table('user_badges')->insertOrIgnore([
                'user_id' => $user->id,
                'badge_id' => $badgeId,
                'earned_at' => now(),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }
}
