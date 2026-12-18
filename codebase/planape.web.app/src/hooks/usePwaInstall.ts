import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  applyPwaUpdate,
  dismissPwaInstallBanner,
  getPwaInstallSnapshot,
  initPwaInstall,
  promptPwaInstall,
  subscribePwaInstall,
} from '@/lib/pwaInstall';

export function usePwaInstall() {
  useEffect(() => {
    initPwaInstall();
  }, []);

  const snapshot = useSyncExternalStore(
    subscribePwaInstall,
    getPwaInstallSnapshot,
    getPwaInstallSnapshot,
  );

  const promptInstall = useCallback(async (): Promise<boolean> => {
    const outcome = await promptPwaInstall();
    return outcome === 'accepted';
  }, []);

  const applyUpdate = useCallback(async (): Promise<void> => {
    await applyPwaUpdate();
  }, []);

  const dismissBanner = useCallback(() => {
    dismissPwaInstallBanner();
  }, []);

  return {
    ...snapshot,
    promptInstall,
    applyUpdate,
    dismissBanner,
  };
}
