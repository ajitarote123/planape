<?php

namespace App\Http\Controllers\Api\V1\Tasks;

use App\Http\Controllers\Controller;
use App\Models\Task;
use App\Models\TaskSubtask;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class SubtaskController extends Controller
{
    public function store(Request $request, string $taskUuid): JsonResponse
    {
        $userId = $request->user()->id;
        Task::where('uuid', $taskUuid)
            ->where('user_id', $userId)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $validated = $request->validate([
            'uuid' => ['nullable', 'uuid'],
            'title' => ['required', 'string', 'max:500'],
            'sort_order' => ['sometimes', 'integer'],
        ]);

        $subtask = TaskSubtask::create([
            'uuid' => $validated['uuid'] ?? (string) Str::uuid(),
            'task_uuid' => $taskUuid,
            'user_id' => $userId,
            'title' => $validated['title'],
            'is_done' => false,
            'sort_order' => $validated['sort_order'] ?? 0,
            'client_updated_at' => now(),
        ]);

        return response()->json(['subtask' => $subtask], 201);
    }

    public function update(Request $request, string $uuid): JsonResponse
    {
        $subtask = TaskSubtask::where('uuid', $uuid)
            ->where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $validated = $request->validate([
            'title' => ['sometimes', 'string', 'max:500'],
            'is_done' => ['sometimes', 'boolean'],
            'sort_order' => ['sometimes', 'integer'],
        ]);

        $subtask->update(array_merge($validated, [
            'client_updated_at' => now(),
        ]));

        return response()->json(['subtask' => $subtask->fresh()]);
    }

    public function destroy(Request $request, string $uuid): JsonResponse
    {
        $subtask = TaskSubtask::where('uuid', $uuid)
            ->where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $subtask->update([
            'deleted_at' => now(),
            'client_updated_at' => now(),
        ]);

        return response()->json(['message' => 'Subtask deleted']);
    }
}
