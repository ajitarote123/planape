<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class WeeklyBoss extends Model
{
    protected $fillable = [
        'uuid',
        'week_key',
        'name',
        'max_hp',
        'current_hp',
        'level',
        'is_coop',
        'owner_user_id',
        'defeated_at',
    ];

    protected function casts(): array
    {
        return [
            'max_hp' => 'integer',
            'current_hp' => 'integer',
            'level' => 'integer',
            'is_coop' => 'boolean',
            'defeated_at' => 'datetime',
        ];
    }

    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_user_id');
    }

    public function participants(): HasMany
    {
        return $this->hasMany(BossParticipant::class, 'boss_uuid', 'uuid');
    }

    public function toApiArray(): array
    {
        return [
            'uuid' => $this->uuid,
            'week_key' => $this->week_key,
            'name' => $this->name,
            'max_hp' => $this->max_hp,
            'current_hp' => $this->current_hp,
            'level' => $this->level,
            'is_coop' => (bool) $this->is_coop,
            'owner_user_id' => $this->owner_user_id,
            'defeated_at' => $this->defeated_at?->toIso8601String(),
        ];
    }
}
