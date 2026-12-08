<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'uuid',
        'firebase_uid',
        'auth_source',
        'name',
        'email',
        'avatar',
        'level',
        'coins',
        'gems',
        'xp',
        'timezone',
        'email_verified_at',
        'password',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'level' => 'integer',
            'coins' => 'integer',
            'gems' => 'integer',
            'xp' => 'integer',
        ];
    }

    public function settings(): HasOne
    {
        return $this->hasOne(UserSetting::class);
    }

    public function streak(): HasOne
    {
        return $this->hasOne(Streak::class);
    }

    public function modules(): BelongsToMany
    {
        return $this->belongsToMany(Module::class, 'user_modules')
            ->withPivot(['unlocked_via', 'unlocked_at'])
            ->withTimestamps();
    }

    public function fcmTokens(): HasMany
    {
        return $this->hasMany(FcmToken::class);
    }

    public function habits(): HasMany
    {
        return $this->hasMany(Habit::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    public function budgets(): HasMany
    {
        return $this->hasMany(Budget::class);
    }

    public function badges(): BelongsToMany
    {
        return $this->belongsToMany(Badge::class, 'user_badges')
            ->withPivot('earned_at')
            ->withTimestamps();
    }

    public function purchasedItems(): HasMany
    {
        return $this->hasMany(PurchasedItem::class);
    }

    /**
     * @return array<int, string>
     */
    public function ownedSkinSlugs(): array
    {
        return array_values(array_unique(array_merge(
            ['classic-jungle'],
            $this->purchasedItems()->where('item_type', 'skin')->pluck('item_slug')->all()
        )));
    }

    /**
     * @return array<int, string>
     */
    public function ownedLabelSlugs(): array
    {
        return $this->purchasedItems()->where('item_type', 'label')->pluck('item_slug')->values()->all();
    }

    public function hasUnlockedModule(string $slug): bool
    {
        if ($slug === 'checklist') {
            return true;
        }

        return $this->modules()->where('slug', $slug)->exists();
    }
}
