<?php

namespace App\Http\Controllers\Api\V1\Gamification;

use App\Http\Controllers\Controller;
use App\Services\RpgService;
use App\Services\UserBootstrapService;
use DomainException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class RpgController extends Controller
{
    public function __construct(
        private readonly UserBootstrapService $bootstrap,
        private readonly RpgService $rpg,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);

        return response()->json($this->rpg->buildRpgSnapshot($user));
    }

    public function useItem(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'item' => ['required', Rule::in(array_keys(config('planape.rpg.items', [])))],
            'quest_uuid' => ['nullable', 'uuid'],
        ]);

        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);

        try {
            $result = $this->rpg->useItem($user, $validated['item'], $validated['quest_uuid'] ?? null);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json($result);
    }

    public function claimQuest(Request $request, string $uuid): JsonResponse
    {
        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);

        try {
            $result = $this->rpg->claimQuest($user, $uuid);
        } catch (ModelNotFoundException) {
            return response()->json(['message' => 'Daily quest not found.'], 404);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json($result);
    }

    public function openChest(Request $request, string $uuid): JsonResponse
    {
        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);

        try {
            $result = $this->rpg->openChest($user, $uuid);
        } catch (ModelNotFoundException) {
            return response()->json(['message' => 'Reward chest not found.'], 404);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json($result);
    }

    public function joinCoopBoss(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'boss_uuid' => ['nullable', 'uuid'],
            'friend_handle' => ['nullable', 'string', 'max:64'],
        ]);

        $user = $request->user();
        $this->bootstrap->ensureDefaults($user);

        try {
            $result = $this->rpg->joinCoopBoss(
                $user,
                $validated['boss_uuid'] ?? null,
                $validated['friend_handle'] ?? null
            );
        } catch (ModelNotFoundException) {
            return response()->json(['message' => 'Co-Op boss or friend not found.'], 404);
        } catch (DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json($result);
    }
}
