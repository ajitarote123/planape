import { useCallback } from 'react';
import { triggerHaptic } from '@/lib/haptics';
import {
  playBossHit,
  playChestOpen,
  playCoinClink,
  playErrorTone,
  playHpDamage,
  playLevelUpFanfare,
  playTaskPop,
  playUnlockFanfare,
} from '@/lib/sound';
import { useThemeStore } from '@/store/themeStore';

export function useSoundEffects() {
  const soundEnabled = useThemeStore((s) => s.soundEnabled);
  const hapticsEnabled = useThemeStore((s) => s.hapticsEnabled);

  const onTaskComplete = useCallback(
    (combo = 1) => {
      if (soundEnabled) playTaskPop(combo);
      if (hapticsEnabled) triggerHaptic('success');
    },
    [soundEnabled, hapticsEnabled],
  );

  const onHabitCheck = useCallback(
    (combo = 1) => {
      if (soundEnabled) playTaskPop(Math.max(2, combo));
      if (hapticsEnabled) triggerHaptic('medium');
    },
    [soundEnabled, hapticsEnabled],
  );

  const onCoinEarn = useCallback(() => {
    if (soundEnabled) playCoinClink();
    if (hapticsEnabled) triggerHaptic('light');
  }, [soundEnabled, hapticsEnabled]);

  const onBossHit = useCallback(
    (isCritical = false) => {
      if (soundEnabled) playBossHit(isCritical);
      if (hapticsEnabled) triggerHaptic(isCritical ? 'heavy' : 'medium');
    },
    [soundEnabled, hapticsEnabled],
  );

  const onHpDamage = useCallback(() => {
    if (soundEnabled) playHpDamage();
    if (hapticsEnabled) triggerHaptic('warning');
  }, [soundEnabled, hapticsEnabled]);

  const onUnlock = useCallback(() => {
    if (soundEnabled) playUnlockFanfare();
    if (hapticsEnabled) triggerHaptic('success');
  }, [soundEnabled, hapticsEnabled]);

  const onLevelUp = useCallback(() => {
    if (soundEnabled) playLevelUpFanfare();
    if (hapticsEnabled) triggerHaptic('success');
  }, [soundEnabled, hapticsEnabled]);

  const onChestOpen = useCallback(() => {
    if (soundEnabled) playChestOpen();
    if (hapticsEnabled) triggerHaptic('success');
  }, [soundEnabled, hapticsEnabled]);

  const onError = useCallback(() => {
    if (soundEnabled) playErrorTone();
    if (hapticsEnabled) triggerHaptic('error');
  }, [soundEnabled, hapticsEnabled]);

  return {
    soundEnabled,
    hapticsEnabled,
    onTaskComplete,
    onHabitCheck,
    onCoinEarn,
    onBossHit,
    onHpDamage,
    onUnlock,
    onLevelUp,
    onChestOpen,
    onError,
  };
}
