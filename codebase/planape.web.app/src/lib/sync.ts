import { api } from './api';
import { db } from './db';

/**
 * Flushes queued client-UUID mutations when signed in and online.
 * Phase 1 implements full /sync/batch reconciliation on Laravel backend.
 */
export async function syncPendingQueue(): Promise<{ synced: number }> {
  const token = localStorage.getItem('planape_sanctum_token');
  if (!token || !navigator.onLine) {
    return { synced: 0 };
  }

  const pending = await db.syncQueue.toArray();
  if (pending.length === 0) {
    return { synced: 0 };
  }

  try {
    await api.get('/health');
    // Phase 1 endpoint: POST /sync/batch will consume pending items by client UUID
    return { synced: 0 };
  } catch {
    return { synced: 0 };
  }
}
