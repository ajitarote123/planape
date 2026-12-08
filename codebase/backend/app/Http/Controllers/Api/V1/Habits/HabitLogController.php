<?php

namespace App\Http\Controllers\Api\V1\Habits;

use App\Http\Controllers\Controller;
use App\Models\Habit;
use App\Models\HabitLog;
use App\Services\GamificationService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class HabitLogController extends Controller
{
    public function toggle(Request $request, string $habitUuid, GamificationService $gamification): JsonResponse
    {
        $user = $request->user();
        $habit = Habit::where('uuid', $habitUuid)
            ->where('user_id', $user->id)
            ->whereNull('deleted_at')
            ->firstOrFail();

        $validated = $request->validate([
            'log_date' => ['required', 'date_format:Y-m-d'],
            'uuid' => ['nullable', 'uuid'],
        ]);

        $logDate = $validated['log_date'];
        $existing = HabitLog::where('habit_uuid', $habitUuid)
            ->where('log_date', $logDate)
            ->first();

        $checkedIn = false;

        if ($existing && $existing->deleted_at === null) {
            $existing->update([
                'deleted_at' => now(),
                'client_updated_at' => now(),
            ]);
        } else {
            if ($existing) {
                $existing->update([
                    'deleted_at' => null,
                    'completed_at' => now(),
                    'client_updated_at' => now(),
                ]);
            } else {
                HabitLog::create([
                    'uuid' => $validated['uuid'] ?? (string) Str::uuid(),
                    'habit_uuid' => $habitUuid,
                    'user_id' => $user->id,
                    'log_date' => $logDate,
                    'completed_at' => now(),
                    'client_updated_at' => now(),
                ]);
            }

            $checkedIn = true;
            $gamification->awardAction($user, (string) Str::uuid(), 'habit_checkin', $habitUuid, now());
        }

        $this->recalculateHabitStreak($habit, $user->timezone ?: 'Asia/Kolkata');

        return response()->json([
            'checked_in' => $checkedIn,
            'habit' => $habit->fresh('logs'),
            'user' => $user->fresh('streak'),
        ]);
    }

    private function recalculateHabitStreak(Habit $habit, string $timezone): void
    {
        $dates = HabitLog::where('habit_uuid', $habit->uuid)
            ->whereNull('deleted_at')
            ->orderByDesc('log_date')
            ->pluck('log_date')
            ->map(fn ($d) => Carbon::parse($d)->toDateString())
            ->values()
            ->all();

        $dateSet = array_flip($dates);
        $cursor = now($timezone)->startOfDay();
        if (!isset($dateSet[$cursor->toDateString()])) {
            $cursor->subDay();
        }

        $current = 0;
        while (isset($dateSet[$cursor->toDateString()])) {
            $current++;
            $cursor->subDay();
        }

        $habit->update([
            'current_streak' => $current,
            'longest_streak' => max($habit->longest_streak, $current),
            'client_updated_at' => now(),
        ]);
    }
}
