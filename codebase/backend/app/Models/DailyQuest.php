<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DailyQuest extends Model
{
    protected $fillable = [
        'uuid',
        'user_id',
        'quest_date',
        'quest_type',
        'title',
        'target_count',
        'progress_count',
        'reward_coins',
        'reward_xp',
        'claimed_at',
    ];

    protected function casts(): array
    {
        return [
            'quest_date' => 'date:Y-m-d',
            'target_count' => 'integer',
            'progress_count' => 'integer',
            'reward_coins' => 'integer',
            'reward_xp' => 'integer',
            'claimed_at' => 'datetime',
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
            'quest_date' => $this->quest_date?->format('Y-m-d'),
            'quest_type' => $this->quest_type,
            'title' => $this->title,
            'target_count' => $this->target_count,
            'progress_count' => $this->progress_count,
            'reward_coins' => $this->reward_coins,
            'reward_xp' => $this->reward_xp,
            'is_completed' => $this->progress_count >= $this->target_count,
            'claimed_at' => $this->claimed_at?->toIso8601String(),
        ];
    }
}
