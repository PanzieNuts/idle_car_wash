<?php

use App\Http\Controllers\Auth\GoogleLoginController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\Auth\RegisterController;
use App\Http\Controllers\Rewards\RewardController;
use App\Http\Middleware\RequireUserRole;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('throttle:20,1')->group(function () {
    Route::post('/register', [RegisterController::class, 'register']);
    Route::post('/login', [LoginController::class, 'login']);
    Route::post('/auth/google', [GoogleLoginController::class, 'login']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::post('/logout', function (Request $request) {
        $request->user()->currentAccessToken()->delete();

        return response()->noContent();
    });

    Route::middleware(RequireUserRole::class.':'.User::ROLE_PLAYER)->group(function () {
        Route::get('/rewards', [RewardController::class, 'index']);
        Route::post('/rewards/requests', [RewardController::class, 'store'])->middleware('throttle:20,1');
        Route::put('/player/coins', [RewardController::class, 'reportCoins'])->middleware('throttle:120,1');
    });

    Route::prefix('admin')->middleware(RequireUserRole::class.':'.User::ROLE_ADMIN)->group(function () {
        Route::get('/reward-requests', [RewardController::class, 'requests']);
        Route::patch('/reward-requests/{rewardRequest}/review', [RewardController::class, 'review']);
        Route::get('/players', [RewardController::class, 'players']);
    });

    Route::post('/tokens/create', function (Request $request) {
        $data = $request->validate(['token_name' => 'required|string|max:255']);
        $token = $request->user()->createToken($data['token_name']);

        return ['token' => $token->plainTextToken];
    });
});
