<?php

namespace App\Services;

use Illuminate\Support\Str;

class AppleEmailGuardService
{
    public function isAllowedPasswordEmail(string $email): bool
    {
        $domain = Str::lower(Str::after(trim($email), '@'));
        $allowedDomains = config('planape.apple_email_domains', []);

        return $domain !== '' && in_array($domain, $allowedDomains, true);
    }

    public function resolveAuthSource(string $email, string $signInProvider): string
    {
        if ($signInProvider === 'google.com') {
            return 'google';
        }

        if ($signInProvider === 'password' && $this->isAllowedPasswordEmail($email)) {
            return 'apple_email';
        }

        return 'unknown';
    }
}
