<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class RegisterRoleTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_accounts_receive_the_player_role(): void
    {
        $this->postJson('/api/register', [
            'name' => 'New Player',
            'email' => 'new-player@example.com',
            'password' => 'test-password',
            'role' => User::ROLE_ADMIN,
        ])->assertCreated()
            ->assertJsonPath('user.role', User::ROLE_PLAYER);

        $this->assertDatabaseHas('users', [
            'email' => 'new-player@example.com',
            'role' => User::ROLE_PLAYER,
        ]);
    }
}
