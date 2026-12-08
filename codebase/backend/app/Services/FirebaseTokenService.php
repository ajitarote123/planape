<?php

namespace App\Services;

class FirebaseTokenService
{
    /**
     * Verify a Firebase ID Token via Firebase Admin SDK and normalize claims.
     *
     * @return array{uid: string, email: string, name: ?string, avatar: ?string, provider: string, email_verified: bool}
     */
    public function verifyIdToken(string $idToken): array
    {
        $verifiedToken = app('firebase.auth')->verifyIdToken($idToken);
        $claims = $verifiedToken->claims()->all();
        $firebaseClaim = is_array($claims['firebase'] ?? null) ? $claims['firebase'] : [];

        return [
            'uid' => (string) ($claims['sub'] ?? ''),
            'email' => (string) ($claims['email'] ?? ''),
            'name' => isset($claims['name']) ? (string) $claims['name'] : null,
            'avatar' => isset($claims['picture']) ? (string) $claims['picture'] : null,
            'provider' => (string) ($firebaseClaim['sign_in_provider'] ?? 'unknown'),
            'email_verified' => (bool) ($claims['email_verified'] ?? false),
        ];
    }
}
