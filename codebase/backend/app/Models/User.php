<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'uuid',
        'firebase_uid',
        'anonymous_public_key',
        'auth_source',
        'handle',
        'name',
        'email',
        'avatar',
        'xp',
        'level',
        'coins',
        'hp',
        'energy',
        'is_exhausted',
        'exhausted_recovery_count',
        'boss_shield_until',
        'rep_plus',
        'current_streak',
        'longest_streak',
        'last_active_date',
        'freezes_available',
        'combo_count',
        'is_public_profile',
        'power_mode',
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
            'xp' => 'integer',
            'level' => 'integer',
            'coins' => 'integer',
            'hp' => 'integer',
            'energy' => 'integer',
            'is_exhausted' => 'boolean',
            'exhausted_recovery_count' => 'integer',
            'boss_shield_until' => 'datetime',
            'rep_plus' => 'integer',
            'current_streak' => 'integer',
            'longest_streak' => 'integer',
            'last_active_date' => 'date:Y-m-d',
            'freezes_available' => 'integer',
            'combo_count' => 'integer',
            'is_public_profile' => 'boolean',
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function settings(): HasOne
    {
        return $this->hasOne(UserSetting::class);
    }

    public function userModules(): HasMany
    {
        return $this->hasMany(UserModule::class);
    }

    public function fcmTokens(): HasMany
    {
        return $this->hasMany(FcmToken::class);
    }

    public function tasks(): HasMany
    {
        return $this->hasMany(Task::class);
    }

    public function habits(): HasMany
    {
        return $this->hasMany(Habit::class);
    }

    public function habitLogs(): HasMany
    {
        return $this->hasMany(HabitLog::class);
    }

    public function transactions(): HasMany
    {
        return $this->hasMany(Transaction::class);
    }

    public function budgets(): HasMany
    {
        return $this->hasMany(Budget::class);
    }

    public function savingsJars(): HasMany
    {
        return $this->hasMany(SavingsJar::class);
    }

    public function gamificationEvents(): HasMany
    {
        return $this->hasMany(GamificationEvent::class);
    }

    public function userBadges(): HasMany
    {
        return $this->hasMany(UserBadge::class);
    }

    public function badges(): BelongsToMany
    {
        return $this->belongsToMany(Badge::class, 'user_badges')
            ->withPivot('earned_at')
            ->withTimestamps();
    }

    public function dailyQuests(): HasMany
    {
        return $this->hasMany(DailyQuest::class);
    }

    public function rewardChests(): HasMany
    {
        return $this->hasMany(RewardChest::class);
    }

    public function bossParticipants(): HasMany
    {
        return $this->hasMany(BossParticipant::class);
    }

    public function syncLogs(): HasMany
    {
        return $this->hasMany(SyncLog::class);
    }

    public function following(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'follows', 'follower_id', 'following_id')->withTimestamps();
    }

    public function followers(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'follows', 'following_id', 'follower_id')->withTimestamps();
    }

    public function borrowRequests(): HasMany
    {
        return $this->hasMany(BorrowRequest::class, 'borrower_id');
    }

    public function loansBorrowed(): HasMany
    {
        return $this->hasMany(CoinLoan::class, 'borrower_id');
    }

    public function loansLent(): HasMany
    {
        return $this->hasMany(CoinLoan::class, 'lender_id');
    }

    public function donationsSent(): HasMany
    {
        return $this->hasMany(CoinDonation::class, 'donor_id');
    }

    public function donationsReceived(): HasMany
    {
        return $this->hasMany(CoinDonation::class, 'recipient_id');
    }

    public function hasModuleUnlocked(string $slug): bool
    {
        if ($slug === 'today') {
            return true;
        }

        return $this->userModules()
            ->whereHas('module', fn ($q) => $q->where('slug', $slug))
            ->exists();
    }

    /**
     * Return a valid PHP DateTimeZone identifier (supporting BC aliases like Asia/Calcutta).
     */
    public function safeTimezone(): string
    {
        $tz = trim((string) $this->timezone);
        if ($tz === '') {
            return 'Asia/Kolkata';
        }

        try {
            new \DateTimeZone($tz);

            return $tz;
        } catch (\Throwable) {
            return 'Asia/Kolkata';
        }
    }

    /**
     * PlanApe logical day in user's timezone respecting the 2:00 AM night-owl grace window.
     */
    public function logicalDate(?Carbon $moment = null): string
    {
        $tz = $this->safeTimezone();
        $graceHours = (int) config('planape.rpg.night_owl_grace_hours', 2);

        $dt = ($moment ? $moment->copy() : now())->setTimezone($tz);

        return $dt->subHours($graceHours)->toDateString();
    }

    public function toApiArray(): array
    {
        return [
            'id' => $this->id,
            'uuid' => $this->uuid,
            'auth_source' => $this->auth_source,
            'has_firebase' => $this->firebase_uid !== null,
            'has_anonymous_key' => $this->anonymous_public_key !== null,
            'handle' => $this->handle,
            'name' => $this->name,
            'email' => $this->email,
            'avatar' => $this->avatar,
            'xp' => $this->xp,
            'level' => $this->level,
            'coins' => $this->coins,
            'hp' => $this->hp,
            'max_hp' => (int) config('planape.rpg.max_hp', 100),
            'energy' => $this->energy,
            'max_energy' => (int) config('planape.rpg.max_energy', 100),
            'is_exhausted' => (bool) $this->is_exhausted,
            'exhausted_recovery_count' => $this->exhausted_recovery_count,
            'boss_shield_until' => $this->boss_shield_until?->toIso8601String(),
            'rep_plus' => $this->rep_plus,
            'current_streak' => $this->current_streak,
            'longest_streak' => $this->longest_streak,
            'last_active_date' => $this->last_active_date?->format('Y-m-d'),
            'freezes_available' => $this->freezes_available,
            'combo_count' => $this->combo_count,
            'is_public_profile' => (bool) $this->is_public_profile,
            'power_mode' => $this->power_mode,
            'timezone' => $this->timezone,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
