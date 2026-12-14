<?php

namespace App\Http\Controllers\Api\V1\Community;

use App\Http\Controllers\Controller;
use App\Models\BorrowRequest;
use App\Models\BossParticipant;
use App\Models\CoinDonation;
use App\Models\CoinLoan;
use App\Models\Follow;
use App\Models\User;
use App\Models\UserBadge;
use App\Services\BadgeEvaluatorService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;

class CommunityController extends Controller
{
    public function __construct(
        private readonly BadgeEvaluatorService $badges,
    ) {}

    public function publicProfile(Request $request, string $handle): JsonResponse
    {
        $cleanHandle = Str::lower(ltrim(trim($handle), '@'));
        $target = User::with('settings')->where('handle', $cleanHandle)->first();

        $viewer = null;
        if ($bearer = $request->bearerToken()) {
            $pat = PersonalAccessToken::findToken($bearer);
            if ($pat && $pat->tokenable instanceof User) {
                $viewer = $pat->tokenable;
            }
        }

        if (! $target || (! $target->is_public_profile && (! $viewer || $viewer->id !== $target->id))) {
            return response()->json([
                'message' => 'Profile not found or is private.',
            ], 404);
        }

        $bossesDefeated = BossParticipant::where('user_id', $target->id)
            ->whereHas('boss', fn ($q) => $q->whereNotNull('defeated_at'))
            ->count();

        $badges = $target->badges()
            ->orderBy('user_badges.earned_at')
            ->get()
            ->map(function ($b) {
                $ts = Carbon::parse($b->pivot->earned_at)->toIso8601String();
                return array_merge($b->toApiArray(), [
                    'earned_at' => $ts,
                    'unlocked_at' => $ts,
                ]);
            })
            ->values();

        $isFollowing = $viewer
            ? Follow::where('follower_id', $viewer->id)->where('following_id', $target->id)->exists()
            : false;

        return response()->json([
            'handle' => $target->handle,
            'name' => $target->name,
            'avatar' => $target->avatar,
            'level' => $target->level,
            'xp' => $target->xp,
            'rep_plus' => $target->rep_plus,
            'current_streak' => $target->current_streak,
            'longest_streak' => $target->longest_streak,
            'active_outfit' => $target->settings?->active_outfit ?? 'starter',
            'active_skin' => $target->settings?->active_skin ?? 'classic-jungle',
            'badges' => $badges,
            'bosses_defeated' => $bossesDefeated,
            'followers_count' => $target->followers()->count(),
            'following_count' => $target->following()->count(),
            'is_following' => $isFollowing,
        ]);
    }

    public function follow(Request $request, string $handle): JsonResponse
    {
        $user = $request->user();
        $cleanHandle = Str::lower(ltrim(trim($handle), '@'));
        $target = User::where('handle', $cleanHandle)->first();
        if (! $target) {
            return response()->json(['message' => 'Member not found.'], 404);
        }

        if ($target->id === $user->id) {
            return response()->json(['message' => 'You cannot follow yourself.'], 422);
        }

        Follow::firstOrCreate([
            'follower_id' => $user->id,
            'following_id' => $target->id,
        ]);

        return response()->json([
            'following' => true,
            'followers_count' => $target->followers()->count(),
        ]);
    }

    public function unfollow(Request $request, string $handle): JsonResponse
    {
        $user = $request->user();
        $cleanHandle = Str::lower(ltrim(trim($handle), '@'));
        $target = User::where('handle', $cleanHandle)->first();
        if (! $target) {
            return response()->json(['message' => 'Member not found.'], 404);
        }

        Follow::where('follower_id', $user->id)
            ->where('following_id', $target->id)
            ->delete();

        return response()->json([
            'following' => false,
            'followers_count' => $target->followers()->count(),
        ]);
    }

    public function feed(Request $request): JsonResponse
    {
        $user = $request->user();
        $followingIds = Follow::where('follower_id', $user->id)->pluck('following_id')->all();

        $publicFollowingIds = empty($followingIds)
            ? []
            : User::whereIn('id', $followingIds)->where('is_public_profile', true)->pluck('id')->all();

        $actorIds = array_values(array_unique(array_merge([$user->id], $publicFollowingIds)));
        if (empty($publicFollowingIds)) {
            $discoverIds = User::where('is_public_profile', true)
                ->orderByDesc('xp')
                ->limit(10)
                ->pluck('id')
                ->all();
            $actorIds = array_values(array_unique(array_merge($actorIds, $discoverIds)));
        }

        $items = collect();

        // Badge milestones
        $recentBadges = UserBadge::with(['user.settings', 'badge'])
            ->whereIn('user_id', $actorIds)
            ->orderByDesc('earned_at')
            ->limit(15)
            ->get();

        foreach ($recentBadges as $ub) {
            if (! $ub->user || ! $ub->badge) {
                continue;
            }
            $items->push([
                'id' => "badge:{$ub->id}",
                'type' => 'badge_earned',
                'actor' => $this->formatActor($ub->user),
                'title' => "Earned \"{$ub->badge->name}\" badge",
                'meta' => ['badge' => $ub->badge->toApiArray()],
                'occurred_at' => ($ub->earned_at ?? $ub->created_at ?? now())->toIso8601String(),
            ]);
        }

        // Boss victories
        $recentBossWins = BossParticipant::with(['user.settings', 'boss'])
            ->whereIn('user_id', $actorIds)
            ->whereHas('boss', fn ($q) => $q->whereNotNull('defeated_at'))
            ->orderByDesc('updated_at')
            ->limit(15)
            ->get();

        foreach ($recentBossWins as $bp) {
            if (! $bp->user || ! $bp->boss) {
                continue;
            }
            $items->push([
                'id' => "boss:{$bp->id}",
                'type' => 'boss_defeated',
                'actor' => $this->formatActor($bp->user),
                'title' => "Defeated {$bp->boss->name}",
                'meta' => [
                    'boss_name' => $bp->boss->name,
                    'is_coop' => (bool) $bp->boss->is_coop,
                    'damage_dealt' => $bp->damage_dealt,
                ],
                'occurred_at' => ($bp->boss->defeated_at ?? now())->toIso8601String(),
            ]);
        }

        // Generosity highlights
        $recentDonations = CoinDonation::with(['donor.settings', 'recipient'])
            ->whereIn('donor_id', $actorIds)
            ->orderByDesc('created_at')
            ->limit(15)
            ->get();

        foreach ($recentDonations as $don) {
            if (! $don->donor || ! $don->recipient) {
                continue;
            }
            $items->push([
                'id' => "donation:{$don->uuid}",
                'type' => 'coin_donation',
                'actor' => $this->formatActor($don->donor),
                'title' => "Donated {$don->amount_coins} coins to @{$don->recipient->handle}",
                'meta' => [
                    'amount_coins' => $don->amount_coins,
                    'rep_awarded' => $don->rep_awarded,
                    'recipient_handle' => $don->recipient->handle,
                ],
                'occurred_at' => ($don->created_at ?? now())->toIso8601String(),
            ]);
        }

        $feed = $items->sortByDesc('occurred_at')->take(30)->values()->all();

        return response()->json([
            'feed' => $feed,
        ]);
    }

    public function listBorrowRequests(Request $request): JsonResponse
    {
        $rawStatus = (string) $request->query('status', 'open');
        $status = in_array($rawStatus, ['open', 'funded', 'cancelled', 'all'], true) ? $rawStatus : 'open';

        $query = BorrowRequest::with('borrower.settings')->orderByDesc('created_at');
        if ($status !== 'all') {
            $query->where('status', $status);
        }

        return response()->json([
            'requests' => $query->limit(50)->get()->map->toApiArray()->values(),
        ]);
    }

    public function createBorrowRequest(Request $request): JsonResponse
    {
        $user = $request->user();
        $maxCoins = (int) config('planape.social.max_borrow_coins', 100);

        $validated = $request->validate([
            'amount_coins' => ['required', 'integer', 'min:5', "max:{$maxCoins}"],
            'reason' => ['required', 'string', 'min:3', 'max:160'],
        ]);

        try {
            $borrowRequest = DB::transaction(function () use ($user, $validated) {
                $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();

                if (! $this->passesStarterGate($lockedUser)) {
                    throw new \DomainException('Complete at least 2 actions or reach Level 2 before creating a borrow request.');
                }

                $maxOpen = (int) config('planape.social.max_open_borrow_requests', 1);
                $openCount = BorrowRequest::where('borrower_id', $lockedUser->id)
                    ->where('status', 'open')
                    ->count();

                if ($openCount >= $maxOpen) {
                    throw new \DomainException('You already have an open borrow request.');
                }

                return BorrowRequest::create([
                    'uuid' => (string) Str::uuid(),
                    'borrower_id' => $lockedUser->id,
                    'amount_coins' => (int) $validated['amount_coins'],
                    'funded_coins' => 0,
                    'reason' => trim($validated['reason']),
                    'status' => 'open',
                ]);
            });
        } catch (\DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $borrowRequest->load('borrower.settings');

        return response()->json([
            'request' => $borrowRequest->toApiArray(),
        ], 201);
    }

    public function cancelBorrowRequest(Request $request, string $uuid): JsonResponse
    {
        $user = $request->user();

        try {
            $borrowRequest = DB::transaction(function () use ($user, $uuid) {
                $locked = BorrowRequest::where('uuid', Str::lower($uuid))
                    ->where('borrower_id', $user->id)
                    ->lockForUpdate()
                    ->first();

                if (! $locked) {
                    return null;
                }

                if ($locked->status !== 'open') {
                    throw new \DomainException('Only open borrow requests can be cancelled.');
                }

                $locked->status = 'cancelled';
                $locked->save();

                return $locked;
            });
        } catch (\DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if (! $borrowRequest) {
            return response()->json(['message' => 'Borrow request not found.'], 404);
        }

        $borrowRequest->load('borrower.settings');

        return response()->json([
            'request' => $borrowRequest->toApiArray(),
        ]);
    }

    public function lend(Request $request, string $uuid): JsonResponse
    {
        $validated = $request->validate([
            'amount_coins' => ['nullable', 'integer', 'min:1'],
        ]);

        $lender = $request->user();

        try {
            $result = DB::transaction(function () use ($lender, $uuid, $validated) {
                $lockedRequest = BorrowRequest::where('uuid', Str::lower($uuid))->lockForUpdate()->first();
                if (! $lockedRequest) {
                    return null;
                }

                if ($lockedRequest->status !== 'open') {
                    throw new \DomainException('This borrow request is no longer open.');
                }

                if ($lockedRequest->borrower_id === $lender->id) {
                    throw new \DomainException('You cannot lend coins to your own borrow request.');
                }

                $remaining = $lockedRequest->remainingCoins();
                if ($remaining <= 0) {
                    throw new \DomainException('This borrow request is already fully funded.');
                }

                $amount = isset($validated['amount_coins']) ? (int) $validated['amount_coins'] : $remaining;
                if ($amount > $remaining) {
                    throw new \DomainException("Amount exceeds remaining {$remaining} coins needed.");
                }

                $lockedUsers = $this->lockUsersOrdered([$lender->id, $lockedRequest->borrower_id]);
                $lockedLender = $lockedUsers[$lender->id];
                $lockedBorrower = $lockedUsers[$lockedRequest->borrower_id];

                if ($lockedLender->coins < $amount) {
                    throw new \DomainException('Insufficient coins to fund this request.');
                }

                $lockedLender->coins -= $amount;
                $lockedLender->save();

                $lockedBorrower->coins += $amount;
                $lockedBorrower->save();

                $lockedRequest->funded_coins += $amount;
                if ($lockedRequest->funded_coins >= $lockedRequest->amount_coins) {
                    $lockedRequest->status = 'funded';
                }
                $lockedRequest->save();

                $loan = CoinLoan::create([
                    'uuid' => (string) Str::uuid(),
                    'borrow_request_uuid' => $lockedRequest->uuid,
                    'borrower_id' => $lockedBorrower->id,
                    'lender_id' => $lockedLender->id,
                    'principal_coins' => $amount,
                    'repaid_coins' => 0,
                    'status' => 'active',
                ]);

                $lockedRequest->load('borrower.settings');
                $loan->load(['borrower', 'lender']);

                return [
                    'request' => $lockedRequest->toApiArray(),
                    'loan' => $loan->toApiArray(),
                    'coins_remaining' => $lockedLender->coins,
                ];
            });
        } catch (\DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if ($result === null) {
            return response()->json(['message' => 'Borrow request not found.'], 404);
        }

        return response()->json($result);
    }

    public function repayLoan(Request $request, string $uuid): JsonResponse
    {
        $validated = $request->validate([
            'amount_coins' => ['nullable', 'integer', 'min:1'],
        ]);

        $borrower = $request->user();

        try {
            $result = DB::transaction(function () use ($borrower, $uuid, $validated) {
                $loan = CoinLoan::where('uuid', Str::lower($uuid))
                    ->where('borrower_id', $borrower->id)
                    ->lockForUpdate()
                    ->first();

                if (! $loan) {
                    return null;
                }

                if ($loan->status !== 'active') {
                    throw new \DomainException('This loan has already been repaid.');
                }

                $lockedUsers = $this->lockUsersOrdered([$borrower->id, $loan->lender_id]);
                $lockedBorrower = $lockedUsers[$borrower->id];
                $lockedLender = $lockedUsers[$loan->lender_id];

                $remaining = $loan->remainingDebt();
                $pay = isset($validated['amount_coins'])
                    ? (int) $validated['amount_coins']
                    : min($lockedBorrower->coins, $remaining);

                if ($pay <= 0) {
                    throw new \DomainException('You do not have enough coins to make a repayment.');
                }

                if ($pay > $remaining) {
                    throw new \DomainException("Repayment exceeds remaining {$remaining} coins owed.");
                }

                if ($lockedBorrower->coins < $pay) {
                    throw new \DomainException('Insufficient coins for this repayment.');
                }

                $lockedBorrower->coins -= $pay;
                $lockedBorrower->save();

                $lockedLender->coins += $pay;
                $lockedLender->save();

                $loan->repaid_coins += $pay;
                if ($loan->repaid_coins >= $loan->principal_coins) {
                    $loan->status = 'repaid';
                    $loan->repaid_at = now();
                }
                $loan->save();

                $eval = $this->badges->evaluate($lockedBorrower);
                $loan->load(['borrower', 'lender']);

                return [
                    'loan' => $loan->toApiArray(),
                    'coins_remaining' => $lockedBorrower->coins,
                    'new_badges' => $eval['new_badges'],
                ];
            });
        } catch (\DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        if ($result === null) {
            return response()->json(['message' => 'Loan not found.'], 404);
        }

        return response()->json($result);
    }

    public function ledger(Request $request): JsonResponse
    {
        $user = $request->user();

        $loansBorrowed = CoinLoan::with(['borrower', 'lender'])
            ->where('borrower_id', $user->id)
            ->orderByDesc('created_at')
            ->get()
            ->map->toApiArray()
            ->values();

        $loansLent = CoinLoan::with(['borrower', 'lender'])
            ->where('lender_id', $user->id)
            ->orderByDesc('created_at')
            ->get()
            ->map->toApiArray()
            ->values();

        $openRequest = BorrowRequest::with('borrower.settings')
            ->where('borrower_id', $user->id)
            ->where('status', 'open')
            ->first();

        $donationsSent = CoinDonation::with(['donor', 'recipient'])
            ->where('donor_id', $user->id)
            ->orderByDesc('created_at')
            ->get()
            ->map->toApiArray()
            ->values();

        $donationsReceived = CoinDonation::with(['donor', 'recipient'])
            ->where('recipient_id', $user->id)
            ->orderByDesc('created_at')
            ->get()
            ->map->toApiArray()
            ->values();

        return response()->json([
            'loans_borrowed' => $loansBorrowed,
            'loans_lent' => $loansLent,
            'open_borrow_request' => $openRequest?->toApiArray(),
            'donations_sent' => $donationsSent,
            'donations_received' => $donationsReceived,
        ]);
    }

    public function donate(Request $request): JsonResponse
    {
        $maxDailyCoins = (int) config('planape.social.max_daily_donation_coins', 200);

        $validated = $request->validate([
            'recipient_handle' => ['required', 'string', 'max:64'],
            'amount_coins' => ['required', 'integer', 'min:1', "max:{$maxDailyCoins}"],
            'note' => ['nullable', 'string', 'max:160'],
        ]);

        $donor = $request->user();
        $cleanHandle = Str::lower(ltrim(trim($validated['recipient_handle']), '@'));
        $recipient = User::where('handle', $cleanHandle)->first();
        if (! $recipient) {
            return response()->json(['message' => 'Recipient member not found.'], 404);
        }

        if ($recipient->id === $donor->id) {
            return response()->json(['message' => 'You cannot donate coins to yourself.'], 422);
        }

        if (! $this->passesStarterGate($recipient)) {
            return response()->json([
                'message' => 'Recipient must complete the starter milestone before receiving donations.',
            ], 422);
        }

        try {
            $result = DB::transaction(function () use ($donor, $recipient, $validated, $maxDailyCoins) {
                $lockedUsers = $this->lockUsersOrdered([$donor->id, $recipient->id]);
                $lockedDonor = $lockedUsers[$donor->id];
                $lockedRecipient = $lockedUsers[$recipient->id];

                $amount = (int) $validated['amount_coins'];

                if ($lockedDonor->coins < $amount) {
                    throw new \DomainException('Insufficient coins for this donation.');
                }

                $donatedLast24h = (int) CoinDonation::where('donor_id', $lockedDonor->id)
                    ->where('created_at', '>=', now()->subDay())
                    ->sum('amount_coins');

                if (($donatedLast24h + $amount) > $maxDailyCoins) {
                    throw new \DomainException("Daily donation limit of {$maxDailyCoins} coins exceeded.");
                }

                // Compute anti-abuse capped Rep+
                $minForRep = (int) config('planape.social.min_donation_for_rep', 10);
                $coinsPerRep = (int) config('planape.social.coins_per_rep', 20);
                $maxPerRecipientWeek = (int) config('planape.social.max_rep_per_recipient_per_week', 5);
                $maxRepPerDay = (int) config('planape.social.max_rep_per_day', 15);

                $repAwarded = 0;
                if ($amount >= $minForRep) {
                    $rawRep = max(1, (int) floor($amount / $coinsPerRep));

                    $repRecipientWeek = (int) CoinDonation::where('donor_id', $lockedDonor->id)
                        ->where('recipient_id', $lockedRecipient->id)
                        ->where('created_at', '>=', now()->subDays(7))
                        ->sum('rep_awarded');

                    $repToday = (int) CoinDonation::where('donor_id', $lockedDonor->id)
                        ->where('created_at', '>=', now()->subDay())
                        ->sum('rep_awarded');

                    $repAwarded = max(0, min(
                        $rawRep,
                        $maxPerRecipientWeek - $repRecipientWeek,
                        $maxRepPerDay - $repToday
                    ));
                }

                $lockedDonor->coins -= $amount;
                $lockedDonor->rep_plus += $repAwarded;
                $lockedDonor->save();

                $lockedRecipient->coins += $amount;
                $lockedRecipient->save();

                $note = isset($validated['note']) ? trim($validated['note']) : '';
                $donation = CoinDonation::create([
                    'uuid' => (string) Str::uuid(),
                    'donor_id' => $lockedDonor->id,
                    'recipient_id' => $lockedRecipient->id,
                    'amount_coins' => $amount,
                    'rep_awarded' => $repAwarded,
                    'note' => $note !== '' ? $note : null,
                ]);

                $eval = $this->badges->evaluate($lockedDonor);
                $donation->load(['donor', 'recipient']);

                return [
                    'donation' => $donation->toApiArray(),
                    'rep_awarded' => $repAwarded,
                    'donor_rep_plus' => $lockedDonor->rep_plus,
                    'coins_remaining' => $lockedDonor->coins,
                    'new_badges' => $eval['new_badges'],
                ];
            });
        } catch (\DomainException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json($result, 201);
    }

    /**
     * Lock multiple user rows in ascending ID order to avoid InnoDB deadlocks.
     *
     * @param  array<int, int>  $userIds
     * @return \Illuminate\Support\Collection<int, User>
     */
    private function lockUsersOrdered(array $userIds)
    {
        $uniqueIds = array_values(array_unique(array_map('intval', $userIds)));
        sort($uniqueIds);

        return User::whereIn('id', $uniqueIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');
    }

    private function passesStarterGate(User $user): bool
    {
        $minLevel = (int) config('planape.social.borrow_min_level', 2);
        $minActions = (int) config('planape.social.borrow_min_actions', 2);

        return $user->level >= $minLevel || $user->gamificationEvents()->count() >= $minActions;
    }

    private function formatActor(User $user): array
    {
        return [
            'handle' => $user->handle,
            'name' => $user->name,
            'avatar' => $user->avatar,
            'level' => $user->level,
            'active_outfit' => $user->settings?->active_outfit ?? 'starter',
        ];
    }
}
