<?php

namespace Tests\Feature;

use App\Models\BorrowRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CommunitySocialEconomyTest extends TestCase
{
    use RefreshDatabase;

    private function createUser(string $suffix, int $level = 2, int $coins = 100, bool $isPublic = true): array
    {
        $res = $this->postJson('/api/v1/auth/anonymous', [
            'public_key' => 'hmac:'.str_repeat("comm-key-{$suffix}-", 3),
            'name' => "Member {$suffix}",
        ])->assertCreated();

        $user = User::where('uuid', $res->json('user.uuid'))->firstOrFail();
        $user->level = $level;
        $user->coins = $coins;
        $user->is_public_profile = $isPublic;
        $user->save();

        return ['token' => $res->json('token'), 'user' => $user];
    }

    public function test_public_profile_follow_and_inspiration_feed(): void
    {
        ['token' => $t1, 'user' => $u1] = $this->createUser('pub1', 4, 200, false);
        ['token' => $t2, 'user' => $u2] = $this->createUser('pub2', 5, 300, true);

        // Private profile returns 404 to non-owner
        $this->getJson("/api/v1/u/{$u1->handle}")->assertNotFound();

        // Owner can preview own profile
        $this->withToken($t1)->getJson("/api/v1/u/{$u1->handle}")->assertOk();

        // Public profile returns non-PII showcase stats only
        $this->withToken($t1)->getJson("/api/v1/u/{$u2->handle}")
            ->assertOk()
            ->assertJsonPath('handle', $u2->handle)
            ->assertJsonPath('level', 5)
            ->assertJsonMissingPath('email')
            ->assertJsonMissingPath('firebase_uid');

        $this->withToken($t1)->postJson("/api/v1/community/follow/{$u2->handle}")
            ->assertOk()
            ->assertJson(['following' => true, 'followers_count' => 1]);

        $this->withToken($t2)->postJson('/api/v1/community/donate', [
            'recipient_handle' => $u1->handle,
            'amount_coins' => 20,
            'note' => 'Keep going!',
        ])->assertCreated();

        $feed = $this->withToken($t1)->getJson('/api/v1/community/feed')->assertOk();
        $this->assertNotEmpty($feed->json('feed'));

        $this->withToken($t1)->deleteJson("/api/v1/community/follow/{$u2->handle}")
            ->assertOk()
            ->assertJson(['following' => false, 'followers_count' => 0]);
    }

    public function test_borrow_lend_repay_and_anti_spam_guards(): void
    {
        // Level 1 user with 0 events blocked by starter gate
        ['token' => $freshToken] = $this->createUser('fresh', 1, 0, true);
        $this->withToken($freshToken)->postJson('/api/v1/community/borrow-requests', [
            'amount_coins' => 30,
            'reason' => 'Need Streak Freeze',
        ])->assertStatus(422);

        ['token' => $borrowerToken, 'user' => $borrower] = $this->createUser('bor', 2, 10, true);
        ['token' => $lenderToken, 'user' => $lender] = $this->createUser('len', 5, 250, true);

        // Over 100 coin cap rejected
        $this->withToken($borrowerToken)->postJson('/api/v1/community/borrow-requests', [
            'amount_coins' => 150,
            'reason' => 'Too much',
        ])->assertStatus(422);

        $createRes = $this->withToken($borrowerToken)->postJson('/api/v1/community/borrow-requests', [
            'amount_coins' => 40,
            'reason' => 'Need coins for Healing Potion',
        ])->assertCreated()
            ->assertJsonPath('request.borrower_handle', $borrower->handle)
            ->assertJsonPath('request.amount_coins', 40);

        $reqUuid = $createRes->json('request.uuid');

        // Second concurrent open request blocked
        $this->withToken($borrowerToken)->postJson('/api/v1/community/borrow-requests', [
            'amount_coins' => 20,
            'reason' => 'Duplicate request',
        ])->assertStatus(422);

        // List open requests
        $listRes = $this->withToken($lenderToken)->getJson('/api/v1/community/borrow-requests')->assertOk();
        $this->assertCount(1, $listRes->json('requests'));

        // Cannot lend to self
        $this->withToken($borrowerToken)->postJson("/api/v1/community/borrow-requests/{$reqUuid}/lend")
            ->assertStatus(422);

        // Lender funds full 40 coins at 0% interest
        $lendRes = $this->withToken($lenderToken)->postJson("/api/v1/community/borrow-requests/{$reqUuid}/lend")
            ->assertOk()
            ->assertJsonPath('request.status', 'funded')
            ->assertJsonPath('loan.principal_coins', 40)
            ->assertJsonPath('coins_remaining', 210);

        $loanUuid = $lendRes->json('loan.uuid');
        $this->assertSame(50, $borrower->fresh()->coins);

        // 1-tap early repay settles loan and unlocks debt_free badge
        $repayRes = $this->withToken($borrowerToken)->postJson("/api/v1/community/loans/{$loanUuid}/repay")
            ->assertOk()
            ->assertJsonPath('loan.status', 'repaid')
            ->assertJsonPath('loan.repaid_coins', 40)
            ->assertJsonPath('coins_remaining', 10);

        $this->assertSame(250, $lender->fresh()->coins);
        $this->assertNotEmpty(collect($repayRes->json('new_badges'))->firstWhere('slug', 'debt_free'));

        // Ledger shows history for both sides
        $this->withToken($borrowerToken)->getJson('/api/v1/community/ledger')
            ->assertOk()
            ->assertJsonCount(1, 'loans_borrowed');

        // Create and cancel a borrow request
        $req2 = $this->withToken($borrowerToken)->postJson('/api/v1/community/borrow-requests', [
            'amount_coins' => 25,
            'reason' => 'Streak Freeze backup',
        ])->assertCreated();

        $this->withToken($borrowerToken)->deleteJson('/api/v1/community/borrow-requests/'.$req2->json('request.uuid'))
            ->assertOk()
            ->assertJsonPath('request.status', 'cancelled');
        $this->assertSame('cancelled', BorrowRequest::where('uuid', $req2->json('request.uuid'))->value('status'));
    }

    public function test_donations_rep_plus_weekly_and_daily_anti_abuse_caps(): void
    {
        ['token' => $donorToken, 'user' => $donor] = $this->createUser('donor', 6, 500, true);
        ['user' => $recipient] = $this->createUser('recip', 3, 10, true);
        ['user' => $sockpuppet] = $this->createUser('sock', 1, 0, true);

        // Cannot donate to empty sockpuppet account
        $this->withToken($donorToken)->postJson('/api/v1/community/donate', [
            'recipient_handle' => $sockpuppet->handle,
            'amount_coins' => 20,
        ])->assertStatus(422);

        // 100 coins -> floor(100 / 20) = 5 Rep+ (hits per-recipient weekly cap of 5!) + unlocks golden-aura outfit
        $don1 = $this->withToken($donorToken)->postJson('/api/v1/community/donate', [
            'recipient_handle' => $recipient->handle,
            'amount_coins' => 100,
            'note' => 'Stay strong!',
        ])->assertCreated()
            ->assertJsonPath('rep_awarded', 5)
            ->assertJsonPath('donor_rep_plus', 5);

        $this->assertNotEmpty(collect($don1->json('new_badges'))->firstWhere('slug', 'generous_ape'));
        $this->assertContains('golden-aura', $donor->fresh()->settings->unlocked_outfits);

        // Second donation to SAME recipient within 7 days yields 0 extra Rep+
        $this->withToken($donorToken)->postJson('/api/v1/community/donate', [
            'recipient_handle' => $recipient->handle,
            'amount_coins' => 40,
        ])->assertCreated()
            ->assertJsonPath('rep_awarded', 0)
            ->assertJsonPath('donor_rep_plus', 5);

        // Exceeding 200 coins/day limit blocked (100 + 40 + 80 = 220 > 200)
        $this->withToken($donorToken)->postJson('/api/v1/community/donate', [
            'recipient_handle' => $recipient->handle,
            'amount_coins' => 80,
        ])->assertStatus(422);
    }

    public function test_case_insensitive_handles_feed_privacy_and_loan_overpayment_guard(): void
    {
        ['token' => $t1, 'user' => $u1] = $this->createUser('priv1', 4, 200, false);
        ['token' => $t2, 'user' => $u2] = $this->createUser('priv2', 4, 200, true);

        // Case-insensitive @HANDLE lookup on public profile and follow
        $upperHandle = strtoupper($u2->handle);
        $this->withToken($t1)->getJson("/api/v1/u/@{$upperHandle}")
            ->assertOk()
            ->assertJsonPath('handle', $u2->handle);

        $this->withToken($t1)->postJson("/api/v1/community/follow/@{$upperHandle}")
            ->assertOk()
            ->assertJson(['following' => true]);

        // Private followed user's donation is hidden from follower's feed when recipient/actor is private
        $this->withToken($t2)->postJson("/api/v1/community/follow/@{$u1->handle}")->assertOk();
        $this->withToken($t1)->postJson('/api/v1/community/donate', [
            'recipient_handle' => "@{$upperHandle}",
            'amount_coins' => 20,
        ])->assertCreated();

        $t2Feed = $this->withToken($t2)->getJson('/api/v1/community/feed')->assertOk()->json('feed');
        $u1ItemsInT2Feed = collect($t2Feed)->where('actor.handle', $u1->handle)->all();
        $this->assertEmpty($u1ItemsInT2Feed);

        // Partial lend & overpayment guard on repay
        $reqRes = $this->withToken($t1)->postJson('/api/v1/community/borrow-requests', [
            'amount_coins' => 30,
            'reason' => 'Need partial help',
        ])->assertCreated();
        $reqUuid = $reqRes->json('request.uuid');

        $lendRes = $this->withToken($t2)->postJson("/api/v1/community/borrow-requests/{$reqUuid}/lend", [
            'amount_coins' => 20,
        ])->assertOk()
            ->assertJsonPath('request.status', 'open')
            ->assertJsonPath('request.remaining_coins', 10);

        $loanUuid = $lendRes->json('loan.uuid');

        // Cannot overpay beyond remaining debt (20)
        $this->withToken($t1)->postJson("/api/v1/community/loans/{$loanUuid}/repay", [
            'amount_coins' => 25,
        ])->assertStatus(422);

        // Non-borrower cannot repay someone else's loan
        $this->withToken($t2)->postJson("/api/v1/community/loans/{$loanUuid}/repay")
            ->assertNotFound();
    }
}
