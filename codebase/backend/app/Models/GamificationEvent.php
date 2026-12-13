<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GamificationEvent extends Model
{
    protected $fillable = [
        'uuid',
        'user_id',
        'event_type',
        'entity_uuid',
        'coins_awarded',
        'xp_awarded',
        'boss_damage',
        'occurred_at',
    ];

    protected function casts(): array
    {
        return [
            'coins_awarded' => 'integer',
            'xp_awarded' => 'integer',
            'boss_damage' => 'integer',
            'occurred_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
