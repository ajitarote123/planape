<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Badge extends Model
{
    protected $fillable = [
        'slug',
        'name',
        'description',
        'icon',
        'category',
        'reward_skin',
        'reward_outfit',
    ];

    public function toApiArray(): array
    {
        return [
            'slug' => $this->slug,
            'name' => $this->name,
            'description' => $this->description,
            'icon' => $this->icon,
            'category' => $this->category,
            'reward_skin' => $this->reward_skin,
            'reward_outfit' => $this->reward_outfit,
        ];
    }
}
