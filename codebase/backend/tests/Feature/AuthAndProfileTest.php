<?php

namespace Tests\Feature;

use App\Models\FcmToken;
use App\Models\Habit;
use App\Models\Module;
use App\Models\Task;
use App\Models\Transaction;
use App\Models\User;
use App\Services\FirebaseTokenService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Mockery;
use RuntimeException;
use Tests\TestCase;

class AuthAndProfileTest extends TestCase
{
    use RefreshDatabase;

    public function test_anonymous_register_and_ecdsa_challenge_verify_restore(): void
    {
        // Deterministic test-only ECDSA P-256 fixture so Windows XAMPP works without OPENSSL_CONF
        $privatePem = implode("\n", [
            '-----BEGIN PRIVATE KEY-----',
            'MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgRJbn+w4mZrk+Ps4G',
            '1M15g/PhlZ41w0ls5wBYLpSOaJuhRANCAAQmvTLKu19/Bd359L2q8qQRj74wHYGY',
            'IuaKoB5M9j7xBzcsKTbK6qWVvrqQPwWscFdY/FgdAAUrJDcHjUwmHjHF',
            '-----END PRIVATE KEY-----',
        ]);
        $publicPem = implode("\n", [
            '-----BEGIN PUBLIC KEY-----',
            'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEJr0yyrtffwXd+fS9qvKkEY++MB2B',
            'mCLmiqAeTPY+8Qc3LCk2yuqllb66kD8FrHBXWPxYHQAFKyQ3B41MJh4xxQ==',
            '-----END PUBLIC KEY-----',
        ]);

        $privateKey = openssl_pkey_get_private($privatePem);
        $this->assertNotFalse($privateKey, 'Test ECDSA private key failed to load.');

        $clientUuid = (string) Str::uuid();

        $registerRes = $this->postJson('/api/v1/auth/anonymous', [
            'uuid' => $clientUuid,
            'public_key' => $publicPem,
            'name' => 'Aarav',
            'timezone' => 'Asia/Kolkata',
        ]);

        $registerRes->assertCreated()
            ->assertJsonPath('user.uuid', $clientUuid)
            ->assertJsonPath('user.auth_source', 'anonymous')
            ->assertJsonPath('user.name', 'Aarav')
            ->assertJsonPath('settings.currency', 'INR');

        $handle = $registerRes->json('user.handle');
        $this->assertNotEmpty($handle);
        $this->assertNotEmpty($registerRes->json('token'));

        // Starter module 'today' is unlocked automatically
        $todayMod = collect($registerRes->json('modules'))->firstWhere('slug', 'today');
        $this->assertTrue($todayMod['unlocked']);

        // Duplicate UUID cannot re-register over existing account
        $this->postJson('/api/v1/auth/anonymous', [
            'uuid' => $clientUuid,
            'public_key' => $publicPem,
        ])->assertStatus(409);

        // Request challenge for cross-device .planape restore
        $challengeRes = $this->postJson('/api/v1/auth/anonymous/challenge', [
            'handle' => $handle,
        ])->assertOk();

        $challenge = $challengeRes->json('challenge');
        $this->assertNotEmpty($challenge);

        openssl_sign($challenge, $derSignature, $privateKey, OPENSSL_ALGO_SHA256);

        // Tampered signature rejected
        $this->postJson('/api/v1/auth/anonymous/verify', [
            'handle' => $handle,
            'challenge' => $challenge,
            'signature' => base64_encode('bad-signature'),
        ])->assertUnauthorized();

        // Valid ECDSA signature restores session and issues fresh Sanctum token
        $verifyRes = $this->postJson('/api/v1/auth/anonymous/verify', [
            'handle' => $handle,
            'challenge' => $challenge,
            'signature' => base64_encode($derSignature),
        ])->assertOk();

        $this->assertSame($clientUuid, $verifyRes->json('user.uuid'));
        $this->assertNotEmpty($verifyRes->json('token'));

        // Challenge is single-use (replay blocked)
        $this->postJson('/api/v1/auth/anonymous/verify', [
            'handle' => $handle,
            'challenge' => $challenge,
            'signature' => base64_encode($derSignature),
        ])->assertUnauthorized();
    }

    public function test_firebase_auth_enforces_apple_email_guard_and_links_anonymous_account(): void
    {
        $mock = Mockery::mock(FirebaseTokenService::class);
        $this->app->instance(FirebaseTokenService::class, $mock);

        // 1. Non-Apple email/password MUST be rejected with 422
        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('token-gmail-password')
            ->andReturn([
                'uid' => 'fb-bad-1',
                'email' => 'user@gmail.com',
                'name' => 'Bad Email',
                'avatar' => null,
                'provider' => 'password',
                'email_verified' => true,
            ]);

        $this->postJson('/api/v1/auth/firebase', ['id_token' => 'token-gmail-password'])
            ->assertStatus(422);

        // 2. Apple-domain email/password (@icloud.com) MUST succeed
        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('token-icloud')
            ->andReturn([
                'uid' => 'fb-apple-1',
                'email' => 'meera@icloud.com',
                'name' => 'Meera',
                'avatar' => null,
                'provider' => 'password',
                'email_verified' => true,
            ]);

        $this->postJson('/api/v1/auth/firebase', ['id_token' => 'token-icloud'])
            ->assertOk()
            ->assertJsonPath('user.auth_source', 'apple_email')
            ->assertJsonPath('user.email', 'meera@icloud.com');

        // 3. Linking an anonymous .planape user to Google Sign-In upgrades in place
        $anonRes = $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => 'hmac:'.str_repeat('secret-key-material-', 2),
            'name' => 'Rohan',
        ])->assertCreated();

        $anonToken = $anonRes->json('token');
        $anonUuid = $anonRes->json('user.uuid');
        $anonUser = User::where('uuid', $anonUuid)->firstOrFail();
        $anonUser->coins = 75;
        $anonUser->save();

        $habitsModule = Module::where('slug', 'habits')->firstOrFail();
        $this->withToken($anonToken)->postJson('/api/v1/modules/unlock', [
            'slug' => 'habits',
            'unlocked_via' => 'milestone',
        ])->assertOk();

        Task::create([
            'uuid' => (string) Str::uuid(),
            'user_id' => $anonUser->id,
            'ciphertext' => 'cipher-1',
            'encryption_iv' => 'iv-1',
            'status' => 'todo',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('token-google-link')
            ->andReturn([
                'uid' => 'fb-google-rohan',
                'email' => 'rohan@gmail.com',
                'name' => 'Rohan K',
                'avatar' => 'https://example.com/avatar.png',
                'provider' => 'google.com',
                'email_verified' => true,
            ]);

        $linkRes = $this->withToken($anonToken)->postJson('/api/v1/auth/firebase', [
            'id_token' => 'token-google-link',
        ]);

        $linkRes->assertOk()
            ->assertJsonPath('linked_anonymous', true)
            ->assertJsonPath('user.uuid', $anonUuid)
            ->assertJsonPath('user.auth_source', 'google')
            ->assertJsonPath('user.email', 'rohan@gmail.com');

        $this->assertSame(1, Task::where('user_id', $anonUser->id)->count());
        $this->assertTrue($anonUser->fresh()->hasModuleUnlocked('habits'));
        $this->assertNotNull($habitsModule);
    }

    public function test_profile_update_fcm_export_and_delete(): void
    {
        $anon = $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => 'hmac:'.str_repeat('profile-test-key-', 2),
        ])->assertCreated();

        $token = $anon->json('token');

        // Cannot equip unearned skin
        $this->withToken($token)->putJson('/api/v1/user', [
            'active_skin' => 'royal-gold',
        ])->assertStatus(422);

        $this->withToken($token)->putJson('/api/v1/user', [
            'name' => 'Priya',
            'handle' => 'priya-ape-07',
            'is_public_profile' => true,
            'power_mode' => 'expedited',
            'privacy_blur' => true,
            'monthly_spend_limit_paise' => 1500000,
        ])->assertOk()
            ->assertJsonPath('user.name', 'Priya')
            ->assertJsonPath('user.handle', 'priya-ape-07')
            ->assertJsonPath('user.is_public_profile', true)
            ->assertJsonPath('user.power_mode', 'expedited')
            ->assertJsonPath('settings.privacy_blur', true)
            ->assertJsonPath('settings.monthly_spend_limit_paise', 1500000);

        $this->withToken($token)->postJson('/api/v1/user/fcm-token', [
            'token' => 'fcm-device-token-1234567890',
            'platform' => 'web',
        ])->assertOk()->assertJson(['registered' => true]);

        $this->assertSame(1, FcmToken::count());

        $this->withToken($token)->getJson('/api/v1/user/export')
            ->assertOk()
            ->assertJsonPath('user.handle', 'priya-ape-07')
            ->assertJsonStructure(['exported_at', 'user', 'settings', 'modules', 'rpg', 'tasks']);

        $this->withToken($token)->deleteJson('/api/v1/user')
            ->assertOk()
            ->assertJson(['deleted' => true]);

        $this->assertDatabaseMissing('users', ['handle' => 'priya-ape-07']);
    }

    public function test_ecdsa_p1363_high_bit_spki_base64_calcutta_timezone_and_response_parity(): void
    {
        $privatePem = implode("\n", [
            '-----BEGIN PRIVATE KEY-----',
            'MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQgRJbn+w4mZrk+Ps4G',
            '1M15g/PhlZ41w0ls5wBYLpSOaJuhRANCAAQmvTLKu19/Bd359L2q8qQRj74wHYGY',
            'IuaKoB5M9j7xBzcsKTbK6qWVvrqQPwWscFdY/FgdAAUrJDcHjUwmHjHF',
            '-----END PRIVATE KEY-----',
        ]);
        // Raw base64 SPKI DER (without PEM headers, matching WebCrypto exportKey('spki'))
        $rawSpkiBase64 = 'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEJr0yyrtffwXd+fS9qvKkEY++MB2BmCLmiqAeTPY+8Qc3LCk2yuqllb66kD8FrHBXWPxYHQAFKyQ3B41MJh4xxQ==';
        $privateKey = openssl_pkey_get_private($privatePem);
        $this->assertNotFalse($privateKey);

        $registerRes = $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => $rawSpkiBase64,
            'name' => 'Devika',
            'timezone' => 'Asia/Calcutta',
        ])->assertCreated()
            ->assertJsonStructure(['token', 'user', 'settings', 'modules', 'rpg']);

        $token = $registerRes->json('token');
        $handle = $registerRes->json('user.handle');

        // Duplicate raw SPKI key with PEM formatting must still conflict (409) due to canonical normalization
        $pemPublic = "-----BEGIN PUBLIC KEY-----\r\n".chunk_split($rawSpkiBase64, 64, "\r\n").'-----END PUBLIC KEY-----';
        $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => $pemPublic,
        ])->assertStatus(409);

        // Asia/Calcutta must be accepted cleanly in PUT /user as well as GET /user
        $this->withToken($token)->putJson('/api/v1/user', [
            'timezone' => 'Asia/Calcutta',
        ])->assertOk()
            ->assertJsonPath('user.timezone', 'Asia/Calcutta');

        $this->withToken($token)->getJson('/api/v1/user')
            ->assertOk()
            ->assertJsonStructure(['user', 'settings', 'modules', 'rpg']);

        // Case-insensitive @HANDLE lookup for challenge
        $upperHandle = '@'.strtoupper($handle);
        $challengeRes = $this->postJson('/api/v1/auth/anonymous/challenge', [
            'handle' => $upperHandle,
        ])->assertOk();
        $challenge = $challengeRes->json('challenge');

        // Sign challenge with ECDSA, convert DER -> IEEE P1363 64-byte (r||s), and verify restore
        // Loop until we obtain at least one high-bit (>= 0x80) r or s component to prove 0x00 DER sign-byte padding works
        $p1363 = null;
        for ($attempt = 0; $attempt < 15; $attempt++) {
            openssl_sign($challenge, $derSig, $privateKey, OPENSSL_ALGO_SHA256);
            $rLen = ord($derSig[3]);
            $rRaw = substr($derSig, 4, $rLen);
            $sOffset = 4 + $rLen;
            $sLen = ord($derSig[$sOffset + 1]);
            $sRaw = substr($derSig, $sOffset + 2, $sLen);

            $r32 = str_pad(ltrim($rRaw, "\x00"), 32, "\x00", STR_PAD_LEFT);
            $s32 = str_pad(ltrim($sRaw, "\x00"), 32, "\x00", STR_PAD_LEFT);
            $candidate = $r32.$s32;
            $p1363 = $candidate;
            if ((ord($r32[0]) & 0x80) !== 0 || (ord($s32[0]) & 0x80) !== 0) {
                break;
            }
        }
        $this->assertNotNull($p1363);
        $this->assertSame(64, strlen($p1363));

        // Mismatched uuid in verify must fail even with valid challenge
        $this->postJson('/api/v1/auth/anonymous/verify', [
            'uuid' => (string) Str::uuid(),
            'challenge' => $challenge,
            'signature' => base64_encode($p1363),
        ])->assertUnauthorized();

        // Valid IEEE P1363 signature restores session with full rpg parity
        $this->postJson('/api/v1/auth/anonymous/verify', [
            'handle' => $upperHandle,
            'challenge' => $challenge,
            'signature' => base64_encode($p1363),
        ])->assertOk()
            ->assertJsonStructure(['token', 'user', 'settings', 'modules', 'rpg']);

        // Firebase login returns 503 when Admin SDK credentials file is missing
        $mock = Mockery::mock(FirebaseTokenService::class);
        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('any-token')
            ->andThrow(new RuntimeException('Firebase Admin SDK credentials file is missing.', 503));
        $this->app->instance(FirebaseTokenService::class, $mock);

        $this->postJson('/api/v1/auth/firebase', ['id_token' => 'any-token'])
            ->assertStatus(503);

        // Ensure Habit and Transaction models work when linked
        $user = User::where('handle', $handle)->firstOrFail();
        Habit::create([
            'uuid' => (string) Str::uuid(),
            'user_id' => $user->id,
            'ciphertext' => 'h-cipher',
            'encryption_iv' => 'h-iv',
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        Transaction::create([
            'uuid' => (string) Str::uuid(),
            'user_id' => $user->id,
            'ciphertext' => 't-cipher',
            'encryption_iv' => 't-iv',
            'type' => 'expense',
            'transacted_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->assertSame(1, $user->habits()->count());
        $this->assertSame(1, $user->transactions()->count());

        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('token-link-devika')
            ->andReturn([
                'uid' => 'fb-devika-1',
                'email' => 'devika@gmail.com',
                'name' => 'Devika S',
                'avatar' => null,
                'provider' => 'google.com',
                'email_verified' => true,
            ]);

        $this->withToken($token)->postJson('/api/v1/auth/firebase', ['id_token' => 'token-link-devika'])
            ->assertOk()
            ->assertJsonPath('linked_anonymous', true)
            ->assertJsonStructure(['token', 'user', 'settings', 'modules', 'rpg']);

        $this->assertSame(1, $user->fresh()->habits()->count());
        $this->assertSame(1, $user->fresh()->transactions()->count());
    }

    public function test_google_link_and_signup_support_long_avatar_urls_and_clamp_long_names(): void
    {
        $this->assertSame('text', Schema::getColumnType('users', 'avatar'));

        $longAvatarUrl = 'https://lh3.googleusercontent.com/a/'.str_repeat('AbCdEf123456', 75).'=s96-c';
        $this->assertGreaterThan(512, strlen($longAvatarUrl));

        $longName = str_repeat('LongGoogleUserName ', 10);
        $this->assertGreaterThan(120, mb_strlen($longName, 'UTF-8'));

        $anonRes = $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => 'hmac:'.str_repeat('long-avatar-anon-key-', 2),
        ])->assertCreated();

        $anonToken = $anonRes->json('token');

        $mock = Mockery::mock(FirebaseTokenService::class);
        $this->app->instance(FirebaseTokenService::class, $mock);

        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('token-long-avatar-link')
            ->andReturn([
                'uid' => 'fb-long-avatar-1',
                'email' => 'longavatar@gmail.com',
                'name' => $longName,
                'avatar' => $longAvatarUrl,
                'provider' => 'google.com',
                'email_verified' => true,
            ]);

        $linkRes = $this->withToken($anonToken)->postJson('/api/v1/auth/firebase', [
            'id_token' => 'token-long-avatar-link',
        ]);

        $linkRes->assertOk()
            ->assertJsonPath('linked_anonymous', true)
            ->assertJsonPath('user.avatar', $longAvatarUrl)
            ->assertJsonPath('user.name', mb_substr(trim($longName), 0, 120, 'UTF-8'));

        // Also test fresh Google sign-up with >512 char avatar and >120 char name
        $secondLongAvatar = 'https://lh3.googleusercontent.com/a/'.str_repeat('XyZ987654321', 80).'=s128-c';
        $mock->shouldReceive('verifyIdToken')
            ->once()
            ->with('token-long-avatar-new')
            ->andReturn([
                'uid' => 'fb-long-avatar-2',
                'email' => 'freshlong@gmail.com',
                'name' => $longName,
                'avatar' => $secondLongAvatar,
                'provider' => 'google.com',
                'email_verified' => true,
            ]);

        $newRes = $this->postJson('/api/v1/auth/firebase', [
            'id_token' => 'token-long-avatar-new',
        ]);

        $newRes->assertOk()
            ->assertJsonPath('linked_anonymous', false)
            ->assertJsonPath('user.avatar', $secondLongAvatar)
            ->assertJsonPath('user.name', mb_substr(trim($longName), 0, 120, 'UTF-8'));

        // Profile update also accepts >512 char avatar URLs up to 2048 chars
        $this->withToken($newRes->json('token'))
            ->putJson('/api/v1/user', ['avatar' => $longAvatarUrl])
            ->assertOk()
            ->assertJsonPath('user.avatar', $longAvatarUrl);
    }
}
