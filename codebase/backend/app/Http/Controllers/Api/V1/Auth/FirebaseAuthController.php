<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AppleEmailGuardService;
use App\Services\FirebaseTokenService;
use App\Services\ModuleService;
use App\Services\RpgService;
use App\Services\UserBootstrapService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;
use Throwable;

class FirebaseAuthController extends Controller
{
    public function __construct(
        private readonly FirebaseTokenService $firebaseTokens,
        private readonly AppleEmailGuardService $appleGuard,
        private readonly UserBootstrapService $bootstrap,
        private readonly ModuleService $modules,
        private readonly RpgService $rpg,
    ) {}

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'id_token' => ['required', 'string'],
            'timezone' => ['nullable', 'string', 'max:64'],
        ]);

        try {
            $claims = $this->firebaseTokens->verifyIdToken($validated['id_token']);
        } catch (Throwable) {
            return response()->json([
                'message' => 'Invalid or expired Firebase ID token.',
            ], 401);
        }

        $firebaseUid = (string) ($claims['uid'] ?? '');
        $email = trim((string) ($claims['email'] ?? ''));
        $provider = (string) ($claims['provider'] ?? 'unknown');

        if ($firebaseUid === '' || $email === '') {
            return response()->json([
                'message' => 'Firebase token is missing required identity claims.',
            ], 422);
        }

        $authSource = $this->appleGuard->resolveAuthSource($email, $provider);
        if ($authSource === 'unknown') {
            return response()->json([
                'message' => 'Email/password sign-in is strictly restricted to Apple email domains (@icloud.com, @me.com, @mac.com, @privaterelay.appleid.com). Please continue with Google Sign-In.',
            ], 422);
        }

        // Optional Bearer linking to upgrade an existing anonymous .planape user
        $bearerUser = null;
        $bearer = $request->bearerToken();
        if ($bearer) {
            $pat = PersonalAccessToken::findToken($bearer);
            if ($pat && $pat->tokenable instanceof User) {
                $bearerUser = $pat->tokenable;
            }
        }

        $existingByUid = User::where('firebase_uid', $firebaseUid)->first();
        $existingByEmail = User::where('email', $email)->first();
        $linkedAnonymous = false;

        if ($bearerUser && $bearerUser->firebase_uid === null) {
            if ($existingByUid && $existingByUid->id !== $bearerUser->id) {
                return response()->json([
                    'message' => 'This Google/Apple account is already linked to another PlanApe profile.',
                ], 409);
            }
            if ($existingByEmail && $existingByEmail->id !== $bearerUser->id) {
                return response()->json([
                    'message' => 'This email address is already linked to another PlanApe profile.',
                ], 409);
            }

            $bearerUser->firebase_uid = $firebaseUid;
            $bearerUser->auth_source = $authSource;
            $bearerUser->email = $email;
            if (! empty($claims['name']) && ($bearerUser->name === 'PlanApe Explorer' || $bearerUser->name === '')) {
                $bearerUser->name = $claims['name'];
            }
            if (! empty($claims['avatar']) && ! $bearerUser->avatar) {
                $bearerUser->avatar = $claims['avatar'];
            }
            if (! empty($claims['email_verified']) && ! $bearerUser->email_verified_at) {
                $bearerUser->email_verified_at = now();
            }
            $bearerUser->save();

            $user = $bearerUser;
            $linkedAnonymous = true;
        } elseif ($existingByUid) {
            $user = $existingByUid;
            $user->auth_source = $authSource;
            if ($user->email !== $email && ! User::where('email', $email)->where('id', '!=', $user->id)->exists()) {
                $user->email = $email;
            }
            if (! empty($claims['avatar']) && ! $user->avatar) {
                $user->avatar = $claims['avatar'];
            }
            $user->save();
        } elseif ($existingByEmail) {
            $user = $existingByEmail;
            $user->firebase_uid = $firebaseUid;
            $user->auth_source = $authSource;
            if (! empty($claims['avatar']) && ! $user->avatar) {
                $user->avatar = $claims['avatar'];
            }
            $user->save();
        } else {
            $user = User::create([
                'uuid' => (string) Str::uuid(),
                'firebase_uid' => $firebaseUid,
                'auth_source' => $authSource,
                'handle' => $this->bootstrap->generateUniqueHandle($claims['name'] ?? null),
                'name' => trim((string) ($claims['name'] ?? '')) ?: Str::before($email, '@'),
                'email' => $email,
                'avatar' => $claims['avatar'] ?? null,
                'email_verified_at' => ! empty($claims['email_verified']) ? now() : null,
                'timezone' => $validated['timezone'] ?? 'Asia/Kolkata',
                'power_mode' => 'normal',
                'freezes_available' => (int) config('planape.rpg.default_freezes', 1),
            ]);
        }

        $this->bootstrap->ensureDefaults($user);
        $this->rpg->ensureDailyQuests($user);
        $this->rpg->ensureActiveWeeklyBoss($user);

        $user->load('settings');
        $token = $user->createToken('planape-firebase')->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user->toApiArray(),
            'settings' => $user->settings->toApiArray(),
            'modules' => $this->modules->listForUser($user),
            'linked_anonymous' => $linkedAnonymous,
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();
        if ($token) {
            $token->delete();
        }

        return response()->json([
            'message' => 'Signed out successfully.',
        ]);
    }
}
