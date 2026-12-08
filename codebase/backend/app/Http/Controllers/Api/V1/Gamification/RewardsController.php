<?php

namespace App\Http\Controllers\Api\V1\Gamification;

use App\Http\Controllers\Controller;
use App\Models\Badge;
use App\Models\PurchasedItem;
use App\Models\Streak;
use App\Services\BadgeEvaluatorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class RewardsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user()->load(['badges', 'purchasedItems', 'streak']);

        return response()->json([
            'user' => $user,
            'badges' => Badge::orderBy('id')->get(),
            'earned_badge_slugs' => $user->badges->pluck('slug')->values(),
            'owned_skins' => array_values(array_unique(array_merge(
                ['classic-jungle'],
                $user->purchasedItems->where('item_type', 'skin')->pluck('item_slug')->all()
            ))),
            'owned_labels' => $user->purchasedItems->where('item_type', 'label')->pluck('item_slug')->values(),
        ]);
    }

    public function purchase(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'item_type' => ['required', 'in:skin,label,freeze'],
            'item_slug' => ['required', 'string', 'max:64'],
            'use_gems' => ['sometimes', 'boolean'],
        ]);

        $user = $request->user();
        $type = $validated['item_type'];
        $slug = $validated['item_slug'];
        $useGems = (bool) ($validated['use_gems'] ?? false);

        if ($type === 'freeze') {
            $gemCost = (int) config('planape.gamification.freeze_gem_cost', 5);
            $maxFreezes = (int) config('planape.gamification.max_freezes', 3);

            $result = DB::transaction(function () use ($user, $gemCost, $maxFreezes) {
                $streak = Streak::firstOrCreate(['user_id' => $user->id]);
                if ($streak->freezes_available >= $maxFreezes) {
                    return ['error' => 'Maximum 3 streak freezes can be held at once.', 'status' => 422];
                }
                if ($user->gems < $gemCost) {
                    return ['error' => 'Not enough gems.', 'status' => 422];
                }

                $user->decrement('gems', $gemCost);
                $streak->increment('freezes_available');
                PurchasedItem::create([
                    'user_id' => $user->id,
                    'item_type' => 'freeze',
                    'item_slug' => 'streak-freeze',
                    'currency' => 'gems',
                    'cost' => $gemCost,
                    'purchased_at' => now(),
                ]);

                return ['ok' => true];
            });

            if (isset($result['error'])) {
                return response()->json(['message' => $result['error']], $result['status']);
            }

            return response()->json(['user' => $user->fresh('streak')]);
        }

        if ($type === 'skin') {
            $catalog = config('planape.gamification.skin_catalog', []);
            if (!isset($catalog[$slug])) {
                return response()->json(['message' => 'Unknown skin.'], 404);
            }

            $alreadyOwned = $slug === 'classic-jungle' || PurchasedItem::where('user_id', $user->id)
                ->where('item_type', 'skin')
                ->where('item_slug', $slug)
                ->exists();

            if ($alreadyOwned) {
                return response()->json(['message' => 'Skin already owned.', 'user' => $user->fresh('streak')]);
            }

            $currency = $useGems ? 'gems' : 'coins';
            $cost = (int) $catalog[$slug][$useGems ? 'gem_cost' : 'coin_cost'];

            if ($user->{$currency} < $cost) {
                return response()->json(['message' => "Not enough {$currency}."], 422);
            }

            DB::transaction(function () use ($user, $slug, $currency, $cost) {
                $user->decrement($currency, $cost);
                PurchasedItem::create([
                    'user_id' => $user->id,
                    'item_type' => 'skin',
                    'item_slug' => $slug,
                    'currency' => $currency,
                    'cost' => $cost,
                    'purchased_at' => now(),
                ]);
            });

            app(BadgeEvaluatorService::class)->evaluate($user);

            return response()->json(['user' => $user->fresh(['streak', 'purchasedItems', 'badges'])]);
        }

        // Flashy Task Label (coins)
        $labelCatalog = config('planape.gamification.label_catalog', []);
        if (!isset($labelCatalog[$slug])) {
            return response()->json(['message' => 'Unknown label.'], 404);
        }

        $alreadyOwned = PurchasedItem::where('user_id', $user->id)
            ->where('item_type', 'label')
            ->where('item_slug', $slug)
            ->exists();

        if ($alreadyOwned) {
            return response()->json(['message' => 'Label already owned.', 'user' => $user->fresh('streak')]);
        }

        $cost = (int) $labelCatalog[$slug]['coin_cost'];
        if ($user->coins < $cost) {
            return response()->json(['message' => 'Not enough coins.'], 422);
        }

        DB::transaction(function () use ($user, $slug, $cost) {
            $user->decrement('coins', $cost);
            PurchasedItem::create([
                'user_id' => $user->id,
                'item_type' => 'label',
                'item_slug' => $slug,
                'currency' => 'coins',
                'cost' => $cost,
                'purchased_at' => now(),
            ]);
        });

        return response()->json(['user' => $user->fresh(['streak', 'purchasedItems'])]);
    }
}
