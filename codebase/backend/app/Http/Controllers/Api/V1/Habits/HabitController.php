<?php

namespace App\Http\Controllers\Api\V1\Habits;

use App\Http\Controllers\Controller;
use App\Models\Habit;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class HabitController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $habits = Habit::where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->with(['logs' => function ($query) {
                $query->where('log_date', '>=', now()->subDays(90)->toDateString())
                    ->orderBy('log_date');
            }])
            ->orderBy('created_at')
            ->get();

        return response()->json(['habits' => $habits]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'uuid' => ['nullable', 'uuid'],
            'name' => ['required', 'string', 'max:200'],
            'category' => ['sometimes', 'string', 'max:64'],
            'target_frequency' => ['sometimes', 'in:daily,weekdays,weekly'],
        ]);

        $habit = Habit::create([
            'uuid' => $validated['uuid'] ?? (string) Str::uuid(),
            'user_id' => $request->user()->id,
            'name' => $validated['name'],
            'category' => $validated['category'] ?? 'Health',
            'target_frequency' => $validated['target_frequency'] ?? 'daily',
            'client_updated_at' => now(),
        ]);

        return response()->json(['habit' => $habit->load('logs')], 201);
    }

    public function update(Request $request, string $uuid): JsonResponse
    {
        $habit = Habit::where('uuid', $uuid)
            ->where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:200'],
            'category' => ['sometimes', 'string', 'max:64'],
            'target_frequency' => ['sometimes', 'in:daily,weekdays,weekly'],
        ]);

        $habit->update(array_merge($validated, [
            'client_updated_at' => now(),
        ]));

        return response()->json(['habit' => $habit->fresh('logs')]);
    }

    public function destroy(Request $request, string $uuid): JsonResponse
    {
        $habit = Habit::where('uuid', $uuid)
            ->where('user_id', $request->user()->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $habit->update([
            'deleted_at' => now(),
            'client_updated_at' => now(),
        ]);

        return response()->json(['message' => 'Habit deleted']);
    }
}
