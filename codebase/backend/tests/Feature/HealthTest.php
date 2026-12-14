<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class HealthTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_ok_with_db_status(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertOk()
            ->assertJson([
                'status' => 'ok',
                'service' => 'planape-api',
                'database' => 'connected',
                'schema' => 'ready',
                'firebase_project' => 'theplanape',
            ]);
    }

    public function test_health_reports_degraded_when_v2_schema_missing_and_query_exception_is_masked(): void
    {
        Schema::dropColumns('users', ['anonymous_public_key']);

        $this->getJson('/api/v1/health')
            ->assertStatus(503)
            ->assertJson([
                'status' => 'degraded',
                'database' => 'connected',
                'schema' => 'pending_migrations',
            ]);

        $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => 'hmac:'.str_repeat('schema-test-key-', 2),
        ])->assertStatus(503)
            ->assertJsonPath('code', 'SCHEMA_NOT_MIGRATED');
    }

    public function test_cors_allows_localhost_5174_and_production_origin(): void
    {
        $localPreflight = $this->options('/api/v1/health', [], [
            'Origin' => 'http://localhost:5174',
            'Access-Control-Request-Method' => 'POST',
            'Access-Control-Request-Headers' => 'Authorization,Content-Type',
        ]);

        $localPreflight->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://localhost:5174');

        $previewPreflight = $this->options('/api/v1/health', [], [
            'Origin' => 'http://127.0.0.1:4174',
            'Access-Control-Request-Method' => 'POST',
        ]);

        $previewPreflight->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:4174');

        $prodPreflight = $this->options('/api/v1/health', [], [
            'Origin' => 'https://planape.web.app',
            'Access-Control-Request-Method' => 'GET',
        ]);

        $prodPreflight->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'https://planape.web.app');
    }
}
