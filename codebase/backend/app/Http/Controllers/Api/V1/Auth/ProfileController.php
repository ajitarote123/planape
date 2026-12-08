<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Models\FcmToken;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user()->load(['settings', 'streak']);

        return response()->json([
            'user' => $user,
            'unlocked_modules' => $user->modules()->pluck('slug')->values(),
            'owned_skins' => $user->ownedSkinSlugs(),
            'owned_labels' => $user->ownedLabelSlugs(),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'timezone' => ['sometimes', 'string', 'timezone'],
            'active_skin' => ['sometimes', 'string', 'in:' . implode(',', config('planape.gamification.skins'))],
            'color_mode' => ['sometimes', 'string', 'in:light,dark'],
            'privacy_blur' => ['sometimes', 'boolean'],
            'notifications_enabled' => ['sometimes', 'boolean'],
        ]);

        if (isset($validated['name']) || isset($validated['timezone'])) {
            $user->update(array_intersect_key($validated, array_flip(['name', 'timezone'])));
        }

        $settingsData = array_intersect_key(
            $validated,
            array_flip(['active_skin', 'color_mode', 'privacy_blur', 'notifications_enabled'])
        );

        if (!empty($settingsData)) {
            $user->settings()->updateOrCreate(['user_id' => $user->id], $settingsData);
        }

        return response()->json([
            'user' => $user->fresh(['settings', 'streak']),
        ]);
    }

    public function registerFcmToken(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'max:512'],
            'device_label' => ['nullable', 'string', 'max:120'],
        ]);

        FcmToken::updateOrCreate(
            ['token_hash' => hash('sha256', $validated['token'])],
            [
                'user_id' => $request->user()->id,
                'token' => $validated['token'],
                'device_label' => $validated['device_label'] ?? null,
                'last_seen_at' => now(),
            ]
        );

        return response()->json(['message' => 'FCM token registered']);
    }

    public function export(Request $request): JsonResponse
    {
        $user = $request->user()->load(['settings', 'streak', 'modules', 'badges', 'purchasedItems']);

        return response()->json([
            'exported_at' => now()->toIso8601String(),
            'user' => $user,
            'tasks' => $user->hasMany(\App\Models\Task::class)->with('subtasks')->get(),
            'habits' => $user->habits()->with('logs')->get(),
            'transactions' => $user->transactions()->get(),
            'budgets' => $user->budgets()->get(),
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->tokens()->delete();
        $user->delete();

        return response()->json(['message' => 'Account deleted permanently']);
    }
}
