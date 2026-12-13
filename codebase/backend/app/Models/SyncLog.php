<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SyncLog extends Model
{
    protected $fillable = [
        'user_id',
        'items_pushed',
        'items_pulled',
        'events_processed',
        'synced_at',
    ];

    protected function casts(): array
    {
        return [
            'items_pushed' => 'integer',
            'items_pulled' => 'integer',
            'events_processed' => 'integer',
            'synced_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
