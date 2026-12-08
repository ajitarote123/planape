<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Streak extends Model
{
    protected $fillable = [
        'user_id',
        'current_streak',
        'longest_streak',
        'last_active_date',
        'freezes_available',
        'freezes_used_total',
    ];

    protected function casts(): array
    {
        return [
            'last_active_date' => 'date',
            'current_streak' => 'integer',
            'longest_streak' => 'integer',
            'freezes_available' => 'integer',
            'freezes_used_total' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
