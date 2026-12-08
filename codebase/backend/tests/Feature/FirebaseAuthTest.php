<?php

namespace Tests\Feature;

use App\Services\FirebaseTokenService;
use Database\Seeders\ModuleSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Mockery\MockInterface;
use Tests\TestCase;

class FirebaseAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(ModuleSeeder::class);
    }

    public function test_google_user_can_login_and_get_sanctum_token(): void
    {
        $this->mock(FirebaseTokenService::class, function (MockInterface $mock) {
            $mock->shouldReceive('verifyIdToken')
                ->once()
                ->with('google-test-token')
                ->andReturn([
                    'uid' => 'fb_google_123',
                    'email' => 'dev@gmail.com',
                    'name' => 'Aarav Dev',
                    'avatar' => 'https://example.com/a.png',
                    'provider' => 'google.com',
                    'email_verified' => true,
                ]);
        });

        $response = $this->postJson('/api/v1/auth/firebase', [
            'id_token' => 'google-test-token',
        ]);

        $response->assertOk()
            ->assertJsonPath('is_new', true)
            ->assertJsonPath('user.auth_source', 'google')
            ->assertJsonPath('unlocked_modules.0', 'checklist');

        $this->assertNotEmpty($response->json('token'));
    }

    public function test_apple_icloud_email_password_login_is_allowed(): void
    {
        $this->mock(FirebaseTokenService::class, function (MockInterface $mock) {
            $mock->shouldReceive('verifyIdToken')
                ->once()
                ->with('apple-email-token')
                ->andReturn([
                    'uid' => 'fb_apple_123',
                    'email' => 'rahul@icloud.com',
                    'name' => 'Rahul',
                    'avatar' => null,
                    'provider' => 'password',
                    'email_verified' => true,
                ]);
        });

        $response = $this->postJson('/api/v1/auth/firebase', [
            'id_token' => 'apple-email-token',
        ]);

        $response->assertOk()
            ->assertJsonPath('user.auth_source', 'apple_email');
    }

    public function test_non_apple_email_password_login_is_rejected(): void
    {
        $this->mock(FirebaseTokenService::class, function (MockInterface $mock) {
            $mock->shouldReceive('verifyIdToken')
                ->once()
                ->with('gmail-password-token')
                ->andReturn([
                    'uid' => 'fb_bad_123',
                    'email' => 'dev@gmail.com',
                    'name' => 'Bad Attempt',
                    'avatar' => null,
                    'provider' => 'password',
                    'email_verified' => true,
                ]);
        });

        $response = $this->postJson('/api/v1/auth/firebase', [
            'id_token' => 'gmail-password-token',
        ]);

        $response->assertStatus(422)
            ->assertJsonPath('code', 'APPLE_EMAIL_ONLY');
    }

    public function test_unverified_apple_email_password_login_is_rejected(): void
    {
        $this->mock(FirebaseTokenService::class, function (MockInterface $mock) {
            $mock->shouldReceive('verifyIdToken')
                ->once()
                ->with('unverified-apple-token')
                ->andReturn([
                    'uid' => 'fb_unverified_123',
                    'email' => 'new@icloud.com',
                    'name' => 'Unverified',
                    'avatar' => null,
                    'provider' => 'password',
                    'email_verified' => false,
                ]);
        });

        $this->postJson('/api/v1/auth/firebase', ['id_token' => 'unverified-apple-token'])
            ->assertStatus(403)
            ->assertJsonPath('code', 'EMAIL_VERIFICATION_REQUIRED');
    }

    public function test_authenticated_user_can_export_and_delete_account(): void
    {
        $this->mock(FirebaseTokenService::class, function (MockInterface $mock) {
            $mock->shouldReceive('verifyIdToken')
                ->once()
                ->andReturn([
                    'uid' => 'fb_del_123',
                    'email' => 'me@icloud.com',
                    'name' => 'Me',
                    'avatar' => null,
                    'provider' => 'password',
                    'email_verified' => true,
                ]);
        });

        $login = $this->postJson('/api/v1/auth/firebase', ['id_token' => 'tok']);
        $token = $login->json('token');

        $this->withToken($token)
            ->getJson('/api/v1/user/export')
            ->assertOk()
            ->assertJsonPath('user.email', 'me@icloud.com');

        $this->withToken($token)
            ->deleteJson('/api/v1/user')
            ->assertOk();

        $this->assertDatabaseMissing('users', ['email' => 'me@icloud.com']);
    }
}
