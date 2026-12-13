<?php

namespace Database\Seeders;

use App\Models\Module;
use Illuminate\Database\Seeder;

class ModuleSeeder extends Seeder
{
    public function run(): void
    {
        foreach (config('planape.modules', []) as $mod) {
            Module::updateOrCreate(
                ['slug' => $mod['slug']],
                [
                    'name' => $mod['name'],
                    'description' => $mod['description'] ?? null,
                    'stage' => (int) ($mod['stage'] ?? 0),
                    'is_default' => (bool) ($mod['is_default'] ?? false),
                ]
            );
        }
    }
}
