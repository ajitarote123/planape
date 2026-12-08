<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureModuleUnlocked
{
    public function handle(Request $request, Closure $next, string $moduleSlug): Response
    {
        $user = $request->user();

        if (!$user || !$user->hasUnlockedModule($moduleSlug)) {
            return response()->json([
                'message' => "Module '{$moduleSlug}' is not unlocked yet.",
                'module' => $moduleSlug,
            ], Response::HTTP_FORBIDDEN);
        }

        return $next($request);
    }
}
