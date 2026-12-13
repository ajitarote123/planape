<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class HabitLog extends Model
{
    protected $fillable = [
        'uuid',
        'habit_uuid',
        'user_id',
        'log_date',
        'status',
        'completed_at',
    ];

    protected function casts(): array
    {
        return [
            'log_date' => 'date:Y-m-d',
            'completed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function toSyncArray(): array
    {
        return [
            'uuid' => $this->uuid,
            'habit_uuid' => $this->habit_uuid,
            'log_date' => $this->log_date?->format('Y-m-d'),
            'status' => $this->status,
            'completed_at' => $this->completed_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
