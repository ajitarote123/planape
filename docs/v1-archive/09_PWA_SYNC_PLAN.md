# 📱 PlanApe — PWA, Offline Mode & Sync Plan

---

## 1. Core Architecture: Independent Offline-First PWA

PlanApe runs completely independently on the client device — **both before login (Guest Mode) and offline after login**:

- **Local Storage:** IndexedDB via **Dexie.js** (`PlanApeDB`)
- **Primary Keys:** Every entity (`task`, `subtask`, `habit`, `habitLog`, `transaction`, `budget`) gets a **client-generated UUID (`crypto.randomUUID()`)** at creation time.
- **Why UUIDs matter:** When a Guest user works offline for 3 days and then signs in (even into an *existing* cloud account from another device), local UUIDs merge additively with **zero primary-key collisions**.

---

## 2. Sync Flow (Guest Merge + Incremental Reconnect Sync)

```
Client mutation (create / update / complete / delete)
  1. Write immediately to Dexie (`syncStatus = 'pending'`, `updatedAt = ISO timestamp`)
  2. Update optimistic Zustand / React UI instantly (<10ms)
  3. Append event to `syncQueue` (including gamification action event if completed)
  4. If authenticated & online → trigger debounced `POST /api/v1/sync/batch`
       └─ Server upserts by UUID (`updated_at` last-write-wins), computes & caps coins/streaks,
          and returns authoritative server deltas since `lastSyncedAt`
```

### Multi-Device & Guest Merge Rules
- **Guest → New Account:** All local UUID records + local unlocked modules upload cleanly in one `sync/batch` call.
- **Guest → Existing Account:** Additive UUID merge — local guest items are inserted into the user's cloud account alongside existing server items; server returns merged full snapshot!
- **Same UUID Edited on 2 Devices:** Last-write-wins comparing UTC `updatedAt` timestamps.
- **Soft Deletes:** Deletions set `deletedAt` timestamp and sync as tombstones so deleted items don't resurrect from another device.

---

## 3. Service Worker & Dual Build Strategy

Configured in `codebase/planape.web.app/vite.config.ts` via `vite-plugin-pwa`:
- **App Shell & Static Assets:** Precached via Workbox (`CacheFirst`).
- **API Requests (`/api/v1/*`):** Never blindly cached for mutations; read caches served safely via TanStack Query + Dexie.
- **Dual Output Compatibility:**
  - Standalone build (`dist/`) serves `sw.js` and `manifest.webmanifest` at root `/`.
  - Embedded build writes `sw.js`, `manifest.webmanifest`, `assets/`, and `spa.html` into `codebase/backend/public/` (`emptyOutDir: false`), so PWA caching works identically from Laravel's origin!

---

## 4. Hybrid Push Notifications (`theplanape` FCM)

- **VAPID Keys:** Public key in frontend `VITE_FIREBASE_VAPID_KEY` (`assets/firebase/fb-push-notif-public-key.txt`), private key / Admin SDK on Laravel backend (`assets/firebase/theplanape-firebase-adminsdk-*.json`).
- **Offline / Guest Alerts:** In-app notification banner + upcoming due badges while app is open; gentle prompt to sign in when setting a reminder (*"Sign in & enable push so we remind you even when closed"*).
- **Signed-In Push Alerts:** Laravel Scheduler (`* * * * *`) dispatches `SendFcmNotificationJob` via Redis/Horizon for:
  - Task due reminders (`reminder_at`)
  - 9:00 PM streak-at-risk alert (if user hasn't completed a qualifying action today in their local timezone)
  - 80% monthly category budget alert
- **iOS Safari Caveat:** Push requires iOS 16.4+ installed to Home Screen; un-installed browser sessions gracefully fall back to in-app notifications (email reminder fallback deferred to V1.5).

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
