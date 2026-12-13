<?php

namespace App\Http\Controllers\Api\V1\Gamification;

use App\Http\Controllers\Controller;
use App\Services\BadgeEvaluatorService;
use App\Services\ModuleService;
use App\Services\UserBootstrapService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class ModuleController extends Controller
{
    public function __construct(
        private readonly UserBootstrapService $bootstrap,
        private readonly ModuleService $modules,
        private readonly BadgeEvaluatorService $badges,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'modules' => $this->modules->listForUser($user),
            'power_mode' => $user->power_mode,
        ]);
    }

    public function unlock(Request $request): JsonResponse
    {
        $this->bootstrap->ensureModuleCatalogSeeded();

        $validated = $request->validate([
            'slug' => ['required_unless:unlock_all,true', 'nullable', 'string', Rule::exists('modules', 'slug')],
            'unlocked_via' => ['sometimes', Rule::in(['starter', 'milestone', 'smart_intent', 'expedited', 'direct', 'sync_restore'])],
            'unlock_all' => ['sometimes', 'boolean'],
        ]);

        $user = $request->user();
        $unlockAll = (bool) ($validated['unlock_all'] ?? false);
        $via = (string) ($validated['unlocked_via'] ?? ($unlockAll ? 'direct' : 'milestone'));
        $slug = (string) ($validated['slug'] ?? 'today');

        $result = $this->modules->unlock($user, $slug, $via, $unlockAll);
        $user->refresh();
        $badgeEval = $this->badges->evaluate($user);
        $user->refresh()->load('settings');

        return response()->json([
            'modules' => $result['modules'],
            'newly_unlocked' => $result['newly_unlocked'],
            'bonus_coins' => $result['bonus_coins'],
            'bonus_xp' => $result['bonus_xp'],
            'new_chests' => $result['new_chests'],
            'new_badges' => $badgeEval['new_badges'],
            'user' => $user->toApiArray(),
            'settings' => $user->settings->toApiArray(),
        ]);
    }
}
