<?php

namespace App\Console\Commands;

use App\Jobs\SendFcmNotificationJob;
use App\Models\Habit;
use App\Models\HabitLog;
use App\Models\Task;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

class ProcessNightlyRpgRollover extends Command
{
    protected $signature = 'planape:nightly-rpg-rollover {--date= : Override yesterday logical date (Y-m-d)} {--force : Bypass hour/dedupe checks}';

    protected $description = 'Apply forgiving nightly rollover HP damage for missed due tasks and unskipped habits';

    public function handle(): int
    {
        $dateOverride = $this->option('date');
        $force = (bool) $this->option('force');
        $processed = 0;

        $taskDmg = (int) config('planape.rpg.rollover_task_damage', 10);
        $habitDmg = (int) config('planape.rpg.rollover_habit_damage', 8);
        $maxDamage = (int) config('planape.rpg.max_daily_rollover_damage', 35);

        User::with('settings')->chunkById(100, function ($users) use ($dateOverride, $force, $taskDmg, $habitDmg, $maxDamage, &$processed) {
            foreach ($users as $user) {
                $tz = $user->timezone ?: 'Asia/Kolkata';
                try {
                    $localNow = now()->setTimezone($tz);
                } catch (\Throwable) {
                    $localNow = now()->setTimezone('Asia/Kolkata');
                    $tz = 'Asia/Kolkata';
                }

                // Trigger rollover around 2:00 AM local time (night-owl grace cutoff) unless forced
                if (! $force && $localNow->hour !== 2) {
                    continue;
                }

                $yesterday = $dateOverride
                    ? Carbon::parse($dateOverride, $tz)->toDateString()
                    : Carbon::parse($user->logicalDate(), $tz)->subDay()->toDateString();

                $cacheKey = "rpg_rollover:{$user->id}:{$yesterday}";
                if (! $force && ! Cache::add($cacheKey, true, now()->addDays(3))) {
                    continue;
                }

                // Boss Shield blocks rollover retaliation damage completely
                if ($user->boss_shield_until && $user->boss_shield_until->isFuture()) {
                    $processed++;
                    continue;
                }

                $dayStartUtc = Carbon::parse($yesterday, $tz)->addHours(2)->utc();
                $dayEndUtc = $dayStartUtc->copy()->addDay();

                $missedTasks = Task::where('user_id', $user->id)
                    ->whereNull('deleted_at')
                    ->where('status', 'todo')
                    ->whereNotNull('due_at')
                    ->whereBetween('due_at', [$dayStartUtc, $dayEndUtc])
                    ->count();

                $activeHabits = Habit::where('user_id', $user->id)
                    ->whereNull('deleted_at')
                    ->whereNull('archived_at')
                    ->where(function ($q) use ($dayEndUtc) {
                        $q->whereNull('created_at')->orWhere('created_at', '<=', $dayEndUtc);
                    })
                    ->pluck('uuid')
                    ->all();

                $missedHabits = 0;
                if (! empty($activeHabits)) {
                    $loggedHabits = HabitLog::where('user_id', $user->id)
                        ->whereIn('habit_uuid', $activeHabits)
                        ->whereDate('log_date', $yesterday)
                        ->pluck('habit_uuid')
                        ->all();

                    $missedHabits = count(array_diff($activeHabits, $loggedHabits));
                }

                $damage = min($maxDamage, ($missedTasks * $taskDmg) + ($missedHabits * $habitDmg));

                if ($damage > 0) {
                    $user->hp = max(0, (int) $user->hp - $damage);
                    $becameExhausted = false;

                    if ($user->hp === 0 && ! $user->is_exhausted) {
                        $user->is_exhausted = true;
                        $user->exhausted_recovery_count = 0;
                        $becameExhausted = true;
                    }

                    // Never drop levels, unlocked modules, or earned badges!
                    $user->save();

                    if ($becameExhausted && (! $user->settings || $user->settings->notifications_enabled) && $user->fcmTokens()->exists()) {
                        SendFcmNotificationJob::dispatch(
                            $user->id,
                            'Your PlanApe is Exhausted!',
                            'Complete 2 quick tasks or drink a Healing Potion to bounce back above 0 HP.',
                            ['type' => 'exhausted_state']
                        );
                    }
                }

                $processed++;
            }
        });

        $this->info("Processed nightly RPG rollover for {$processed} user(s).");

        return self::SUCCESS;
    }
}
