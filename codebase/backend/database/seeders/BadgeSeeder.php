<?php

namespace Database\Seeders;

use App\Models\Badge;
use Illuminate\Database\Seeder;

class BadgeSeeder extends Seeder
{
    public function run(): void
    {
        $badges = [
            ['slug' => 'first-step', 'name' => 'First Step', 'description' => 'Complete your very first task', 'icon' => '🌱'],
            ['slug' => 'money-moves', 'name' => 'Money Moves', 'description' => 'Log your first transaction in Finance', 'icon' => '💸'],
            ['slug' => 'creature-of-habit', 'name' => 'Creature of Habit', 'description' => 'Log your first daily habit check-in', 'icon' => '🔥'],
            ['slug' => 'seven-day-warrior', 'name' => '7-Day Warrior', 'description' => 'Maintain a 7-day active streak', 'icon' => '⚡'],
            ['slug' => 'month-strong', 'name' => 'Month Strong', 'description' => 'Maintain a 30-day active streak', 'icon' => '💎'],
            ['slug' => 'lakh-club', 'name' => 'Lakh Club', 'description' => 'Track ₹1,00,000+ in cumulative income', 'icon' => '🏆'],
            ['slug' => 'skin-collector', 'name' => 'Skin Collector', 'description' => 'Unlock 2+ custom UI skins', 'icon' => '🎨'],
        ];

        foreach ($badges as $badge) {
            Badge::updateOrCreate(['slug' => $badge['slug']], $badge);
        }
    }
}
