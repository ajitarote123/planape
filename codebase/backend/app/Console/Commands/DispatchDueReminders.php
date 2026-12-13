<?php

namespace App\Console\Commands;

use App\Jobs\SendFcmNotificationJob;
use App\Models\Task;
use Illuminate\Console\Command;

class DispatchDueReminders extends Command
{
    protected $signature = 'planape:dispatch-reminders';

    protected $description = 'Dispatch privacy-safe FCM push reminders for tasks whose reminder_at is due';

    public function handle(): int
    {
        $dueTasks = Task::with('user.settings')
            ->whereNull('deleted_at')
            ->where('status', 'todo')
            ->whereNotNull('reminder_at')
            ->whereNull('reminder_sent_at')
            ->where('reminder_at', '<=', now())
            ->whereHas('user.fcmTokens')
            ->limit(200)
            ->get();

        $dispatched = 0;

        foreach ($dueTasks as $task) {
            $user = $task->user;
            if (! $user || ($user->settings && ! $user->settings->notifications_enabled)) {
                continue;
            }

            SendFcmNotificationJob::dispatch(
                $user->id,
                'PlanApe Reminder',
                'You have a scheduled focus item ready right now.',
                [
                    'type' => 'task_reminder',
                    'task_uuid' => $task->uuid,
                ]
            );

            $task->reminder_sent_at = now();
            $task->save();
            $dispatched++;
        }

        $this->info("Dispatched {$dispatched} task reminder(s).");

        return self::SUCCESS;
    }
}
