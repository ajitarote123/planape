<?php

namespace App\Services;

use App\Models\Module;
use App\Models\User;
use App\Models\UserModule;
use App\Models\UserSetting;
use Database\Seeders\ModuleSeeder;
use DateTimeZone;
use Throwable;

class UserBootstrapService
{
    private const HANDLE_ADJECTIVES = [
        'mango', 'saffron', 'banyan', 'chai', 'monsoon', 'lotus', 'tamarind',
        'peacock', 'cardamom', 'jungle', 'sunrise', 'marigold', 'coconut', 'nimble',
    ];

    public function normalizeTimezone(?string $timezone): string
    {
        $tz = trim((string) $timezone);
        if ($tz === '') {
            return 'Asia/Kolkata';
        }

        if ($tz === 'Asia/Calcutta') {
            return 'Asia/Kolkata';
        }

        try {
            new DateTimeZone($tz);

            return $tz;
        } catch (Throwable) {
            return 'Asia/Kolkata';
        }
    }

    public function generateUniqueHandle(?string $seedName = null): string
    {
        for ($i = 0; $i < 25; $i++) {
            $prefix = self::HANDLE_ADJECTIVES[array_rand(self::HANDLE_ADJECTIVES)];
            $num = random_int(10, 999);
            $candidate = "{$prefix}-ape-{$num}";
            if (! User::where('handle', $candidate)->exists()) {
                return $candidate;
            }
        }

        return 'ape-'.strtolower(substr(md5((string) microtime(true).random_int(1, 9999)), 0, 8));
    }

    public function ensureModuleCatalogSeeded(): void
    {
        if (Module::count() === 0) {
            (new ModuleSeeder())->run();
        }
    }

    public function ensureDefaults(User $user): void
    {
        $this->ensureModuleCatalogSeeded();

        UserSetting::firstOrCreate(
            ['user_id' => $user->id],
            [
                'color_mode' => 'light',
                'active_skin' => 'classic-jungle',
                'active_outfit' => 'starter',
                'sound_enabled' => true,
                'haptics_enabled' => true,
                'privacy_blur' => false,
                'currency' => 'INR',
                'money_tier' => 1,
                'today_power_up' => false,
                'power_up_hidden' => false,
                'notifications_enabled' => true,
                'unlocked_skins' => ['classic-jungle'],
                'unlocked_outfits' => ['starter'],
            ]
        );

        $defaultModules = Module::where('is_default', true)->get();
        foreach ($defaultModules as $module) {
            UserModule::firstOrCreate(
                ['user_id' => $user->id, 'module_id' => $module->id],
                ['unlocked_via' => 'milestone', 'unlocked_at' => now()]
            );
        }
    }
}
