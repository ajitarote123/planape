<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Models\FcmToken;
use App\Services\ModuleService;
use App\Services\RpgService;
use App\Services\UserBootstrapService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function __construct(
        private readonly UserBootstrapService $bootstrap,
        private readonly ModuleService $modules,
        private readonly RpgService $rpg,
    ) {}

    public function show(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);
        $user->load('settings');

        return response()->json([
            'user' => $user->toApiArray(),
            'settings' => $user->settings->toApiArray(),
            'modules' => $this->modules->listForUser($user),
            'rpg' => $this->rpg->buildRpgSnapshot($user)['rpg'],
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);
        $settings = $user->settings()->firstOrFail();

        $payload = $request->all();
        if (isset($payload['settings']) && is_array($payload['settings'])) {
            $payload = array_merge($payload, $payload['settings']);
        }
        if (isset($payload['handle']) && is_string($payload['handle'])) {
            $payload['handle'] = Str::lower(ltrim(trim($payload['handle']), '@'));
        }

        $validated = validator($payload, [
            'name' => ['sometimes', 'string', 'min:1', 'max:120'],
            'handle' => [
                'sometimes',
                'string',
                'min:3',
                'max:40',
                'regex:/^[a-z0-9][a-z0-9-]*[a-z0-9]$/',
                Rule::unique('users', 'handle')->ignore($user->id),
            ],
            'avatar' => ['sometimes', 'nullable', 'string', 'max:2048'],
            'is_public_profile' => ['sometimes', 'boolean'],
            'power_mode' => ['sometimes', Rule::in(['normal', 'expedited', 'direct'])],
            'timezone' => ['sometimes', 'string', 'timezone:all_with_bc'],

            'color_mode' => ['sometimes', Rule::in(['light', 'dark', 'system'])],
            'active_skin' => ['sometimes', 'string', 'max:40'],
            'active_outfit' => ['sometimes', 'string', 'max:40'],
            'sound_enabled' => ['sometimes', 'boolean'],
            'haptics_enabled' => ['sometimes', 'boolean'],
            'privacy_blur' => ['sometimes', 'boolean'],
            'currency' => ['sometimes', Rule::in(['INR', 'USD', 'EUR'])],
            'monthly_spend_limit_paise' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'money_tier' => ['sometimes', 'integer', Rule::in([1, 2])],
            'today_power_up' => ['sometimes', 'boolean'],
            'power_up_hidden' => ['sometimes', 'boolean'],
            'notifications_enabled' => ['sometimes', 'boolean'],
        ])->validate();

        // Enforce earned-only cosmetics (no equip of unearned skins/outfits)
        if (isset($validated['active_skin'])) {
            $unlockedSkins = $settings->unlocked_skins ?? ['classic-jungle'];
            if (! in_array($validated['active_skin'], $unlockedSkins, true)) {
                return response()->json([
                    'message' => "Skin '{$validated['active_skin']}' has not been earned yet.",
                ], 422);
            }
        }

        if (isset($validated['active_outfit'])) {
            $unlockedOutfits = $settings->unlocked_outfits ?? ['starter'];
            if (! in_array($validated['active_outfit'], $unlockedOutfits, true)) {
                return response()->json([
                    'message' => "Outfit '{$validated['active_outfit']}' has not been earned yet.",
                ], 422);
            }
        }

        $userFields = ['name', 'handle', 'avatar', 'is_public_profile', 'power_mode', 'timezone'];
        foreach ($userFields as $field) {
            if (array_key_exists($field, $validated)) {
                $user->{$field} = $field === 'handle'
                    ? Str::lower((string) $validated[$field])
                    : $validated[$field];
            }
        }
        $user->save();

        $settingsFields = [
            'color_mode', 'active_skin', 'active_outfit', 'sound_enabled', 'haptics_enabled',
            'privacy_blur', 'currency', 'monthly_spend_limit_paise', 'money_tier',
            'today_power_up', 'power_up_hidden', 'notifications_enabled',
        ];
        foreach ($settingsFields as $field) {
            if (array_key_exists($field, $validated)) {
                $settings->{$field} = $validated[$field];
            }
        }
        $settings->save();

        return response()->json([
            'user' => $user->fresh()->toApiArray(),
            'settings' => $settings->fresh()->toApiArray(),
        ]);
    }

    public function registerFcmToken(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['required', 'string', 'min:10', 'max:4096'],
            'platform' => ['nullable', 'string', 'max:32'],
        ]);

        $user = $request->user();
        $tokenHash = hash('sha256', $validated['token']);

        FcmToken::updateOrCreate(
            ['token_hash' => $tokenHash],
            [
                'user_id' => $user->id,
                'token' => $validated['token'],
                'platform' => $validated['platform'] ?? 'web',
                'last_used_at' => now(),
            ]
        );

        return response()->json([
            'registered' => true,
        ]);
    }

    public function export(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);
        $user->load('settings');

        return response()->json([
            'exported_at' => now()->toIso8601String(),
            'user' => $user->toApiArray(),
            'settings' => $user->settings->toApiArray(),
            'modules' => $this->modules->listForUser($user),
            'rpg' => $this->rpg->buildRpgSnapshot($user),
            'tasks' => $user->tasks()->get()->map->toSyncArray()->values(),
            'habits' => $user->habits()->get()->map->toSyncArray()->values(),
            'habit_logs' => $user->habitLogs()->get()->map->toSyncArray()->values(),
            'transactions' => $user->transactions()->get()->map->toSyncArray()->values(),
            'budgets' => $user->budgets()->get()->map->toSyncArray()->values(),
            'savings_jars' => $user->savingsJars()->get()->map->toSyncArray()->values(),
            'loans_borrowed' => $user->loansBorrowed()->with('lender')->get()->map->toApiArray()->values(),
            'loans_lent' => $user->loansLent()->with('borrower')->get()->map->toApiArray()->values(),
            'donations_sent' => $user->donationsSent()->with('recipient')->get()->map->toApiArray()->values(),
            'donations_received' => $user->donationsReceived()->with('donor')->get()->map->toApiArray()->values(),
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $user = $request->user();
        $user->tokens()->delete();
        $user->delete();

        return response()->json([
            'deleted' => true,
        ]);
    }
}
