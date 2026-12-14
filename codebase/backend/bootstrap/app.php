<?php

use App\Http\Middleware\EnsureModuleUnlocked;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->trustProxies(at: '*');
        $middleware->alias([
            'module' => EnsureModuleUnlocked::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        $exceptions->shouldRenderJsonWhen(function (Request $request, Throwable $e) {
            return $request->is('api/*') || $request->expectsJson();
        });

        $exceptions->render(function (QueryException $e, Request $request) {
            if (! ($request->is('api/*') || $request->expectsJson())) {
                return null;
            }

            $msg = $e->getMessage();
            $isMissingSchema = str_contains($msg, 'no such column')
                || str_contains($msg, 'has no column named')
                || str_contains($msg, 'no such table')
                || str_contains($msg, 'Unknown column')
                || str_contains($msg, 'Base table or view not found')
                || in_array((string) $e->getCode(), ['42S02', '42S22'], true);

            if ($isMissingSchema) {
                return response()->json([
                    'message' => 'Database schema is not migrated to PlanApe V2. Please run: php artisan migrate --seed',
                    'code' => 'SCHEMA_NOT_MIGRATED',
                ], 503);
            }

            return null;
        });
    })->create();
