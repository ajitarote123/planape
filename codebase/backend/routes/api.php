<?php

use App\Http\Controllers\Api\V1\Auth\FirebaseAuthController;
use App\Http\Controllers\Api\V1\Auth\ProfileController;
use App\Http\Controllers\Api\V1\HealthController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', HealthController::class);

    Route::post('/auth/firebase', [FirebaseAuthController::class, 'login'])
        ->middleware('throttle:20,1');

    Route::middleware(['auth:sanctum', 'throttle:60,1'])->group(function () {
        Route::post('/auth/logout', [FirebaseAuthController::class, 'logout']);
        Route::get('/user', [ProfileController::class, 'show']);
        Route::put('/user', [ProfileController::class, 'update']);
        Route::post('/user/fcm-token', [ProfileController::class, 'registerFcmToken']);
        Route::get('/user/export', [ProfileController::class, 'export']);
        Route::delete('/user', [ProfileController::class, 'destroy']);
    });
});
