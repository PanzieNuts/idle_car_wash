<?php

namespace App\Http\Controllers\Rewards;

use App\Http\Controllers\Controller;
use App\Models\RewardRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class RewardController extends Controller
{
    private const REWARDS = [
        'paypal' => ['label' => 'PayPal', 'description' => 'Request a payout through PayPal.'],
        'gcash' => ['label' => 'GCash', 'description' => 'Request a payout to your GCash wallet.'],
        'wire-transfer' => ['label' => 'wire transfer', 'description' => 'Request a payout to a bank account.'],
        'puregold-voucher' => ['label' => 'Puregold grocery voucher', 'description' => 'Request a voucher for groceries at Puregold.'],
    ];

    public function index(Request $request): JsonResponse
    {
        $pending = RewardRequest::query()
            ->where('user_id', $request->user()->id)
            ->where('pending_slot', true)
            ->pluck('reward')
            ->all();

        $rewards = [];
        foreach (self::REWARDS as $id => $reward) {
            $rewards[] = [
                ...$reward,
                'id' => $id,
                'pending' => in_array($id, $pending, true),
            ];
        }

        return response()->json(['rewards' => $rewards]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['reward' => ['required', Rule::in(array_keys(self::REWARDS))]]);

        $reward = RewardRequest::query()->createOrFirst([
            'user_id' => $request->user()->id,
            'reward' => $data['reward'],
            'pending_slot' => true,
        ]);

        return response()->json(
            ['id' => $reward->id],
            $reward->wasRecentlyCreated ? 201 : 200,
        );
    }

    public function reportCoins(Request $request): Response
    {
        $data = $request->validate(['coins' => ['required', 'integer', 'min:0', 'max:9007199254740991']]);
        User::query()->whereKey($request->user()->id)->update([
            'reported_coins' => (int) $data['coins'],
            'coins_reported_at' => now(),
        ]);

        return response()->noContent();
    }

    public function requests(): JsonResponse
    {
        $requests = RewardRequest::query()
            ->select('id', 'user_id', 'reward', 'created_at', 'reviewed_at')
            ->with('user:id,name,email')
            ->orderByRaw('CASE WHEN reviewed_at IS NULL THEN 0 ELSE 1 END')
            ->latest('id')
            ->paginate(20)
            ->through(fn (RewardRequest $request) => [
                'id' => $request->id,
                'player' => $request->user,
                'reward' => self::REWARDS[$request->reward]['label'] ?? $request->reward,
                'created_at' => $request->created_at,
                'reviewed_at' => $request->reviewed_at,
            ]);

        return response()->json($requests);
    }

    public function review(RewardRequest $rewardRequest): Response
    {
        RewardRequest::query()->whereKey($rewardRequest->id)->whereNull('reviewed_at')->update([
            'reviewed_at' => now(),
            'pending_slot' => null,
        ]);

        return response()->noContent();
    }

    public function players(): JsonResponse
    {
        return response()->json(User::query()
            ->where('role', User::ROLE_PLAYER)
            ->select('id', 'name', 'email', 'created_at', 'reported_coins', 'coins_reported_at')
            ->orderBy('id')
            ->paginate(20));
    }
}
