<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CoinDonation extends Model
{
    protected $fillable = [
        'uuid',
        'donor_id',
        'recipient_id',
        'amount_coins',
        'rep_awarded',
        'note',
    ];

    protected function casts(): array
    {
        return [
            'amount_coins' => 'integer',
            'rep_awarded' => 'integer',
        ];
    }

    public function donor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'donor_id');
    }

    public function recipient(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recipient_id');
    }

    public function toApiArray(): array
    {
        return [
            'uuid' => $this->uuid,
            'amount_coins' => $this->amount_coins,
            'rep_awarded' => $this->rep_awarded,
            'note' => $this->note,
            'created_at' => $this->created_at?->toIso8601String(),
            'donor_handle' => $this->relationLoaded('donor') ? $this->donor?->handle : null,
            'recipient_handle' => $this->relationLoaded('recipient') ? $this->recipient?->handle : null,
        ];
    }
}
