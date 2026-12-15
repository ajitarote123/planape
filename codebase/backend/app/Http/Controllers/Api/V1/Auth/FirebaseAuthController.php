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
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;
use RuntimeException;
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
        } catch (RuntimeException $e) {
            if ($e->getCode() === 503 || str_contains(strtolower($e->getMessage()), 'credentials')) {
                return response()->json([
                    'message' => 'Firebase Admin SDK credentials are not configured on this server.',
                ], 503);
            }

            return response()->json([
                'message' => 'Invalid or expired Firebase ID token.',
            ], 401);
        } catch (Throwable) {
            return response()->json([
                'message' => 'Invalid or expired Firebase ID token.',
            ], 401);
        }

        $firebaseUid = trim((string) ($claims['uid'] ?? ''));
        $email = Str::lower(trim((string) ($claims['email'] ?? '')));
        $provider = (string) ($claims['provider'] ?? 'unknown');

        if ($firebaseUid === '' || $email === '' || strlen($firebaseUid) > 128 || mb_strlen($email, 'UTF-8') > 255) {
            return response()->json([
                'message' => 'Firebase token is missing or has invalid identity claims.',
            ], 422);
        }

        $rawName = trim((string) ($claims['name'] ?? ''));
        $resolvedName = $rawName !== '' ? mb_substr($rawName, 0, 120, 'UTF-8') : '';
        $fallbackName = mb_substr(Str::before($email, '@'), 0, 120, 'UTF-8') ?: 'PlanApe Explorer';

        $rawAvatar = trim((string) ($claims['avatar'] ?? ''));
        $avatar = ($rawAvatar !== '' && strlen($rawAvatar) <= 65000) ? $rawAvatar : null;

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

        $timezone = $this->bootstrap->normalizeTimezone($validated['timezone'] ?? null);
        $linkedAnonymous = false;
        $conflictMessage = null;

        $user = DB::transaction(function () use (
            $bearerUser,
            $firebaseUid,
            $email,
            $authSource,
            $claims,
            $resolvedName,
            $fallbackName,
            $avatar,
            $timezone,
            &$linkedAnonymous,
            &$conflictMessage
        ) {
            $existingByUid = User::where('firebase_uid', $firebaseUid)->lockForUpdate()->first();
            $existingByEmail = User::whereRaw('LOWER(email) = ?', [$email])->lockForUpdate()->first();

            if ($bearerUser && $bearerUser->firebase_uid === null) {
                $lockedBearer = User::where('id', $bearerUser->id)->lockForUpdate()->firstOrFail();

                if ($existingByUid && $existingByUid->id !== $lockedBearer->id) {
                    $conflictMessage = 'This Google/Apple account is already linked to another PlanApe profile.';

                    return null;
                }
                if ($existingByEmail && $existingByEmail->id !== $lockedBearer->id) {
                    $conflictMessage = 'This email address is already linked to another PlanApe profile.';

                    return null;
                }

                $lockedBearer->firebase_uid = $firebaseUid;
                $lockedBearer->auth_source = $authSource;
                $lockedBearer->email = $email;
                if ($resolvedName !== '' && ($lockedBearer->name === 'PlanApe Explorer' || $lockedBearer->name === '')) {
                    $lockedBearer->name = $resolvedName;
                }
                if ($avatar !== null && ! $lockedBearer->avatar) {
                    $lockedBearer->avatar = $avatar;
                }
                if (! empty($claims['email_verified']) && ! $lockedBearer->email_verified_at) {
                    $lockedBearer->email_verified_at = now();
                }
                $lockedBearer->save();

                $linkedAnonymous = true;

                return $lockedBearer;
            }

            if ($existingByUid) {
                $existingByUid->auth_source = $authSource;
                if (Str::lower((string) $existingByUid->email) !== $email && ! User::whereRaw('LOWER(email) = ?', [$email])->where('id', '!=', $existingByUid->id)->exists()) {
                    $existingByUid->email = $email;
                }
                if ($avatar !== null && ! $existingByUid->avatar) {
                    $existingByUid->avatar = $avatar;
                }
                $existingByUid->save();

                return $existingByUid;
            }

            if ($existingByEmail) {
                $existingByEmail->firebase_uid = $firebaseUid;
                $existingByEmail->auth_source = $authSource;
                if ($avatar !== null && ! $existingByEmail->avatar) {
                    $existingByEmail->avatar = $avatar;
                }
                $existingByEmail->save();

                return $existingByEmail;
            }

            return User::create([
                'uuid' => (string) Str::uuid(),
                'firebase_uid' => $firebaseUid,
                'auth_source' => $authSource,
                'handle' => $this->bootstrap->generateUniqueHandle($resolvedName !== '' ? $resolvedName : null),
                'name' => $resolvedName !== '' ? $resolvedName : $fallbackName,
                'email' => $email,
                'avatar' => $avatar,
                'email_verified_at' => ! empty($claims['email_verified']) ? now() : null,
                'timezone' => $timezone,
                'power_mode' => 'normal',
                'freezes_available' => (int) config('planape.rpg.default_freezes', 1),
            ]);
        });

        if ($conflictMessage !== null || ! $user) {
            return response()->json([
                'message' => $conflictMessage ?? 'Account linking conflict.',
            ], 409);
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
            'rpg' => $this->rpg->buildRpgSnapshot($user)['rpg'],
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
