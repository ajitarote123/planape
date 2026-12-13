<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Budget extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'uuid',
        'user_id',
        'ciphertext',
        'encryption_iv',
        'month_year',
        'alert_80_sent_at',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'alert_80_sent_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
            'deleted_at' => 'datetime',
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
            'ciphertext' => $this->ciphertext,
            'encryption_iv' => $this->encryption_iv,
            'month_year' => $this->month_year,
            'alert_80_sent_at' => $this->alert_80_sent_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
