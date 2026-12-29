<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->unsignedBigInteger('reported_coins')->nullable();
            $table->timestamp('coins_reported_at')->nullable();
        });

        Schema::create('reward_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('reward', 40);
            $table->boolean('pending_slot')->nullable()->default(true);
            $table->timestamp('reviewed_at')->nullable();
            $table->timestamps();

            // Only one pending request per player and reward. Reviewed rows have a null slot.
            $table->unique(['user_id', 'reward', 'pending_slot']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('reward_requests');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['reported_coins', 'coins_reported_at']);
        });
    }
};
