import { useCallback, useEffect, useState } from 'react';
import { getSanctumToken } from '@/lib/api';
import { getPendingSyncCount, seedDayOneStarterTasksIfFresh } from '@/lib/db';
import { syncWithCloud, type SyncResult } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';

export function useAutoSync(): void {
  useEffect(() => {
    void seedDayOneStarterTasksIfFresh();

    const runSync = () => {
      if (getSanctumToken() && navigator.onLine) {
        void syncWithCloud();
      }
    };

    runSync();

    const onOnline = () => runSync();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        runSync();
      }
    };

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    const interval = window.setInterval(runSync, 60_000);

    return () => {
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(interval);
    };
  }, []);
}

export function useSyncStatus() {
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastResult, setLastResult] = useState<SyncResult | null>(null);
  const [pendingCount, setPendingCount] = useState(0);

  const refreshPending = useCallback(async () => {
    const count = await getPendingSyncCount();
    setPendingCount(count);
  }, []);

  useEffect(() => {
    void refreshPending();
    const timer = window.setInterval(() => {
      void refreshPending();
    }, 5_000);
    return () => window.clearInterval(timer);
  }, [refreshPending]);

  const syncNow = useCallback(
    async (forceFull = false) => {
      setIsSyncing(true);
      try {
        const result = await syncWithCloud({ forceFull });
        setLastResult(result);
        await refreshPending();
        return result;
      } finally {
        setIsSyncing(false);
      }
    },
    [refreshPending],
  );

  return {
    isSyncing,
    lastResult,
    pendingCount,
    syncNow,
    refreshPending,
    isCloudConnected: isCloudBacked,
  };
}
