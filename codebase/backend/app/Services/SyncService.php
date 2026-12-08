<?php

namespace App\Services;

use App\Models\Budget;
use App\Models\Habit;
use App\Models\HabitLog;
use App\Models\Module;
use App\Models\SyncLog;
use App\Models\Task;
use App\Models\TaskSubtask;
use App\Models\Transaction;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class SyncService
{
    public function __construct(
        private readonly GamificationService $gamification
    ) {}

    /**
     * Reconcile all client offline mutations by UUID (last-write-wins)
     * and return authoritative server deltas since last_synced_at.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function processBatch(User $user, array $payload): array
    {
        $now = now();
        $processed = 0;

        DB::transaction(function () use ($user, $payload, $now, &$processed) {
            foreach ($payload['modules'] ?? [] as $slug) {
                $module = Module::where('slug', $slug)->first();
                if ($module) {
                    $user->modules()->syncWithoutDetaching([
                        $module->id => [
                            'unlocked_via' => 'sync',
                            'unlocked_at' => $now,
                        ],
                    ]);
                    $processed++;
                }
            }

            foreach ($payload['tasks'] ?? [] as $item) {
                if ($this->upsertTask($user, $item)) {
                    $processed++;
                }
            }

            foreach ($payload['subtasks'] ?? [] as $item) {
                if ($this->upsertSubtask($user, $item)) {
                    $processed++;
                }
            }

            foreach ($payload['habits'] ?? [] as $item) {
                if ($this->upsertHabit($user, $item)) {
                    $processed++;
                }
            }

            foreach ($payload['habit_logs'] ?? [] as $item) {
                if ($this->upsertHabitLog($user, $item)) {
                    $processed++;
                }
            }

            foreach ($payload['transactions'] ?? [] as $item) {
                if ($this->upsertTransaction($user, $item)) {
                    $processed++;
                }
            }

            foreach ($payload['budgets'] ?? [] as $item) {
                if ($this->upsertBudget($user, $item)) {
                    $processed++;
                }
            }

            foreach ($payload['gamification_events'] ?? [] as $event) {
                $occurredAt = isset($event['occurred_at'])
                    ? Carbon::parse($event['occurred_at'])->utc()
                    : $now;

                $this->gamification->awardAction(
                    $user,
                    (string) $event['uuid'],
                    (string) $event['event_type'],
                    isset($event['entity_uuid']) ? (string) $event['entity_uuid'] : null,
                    $occurredAt
                );
                $processed++;
            }

            SyncLog::create([
                'user_id' => $user->id,
                'client_batch_id' => (string) ($payload['client_batch_id'] ?? uniqid('batch_', true)),
                'processed_count' => $processed,
                'synced_at' => $now,
            ]);
        });

        $since = isset($payload['last_synced_at']) && $payload['last_synced_at'] !== null
            ? Carbon::parse($payload['last_synced_at'])->utc()
            : null;

        $tasksQuery = Task::where('user_id', $user->id)->with('subtasks');
        $subtasksQuery = TaskSubtask::where('user_id', $user->id);
        $habitsQuery = Habit::where('user_id', $user->id);
        $habitLogsQuery = HabitLog::where('user_id', $user->id);
        $txQuery = Transaction::where('user_id', $user->id);
        $budgetsQuery = Budget::where('user_id', $user->id);

        if ($since) {
            $tasksQuery->where('updated_at', '>=', $since);
            $subtasksQuery->where('updated_at', '>=', $since);
            $habitsQuery->where('updated_at', '>=', $since);
            $habitLogsQuery->where('updated_at', '>=', $since);
            $txQuery->where('updated_at', '>=', $since);
            $budgetsQuery->where('updated_at', '>=', $since);
        }

        return [
            'server_time' => $now->toIso8601String(),
            'processed_count' => $processed,
            'user' => $user->fresh(['settings', 'streak']),
            'unlocked_modules' => $user->modules()->pluck('slug')->values(),
            'owned_skins' => $user->ownedSkinSlugs(),
            'owned_labels' => $user->ownedLabelSlugs(),
            'tasks' => $tasksQuery->orderBy('sort_order')->get(),
            'subtasks' => $subtasksQuery->orderBy('sort_order')->get(),
            'habits' => $habitsQuery->orderBy('created_at')->get(),
            'habit_logs' => $habitLogsQuery->orderByDesc('log_date')->get(),
            'transactions' => $txQuery->orderByDesc('transacted_at')->get(),
            'budgets' => $budgetsQuery->get(),
        ];
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function upsertTask(User $user, array $item): bool
    {
        $uuid = (string) $item['uuid'];
        $clientUpdated = Carbon::parse($item['updated_at'])->utc();

        $existing = Task::where('uuid', $uuid)->first();
        if ($existing && ((int) $existing->user_id !== (int) $user->id || $existing->client_updated_at->gt($clientUpdated))) {
            return false;
        }

        $attributes = [
            'user_id' => $user->id,
            'title' => (string) $item['title'],
            'notes' => $item['notes'] ?? null,
            'priority' => $item['priority'] ?? 'p2',
            'status' => $item['status'] ?? 'todo',
            'is_mit' => (bool) ($item['is_mit'] ?? false),
            'mit_date' => $item['mit_date'] ?? null,
            'tags' => $item['tags'] ?? [],
            'flair_label' => $item['flair_label'] ?? null,
            'due_at' => isset($item['due_at']) ? Carbon::parse($item['due_at'])->utc() : null,
            'reminder_at' => isset($item['reminder_at']) ? Carbon::parse($item['reminder_at'])->utc() : null,
            'is_recurring' => (bool) ($item['is_recurring'] ?? false),
            'recurrence_rule' => $item['recurrence_rule'] ?? null,
            'sort_order' => (int) ($item['sort_order'] ?? 0),
            'completed_at' => isset($item['completed_at']) ? Carbon::parse($item['completed_at'])->utc() : null,
            'client_updated_at' => $clientUpdated,
            'deleted_at' => isset($item['deleted_at']) ? Carbon::parse($item['deleted_at'])->utc() : null,
        ];

        $existing ? $existing->update($attributes) : Task::create(array_merge(['uuid' => $uuid], $attributes));

        return true;
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function upsertSubtask(User $user, array $item): bool
    {
        $uuid = (string) $item['uuid'];
        $clientUpdated = Carbon::parse($item['updated_at'])->utc();

        $existing = TaskSubtask::where('uuid', $uuid)->first();
        if ($existing && ((int) $existing->user_id !== (int) $user->id || $existing->client_updated_at->gt($clientUpdated))) {
            return false;
        }

        $attributes = [
            'task_uuid' => (string) $item['task_uuid'],
            'user_id' => $user->id,
            'title' => (string) $item['title'],
            'is_done' => (bool) ($item['is_done'] ?? false),
            'sort_order' => (int) ($item['sort_order'] ?? 0),
            'client_updated_at' => $clientUpdated,
            'deleted_at' => isset($item['deleted_at']) ? Carbon::parse($item['deleted_at'])->utc() : null,
        ];

        $existing ? $existing->update($attributes) : TaskSubtask::create(array_merge(['uuid' => $uuid], $attributes));

        return true;
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function upsertHabit(User $user, array $item): bool
    {
        $uuid = (string) $item['uuid'];
        $clientUpdated = Carbon::parse($item['updated_at'])->utc();

        $existing = Habit::where('uuid', $uuid)->first();
        if ($existing && ((int) $existing->user_id !== (int) $user->id || $existing->client_updated_at->gt($clientUpdated))) {
            return false;
        }

        $attributes = [
            'user_id' => $user->id,
            'name' => (string) $item['name'],
            'category' => (string) ($item['category'] ?? 'Health'),
            'target_frequency' => (string) ($item['target_frequency'] ?? 'daily'),
            'client_updated_at' => $clientUpdated,
            'deleted_at' => isset($item['deleted_at']) ? Carbon::parse($item['deleted_at'])->utc() : null,
        ];

        $existing ? $existing->update($attributes) : Habit::create(array_merge(['uuid' => $uuid], $attributes));

        return true;
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function upsertHabitLog(User $user, array $item): bool
    {
        $uuid = (string) $item['uuid'];
        $clientUpdated = Carbon::parse($item['updated_at'])->utc();

        $existing = HabitLog::where('uuid', $uuid)->first();
        if ($existing && ((int) $existing->user_id !== (int) $user->id || $existing->client_updated_at->gt($clientUpdated))) {
            return false;
        }

        $attributes = [
            'habit_uuid' => (string) $item['habit_uuid'],
            'user_id' => $user->id,
            'log_date' => (string) $item['log_date'],
            'completed_at' => Carbon::parse($item['completed_at'])->utc(),
            'client_updated_at' => $clientUpdated,
            'deleted_at' => isset($item['deleted_at']) ? Carbon::parse($item['deleted_at'])->utc() : null,
        ];

        if ($existing) {
            $existing->update($attributes);
        } else {
            HabitLog::updateOrCreate(
                ['habit_uuid' => $attributes['habit_uuid'], 'log_date' => $attributes['log_date']],
                array_merge(['uuid' => $uuid], $attributes)
            );
        }

        return true;
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function upsertTransaction(User $user, array $item): bool
    {
        $uuid = (string) $item['uuid'];
        $clientUpdated = Carbon::parse($item['updated_at'])->utc();

        $existing = Transaction::where('uuid', $uuid)->first();
        if ($existing && ((int) $existing->user_id !== (int) $user->id || $existing->client_updated_at->gt($clientUpdated))) {
            return false;
        }

        $attributes = [
            'user_id' => $user->id,
            'type' => (string) $item['type'],
            'amount_paise' => (int) $item['amount_paise'],
            'category' => (string) $item['category'],
            'payment_method' => $item['payment_method'] ?? null,
            'note' => $item['note'] ?? null,
            'is_recurring' => (bool) ($item['is_recurring'] ?? false),
            'recurrence_rule' => $item['recurrence_rule'] ?? null,
            'transacted_at' => Carbon::parse($item['transacted_at'])->utc(),
            'client_updated_at' => $clientUpdated,
            'deleted_at' => isset($item['deleted_at']) ? Carbon::parse($item['deleted_at'])->utc() : null,
        ];

        $existing ? $existing->update($attributes) : Transaction::create(array_merge(['uuid' => $uuid], $attributes));

        return true;
    }

    /**
     * @param  array<string, mixed>  $item
     */
    private function upsertBudget(User $user, array $item): bool
    {
        $uuid = (string) $item['uuid'];
        $clientUpdated = Carbon::parse($item['updated_at'])->utc();

        $existing = Budget::where('uuid', $uuid)->first();
        if ($existing && ((int) $existing->user_id !== (int) $user->id || $existing->client_updated_at->gt($clientUpdated))) {
            return false;
        }

        $attributes = [
            'user_id' => $user->id,
            'category' => (string) $item['category'],
            'amount_paise' => (int) $item['amount_paise'],
            'month_year' => (string) $item['month_year'],
            'client_updated_at' => $clientUpdated,
            'deleted_at' => isset($item['deleted_at']) ? Carbon::parse($item['deleted_at'])->utc() : null,
        ];

        if ($existing) {
            $existing->update($attributes);
        } else {
            Budget::updateOrCreate(
                ['user_id' => $user->id, 'category' => $attributes['category'], 'month_year' => $attributes['month_year']],
                array_merge(['uuid' => $uuid], $attributes)
            );
        }

        return true;
    }
}
