<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BossParticipant extends Model
{
    protected $fillable = [
        'boss_uuid',
        'user_id',
        'damage_dealt',
    ];

    protected function casts(): array
    {
        return [
            'damage_dealt' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function boss(): BelongsTo
    {
        return $this->belongsTo(WeeklyBoss::class, 'boss_uuid', 'uuid');
    }
}
