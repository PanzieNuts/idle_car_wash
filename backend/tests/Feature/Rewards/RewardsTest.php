<?php

namespace Tests\Feature\Rewards;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class RewardsTest extends TestCase
{
    use RefreshDatabase;

    public function test_player_and_admin_views_have_separate_permissions(): void
    {
        $player = User::factory()->create();
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);

        $this->getJson('/api/admin/players')->assertUnauthorized();

        Sanctum::actingAs($player);
        $this->getJson('/api/admin/players')->assertForbidden();
        $this->getJson('/api/admin/reward-requests')->assertForbidden();
        $this->getJson('/api/rewards')
            ->assertOk()
            ->assertJsonCount(4, 'rewards');
        $this->putJson('/api/player/coins', ['coins' => 350, 'user_id' => $admin->id])->assertNoContent();
        $this->assertSame(350, $player->refresh()->reported_coins);
        $this->assertNull($admin->refresh()->reported_coins);

        Sanctum::actingAs($admin);
        $this->getJson('/api/rewards')->assertForbidden();
        $this->getJson('/api/admin/players')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.id', $player->id)
            ->assertJsonPath('data.0.reported_coins', 350)
            ->assertJsonMissingPath('data.0.password');
    }

    public function test_request_is_deduplicated_until_an_admin_reviews_it(): void
    {
        $player = User::factory()->create();
        $admin = User::factory()->create(['role' => User::ROLE_ADMIN]);
        Sanctum::actingAs($player);

        $this->postJson('/api/rewards/requests', ['reward' => 'unknown'])->assertUnprocessable();
        $id = $this->postJson('/api/rewards/requests', ['reward' => 'gcash'])
            ->assertCreated()->json('id');
        $this->postJson('/api/rewards/requests', ['reward' => 'gcash'])
            ->assertOk()->assertJsonPath('id', $id);
        $this->getJson('/api/rewards')->assertJsonFragment(['id' => 'gcash', 'pending' => true]);
        $this->patchJson("/api/admin/reward-requests/{$id}/review")->assertForbidden();

        Sanctum::actingAs($admin);
        $this->getJson('/api/admin/reward-requests')
            ->assertOk()
            ->assertJsonPath('data.0.player.email', $player->email)
            ->assertJsonPath('data.0.reward', 'GCash');
        $this->patchJson("/api/admin/reward-requests/{$id}/review")->assertNoContent();
        $this->assertDatabaseHas('reward_requests', ['id' => $id, 'pending_slot' => null]);

        Sanctum::actingAs($player);
        $this->getJson('/api/rewards')->assertJsonFragment(['id' => 'gcash', 'pending' => false]);
        $this->postJson('/api/rewards/requests', ['reward' => 'gcash'])->assertCreated();
        $this->assertDatabaseCount('reward_requests', 2);
    }
}
