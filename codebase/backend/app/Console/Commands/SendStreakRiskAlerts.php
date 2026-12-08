<?php

namespace App\Console\Commands;

use App\Jobs\SendFcmNotificationJob;
use App\Models\Streak;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class SendStreakRiskAlerts extends Command
{
    protected $signature = 'planape:streak-risk-alerts';
    protected $description = 'Notify signed-in users at 9 PM local time if their active streak is at risk';

    public function handle(): int
    {
        $sent = 0;

        Streak::with('user')
            ->where('current_streak', '>', 0)
            ->chunkById(100, function ($streaks) use (&$sent) {
                foreach ($streaks as $streak) {
                    $user = $streak->user;
                    if (!$user) {
                        continue;
                    }

                    $tz = $user->timezone ?: 'Asia/Kolkata';
                    $localNow = now($tz);
                    if ($localNow->hour !== 21) {
                        continue;
                    }

                    $todayStr = $localNow->toDateString();
                    $lastActiveStr = $streak->last_active_date?->toDateString();
                    if ($lastActiveStr === $todayStr) {
                        continue;
                    }

                    $cacheKey = "streak_risk_alert:{$user->id}:{$todayStr}";
                    if (Cache::has($cacheKey)) {
                        continue;
                    }

                    Cache::put($cacheKey, true, now()->addHours(12));
                    SendFcmNotificationJob::dispatch(
                        $user->id,
                        "🔥 Keep your {$streak->current_streak}-day streak alive!",
                        'Complete one quick task or habit before 2 AM to protect your streak.',
                        ['route' => '/']
                    );
                    $sent++;
                }
            });

        $this->info("Dispatched {$sent} streak risk alerts.");

        return self::SUCCESS;
    }
}
