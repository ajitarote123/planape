<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Habit extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'uuid',
        'user_id',
        'ciphertext',
        'encryption_iv',
        'current_streak',
        'longest_streak',
        'archived_at',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'current_streak' => 'integer',
            'longest_streak' => 'integer',
            'archived_at' => 'datetime',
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
            'current_streak' => $this->current_streak,
            'longest_streak' => $this->longest_streak,
            'archived_at' => $this->archived_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
