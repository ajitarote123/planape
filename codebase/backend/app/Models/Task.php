<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Task extends Model
{
    public $timestamps = false;

    protected $fillable = [
        'uuid',
        'user_id',
        'ciphertext',
        'encryption_iv',
        'status',
        'due_at',
        'reminder_at',
        'reminder_sent_at',
        'is_recurring',
        'recurrence_rule',
        'sort_order',
        'completed_at',
        'created_at',
        'updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'due_at' => 'datetime',
            'reminder_at' => 'datetime',
            'reminder_sent_at' => 'datetime',
            'is_recurring' => 'boolean',
            'sort_order' => 'integer',
            'completed_at' => 'datetime',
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
            'status' => $this->status,
            'due_at' => $this->due_at?->toIso8601String(),
            'reminder_at' => $this->reminder_at?->toIso8601String(),
            'reminder_sent_at' => $this->reminder_sent_at?->toIso8601String(),
            'is_recurring' => (bool) $this->is_recurring,
            'recurrence_rule' => $this->recurrence_rule,
            'sort_order' => $this->sort_order,
            'completed_at' => $this->completed_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'deleted_at' => $this->deleted_at?->toIso8601String(),
        ];
    }
}
