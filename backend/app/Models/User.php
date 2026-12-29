<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use OwenIt\Auditing\Contracts\Auditable;

#[Fillable(['name', 'email', 'google_id', 'avatar', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable implements Auditable
{
    use HasApiTokens,
        HasFactory,
        \OwenIt\Auditing\Auditable;

    public const ROLE_PLAYER = 1;

    public const ROLE_ADMIN = 2;

    protected $attributes = [
        'role' => self::ROLE_PLAYER,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'role' => 'integer',
            'reported_coins' => 'integer',
            'coins_reported_at' => 'datetime',
        ];
    }

    /**
     * Attributes to exclude from the Audit.
     *
     * @var array
     */
    protected array $auditExclude = [
        'published',
    ];

}
