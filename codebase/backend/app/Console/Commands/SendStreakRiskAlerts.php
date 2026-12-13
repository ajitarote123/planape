<?php

namespace App\Console\Commands;

use App\Jobs\SendFcmNotificationJob;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class SendStreakRiskAlerts extends Command
{
    protected $signature = 'planape:streak-risk-alerts {--force : Bypass evening hour check for testing}';

    protected $description = 'Send evening streak and Ape HP risk alerts to active cloud users';

    public function handle(): int
    {
        $force = (bool) $this->option('force');
        $sent = 0;

        User::with('settings')
            ->where('current_streak', '>=', 1)
            ->whereHas('fcmTokens')
            ->chunkById(100, function ($users) use ($force, &$sent) {
                foreach ($users as $user) {
                    if ($user->settings && ! $user->settings->notifications_enabled) {
                        continue;
                    }

                    $tz = $user->timezone ?: 'Asia/Kolkata';
                    try {
                        $localNow = now()->setTimezone($tz);
                    } catch (\Throwable) {
                        $localNow = now()->setTimezone('Asia/Kolkata');
                    }

                    if (! $force && ($localNow->hour < 19 || $localNow->hour > 22)) {
                        continue;
                    }

                    $logicalDate = $user->logicalDate();
                    if ($user->last_active_date?->format('Y-m-d') === $logicalDate) {
                        continue;
                    }

                    $cacheKey = "streak_risk_alert:{$user->id}:{$logicalDate}";
                    if (! $force && ! Cache::add($cacheKey, true, now()->addHours(20))) {
                        continue;
                    }

                    SendFcmNotificationJob::dispatch(
                        $user->id,
                        "Keep your {$user->current_streak}-day streak alive!",
                        'Check off one quick win before tonight ends to protect your Ape HP and streak.',
                        ['type' => 'streak_risk', 'streak' => (string) $user->current_streak]
                    );
                    $sent++;
                }
            });

        $this->info("Queued {$sent} streak risk alert(s).");

        return self::SUCCESS;
    }
}
