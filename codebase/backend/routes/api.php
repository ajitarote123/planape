<?php

use App\Http\Controllers\Api\V1\Auth\FirebaseAuthController;
use App\Http\Controllers\Api\V1\Auth\ProfileController;
use App\Http\Controllers\Api\V1\Finance\BudgetController;
use App\Http\Controllers\Api\V1\Finance\ReportController;
use App\Http\Controllers\Api\V1\Finance\TransactionController;
use App\Http\Controllers\Api\V1\Gamification\ModuleController;
use App\Http\Controllers\Api\V1\Gamification\RewardsController;
use App\Http\Controllers\Api\V1\Habits\HabitController;
use App\Http\Controllers\Api\V1\Habits\HabitLogController;
use App\Http\Controllers\Api\V1\HealthController;
use App\Http\Controllers\Api\V1\Sync\SyncController;
use App\Http\Controllers\Api\V1\Tasks\SubtaskController;
use App\Http\Controllers\Api\V1\Tasks\TaskController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/health', HealthController::class);

    Route::post('/auth/firebase', [FirebaseAuthController::class, 'login'])
        ->middleware('throttle:20,1');

    Route::middleware(['auth:sanctum', 'throttle:120,1'])->group(function () {
        Route::post('/auth/logout', [FirebaseAuthController::class, 'logout']);
        Route::get('/user', [ProfileController::class, 'show']);
        Route::put('/user', [ProfileController::class, 'update']);
        Route::post('/user/fcm-token', [ProfileController::class, 'registerFcmToken']);
        Route::get('/user/export', [ProfileController::class, 'export']);
        Route::delete('/user', [ProfileController::class, 'destroy']);

        Route::get('/modules', [ModuleController::class, 'index']);
        Route::post('/modules/unlock', [ModuleController::class, 'unlock']);

        Route::post('/sync/batch', [SyncController::class, 'batch']);

        // Tasks & Planner
        Route::get('/tasks', [TaskController::class, 'index']);
        Route::post('/tasks', [TaskController::class, 'store']);
        Route::post('/tasks/reorder', [TaskController::class, 'reorder']);
        Route::put('/tasks/{uuid}', [TaskController::class, 'update']);
        Route::delete('/tasks/{uuid}', [TaskController::class, 'destroy']);

        Route::post('/tasks/{taskUuid}/subtasks', [SubtaskController::class, 'store']);
        Route::put('/subtasks/{uuid}', [SubtaskController::class, 'update']);
        Route::delete('/subtasks/{uuid}', [SubtaskController::class, 'destroy']);

        // Habits
        Route::get('/habits', [HabitController::class, 'index']);
        Route::post('/habits', [HabitController::class, 'store']);
        Route::put('/habits/{uuid}', [HabitController::class, 'update']);
        Route::delete('/habits/{uuid}', [HabitController::class, 'destroy']);
        Route::post('/habits/{habitUuid}/toggle', [HabitLogController::class, 'toggle']);

        // Finance & Reports
        Route::get('/transactions', [TransactionController::class, 'index']);
        Route::post('/transactions', [TransactionController::class, 'store']);
        Route::put('/transactions/{uuid}', [TransactionController::class, 'update']);
        Route::delete('/transactions/{uuid}', [TransactionController::class, 'destroy']);

        Route::get('/budgets', [BudgetController::class, 'index']);
        Route::post('/budgets', [BudgetController::class, 'upsert']);

        Route::get('/reports/summary', [ReportController::class, 'summary']);
        Route::get('/reports/export-csv', [ReportController::class, 'exportCsv']);

        // Rewards & Skin Store
        Route::get('/rewards', [RewardsController::class, 'index']);
        Route::post('/rewards/purchase', [RewardsController::class, 'purchase']);
    });
});
