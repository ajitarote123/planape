<?php

namespace App\Console\Commands;

use App\Jobs\SendFcmNotificationJob;
use App\Models\Task;
use Illuminate\Console\Command;

class DispatchDueReminders extends Command
{
    protected $signature = 'planape:dispatch-reminders';
    protected $description = 'Queue FCM push notifications for due task reminders';

    public function handle(): int
    {
        $dueTasks = Task::where('status', 'todo')
            ->whereNull('deleted_at')
            ->whereNotNull('reminder_at')
            ->whereNull('reminder_sent_at')
            ->where('reminder_at', '<=', now())
            ->get();

        foreach ($dueTasks as $task) {
            $task->update(['reminder_sent_at' => now()]);

            SendFcmNotificationJob::dispatch(
                $task->user_id,
                '🔔 Task Reminder — PlanApe',
                $task->title,
                ['route' => '/planner', 'task_uuid' => $task->uuid]
            );
        }

        $this->info("Dispatched {$dueTasks->count()} reminders.");

        return self::SUCCESS;
    }
}
