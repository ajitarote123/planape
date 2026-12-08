<?php

use Illuminate\Support\Facades\Route;

$serveEmbeddedSpaOrApiInfo = function () {
    $spaPath = public_path('spa.html');
    if (file_exists($spaPath)) {
        return response()->file($spaPath);
    }

    $indexHtmlPath = public_path('index.html');
    if (file_exists($indexHtmlPath)) {
        return response()->file($indexHtmlPath);
    }

    return response()->json([
        'service' => 'PlanApe API',
        'status' => 'running',
        'health' => url('/api/v1/health'),
    ]);
};

Route::get('/', $serveEmbeddedSpaOrApiInfo);
Route::fallback($serveEmbeddedSpaOrApiInfo);
