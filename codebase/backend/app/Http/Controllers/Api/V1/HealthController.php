<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class HealthController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'planape-api',
            'firebase_project' => config('planape.firebase_project_id'),
            'hosting_url' => config('planape.hosting_url'),
        ]);
    }
}
