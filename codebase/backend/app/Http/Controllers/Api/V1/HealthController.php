<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        $dbOk = false;
        $schemaOk = false;

        try {
            DB::select('SELECT 1');
            $dbOk = true;
            $schemaOk = Schema::hasTable('users')
                && Schema::hasColumn('users', 'anonymous_public_key')
                && Schema::hasTable('modules')
                && Schema::hasTable('badges');
        } catch (Throwable) {
            $dbOk = false;
            $schemaOk = false;
        }

        $ready = $dbOk && $schemaOk;
        $status = $ready ? 200 : 503;

        $payload = [
            'status' => $ready ? 'ok' : 'degraded',
            'service' => 'planape-api',
            'database' => $dbOk ? 'connected' : 'error',
            'schema' => $dbOk ? ($schemaOk ? 'ready' : 'pending_migrations') : 'unknown',
            'firebase_project' => config('planape.firebase_project_id'),
            'hosting_url' => config('planape.hosting_url'),
        ];

        if ($dbOk && ! $schemaOk) {
            $payload['hint'] = 'Database schema is out of date. Run: php artisan migrate --seed';
        }

        return response()->json($payload, $status);
    }
}
