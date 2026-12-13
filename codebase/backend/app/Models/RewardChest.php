<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RewardChest extends Model
{
    protected $fillable = [
        'uuid',
        'user_id',
        'source',
        'rarity',
        'reward_coins',
        'reward_xp',
        'unlocked_skin',
        'unlocked_outfit',
        'opened_at',
    ];

    protected function casts(): array
    {
        return [
            'reward_coins' => 'integer',
            'reward_xp' => 'integer',
            'opened_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function toApiArray(): array
    {
        return [
            'uuid' => $this->uuid,
            'source' => $this->source,
            'rarity' => $this->rarity,
            'reward_coins' => $this->reward_coins,
            'reward_xp' => $this->reward_xp,
            'unlocked_skin' => $this->unlocked_skin,
            'unlocked_outfit' => $this->unlocked_outfit,
            'opened_at' => $this->opened_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
