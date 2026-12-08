<?php

namespace App\Console\Commands;

use App\Models\Task;
use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class ProcessRecurringEntries extends Command
{
    protected $signature = 'planape:process-recurring';
    protected $description = 'Spawn next occurrences for completed recurring tasks';

    public function handle(): int
    {
        $spawned = 0;

        $tasks = Task::where('is_recurring', true)
            ->where('status', 'done')
            ->whereNull('deleted_at')
            ->whereNotNull('recurrence_rule')
            ->get();

        foreach ($tasks as $task) {
            $baseDue = $task->due_at ? Carbon::instance($task->due_at) : now();
            $nextDue = match ($task->recurrence_rule) {
                'daily' => $baseDue->copy()->addDay(),
                'weekdays' => $baseDue->copy()->addWeekday(),
                'weekly' => $baseDue->copy()->addWeek(),
                'monthly' => $baseDue->copy()->addMonth(),
                default => null,
            };

            if (!$nextDue || $nextDue->isFuture() && $task->completed_at && $task->completed_at->isToday()) {
                // Only roll over if not already rolled or spawn fresh occurrence once
            }

            if ($nextDue) {
                $task->update(['is_recurring' => false, 'client_updated_at' => now()]);
                Task::create([
                    'uuid' => (string) Str::uuid(),
                    'user_id' => $task->user_id,
                    'title' => $task->title,
                    'notes' => $task->notes,
                    'priority' => $task->priority,
                    'status' => 'todo',
                    'is_mit' => false,
                    'tags' => $task->tags,
                    'flair_label' => $task->flair_label,
                    'due_at' => $nextDue,
                    'reminder_at' => $task->reminder_at ? $nextDue->copy() : null,
                    'is_recurring' => true,
                    'recurrence_rule' => $task->recurrence_rule,
                    'sort_order' => $task->sort_order,
                    'client_updated_at' => now(),
                ]);
                $spawned++;
            }
        }

        $this->info("Spawned {$spawned} recurring tasks.");

        return self::SUCCESS;
    }
}
