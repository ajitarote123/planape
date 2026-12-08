<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserSetting extends Model
{
    protected $fillable = [
        'user_id',
        'active_skin',
        'color_mode',
        'privacy_blur',
        'notifications_enabled',
        'currency',
    ];

    protected function casts(): array
    {
        return [
            'privacy_blur' => 'boolean',
            'notifications_enabled' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
