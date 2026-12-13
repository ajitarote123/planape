<?php

use App\Http\Controllers\Api\V1\Auth\AnonymousAuthController;
use App\Http\Controllers\Api\V1\Auth\FirebaseAuthController;
use App\Http\Controllers\Api\V1\Auth\ProfileController;
use App\Http\Controllers\Api\V1\Community\CommunityController;
use App\Http\Controllers\Api\V1\Gamification\ModuleController;
use App\Http\Controllers\Api\V1\Gamification\RpgController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\Sync\SyncController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', HealthController::class);

    // Public showcase profile (returns only non-PII stats when is_public_profile = true)
    Route::get('/u/{handle}', [CommunityController::class, 'publicProfile'])
        ->middleware('throttle:60,1');

    // Authentication (Anonymous .planape ECDSA keypair + Firebase Google/Apple-email)
    Route::middleware('throttle:20,1')->group(function () {
        Route::post('/auth/anonymous', [AnonymousAuthController::class, 'register']);
        Route::post('/auth/anonymous/challenge', [AnonymousAuthController::class, 'challenge']);
        Route::post('/auth/anonymous/verify', [AnonymousAuthController::class, 'verify']);
        Route::post('/auth/firebase', [FirebaseAuthController::class, 'login']);
    });

    Route::middleware(['auth:sanctum', 'throttle:120,1'])->group(function () {
        Route::post('/auth/logout', [FirebaseAuthController::class, 'logout']);

        // User profile, settings, FCM & GDPR
        Route::get('/user', [ProfileController::class, 'show']);
        Route::put('/user', [ProfileController::class, 'update']);
        Route::post('/user/fcm-token', [ProfileController::class, 'registerFcmToken']);
        Route::get('/user/export', [ProfileController::class, 'export']);
        Route::delete('/user', [ProfileController::class, 'destroy']);

        // Progressive 7-stage module unlocks
        Route::get('/modules', [ModuleController::class, 'index']);
        Route::post('/modules/unlock', [ModuleController::class, 'unlock']);

        // Bidirectional zero-knowledge E2EE sync + validated RPG event ledger
        Route::post('/sync/batch', [SyncController::class, 'batch']);

        // Habitica-style RPG engine (no cosmetic shop)
        Route::get('/rpg', [RpgController::class, 'index']);
        Route::post('/rpg/use-item', [RpgController::class, 'useItem']);
        Route::post('/rpg/quests/{uuid}/claim', [RpgController::class, 'claimQuest']);
        Route::post('/rpg/chests/{uuid}/open', [RpgController::class, 'openChest']);
        Route::post('/rpg/boss/coop-join', [RpgController::class, 'joinCoopBoss']);

        // Social economy: Following feed, 0% Borrow/Lend, Donations & Rep+
        Route::post('/community/follow/{handle}', [CommunityController::class, 'follow']);
        Route::delete('/community/follow/{handle}', [CommunityController::class, 'unfollow']);
        Route::get('/community/feed', [CommunityController::class, 'feed']);

        Route::get('/community/borrow-requests', [CommunityController::class, 'listBorrowRequests']);
        Route::post('/community/borrow-requests', [CommunityController::class, 'createBorrowRequest']);
        Route::delete('/community/borrow-requests/{uuid}', [CommunityController::class, 'cancelBorrowRequest']);
        Route::post('/community/borrow-requests/{uuid}/lend', [CommunityController::class, 'lend']);
        Route::post('/community/loans/{uuid}/repay', [CommunityController::class, 'repayLoan']);
        Route::get('/community/ledger', [CommunityController::class, 'ledger']);
        Route::post('/community/donate', [CommunityController::class, 'donate']);
    });
});
