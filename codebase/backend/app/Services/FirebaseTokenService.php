<?php

namespace App\Services;

use Illuminate\Support\Str;
use RuntimeException;

class FirebaseTokenService
{
    public function isConfigured(): bool
    {
        $cred = config('firebase.projects.app.credentials');
        if (is_string($cred) && $cred !== '') {
            return is_file($cred);
        }

        $googleCred = env('GOOGLE_APPLICATION_CREDENTIALS');

        return is_string($googleCred) && $googleCred !== '' && is_file($googleCred);
    }

    /**
     * Verify a Firebase ID Token via Firebase Admin SDK and normalize claims.
     *
     * @return array{uid: string, email: string, name: ?string, avatar: ?string, provider: string, email_verified: bool}
     */
    public function verifyIdToken(string $idToken): array
    {
        $cred = config('firebase.projects.app.credentials');
        if (is_string($cred) && $cred !== '' && ! is_file($cred)) {
            throw new RuntimeException('Firebase Admin SDK credentials file is missing.', 503);
        }

        $verifiedToken = app('firebase.auth')->verifyIdToken($idToken);
        $claims = $verifiedToken->claims()->all();
        $firebaseClaim = is_array($claims['firebase'] ?? null) ? $claims['firebase'] : [];

        $name = isset($claims['name']) ? trim((string) $claims['name']) : '';
        $avatar = isset($claims['picture']) ? trim((string) $claims['picture']) : '';

        return [
            'uid' => trim((string) ($claims['sub'] ?? '')),
            'email' => Str::lower(trim((string) ($claims['email'] ?? ''))),
            'name' => $name !== '' ? $name : null,
            'avatar' => $avatar !== '' ? $avatar : null,
            'provider' => (string) ($firebaseClaim['sign_in_provider'] ?? 'unknown'),
            'email_verified' => (bool) ($claims['email_verified'] ?? false),
        ];
    }
}
