<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BorrowRequest extends Model
{
    protected $fillable = [
        'uuid',
        'borrower_id',
        'amount_coins',
        'funded_coins',
        'reason',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'amount_coins' => 'integer',
            'funded_coins' => 'integer',
        ];
    }

    public function borrower(): BelongsTo
    {
        return $this->belongsTo(User::class, 'borrower_id');
    }

    public function loans(): HasMany
    {
        return $this->hasMany(CoinLoan::class, 'borrow_request_uuid', 'uuid');
    }

    public function remainingCoins(): int
    {
        return max(0, $this->amount_coins - $this->funded_coins);
    }

    public function toApiArray(): array
    {
        $borrower = $this->relationLoaded('borrower') ? $this->borrower : null;

        return [
            'uuid' => $this->uuid,
            'borrower_handle' => $borrower?->handle,
            'borrower_name' => $borrower?->name,
            'borrower_level' => $borrower?->level,
            'borrower_outfit' => $borrower?->settings?->active_outfit ?? 'starter',
            'amount_coins' => $this->amount_coins,
            'funded_coins' => $this->funded_coins,
            'remaining_coins' => $this->remainingCoins(),
            'reason' => $this->reason,
            'status' => $this->status,
            'created_at' => $this->created_at?->toIso8601String(),
            'borrower' => $borrower ? [
                'handle' => $borrower->handle,
                'name' => $borrower->name,
                'avatar' => $borrower->avatar,
                'level' => $borrower->level,
                'rep_plus' => $borrower->rep_plus,
                'active_outfit' => $borrower->settings?->active_outfit ?? 'starter',
            ] : null,
        ];
    }
}
