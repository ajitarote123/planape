<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserSetting extends Model
{
    protected $fillable = [
        'user_id',
        'color_mode',
        'active_skin',
        'active_outfit',
        'sound_enabled',
        'haptics_enabled',
        'privacy_blur',
        'currency',
        'monthly_spend_limit_paise',
        'money_tier',
        'today_power_up',
        'power_up_hidden',
        'notifications_enabled',
        'unlocked_skins',
        'unlocked_outfits',
    ];

    protected function casts(): array
    {
        return [
            'sound_enabled' => 'boolean',
            'haptics_enabled' => 'boolean',
            'privacy_blur' => 'boolean',
            'monthly_spend_limit_paise' => 'integer',
            'money_tier' => 'integer',
            'today_power_up' => 'boolean',
            'power_up_hidden' => 'boolean',
            'notifications_enabled' => 'boolean',
            'unlocked_skins' => 'array',
            'unlocked_outfits' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function toApiArray(): array
    {
        return [
            'color_mode' => $this->color_mode,
            'active_skin' => $this->active_skin,
            'active_outfit' => $this->active_outfit,
            'sound_enabled' => (bool) $this->sound_enabled,
            'haptics_enabled' => (bool) $this->haptics_enabled,
            'privacy_blur' => (bool) $this->privacy_blur,
            'currency' => $this->currency,
            'monthly_spend_limit_paise' => (int) ($this->monthly_spend_limit_paise ?? 0),
            'money_tier' => $this->money_tier,
            'today_power_up' => (bool) $this->today_power_up,
            'power_up_hidden' => (bool) $this->power_up_hidden,
            'notifications_enabled' => (bool) $this->notifications_enabled,
            'unlocked_skins' => $this->unlocked_skins ?? ['classic-jungle'],
            'unlocked_outfits' => $this->unlocked_outfits ?? ['starter'],
        ];
    }
}
