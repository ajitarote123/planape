<?php

namespace App\Http\Controllers\Api\V1\Sync;

use App\Http\Controllers\Controller;
use App\Models\Budget;
use App\Models\Habit;
use App\Models\HabitLog;
use App\Models\SavingsJar;
use App\Models\SyncLog;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use App\Services\BadgeEvaluatorService;
use App\Services\ModuleService;
use App\Services\RpgService;
use App\Services\UserBootstrapService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use InvalidArgumentException;

class SyncController extends Controller
{
    public function __construct(
        private readonly UserBootstrapService $bootstrap,
        private readonly ModuleService $modules,
        private readonly RpgService $rpg,
        private readonly BadgeEvaluatorService $badges,
    ) {}

    public function batch(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);

        $validated = $request->validate([
            'last_synced_at' => ['nullable', 'date'],

            'tasks' => ['sometimes', 'array', 'max:500'],
            'tasks.*.uuid' => ['required', 'uuid'],
            'tasks.*.ciphertext' => ['required', 'string'],
            'tasks.*.encryption_iv' => ['required', 'string', 'max:64'],
            'tasks.*.status' => ['sometimes', Rule::in(['todo', 'done'])],
            'tasks.*.due_at' => ['nullable', 'date'],
            'tasks.*.reminder_at' => ['nullable', 'date'],
            'tasks.*.is_recurring' => ['sometimes', 'boolean'],
            'tasks.*.recurrence_rule' => ['nullable', 'string', 'max:64'],
            'tasks.*.sort_order' => ['sometimes', 'integer'],
            'tasks.*.completed_at' => ['nullable', 'date'],
            'tasks.*.created_at' => ['nullable', 'date'],
            'tasks.*.updated_at' => ['nullable', 'date'],
            'tasks.*.deleted_at' => ['nullable', 'date'],

            'habits' => ['sometimes', 'array', 'max:200'],
            'habits.*.uuid' => ['required', 'uuid'],
            'habits.*.ciphertext' => ['required', 'string'],
            'habits.*.encryption_iv' => ['required', 'string', 'max:64'],
            'habits.*.current_streak' => ['sometimes', 'integer', 'min:0'],
            'habits.*.longest_streak' => ['sometimes', 'integer', 'min:0'],
            'habits.*.archived_at' => ['nullable', 'date'],
            'habits.*.created_at' => ['nullable', 'date'],
            'habits.*.updated_at' => ['nullable', 'date'],
            'habits.*.deleted_at' => ['nullable', 'date'],

            'habit_logs' => ['sometimes', 'array', 'max:1000'],
            'habit_logs.*.uuid' => ['required', 'uuid'],
            'habit_logs.*.habit_uuid' => ['required', 'uuid'],
            'habit_logs.*.log_date' => ['required', 'date_format:Y-m-d'],
            'habit_logs.*.status' => ['sometimes', Rule::in(['done', 'rest'])],
            'habit_logs.*.completed_at' => ['nullable', 'date'],
            'habit_logs.*.updated_at' => ['nullable', 'date'],

            'transactions' => ['sometimes', 'array', 'max:1000'],
            'transactions.*.uuid' => ['required', 'uuid'],
            'transactions.*.ciphertext' => ['required', 'string'],
            'transactions.*.encryption_iv' => ['required', 'string', 'max:64'],
            'transactions.*.type' => ['sometimes', Rule::in(['income', 'expense'])],
            'transactions.*.transacted_at' => ['required', 'date'],
            'transactions.*.created_at' => ['nullable', 'date'],
            'transactions.*.updated_at' => ['nullable', 'date'],
            'transactions.*.deleted_at' => ['nullable', 'date'],

            'budgets' => ['sometimes', 'array', 'max:200'],
            'budgets.*.uuid' => ['required', 'uuid'],
            'budgets.*.ciphertext' => ['required', 'string'],
            'budgets.*.encryption_iv' => ['required', 'string', 'max:64'],
            'budgets.*.month_year' => ['required', 'string', 'regex:/^\d{4}-\d{2}$/'],
            'budgets.*.alert_80_sent_at' => ['nullable', 'date'],
            'budgets.*.created_at' => ['nullable', 'date'],
            'budgets.*.updated_at' => ['nullable', 'date'],
            'budgets.*.deleted_at' => ['nullable', 'date'],

            'savings_jars' => ['sometimes', 'array', 'max:200'],
            'savings_jars.*.uuid' => ['required', 'uuid'],
            'savings_jars.*.ciphertext' => ['required', 'string'],
            'savings_jars.*.encryption_iv' => ['required', 'string', 'max:64'],
            'savings_jars.*.created_at' => ['nullable', 'date'],
            'savings_jars.*.updated_at' => ['nullable', 'date'],
            'savings_jars.*.deleted_at' => ['nullable', 'date'],

            'gamification_events' => ['sometimes', 'array', 'max:200'],
            'gamification_events.*.uuid' => ['required', 'uuid'],
            'gamification_events.*.event_type' => ['required', 'string', 'max:32'],
            'gamification_events.*.entity_uuid' => ['nullable', 'uuid'],
            'gamification_events.*.occurred_at' => ['nullable', 'date'],

            'settings' => ['sometimes', 'array'],
            'settings.color_mode' => ['sometimes', Rule::in(['light', 'dark', 'system'])],
            'settings.sound_enabled' => ['sometimes', 'boolean'],
            'settings.haptics_enabled' => ['sometimes', 'boolean'],
            'settings.privacy_blur' => ['sometimes', 'boolean'],
            'settings.currency' => ['sometimes', Rule::in(['INR', 'USD', 'EUR'])],
            'settings.monthly_spend_limit_paise' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'settings.money_tier' => ['sometimes', 'integer', Rule::in([1, 2])],
            'settings.today_power_up' => ['sometimes', 'boolean'],
            'settings.power_up_hidden' => ['sometimes', 'boolean'],
            'settings.notifications_enabled' => ['sometimes', 'boolean'],
            'unlocked_modules' => ['sometimes', 'array', 'max:20'],
            'unlocked_modules.*.slug' => ['required', 'string', 'max:40'],
            'unlocked_modules.*.unlocked_via' => ['nullable', 'string', 'max:32'],
        ]);

        $serverTime = now()->utc();
        $lastSyncedAt = $this->parseUtc($validated['last_synced_at'] ?? null);

        $conflicts = [];
        $pushedCount = 0;

        $syncSummary = [
            'events_processed' => 0,
            'coins_awarded' => 0,
            'coins_auto_repaid' => 0,
            'xp_awarded' => 0,
            'boss_damage_dealt' => 0,
            'leveled_up' => false,
        ];
        $newChests = [];

        DB::transaction(function () use (
            $user,
            $validated,
            $serverTime,
            &$conflicts,
            &$pushedCount,
            &$syncSummary,
            &$newChests
        ) {
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

            // 1. E2EE Tasks LWW upsert
            foreach ($validated['tasks'] ?? [] as $item) {
                $pushedCount++;
                $uuid = Str::lower((string) $item['uuid']);
                $clientUpdated = $this->parseUtc($item['updated_at'] ?? null) ?? $serverTime;
                $existing = Task::where('uuid', $uuid)->first();

                if ($existing && $existing->user_id !== $lockedUser->id) {
                    continue;
                }
                if ($existing && $existing->updated_at && $existing->updated_at->gt($clientUpdated)) {
                    $conflicts[] = [
                        'entity_type' => 'task',
                        'uuid' => $existing->uuid,
                        'server_record' => $existing->toSyncArray(),
                    ];
                    continue;
                }

                $previousReminderAt = $existing?->reminder_at?->utc()->toIso8601String();
                $model = $existing ?? new Task(['uuid' => $uuid, 'user_id' => $lockedUser->id]);
                $model->ciphertext = $item['ciphertext'];
                $model->encryption_iv = $item['encryption_iv'];
                $model->status = $item['status'] ?? 'todo';
                $model->due_at = $this->parseUtc($item['due_at'] ?? null);
                $model->reminder_at = $this->parseUtc($item['reminder_at'] ?? null);
                if ($existing && $previousReminderAt !== $model->reminder_at?->utc()->toIso8601String()) {
                    $model->reminder_sent_at = null;
                }
                $model->is_recurring = (bool) ($item['is_recurring'] ?? false);
                $model->recurrence_rule = $item['recurrence_rule'] ?? null;
                $model->sort_order = (int) ($item['sort_order'] ?? 0);
                $model->completed_at = $this->parseUtc($item['completed_at'] ?? null);
                $model->created_at = $model->created_at ?? ($this->parseUtc($item['created_at'] ?? null) ?? $clientUpdated);
                $model->updated_at = $clientUpdated;
                $model->deleted_at = $this->parseUtc($item['deleted_at'] ?? null);
                $model->save();
            }

            // 2. E2EE Habits LWW upsert
            foreach ($validated['habits'] ?? [] as $item) {
                $pushedCount++;
                $uuid = Str::lower((string) $item['uuid']);
                $clientUpdated = $this->parseUtc($item['updated_at'] ?? null) ?? $serverTime;
                $existing = Habit::where('uuid', $uuid)->first();

                if ($existing && $existing->user_id !== $lockedUser->id) {
                    continue;
                }
                if ($existing && $existing->updated_at && $existing->updated_at->gt($clientUpdated)) {
                    $conflicts[] = [
                        'entity_type' => 'habit',
                        'uuid' => $existing->uuid,
                        'server_record' => $existing->toSyncArray(),
                    ];
                    continue;
                }

                $model = $existing ?? new Habit(['uuid' => $uuid, 'user_id' => $lockedUser->id]);
                $model->ciphertext = $item['ciphertext'];
                $model->encryption_iv = $item['encryption_iv'];
                $model->current_streak = (int) ($item['current_streak'] ?? 0);
                $model->longest_streak = (int) ($item['longest_streak'] ?? 0);
                $model->archived_at = $this->parseUtc($item['archived_at'] ?? null);
                $model->created_at = $model->created_at ?? ($this->parseUtc($item['created_at'] ?? null) ?? $clientUpdated);
                $model->updated_at = $clientUpdated;
                $model->deleted_at = $this->parseUtc($item['deleted_at'] ?? null);
                $model->save();
            }

            // 3. Habit Logs (keyed by unique [habit_uuid, log_date] and unique uuid)
            foreach ($validated['habit_logs'] ?? [] as $item) {
                $pushedCount++;
                $logUuid = Str::lower((string) $item['uuid']);
                $habitUuid = Str::lower((string) $item['habit_uuid']);

                if (Habit::where('uuid', $habitUuid)->where('user_id', '!=', $lockedUser->id)->exists()) {
                    continue;
                }

                $byUuid = HabitLog::where('uuid', $logUuid)->first();
                $byComposite = HabitLog::where('habit_uuid', $habitUuid)
                    ->whereDate('log_date', $item['log_date'])
                    ->first();

                if (($byUuid && $byUuid->user_id !== $lockedUser->id) || ($byComposite && $byComposite->user_id !== $lockedUser->id)) {
                    continue;
                }

                $existing = $byComposite ?? $byUuid;
                $clientUpdated = $this->parseUtc($item['updated_at'] ?? null);

                if ($existing && $clientUpdated && $existing->updated_at && $existing->updated_at->gt($clientUpdated)) {
                    $conflicts[] = [
                        'entity_type' => 'habit_log',
                        'uuid' => $existing->uuid,
                        'server_record' => $existing->toSyncArray(),
                    ];
                    continue;
                }

                $completedAt = $this->parseUtc($item['completed_at'] ?? null) ?? $serverTime;

                if ($existing) {
                    $existing->log_date = $item['log_date'];
                    $existing->status = $item['status'] ?? 'done';
                    $existing->completed_at = $completedAt;
                    $existing->save();
                } else {
                    HabitLog::create([
                        'uuid' => $logUuid,
                        'habit_uuid' => $habitUuid,
                        'user_id' => $lockedUser->id,
                        'log_date' => $item['log_date'],
                        'status' => $item['status'] ?? 'done',
                        'completed_at' => $completedAt,
                    ]);
                }
            }

            // 4. E2EE Transactions LWW upsert
            foreach ($validated['transactions'] ?? [] as $item) {
                $pushedCount++;
                $uuid = Str::lower((string) $item['uuid']);
                $clientUpdated = $this->parseUtc($item['updated_at'] ?? null) ?? $serverTime;
                $existing = Transaction::where('uuid', $uuid)->first();

                if ($existing && $existing->user_id !== $lockedUser->id) {
                    continue;
                }
                if ($existing && $existing->updated_at && $existing->updated_at->gt($clientUpdated)) {
                    $conflicts[] = [
                        'entity_type' => 'transaction',
                        'uuid' => $existing->uuid,
                        'server_record' => $existing->toSyncArray(),
                    ];
                    continue;
                }

                $model = $existing ?? new Transaction(['uuid' => $uuid, 'user_id' => $lockedUser->id]);
                $model->ciphertext = $item['ciphertext'];
                $model->encryption_iv = $item['encryption_iv'];
                $model->type = $item['type'] ?? 'expense';
                $model->transacted_at = $this->parseUtc($item['transacted_at']) ?? $serverTime;
                $model->created_at = $model->created_at ?? ($this->parseUtc($item['created_at'] ?? null) ?? $clientUpdated);
                $model->updated_at = $clientUpdated;
                $model->deleted_at = $this->parseUtc($item['deleted_at'] ?? null);
                $model->save();
            }

            // 5. E2EE Budgets LWW upsert
            foreach ($validated['budgets'] ?? [] as $item) {
                $pushedCount++;
                $uuid = Str::lower((string) $item['uuid']);
                $clientUpdated = $this->parseUtc($item['updated_at'] ?? null) ?? $serverTime;
                $existing = Budget::where('uuid', $uuid)->first();

                if ($existing && $existing->user_id !== $lockedUser->id) {
                    continue;
                }
                if ($existing && $existing->updated_at && $existing->updated_at->gt($clientUpdated)) {
                    $conflicts[] = [
                        'entity_type' => 'budget',
                        'uuid' => $existing->uuid,
                        'server_record' => $existing->toSyncArray(),
                    ];
                    continue;
                }

                $model = $existing ?? new Budget(['uuid' => $uuid, 'user_id' => $lockedUser->id]);
                $model->ciphertext = $item['ciphertext'];
                $model->encryption_iv = $item['encryption_iv'];
                $model->month_year = $item['month_year'];
                if (array_key_exists('alert_80_sent_at', $item)) {
                    $model->alert_80_sent_at = $this->parseUtc($item['alert_80_sent_at']);
                }
                $model->created_at = $model->created_at ?? ($this->parseUtc($item['created_at'] ?? null) ?? $clientUpdated);
                $model->updated_at = $clientUpdated;
                $model->deleted_at = $this->parseUtc($item['deleted_at'] ?? null);
                $model->save();
            }

            // 6. E2EE Savings Jars LWW upsert
            foreach ($validated['savings_jars'] ?? [] as $item) {
                $pushedCount++;
                $uuid = Str::lower((string) $item['uuid']);
                $clientUpdated = $this->parseUtc($item['updated_at'] ?? null) ?? $serverTime;
                $existing = SavingsJar::where('uuid', $uuid)->first();

                if ($existing && $existing->user_id !== $lockedUser->id) {
                    continue;
                }
                if ($existing && $existing->updated_at && $existing->updated_at->gt($clientUpdated)) {
                    $conflicts[] = [
                        'entity_type' => 'savings_jar',
                        'uuid' => $existing->uuid,
                        'server_record' => $existing->toSyncArray(),
                    ];
                    continue;
                }

                $model = $existing ?? new SavingsJar(['uuid' => $uuid, 'user_id' => $lockedUser->id]);
                $model->ciphertext = $item['ciphertext'];
                $model->encryption_iv = $item['encryption_iv'];
                $model->created_at = $model->created_at ?? ($this->parseUtc($item['created_at'] ?? null) ?? $clientUpdated);
                $model->updated_at = $clientUpdated;
                $model->deleted_at = $this->parseUtc($item['deleted_at'] ?? null);
                $model->save();
            }

            // 7. Optional partial settings merge (non-cosmetic preferences only)
            if (! empty($validated['settings']) && is_array($validated['settings'])) {
                $settings = $lockedUser->settings()->first();
                if ($settings) {
                    $allowed = [
                        'color_mode', 'sound_enabled', 'haptics_enabled', 'privacy_blur',
                        'currency', 'monthly_spend_limit_paise', 'money_tier',
                        'today_power_up', 'power_up_hidden', 'notifications_enabled',
                    ];
                    foreach ($allowed as $key) {
                        if (array_key_exists($key, $validated['settings'])) {
                            $settings->{$key} = $validated['settings'][$key];
                        }
                    }
                    $settings->save();
                }
            }

            // 8. Optional unlocked modules guest-to-cloud merge
            foreach ($validated['unlocked_modules'] ?? [] as $mod) {
                $via = $mod['unlocked_via'] ?? 'sync_restore';
                try {
                    $unlockRes = $this->modules->unlock($lockedUser, $mod['slug'], $via);
                    foreach ($unlockRes['new_chests'] as $chest) {
                        $newChests[] = $chest;
                    }
                } catch (\Throwable) {
                    // Ignore unknown slugs safely
                }
            }

            // 9. Idempotent server-validated gamification events
            foreach ($validated['gamification_events'] ?? [] as $event) {
                try {
                    $event['uuid'] = Str::lower((string) $event['uuid']);
                    if (! empty($event['entity_uuid'])) {
                        $event['entity_uuid'] = Str::lower((string) $event['entity_uuid']);
                    }
                    $res = $this->rpg->processGamificationEvent($lockedUser, $event);
                } catch (InvalidArgumentException) {
                    continue;
                }

                if ($res['processed']) {
                    $syncSummary['events_processed']++;
                    $syncSummary['coins_awarded'] += $res['coins_awarded'];
                    $syncSummary['coins_auto_repaid'] += $res['coins_auto_repaid'];
                    $syncSummary['xp_awarded'] += $res['xp_awarded'];
                    $syncSummary['boss_damage_dealt'] += $res['boss_damage'];
                    if ($res['leveled_up']) {
                        $syncSummary['leveled_up'] = true;
                    }
                    foreach ($res['new_chests'] as $chest) {
                        $newChests[] = $chest;
                    }
                }
            }
        });

        $user->refresh();
        $user->load('settings');

        $badgeEval = $this->badges->evaluate($user);
        $user->refresh();
        $user->load('settings');

        // Delta pull since last_synced_at
        $tasks = $user->tasks()
            ->when($lastSyncedAt, fn ($q) => $q->where('updated_at', '>=', $lastSyncedAt))
            ->get()->map->toSyncArray()->values();

        $habits = $user->habits()
            ->when($lastSyncedAt, fn ($q) => $q->where('updated_at', '>=', $lastSyncedAt))
            ->get()->map->toSyncArray()->values();

        $habitLogs = $user->habitLogs()
            ->when($lastSyncedAt, fn ($q) => $q->where('updated_at', '>=', $lastSyncedAt))
            ->get()->map->toSyncArray()->values();

        $transactions = $user->transactions()
            ->when($lastSyncedAt, fn ($q) => $q->where('updated_at', '>=', $lastSyncedAt))
            ->get()->map->toSyncArray()->values();

        $budgets = $user->budgets()
            ->when($lastSyncedAt, fn ($q) => $q->where('updated_at', '>=', $lastSyncedAt))
            ->get()->map->toSyncArray()->values();

        $savingsJars = $user->savingsJars()
            ->when($lastSyncedAt, fn ($q) => $q->where('updated_at', '>=', $lastSyncedAt))
            ->get()->map->toSyncArray()->values();

        $pulledCount = $tasks->count() + $habits->count() + $habitLogs->count()
            + $transactions->count() + $budgets->count() + $savingsJars->count();

        SyncLog::create([
            'user_id' => $user->id,
            'items_pushed' => $pushedCount,
            'items_pulled' => $pulledCount,
            'events_processed' => $syncSummary['events_processed'],
            'synced_at' => $serverTime,
        ]);

        $rpgSnapshot = $this->rpg->buildRpgSnapshot($user);

        return response()->json([
            'server_time' => $serverTime->toIso8601String(),
            'tasks' => $tasks,
            'habits' => $habits,
            'habit_logs' => $habitLogs,
            'transactions' => $transactions,
            'budgets' => $budgets,
            'savings_jars' => $savingsJars,
            'conflicts' => $conflicts,
            'user' => $user->toApiArray(),
            'settings' => $user->settings->toApiArray(),
            'modules' => $this->modules->listForUser($user),
            'rpg' => $rpgSnapshot['rpg'],
            'daily_quests' => $rpgSnapshot['daily_quests'],
            'active_boss' => $rpgSnapshot['active_boss'],
            'unopened_chests' => $rpgSnapshot['unopened_chests'],
            'badges' => $rpgSnapshot['badges'],
            'sync_summary' => $syncSummary,
            'new_chests' => $newChests,
            'new_badges' => $badgeEval['new_badges'],
            'newly_unlocked_skins' => $badgeEval['newly_unlocked_skins'],
            'newly_unlocked_outfits' => $badgeEval['newly_unlocked_outfits'],
        ]);
    }

    private function parseUtc(?string $value): ?Carbon
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        return Carbon::parse($value)->utc();
    }
}
