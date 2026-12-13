import { MODULE_MAP } from '@/constants/modules';
import { getLevelFromXp } from '@/constants/rpg';
import { getSanctumToken } from '@/lib/api';
import { db } from '@/lib/db';
import { getLocalIsoDate } from '@/lib/format';
import { syncModuleUnlock } from '@/lib/sync';
import { useProgressionStore } from '@/store/progressionStore';
import { useRpgStore } from '@/store/rpgStore';
import type { GamificationEventType, ModuleSlug, UnlockVia } from '@/types';

export function creditOfflineUnlockRewards(slug: ModuleSlug): void {
  const isOnlineWithAccount =
    Boolean(getSanctumToken()) && (typeof navigator === 'undefined' || navigator.onLine);
  if (isOnlineWithAccount) return;

  const def = MODULE_MAP[slug];
  if (!def || (def.rewardCoins === 0 && def.rewardXp === 0)) return;

  const rpg = useRpgStore.getState();
  const nextXp = rpg.xp + def.rewardXp;
  rpg.hydrateRpgStats({
    coins: rpg.coins + def.rewardCoins,
    xp: nextXp,
    level: getLevelFromXp(nextXp),
  });
}

export function notifyUnlockedModules(slugs: ModuleSlug[], via: UnlockVia): void {
  const pushCelebration = useRpgStore.getState().pushCelebration;

  for (const slug of slugs) {
    const def = MODULE_MAP[slug];
    if (!def) continue;

    pushCelebration({
      kind: 'unlock',
      title: `${def.title} Unlocked!`,
      subtitle: def.description,
      unlockedModule: def.slug,
      rewardCoins: def.rewardCoins,
      rewardXp: def.rewardXp,
    });

    if (via !== 'direct') {
      creditOfflineUnlockRewards(slug);
    }
    void syncModuleUnlock({ slug, unlocked_via: via });
  }
}

async function hasAlreadyAwarded(
  eventType: GamificationEventType,
  entityUuid: string,
  dedupeMode: 'once_ever' | 'once_per_day' | 'none',
  logicalDate: string,
): Promise<boolean> {
  if (dedupeMode === 'none') return false;

  const matching = await db.gamification_events
    .where('event_type')
    .equals(eventType)
    .filter((ev) => ev.entity_uuid === entityUuid)
    .toArray();

  if (matching.length === 0) return false;
  if (dedupeMode === 'once_ever') return true;

  return matching.some(
    (ev) => getLocalIsoDate(new Date(ev.occurred_at), true) === logicalDate,
  );
}

export async function executeGamifiedAction(params: {
  eventType: GamificationEventType;
  actionKind?: 'task' | 'habit' | 'expense';
  entityUuid: string;
  coords?: { x: number; y: number };
  dedupeMode?: 'once_ever' | 'once_per_day' | 'none';
  logicalDate?: string;
}): Promise<{
  alreadyRewarded: boolean;
  xpAwarded: number;
  coinsAwarded: number;
  bossDamage: number;
  combo: number;
  leveledUpTo: number | null;
  bossDefeated: boolean;
  newlyUnlocked: ModuleSlug[];
}> {
  const todayIso = params.logicalDate ?? getLocalIsoDate(new Date(), true);
  const dedupeMode = params.dedupeMode ?? 'once_ever';
  const alreadyRewarded = await hasAlreadyAwarded(
    params.eventType,
    params.entityUuid,
    dedupeMode,
    todayIso,
  );

  if (alreadyRewarded) {
    return {
      alreadyRewarded: true,
      xpAwarded: 0,
      coinsAwarded: 0,
      bossDamage: 0,
      combo: useRpgStore.getState().comboCount,
      leveledUpTo: null,
      bossDefeated: false,
      newlyUnlocked: [],
    };
  }

  const rpgResult = useRpgStore
    .getState()
    .awardAction(params.eventType, params.entityUuid, params.coords);

  let newlyUnlocked: ModuleSlug[] = [];
  if (params.actionKind) {
    const newLevel = useRpgStore.getState().level;
    const powerMode = useProgressionStore.getState().powerMode;
    newlyUnlocked = useProgressionStore.getState().recordAction(params.actionKind, newLevel);
    if (newlyUnlocked.length > 0) {
      const via: UnlockVia = powerMode === 'expedited' ? 'expedited' : 'milestone';
      notifyUnlockedModules(newlyUnlocked, via);
    }
  }

  return {
    alreadyRewarded: false,
    ...rpgResult,
    newlyUnlocked,
  };
}
