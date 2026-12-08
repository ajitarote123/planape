<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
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
                'firebase_project' => 'theplanape',
            ]);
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

        $prodPreflight = $this->options('/api/v1/health', [], [
            'Origin' => 'https://planape.web.app',
            'Access-Control-Request-Method' => 'GET',
        ]);

        $prodPreflight->assertNoContent()
            ->assertHeader('Access-Control-Allow-Origin', 'https://planape.web.app');
    }
}
