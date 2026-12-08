<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PurchasedItem extends Model
{
    protected $fillable = [
        'user_id',
        'item_type',
        'item_slug',
        'currency',
        'cost',
        'purchased_at',
    ];

    protected function casts(): array
    {
        return [
            'cost' => 'integer',
            'purchased_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
