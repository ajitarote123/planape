<?php

namespace Database\Seeders;

use App\Models\Badge;
use Illuminate\Database\Seeder;

class BadgeSeeder extends Seeder
{
    public function run(): void
    {
        $badges = [
            [
                'slug' => 'first_win',
                'name' => 'First Win',
                'description' => 'Completed your very first action in PlanApe',
                'icon' => 'sparkles',
                'category' => 'tasks',
                'reward_skin' => null,
                'reward_outfit' => null,
            ],
            [
                'slug' => 'streak_3',
                'name' => '3-Day Spark',
                'description' => 'Kept your daily streak alive for 3 consecutive days',
                'icon' => 'flame',
                'category' => 'streak',
                'reward_skin' => null,
                'reward_outfit' => 'shades',
            ],
            [
                'slug' => 'streak_7',
                'name' => 'Week Warrior',
                'description' => 'Sustained a 7-day consistency streak',
                'icon' => 'fire',
                'category' => 'streak',
                'reward_skin' => 'sunset-saffron',
                'reward_outfit' => null,
            ],
            [
                'slug' => 'streak_14',
                'name' => 'Zen Habitual',
                'description' => 'Maintained a 14-day rhythm of showing up',
                'icon' => 'leaf',
                'category' => 'habits',
                'reward_skin' => null,
                'reward_outfit' => 'zen-robe',
            ],
            [
                'slug' => 'streak_30',
                'name' => 'Monthly Legend',
                'description' => 'Hit an extraordinary 30-day streak milestone',
                'icon' => 'award',
                'category' => 'streak',
                'reward_skin' => null,
                'reward_outfit' => null,
            ],
            [
                'slug' => 'level_4',
                'name' => 'Battle Ready',
                'description' => 'Reached Level 4 and unlocked the RPG Arena',
                'icon' => 'sword',
                'category' => 'rpg',
                'reward_skin' => 'sunset-saffron',
                'reward_outfit' => null,
            ],
            [
                'slug' => 'level_7',
                'name' => 'PlanApe Master',
                'description' => 'Reached Level 7 and unlocked Full Insights',
                'icon' => 'trophy',
                'category' => 'rpg',
                'reward_skin' => 'royal-gold',
                'reward_outfit' => null,
            ],
            [
                'slug' => 'boss_slayer',
                'name' => 'Boss Slayer',
                'description' => 'Defeated a Weekly Boss in Solo or Co-Op Raid',
                'icon' => 'shield',
                'category' => 'rpg',
                'reward_skin' => 'midnight-arcade',
                'reward_outfit' => 'crown',
            ],
            [
                'slug' => 'generous_ape',
                'name' => 'Generous Ape',
                'description' => 'Earned 5 Rep+ by supporting fellow PlanApe members',
                'icon' => 'heart',
                'category' => 'community',
                'reward_skin' => null,
                'reward_outfit' => 'golden-aura',
            ],
            [
                'slug' => 'patron_ape',
                'name' => 'Community Patron',
                'description' => 'Earned 10 Rep+ lifting up the community',
                'icon' => 'sun',
                'category' => 'community',
                'reward_skin' => 'royal-gold',
                'reward_outfit' => 'golden-aura',
            ],
            [
                'slug' => 'debt_free',
                'name' => 'Promise Keeper',
                'description' => 'Fully repaid a 0% community coin loan',
                'icon' => 'check-circle',
                'category' => 'community',
                'reward_skin' => null,
                'reward_outfit' => null,
            ],
        ];

        foreach ($badges as $badge) {
            Badge::updateOrCreate(['slug' => $badge['slug']], $badge);
        }
    }
}
