<?php

namespace Tests\Feature\Auth;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GoogleLoginTest extends TestCase
{
    use RefreshDatabase;

    public function test_user_can_register_and_login_with_google_id_token(): void
    {
        config(['services.google.client_id' => 'test-client-id.apps.googleusercontent.com']);

        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'sub' => 'google-sub-123',
                'email' => 'player@example.com',
                'email_verified' => 'true',
                'name' => 'Wash Tycoon',
                'picture' => 'https://example.com/avatar.png',
                'aud' => 'test-client-id.apps.googleusercontent.com',
            ], 200),
        ]);

        $response = $this->postJson('/api/auth/google', [
            'id_token' => 'valid-google-id-token',
            'device_name' => 'browser',
        ]);

        $response->assertOk()
            ->assertJsonPath('user.role', User::ROLE_PLAYER)
            ->assertJsonStructure([
                'token',
                'user' => ['id', 'name', 'email', 'google_id', 'avatar'],
            ]);

        $this->assertDatabaseHas('users', [
            'email' => 'player@example.com',
            'google_id' => 'google-sub-123',
            'avatar' => 'https://example.com/avatar.png',
            'role' => User::ROLE_PLAYER,
        ]);
    }

    public function test_existing_user_by_email_is_linked_on_google_login(): void
    {
        config(['services.google.client_id' => 'test-client-id.apps.googleusercontent.com']);

        $user = User::factory()->create([
            'email' => 'existing@example.com',
            'google_id' => null,
            'role' => User::ROLE_ADMIN,
        ]);

        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'sub' => 'google-sub-456',
                'email' => 'existing@example.com',
                'email_verified' => true,
                'name' => 'Existing Player',
                'picture' => 'https://example.com/new-avatar.png',
                'aud' => 'test-client-id.apps.googleusercontent.com',
            ], 200),
        ]);

        $response = $this->postJson('/api/auth/google', [
            'id_token' => 'valid-google-id-token',
        ]);

        $response->assertOk()->assertJsonPath('user.role', User::ROLE_ADMIN);

        $user->refresh();
        $this->assertSame('google-sub-456', $user->google_id);
        $this->assertSame('https://example.com/new-avatar.png', $user->avatar);
    }

    public function test_invalid_google_token_returns_unauthorized(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'error_description' => 'Invalid Value',
            ], 400),
        ]);

        $response = $this->postJson('/api/auth/google', [
            'id_token' => 'bad-token',
        ]);

        $response->assertUnauthorized();
    }

    public function test_unverified_google_email_returns_unauthorized(): void
    {
        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'sub' => 'google-sub-789',
                'email' => 'unverified@example.com',
                'email_verified' => false,
            ], 200),
        ]);

        $response = $this->postJson('/api/auth/google', [
            'id_token' => 'unverified-token',
        ]);

        $response->assertUnauthorized();
    }

    public function test_google_token_audience_mismatch_returns_unauthorized(): void
    {
        config(['services.google.client_id' => 'expected-client-id']);

        Http::fake([
            'https://oauth2.googleapis.com/tokeninfo*' => Http::response([
                'sub' => 'google-sub-999',
                'email' => 'player@example.com',
                'email_verified' => true,
                'aud' => 'wrong-client-id',
            ], 200),
        ]);

        $response = $this->postJson('/api/auth/google', [
            'id_token' => 'wrong-aud-token',
        ]);

        $response->assertUnauthorized();
    }
}
