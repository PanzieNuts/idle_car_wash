<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\GoogleLoginRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;

class GoogleLoginController extends Controller
{
    /**
     * Authenticate or register a user using a Google ID token.
     */
    public function login(GoogleLoginRequest $request): JsonResponse
    {
        $response = Http::get('https://oauth2.googleapis.com/tokeninfo', [
            'id_token' => $request->string('id_token')->toString(),
        ]);

        if ($response->failed()) {
            return response()->json([
                'message' => 'Invalid Google token',
            ], 401);
        }

        $payload = $response->json();

        if (empty($payload['sub']) || empty($payload['email'])) {
            return response()->json([
                'message' => 'Invalid Google token payload',
            ], 401);
        }

        $expectedClientId = config('services.google.client_id');
        if ($expectedClientId && ($payload['aud'] ?? null) !== $expectedClientId) {
            return response()->json([
                'message' => 'Google token audience mismatch',
            ], 401);
        }

        $emailVerified = filter_var($payload['email_verified'] ?? false, FILTER_VALIDATE_BOOLEAN);
        if (! $emailVerified) {
            return response()->json([
                'message' => 'Google email is not verified',
            ], 401);
        }

        $user = User::query()
            ->where('google_id', $payload['sub'])
            ->orWhere('email', $payload['email'])
            ->first();

        if ($user) {
            $user->forceFill([
                'google_id' => $user->google_id ?? $payload['sub'],
                'avatar' => $payload['picture'] ?? $user->avatar,
                'email_verified_at' => $user->email_verified_at ?? now(),
            ])->save();
        } else {
            $user = User::create([
                'name' => $payload['name'] ?? explode('@', $payload['email'])[0],
                'email' => $payload['email'],
                'google_id' => $payload['sub'],
                'avatar' => $payload['picture'] ?? null,
            ]);

            $user->forceFill([
                'email_verified_at' => now(),
            ])->save();
        }

        $deviceName = $request->string('device_name', 'web')->toString();
        $token = $user->createToken($deviceName)->plainTextToken;

        return response()->json([
            'token' => $token,
            'user' => $user,
        ]);
    }
}
