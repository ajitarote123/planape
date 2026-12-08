<?php

namespace App\Http\Controllers\Api\V1\Tasks;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Services\GamificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class TaskController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $tasks = Task::where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->with('subtasks')
            ->orderBy('sort_order')
            ->orderByDesc('created_at')
            ->get();

        return response()->json(['tasks' => $tasks]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'uuid' => ['nullable', 'uuid'],
            'title' => ['required', 'string', 'max:500'],
            'notes' => ['nullable', 'string'],
            'priority' => ['sometimes', 'in:p1,p2,p3'],
            'is_mit' => ['sometimes', 'boolean'],
            'tags' => ['sometimes', 'array'],
            'flair_label' => ['nullable', 'string', 'max:64'],
            'due_at' => ['nullable', 'date'],
            'reminder_at' => ['nullable', 'date'],
            'is_recurring' => ['sometimes', 'boolean'],
            'recurrence_rule' => ['nullable', 'in:daily,weekdays,weekly,monthly'],
            'sort_order' => ['sometimes', 'integer'],
        ]);

        $user = $request->user();
        $uuid = $validated['uuid'] ?? (string) Str::uuid();

        if (($validated['is_mit'] ?? false) && Task::where('user_id', $user->id)->whereNull('deleted_at')->where('status', 'todo')->where('is_mit', true)->count() >= 3) {
            return response()->json(['message' => 'Maximum 3 daily MIT focus tasks allowed.'], 422);
        }

        $task = Task::create([
            'uuid' => $uuid,
            'user_id' => $user->id,
            'title' => $validated['title'],
            'notes' => $validated['notes'] ?? null,
            'priority' => $validated['priority'] ?? 'p2',
            'status' => 'todo',
            'is_mit' => (bool) ($validated['is_mit'] ?? false),
            'mit_date' => ($validated['is_mit'] ?? false) ? now($user->timezone ?: 'Asia/Kolkata')->toDateString() : null,
            'tags' => $validated['tags'] ?? [],
            'flair_label' => $validated['flair_label'] ?? null,
            'due_at' => $validated['due_at'] ?? null,
            'reminder_at' => $validated['reminder_at'] ?? null,
            'is_recurring' => (bool) ($validated['is_recurring'] ?? false),
            'recurrence_rule' => $validated['recurrence_rule'] ?? null,
            'sort_order' => $validated['sort_order'] ?? 0,
            'client_updated_at' => now(),
        ]);

        return response()->json(['task' => $task->load('subtasks')], 201);
    }

    public function update(Request $request, string $uuid, GamificationService $gamification): JsonResponse
    {
        $user = $request->user();
        $task = Task::where('uuid', $uuid)
            ->where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:500'],
            'notes' => ['nullable', 'string'],
            'priority' => ['sometimes', 'in:p1,p2,p3'],
            'status' => ['sometimes', 'in:todo,done'],
            'is_mit' => ['sometimes', 'boolean'],
            'tags' => ['sometimes', 'array'],
            'flair_label' => ['nullable', 'string', 'max:64'],
            'due_at' => ['nullable', 'date'],
            'reminder_at' => ['nullable', 'date'],
            'is_recurring' => ['sometimes', 'boolean'],
            'recurrence_rule' => ['nullable', 'in:daily,weekdays,weekly,monthly'],
            'sort_order' => ['sometimes', 'integer'],
        ]);

        $wasTodo = $task->status === 'todo';
        $nextStatus = $validated['status'] ?? $task->status;

        if (($validated['is_mit'] ?? false) && !$task->is_mit) {
            $mitCount = Task::where('user_id', $user->id)->whereNull('deleted_at')->where('status', 'todo')->where('is_mit', true)->count();
            if ($mitCount >= 3) {
                return response()->json(['message' => 'Maximum 3 daily MIT focus tasks allowed.'], 422);
            }
        }

        $task->update(array_merge($validated, [
            'completed_at' => $nextStatus === 'done' ? ($task->completed_at ?: now()) : null,
            'reminder_sent_at' => array_key_exists('reminder_at', $validated) ? null : $task->reminder_sent_at,
            'client_updated_at' => now(),
        ]));

        if ($wasTodo && $nextStatus === 'done') {
            $eventType = $task->priority === 'p1' ? 'task_done_p1' : 'task_done';
            $gamification->awardAction(
                $user,
                (string) Str::uuid(),
                $eventType,
                $task->uuid,
                now()
            );
        }

        return response()->json([
            'task' => $task->fresh('subtasks'),
            'user' => $user->fresh('streak'),
        ]);
    }

    public function reorder(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ordered_uuids' => ['required', 'array'],
            'ordered_uuids.*' => ['uuid'],
        ]);

        $userId = $request->user()->id;

        foreach ($validated['ordered_uuids'] as $index => $uuid) {
            Task::where('user_id', $userId)
                ->where('uuid', $uuid)
                ->update([
                    'sort_order' => $index,
                    'client_updated_at' => now(),
                ]);
        }

        return response()->json(['message' => 'Reordered']);
    }

    public function destroy(Request $request, string $uuid): JsonResponse
    {
        $task = Task::where('uuid', $uuid)
            ->where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $task->update([
            'deleted_at' => now(),
            'client_updated_at' => now(),
        ]);

        return response()->json(['message' => 'Task deleted']);
    }
}
