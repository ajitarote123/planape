<?php

namespace App\Http\Controllers\Api\V1\Auth;

use App\Http\Controllers\Controller;
use App\Models\Module;
use App\Models\Streak;
use App\Models\User;
use App\Models\UserSetting;
use App\Services\AppleEmailGuardService;
use App\Services\FirebaseTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Throwable;

class FirebaseAuthController extends Controller
{
    public function login(
        Request $request,
        FirebaseTokenService $firebaseTokens,
        AppleEmailGuardService $appleGuard
    ): JsonResponse {
        $validated = $request->validate([
            'id_token' => ['required', 'string'],
        ]);

        try {
            $claims = $firebaseTokens->verifyIdToken($validated['id_token']);
        } catch (Throwable) {
            return response()->json([
                'message' => 'Invalid or expired Firebase ID token.',
            ], 401);
        }

        $email = Str::lower(trim($claims['email']));
        $provider = $claims['provider'];

        if ($claims['uid'] === '' || $email === '') {
            return response()->json([
                'message' => 'Firebase token is missing required uid or email claims.',
            ], 422);
        }

        if ($provider === 'password' && !$appleGuard->isAllowedPasswordEmail($email)) {
            return response()->json([
                'message' => 'Email & Password sign-in is strictly reserved for Apple/iPhone emails (@icloud.com, @me.com, @mac.com, @privaterelay.appleid.com). Please use Google Sign-In.',
                'code' => 'APPLE_EMAIL_ONLY',
            ], 422);
        }

        if ($provider === 'password' && !$claims['email_verified']) {
            return response()->json([
                'message' => 'Please verify your Apple email address from the inbox link before syncing.',
                'code' => 'EMAIL_VERIFICATION_REQUIRED',
            ], 403);
        }

        $authSource = $appleGuard->resolveAuthSource($email, $provider);
        $fallbackName = Str::before($email, '@');

        $user = User::where('firebase_uid', $claims['uid'])
            ->orWhere('email', $email)
            ->first();

        $isNew = false;

        if (!$user) {
            $isNew = true;
            $user = User::create([
                'uuid' => (string) Str::uuid(),
                'firebase_uid' => $claims['uid'],
                'auth_source' => $authSource === 'unknown' ? 'google' : $authSource,
                'name' => $claims['name'] ?: $fallbackName,
                'email' => $email,
                'avatar' => $claims['avatar'],
                'email_verified_at' => $claims['email_verified'] ? now() : null,
            ]);
        } else {
            $user->update([
                'firebase_uid' => $user->firebase_uid ?: $claims['uid'],
                'name' => $claims['name'] ?: $user->name,
                'avatar' => $claims['avatar'] ?: $user->avatar,
            ]);
        }

        UserSetting::firstOrCreate(['user_id' => $user->id]);
        Streak::firstOrCreate(
            ['user_id' => $user->id],
            ['freezes_available' => config('planape.gamification.default_freezes', 1)]
        );

        $checklistModule = Module::where('slug', 'checklist')->first();
        if ($checklistModule) {
            $user->modules()->syncWithoutDetaching([
                $checklistModule->id => [
                    'unlocked_via' => 'default',
                    'unlocked_at' => now(),
                ],
            ]);
        }

        $token = $user->createToken('planape-pwa')->plainTextToken;

        return response()->json([
            'token' => $token,
            'is_new' => $isNew,
            'user' => $user->fresh(['settings', 'streak']),
            'unlocked_modules' => $user->modules()->pluck('slug')->values(),
            'owned_skins' => $user->ownedSkinSlugs(),
            'owned_labels' => $user->ownedLabelSlugs(),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->json(['message' => 'Logged out']);
    }
}
