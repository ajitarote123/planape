<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AnonymousKeyService;
use App\Services\ModuleService;
use App\Services\RpgService;
use App\Services\UserBootstrapService;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

class AnonymousAuthController extends Controller
{
    public function __construct(
        private readonly AnonymousKeyService $keyService,
        private readonly UserBootstrapService $bootstrap,
        private readonly ModuleService $modules,
        private readonly RpgService $rpg,
    ) {}

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'public_key' => ['required', 'string', 'max:4096'],
            'name' => ['nullable', 'string', 'max:120'],
            'uuid' => ['nullable', 'uuid'],
            'timezone' => ['nullable', 'string', 'max:64'],
        ]);

        try {
            $normalizedKey = $this->keyService->normalizePublicKey($validated['public_key']);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $clientUuid = ! empty($validated['uuid']) ? Str::lower((string) $validated['uuid']) : (string) Str::uuid();

        if (! empty($validated['uuid']) && User::where('uuid', $clientUuid)->exists()) {
            return response()->json([
                'message' => 'An account with this UUID already exists. Use challenge-verify restore instead.',
            ], 409);
        }

        if (User::where('anonymous_public_key', $normalizedKey)->exists()) {
            return response()->json([
                'message' => 'This public key is already registered. Use challenge-verify restore instead.',
            ], 409);
        }

        $timezone = $this->bootstrap->normalizeTimezone($validated['timezone'] ?? null);

        try {
            $user = DB::transaction(function () use ($validated, $clientUuid, $normalizedKey, $timezone) {
                $handle = $this->bootstrap->generateUniqueHandle($validated['name'] ?? null);

                $created = User::create([
                    'uuid' => $clientUuid,
                    'anonymous_public_key' => $normalizedKey,
                    'auth_source' => 'anonymous',
                    'handle' => $handle,
                    'name' => trim((string) ($validated['name'] ?? '')) ?: 'PlanApe Explorer',
                    'timezone' => $timezone,
                    'power_mode' => 'normal',
                    'freezes_available' => (int) config('planape.rpg.default_freezes', 1),
                ]);

                $this->bootstrap->ensureDefaults($created);
                $this->rpg->ensureDailyQuests($created);
                $this->rpg->ensureActiveWeeklyBoss($created);

                return $created;
            });
        } catch (UniqueConstraintViolationException) {
            return response()->json([
                'message' => 'An account with this identity already exists. Use challenge-verify restore instead.',
            ], 409);
        }

        $user->load('settings');
        $token = $user->createToken('planape-anon')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user->toApiArray(),
            'settings' => $user->settings->toApiArray(),
            'modules' => $this->modules->listForUser($user),
            'rpg' => $this->rpg->buildRpgSnapshot($user)['rpg'],
        ], 201);
    }

    public function challenge(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'uuid' => ['nullable', 'uuid'],
            'handle' => ['nullable', 'string', 'max:64'],
            'public_key' => ['nullable', 'string', 'max:4096'],
        ]);

        $user = $this->resolveAnonymousUser($validated);
        if (! $user || ! $user->anonymous_public_key) {
            return response()->json(['message' => 'Anonymous identity not found.'], 404);
        }

        $nonce = bin2hex(random_bytes(24));
        $challenge = "planape-v2-auth:{$user->uuid}:{$nonce}";
        $expiresAt = now()->addMinutes(5);

        Cache::put($this->challengeCacheKey($challenge), [
            'user_id' => $user->id,
            'challenge' => $challenge,
        ], $expiresAt);

        return response()->json([
            'challenge' => $challenge,
            'nonce' => $nonce,
            'expires_at' => $expiresAt->toIso8601String(),
            'uuid' => $user->uuid,
            'handle' => $user->handle,
        ]);
    }

    public function verify(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'uuid' => ['nullable', 'uuid'],
            'handle' => ['nullable', 'string', 'max:64'],
            'public_key' => ['nullable', 'string', 'max:4096'],
            'challenge' => ['required', 'string', 'max:255'],
            'signature' => ['required', 'string', 'max:2048'],
        ]);

        $cacheKey = $this->challengeCacheKey($validated['challenge']);
        $cached = Cache::get($cacheKey);
        if (! is_array($cached) || ($cached['challenge'] ?? null) !== $validated['challenge']) {
            return response()->json(['message' => 'Challenge expired or invalid.'], 401);
        }

        $hasIdentifier = ! empty($validated['uuid']) || ! empty($validated['handle']) || ! empty($validated['public_key']);
        $user = $hasIdentifier
            ? $this->resolveAnonymousUser($validated)
            : User::find($cached['user_id']);

        if (! $user || (int) $cached['user_id'] !== (int) $user->id || ! $user->anonymous_public_key) {
            return response()->json(['message' => 'Anonymous identity mismatch.'], 401);
        }

        if (! $this->keyService->verifySignature($user->anonymous_public_key, $validated['challenge'], $validated['signature'])) {
            return response()->json(['message' => 'Invalid cryptographic signature.'], 401);
        }

        // Single-use atomic challenge consumption after verified signature
        if (! Cache::forget($cacheKey)) {
            return response()->json(['message' => 'Challenge expired or already used.'], 401);
        }

        $this->bootstrap->ensureDefaults($user);
        $this->rpg->ensureDailyQuests($user);
        $this->rpg->ensureActiveWeeklyBoss($user);

        $user->load('settings');
        $token = $user->createToken('planape-anon-restore')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user->toApiArray(),
            'settings' => $user->settings->toApiArray(),
            'modules' => $this->modules->listForUser($user),
            'rpg' => $this->rpg->buildRpgSnapshot($user)['rpg'],
        ]);
    }

    private function resolveAnonymousUser(array $input): ?User
    {
        if (! empty($input['uuid'])) {
            return User::where('uuid', Str::lower((string) $input['uuid']))->first();
        }

        if (! empty($input['handle'])) {
            $cleanHandle = Str::lower(ltrim(trim((string) $input['handle']), '@'));
            return User::where('handle', $cleanHandle)->first();
        }

        if (! empty($input['public_key'])) {
            try {
                $normalized = $this->keyService->normalizePublicKey((string) $input['public_key']);
                return User::where('anonymous_public_key', $normalized)->first();
            } catch (InvalidArgumentException) {
                return null;
            }
        }

        return null;
    }

    private function challengeCacheKey(string $challenge): string
    {
        return 'anon_challenge:'.hash('sha256', $challenge);
    }
}
