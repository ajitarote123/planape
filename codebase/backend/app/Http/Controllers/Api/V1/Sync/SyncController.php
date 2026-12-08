<?php

namespace App\Http\Controllers\Api\V1\Sync;

use App\Http\Controllers\Controller;
use App\Services\SyncService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SyncController extends Controller
{
    public function batch(Request $request, SyncService $sync): JsonResponse
    {
        $validated = $request->validate([
            'client_batch_id' => ['nullable', 'string', 'max:128'],
            'last_synced_at' => ['nullable', 'date'],
            'modules' => ['sometimes', 'array'],
            'modules.*' => ['string'],
            'tasks' => ['sometimes', 'array'],
            'tasks.*.uuid' => ['required', 'uuid'],
            'tasks.*.title' => ['required', 'string', 'max:500'],
            'tasks.*.updated_at' => ['required', 'date'],
            'subtasks' => ['sometimes', 'array'],
            'subtasks.*.uuid' => ['required', 'uuid'],
            'subtasks.*.task_uuid' => ['required', 'uuid'],
            'subtasks.*.title' => ['required', 'string', 'max:500'],
            'subtasks.*.updated_at' => ['required', 'date'],
            'habits' => ['sometimes', 'array'],
            'habits.*.uuid' => ['required', 'uuid'],
            'habits.*.name' => ['required', 'string', 'max:200'],
            'habits.*.updated_at' => ['required', 'date'],
            'habit_logs' => ['sometimes', 'array'],
            'habit_logs.*.uuid' => ['required', 'uuid'],
            'habit_logs.*.habit_uuid' => ['required', 'uuid'],
            'habit_logs.*.log_date' => ['required', 'date_format:Y-m-d'],
            'habit_logs.*.completed_at' => ['required', 'date'],
            'habit_logs.*.updated_at' => ['required', 'date'],
            'transactions' => ['sometimes', 'array'],
            'transactions.*.uuid' => ['required', 'uuid'],
            'transactions.*.type' => ['required', 'in:income,expense'],
            'transactions.*.amount_paise' => ['required', 'integer', 'min:1'],
            'transactions.*.category' => ['required', 'string', 'max:100'],
            'transactions.*.transacted_at' => ['required', 'date'],
            'transactions.*.updated_at' => ['required', 'date'],
            'budgets' => ['sometimes', 'array'],
            'budgets.*.uuid' => ['required', 'uuid'],
            'budgets.*.category' => ['required', 'string', 'max:100'],
            'budgets.*.amount_paise' => ['required', 'integer', 'min:1'],
            'budgets.*.month_year' => ['required', 'regex:/^\d{4}-\d{2}$/'],
            'budgets.*.updated_at' => ['required', 'date'],
            'gamification_events' => ['sometimes', 'array'],
            'gamification_events.*.uuid' => ['required', 'uuid'],
            'gamification_events.*.event_type' => ['required', 'string'],
        ]);

        $result = $sync->processBatch($request->user(), $validated);

        return response()->json($result);
    }
}
