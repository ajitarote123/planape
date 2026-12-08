<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Task extends Model
{
    protected $fillable = [
        'uuid',
        'user_id',
        'title',
        'notes',
        'priority',
        'status',
        'is_mit',
        'mit_date',
        'tags',
        'flair_label',
        'due_at',
        'reminder_at',
        'reminder_sent_at',
        'is_recurring',
        'recurrence_rule',
        'sort_order',
        'completed_at',
        'client_updated_at',
        'deleted_at',
    ];

    protected function casts(): array
    {
        return [
            'is_mit' => 'boolean',
            'mit_date' => 'date',
            'tags' => 'array',
            'due_at' => 'datetime',
            'reminder_at' => 'datetime',
            'reminder_sent_at' => 'datetime',
            'is_recurring' => 'boolean',
            'sort_order' => 'integer',
            'completed_at' => 'datetime',
            'client_updated_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function subtasks(): HasMany
    {
        return $this->hasMany(TaskSubtask::class, 'task_uuid', 'uuid')
            ->whereNull('deleted_at')
            ->orderBy('sort_order');
    }
}
