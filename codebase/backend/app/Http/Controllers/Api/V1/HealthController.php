<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Throwable;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        try {
            DB::select('SELECT 1');
            $dbOk = true;
        } catch (Throwable) {
            $dbOk = false;
        }

        $status = $dbOk ? 200 : 503;

        return response()->json([
            'status' => $dbOk ? 'ok' : 'degraded',
            'service' => 'planape-api',
            'database' => $dbOk ? 'connected' : 'error',
            'firebase_project' => config('planape.firebase_project_id'),
            'hosting_url' => config('planape.hosting_url'),
        ], $status);
    }
}
