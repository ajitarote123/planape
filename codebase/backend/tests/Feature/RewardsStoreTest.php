<?php

namespace Tests\Feature;

use App\Models\Streak;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RewardsStoreTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_user_can_buy_skin_label_and_streak_freeze_safely(): void
    {
        $user = User::factory()->create([
            'coins' => 300,
            'gems' => 15,
        ]);
        Streak::create(['user_id' => $user->id, 'freezes_available' => 1]);
        Sanctum::actingAs($user);

        // Buy Desi Gold skin with 8 gems
        $this->postJson('/api/v1/rewards/purchase', [
            'item_type' => 'skin',
            'item_slug' => 'desi-gold',
            'use_gems' => true,
        ])->assertOk()
            ->assertJsonPath('user.gems', 7);

        // Buy SHIP IT flashy label with 40 coins
        $this->postJson('/api/v1/rewards/purchase', [
            'item_type' => 'label',
            'item_slug' => 'ship-it',
        ])->assertOk()
            ->assertJsonPath('user.coins', 260);

        // Buy 1 streak freeze with 5 gems
        $this->postJson('/api/v1/rewards/purchase', [
            'item_type' => 'freeze',
            'item_slug' => 'streak-freeze',
        ])->assertOk()
            ->assertJsonPath('user.gems', 2)
            ->assertJsonPath('user.streak.freezes_available', 2);

        $this->getJson('/api/v1/rewards')
            ->assertOk()
            ->assertJsonFragment(['desi-gold'])
            ->assertJsonFragment(['ship-it'])
            ->assertJsonFragment(['skin-collector']);
    }
}
