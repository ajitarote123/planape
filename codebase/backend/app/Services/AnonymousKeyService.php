<?php

namespace App\Services;

use InvalidArgumentException;

class AnonymousKeyService
{
    /**
     * Normalize either an SPKI PEM public key or raw base64 SPKI DER into standard PEM.
     * Supports optional `hmac:<base64-secret>` only when explicitly prefixed.
     */
    public function normalizePublicKey(string $rawKey): string
    {
        $trimmed = trim($rawKey);
        if ($trimmed === '') {
            throw new InvalidArgumentException('Public key cannot be empty.');
        }

        if (str_starts_with($trimmed, 'hmac:')) {
            $secret = substr($trimmed, 5);
            if (strlen($secret) < 16) {
                throw new InvalidArgumentException('HMAC key material is too short.');
            }

            return $trimmed;
        }

        if (str_contains($trimmed, 'BEGIN PUBLIC KEY')) {
            $resource = @openssl_pkey_get_public($trimmed);
            $this->drainOpenSslErrors();
            if ($resource === false) {
                throw new InvalidArgumentException('Invalid ECDSA SPKI PEM public key.');
            }

            $body = preg_replace('/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s+/', '', $trimmed);
            $der = base64_decode((string) $body, true);
            if ($der !== false && strlen($der) >= 32) {
                return "-----BEGIN PUBLIC KEY-----\n"
                    .chunk_split(base64_encode($der), 64, "\n")
                    ."-----END PUBLIC KEY-----";
            }

            return str_replace(["\r\n", "\r"], "\n", $trimmed);
        }

        $cleanBase64 = preg_replace('/\s+/', '', $trimmed);
        $der = $this->decodeBase64Flexible((string) $cleanBase64);
        if ($der === false || strlen($der) < 32) {
            throw new InvalidArgumentException('Invalid base64 SPKI public key.');
        }

        $pem = "-----BEGIN PUBLIC KEY-----\n"
            .chunk_split(base64_encode($der), 64, "\n")
            ."-----END PUBLIC KEY-----";

        $resource = @openssl_pkey_get_public($pem);
        $this->drainOpenSslErrors();
        if ($resource === false) {
            throw new InvalidArgumentException('Provided SPKI public key could not be parsed.');
        }

        return $pem;
    }

    /**
     * Verify a challenge signature against the stored public key.
     * Supports ASN.1 DER base64 AND WebCrypto raw 64-byte IEEE P1363 (r||s) base64 for ECDSA P-256 SHA-256.
     */
    public function verifySignature(string $storedPublicKey, string $challenge, string $base64Signature): bool
    {
        if (str_starts_with($storedPublicKey, 'hmac:')) {
            $secret = substr($storedPublicKey, 5);
            $expected = hash_hmac('sha256', $challenge, $secret, true);
            $decoded = $this->decodeBase64Flexible($base64Signature);
            if ($decoded === false) {
                return hash_equals(bin2hex($expected), strtolower($base64Signature));
            }

            return hash_equals($expected, $decoded);
        }

        $rawSig = $this->decodeBase64Flexible($base64Signature);
        if ($rawSig === false || $rawSig === '') {
            return false;
        }

        $pem = $this->normalizePublicKey($storedPublicKey);

        // Try direct ASN.1 DER verification first
        $verified = @openssl_verify($challenge, $rawSig, $pem, OPENSSL_ALGO_SHA256);
        $this->drainOpenSslErrors();
        if ($verified === 1) {
            return true;
        }

        // Fallback: WebCrypto ECDSA produces 64-byte IEEE P1363 (r || s)
        if (strlen($rawSig) === 64) {
            $derSig = $this->p1363ToDer($rawSig);
            $p1363Verified = @openssl_verify($challenge, $derSig, $pem, OPENSSL_ALGO_SHA256) === 1;
            $this->drainOpenSslErrors();

            return $p1363Verified;
        }

        return false;
    }

    private function decodeBase64Flexible(string $value): string|false
    {
        $clean = preg_replace('/\s+/', '', $value) ?? '';
        if ($clean === '') {
            return false;
        }

        $strict = base64_decode($clean, true);
        if ($strict !== false) {
            return $strict;
        }

        if (preg_match('/^[A-Za-z0-9\-_]+=*$/', $clean) === 1) {
            $std = strtr($clean, '-_', '+/');
            $padLen = (4 - (strlen($std) % 4)) % 4;

            return base64_decode($std.str_repeat('=', $padLen), true);
        }

        return false;
    }

    private function drainOpenSslErrors(): void
    {
        while (openssl_error_string() !== false) {
            // Drain queued OpenSSL errors so they do not leak into subsequent calls
        }
    }

    private function p1363ToDer(string $rawSig): string
    {
        $r = $this->encodeAsn1Integer(substr($rawSig, 0, 32));
        $s = $this->encodeAsn1Integer(substr($rawSig, 32, 32));
        $body = $r.$s;

        return "\x30".chr(strlen($body)).$body;
    }

    private function encodeAsn1Integer(string $bytes): string
    {
        $trimmed = ltrim($bytes, "\x00");
        if ($trimmed === '') {
            $trimmed = "\x00";
        }
        if ((ord($trimmed[0]) & 0x80) !== 0) {
            $trimmed = "\x00".$trimmed;
        }

        return "\x02".chr(strlen($trimmed)).$trimmed;
    }
}
