<?php

namespace App\Http\Controllers\Api\V1\Gamification;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Services\GamificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class ModuleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $unlocked = $request->user()->modules()->pluck('slug')->values();

        return response()->json([
            'unlocked_modules' => $unlocked,
            'catalog' => Module::orderBy('id')->get(['slug', 'name', 'description', 'is_default']),
        ]);
    }

    public function unlock(Request $request, GamificationService $gamification): JsonResponse
    {
        $validated = $request->validate([
            'slug' => ['required', 'string', 'exists:modules,slug'],
            'via' => ['sometimes', 'in:auto,manual'],
        ]);

        $user = $request->user();
        $module = Module::where('slug', $validated['slug'])->firstOrFail();
        $already = $user->modules()->where('slug', $module->slug)->exists();

        if (!$already) {
            $user->modules()->attach($module->id, [
                'unlocked_via' => $validated['via'] ?? 'auto',
                'unlocked_at' => now(),
            ]);

            $gamification->awardAction(
                $user,
                (string) Str::uuid(),
                'module_unlocked',
                null,
                now(),
                false
            );
        }

        return response()->json([
            'newly_unlocked' => !$already,
            'unlocked_modules' => $user->modules()->pluck('slug')->values(),
            'user' => $user->fresh('streak'),
        ]);
    }
}
