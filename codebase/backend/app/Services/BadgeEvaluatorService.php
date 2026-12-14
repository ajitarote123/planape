<?php

namespace App\Services;

use App\Models\Badge;
use App\Models\BossParticipant;
use App\Models\CoinLoan;
use App\Models\User;
use App\Models\UserBadge;
use Database\Seeders\BadgeSeeder;

class BadgeEvaluatorService
{
    public function ensureCatalogSeeded(): void
    {
        if (Badge::count() === 0) {
            (new BadgeSeeder())->run();
        }
    }

    /**
     * Evaluate and grant any newly earned badges, skins, and outfits for the user.
     *
     * @return array{new_badges: array<int, array>, newly_unlocked_skins: array<int, string>, newly_unlocked_outfits: array<int, string>}
     */
    public function evaluate(User $user): array
    {
        $this->ensureCatalogSeeded();
        $settings = $user->settings()->first();

        $existingBadgeIds = $user->userBadges()->pluck('badge_id')->all();
        $badgesBySlug = Badge::all()->keyBy('slug');

        $eventCount = $user->gamificationEvents()->count();
        $habitDoneCount = $user->gamificationEvents()->where('event_type', 'habit_done')->count();
        $bossWins = BossParticipant::where('user_id', $user->id)
            ->whereHas('boss', fn ($q) => $q->whereNotNull('defeated_at'))
            ->count();
        $repaidLoansCount = CoinLoan::where('borrower_id', $user->id)
            ->where('status', 'repaid')
            ->count();

        $qualifying = [];
        if ($eventCount >= 1) {
            $qualifying[] = 'first_win';
        }
        if ($user->longest_streak >= 3) {
            $qualifying[] = 'streak_3';
        }
        if ($user->longest_streak >= 7) {
            $qualifying[] = 'streak_7';
        }
        if ($user->longest_streak >= 14) {
            $qualifying[] = 'streak_14';
        }
        if ($user->longest_streak >= 30) {
            $qualifying[] = 'streak_30';
        }
        if ($user->level >= 4) {
            $qualifying[] = 'level_4';
        }
        if ($user->level >= 7) {
            $qualifying[] = 'level_7';
        }
        if ($bossWins >= 1) {
            $qualifying[] = 'boss_slayer';
        }
        if ($user->rep_plus >= 5) {
            $qualifying[] = 'generous_ape';
        }
        if ($user->rep_plus >= 10) {
            $qualifying[] = 'patron_ape';
        }
        if ($repaidLoansCount >= 1) {
            $qualifying[] = 'debt_free';
        }

        $newBadges = [];
        $newSkins = [];
        $newOutfits = [];

        $unlockedSkins = $settings?->unlocked_skins ?? ['classic-jungle'];
        $unlockedOutfits = $settings?->unlocked_outfits ?? ['starter'];

        foreach ($qualifying as $slug) {
            /** @var Badge|null $badge */
            $badge = $badgesBySlug->get($slug);
            if (! $badge || in_array($badge->id, $existingBadgeIds, true)) {
                continue;
            }

            $earnedAt = now();
            $record = UserBadge::firstOrCreate(
                ['user_id' => $user->id, 'badge_id' => $badge->id],
                ['earned_at' => $earnedAt]
            );
            if (! $record->wasRecentlyCreated) {
                $existingBadgeIds[] = $badge->id;
                continue;
            }

            $existingBadgeIds[] = $badge->id;
            $newBadges[] = array_merge($badge->toApiArray(), [
                'earned_at' => $earnedAt->toIso8601String(),
                'unlocked_at' => $earnedAt->toIso8601String(),
            ]);

            if ($slug === 'streak_30') {
                $maxFreezes = (int) config('planape.rpg.max_freezes', 5);
                if ($user->freezes_available < $maxFreezes) {
                    $user->freezes_available = min($maxFreezes, $user->freezes_available + 1);
                    $user->save();
                }
            }

            if ($badge->reward_skin && ! in_array($badge->reward_skin, $unlockedSkins, true)) {
                $unlockedSkins[] = $badge->reward_skin;
                $newSkins[] = $badge->reward_skin;
            }

            if ($badge->reward_outfit && ! in_array($badge->reward_outfit, $unlockedOutfits, true)) {
                $unlockedOutfits[] = $badge->reward_outfit;
                $newOutfits[] = $badge->reward_outfit;
            }
        }

        // Additional direct level / milestone cosmetic unlocks (matching config/planape.php)
        if ($user->level >= 3 && ! in_array('shades', $unlockedOutfits, true)) {
            $unlockedOutfits[] = 'shades';
            $newOutfits[] = 'shades';
        }
        if ($habitDoneCount >= 10 && ! in_array('zen-robe', $unlockedOutfits, true)) {
            $unlockedOutfits[] = 'zen-robe';
            $newOutfits[] = 'zen-robe';
        }

        if ($settings && (! empty($newSkins) || ! empty($newOutfits))) {
            $settings->unlocked_skins = array_values(array_unique($unlockedSkins));
            $settings->unlocked_outfits = array_values(array_unique($unlockedOutfits));
            $settings->save();
        }

        return [
            'new_badges' => $newBadges,
            'newly_unlocked_skins' => $newSkins,
            'newly_unlocked_outfits' => $newOutfits,
        ];
    }
}
