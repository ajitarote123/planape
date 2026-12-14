<?php

namespace App\Services;

use App\Models\Module;
use App\Models\RewardChest;
use App\Models\User;
use App\Models\UserModule;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use InvalidArgumentException;

class ModuleService
{
    public function __construct(
        private readonly UserBootstrapService $bootstrap,
        private readonly RpgService $rpg,
    ) {}

    public function listForUser(User $user): array
    {
        $this->bootstrap->ensureDefaults($user);

        $configsBySlug = collect(config('planape.modules', []))->keyBy('slug');
        $dbModules = Module::orderBy('stage')->get();
        $userUnlocks = $user->userModules()->get()->keyBy('module_id');

        return $dbModules->map(function (Module $module) use ($configsBySlug, $userUnlocks) {
            $cfg = $configsBySlug->get($module->slug, []);
            /** @var UserModule|null $unlock */
            $unlock = $userUnlocks->get($module->id);

            return [
                'slug' => $module->slug,
                'name' => $module->name,
                'description' => $module->description,
                'stage' => $module->stage,
                'is_default' => (bool) $module->is_default,
                'milestone_actions' => (int) ($cfg['milestone_actions'] ?? 0),
                'expedited_actions' => (int) ($cfg['expedited_actions'] ?? 0),
                'min_level' => (int) ($cfg['min_level'] ?? 1),
                'unlock_bonus_coins' => (int) ($cfg['unlock_bonus_coins'] ?? 0),
                'unlock_bonus_xp' => (int) ($cfg['unlock_bonus_xp'] ?? 0),
                'unlocked' => $unlock !== null,
                'unlocked_via' => $unlock?->unlocked_via,
                'unlocked_at' => $unlock?->unlocked_at?->toIso8601String(),
            ];
        })->values()->all();
    }

    public function unlock(User $user, string $slug, string $unlockedVia = 'milestone', bool $unlockAll = false): array
    {
        $this->bootstrap->ensureDefaults($user);

        $validMethods = ['starter', 'milestone', 'smart_intent', 'expedited', 'direct', 'sync_restore'];
        if (! in_array($unlockedVia, $validMethods, true)) {
            throw new InvalidArgumentException("Invalid unlock method '{$unlockedVia}'.");
        }

        return DB::transaction(function () use ($user, $slug, $unlockedVia, $unlockAll) {
            $lockedUser = User::where('id', $user->id)->lockForUpdate()->firstOrFail();
            $configsBySlug = collect(config('planape.modules', []))->keyBy('slug');
            $targetModules = $unlockAll
                ? Module::orderBy('stage')->get()
                : collect([Module::where('slug', $slug)->firstOrFail()]);

            $newlyUnlocked = [];
            $totalBonusCoins = 0;
            $totalBonusXp = 0;
            $newChests = [];

            foreach ($targetModules as $module) {
                $existing = UserModule::where('user_id', $lockedUser->id)
                    ->where('module_id', $module->id)
                    ->first();

                if ($existing) {
                    continue;
                }

                UserModule::create([
                    'user_id' => $lockedUser->id,
                    'module_id' => $module->id,
                    'unlocked_via' => $unlockedVia,
                    'unlocked_at' => now(),
                ]);

                $newlyUnlocked[] = $module->slug;

                // Direct unlocks and sync restores forfeit natural milestone unlock rewards
                if (in_array($unlockedVia, ['milestone', 'smart_intent', 'expedited'], true)) {
                    $cfg = $configsBySlug->get($module->slug, []);
                    $bonusCoins = (int) ($cfg['unlock_bonus_coins'] ?? 0);
                    $bonusXp = (int) ($cfg['unlock_bonus_xp'] ?? 0);

                    if ($bonusCoins > 0) {
                        $coinRes = $this->rpg->creditCoinsWithAutoRepay($lockedUser, $bonusCoins);
                        $totalBonusCoins += $coinRes['user_credited'];
                    }
                    if ($bonusXp > 0) {
                        $xpRes = $this->rpg->awardXpAndUpdateLevel($lockedUser, $bonusXp);
                        $totalBonusXp += $bonusXp;
                        foreach ($xpRes['new_chests'] as $chest) {
                            $newChests[] = $chest;
                        }
                    }

                    if ($module->stage >= 1) {
                        $chest = RewardChest::create([
                            'uuid' => (string) Str::uuid(),
                            'user_id' => $lockedUser->id,
                            'source' => "module_unlock:{$module->slug}",
                            'rarity' => $module->stage >= 4 ? 'rare' : 'common',
                            'reward_coins' => 15 + ($module->stage * 5),
                            'reward_xp' => 25 + ($module->stage * 10),
                        ]);
                        $newChests[] = $chest->toApiArray();
                    }
                }
            }

            if ($unlockedVia === 'direct' && $lockedUser->power_mode !== 'direct') {
                $lockedUser->power_mode = 'direct';
            } elseif ($unlockedVia === 'expedited' && $lockedUser->power_mode === 'normal') {
                $lockedUser->power_mode = 'expedited';
            }

            $lockedUser->save();
            $user->refresh();

            return [
                'modules' => $this->listForUser($lockedUser),
                'newly_unlocked' => $newlyUnlocked,
                'bonus_coins' => $totalBonusCoins,
                'bonus_xp' => $totalBonusXp,
                'new_chests' => $newChests,
            ];
        });
    }
}
