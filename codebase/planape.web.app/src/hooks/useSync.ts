import { useEffect } from 'react';
import { syncPendingQueue } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';

export function useAutoSync() {
  const isGuest = useAuthStore((s) => s.isGuest);

  useEffect(() => {
    if (isGuest) return;
    void syncPendingQueue();

    const onOnline = () => void syncPendingQueue();
    window.addEventListener('online', onOnline);
    const interval = window.setInterval(() => {
      if (navigator.onLine) {
        void syncPendingQueue();
      }
    }, 30000);

    return () => {
      window.removeEventListener('online', onOnline);
      window.clearInterval(interval);
    };
  }, [isGuest]);
}
