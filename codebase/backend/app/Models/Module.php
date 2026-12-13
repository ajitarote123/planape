<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Module extends Model
{
    protected $fillable = [
        'slug',
        'name',
        'description',
        'stage',
        'is_default',
    ];

    protected function casts(): array
    {
        return [
            'stage' => 'integer',
            'is_default' => 'boolean',
        ];
    }
}
