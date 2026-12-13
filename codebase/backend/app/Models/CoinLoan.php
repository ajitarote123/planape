<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CoinLoan extends Model
{
    protected $fillable = [
        'uuid',
        'borrow_request_uuid',
        'borrower_id',
        'lender_id',
        'principal_coins',
        'repaid_coins',
        'status',
        'repaid_at',
    ];

    protected function casts(): array
    {
        return [
            'principal_coins' => 'integer',
            'repaid_coins' => 'integer',
            'repaid_at' => 'datetime',
        ];
    }

    public function borrower(): BelongsTo
    {
        return $this->belongsTo(User::class, 'borrower_id');
    }

    public function lender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'lender_id');
    }

    public function remainingDebt(): int
    {
        return max(0, $this->principal_coins - $this->repaid_coins);
    }

    public function toApiArray(): array
    {
        return [
            'uuid' => $this->uuid,
            'borrow_request_uuid' => $this->borrow_request_uuid,
            'principal_coins' => $this->principal_coins,
            'repaid_coins' => $this->repaid_coins,
            'remaining_coins' => $this->remainingDebt(),
            'status' => $this->status,
            'created_at' => $this->created_at?->toIso8601String(),
            'repaid_at' => $this->repaid_at?->toIso8601String(),
            'borrower_handle' => $this->relationLoaded('borrower') ? $this->borrower?->handle : null,
            'lender_handle' => $this->relationLoaded('lender') ? $this->lender?->handle : null,
        ];
    }
}
