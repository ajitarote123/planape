# PlanApe V2 — Technical, E2EE & Social Architecture

> **Architecture Goal:** Offline-first guest speed, zero-knowledge privacy for personal records, server-authoritative anti-abuse RPG & social economy, and dual-target Firebase + Laravel deployment.

---

## 1. Tech Stack & Dual Build Pipeline

| Layer | Technology |
|---|---|
| **Backend (`codebase/backend/`)** | Laravel 12, PHP ^8.2, Laravel Sanctum, `kreait/laravel-firebase`, `predis/predis`, Horizon (Linux prod) / `php artisan queue:work` (Windows dev). Local port: `8390`. |
| **Frontend (`codebase/planape.web.app/`)** | React 18, Vite, TypeScript, Tailwind CSS, Zustand, TanStack Query, **Dexie** (IndexedDB), Recharts, Framer Motion, Vite PWA + Firebase Web/FCM (`theplanape`). Local port: `5173`/`5174+`. |
| **Money Precision** | Stored and calculated strictly in integer paise (`amount_paise`), rendered as `₹` INR by default. |

### 1.1 Dual Frontend Build & Installable PWA Architecture
1. **Standalone SPA (`npm run build`):** Outputs to `codebase/planape.web.app/dist/` for Firebase Hosting (`planape.web.app`), pointing API requests to `VITE_API_BASE_URL` (aligned to `http://127.0.0.1:8390/api/v1` in `.env.example`), with `vite.config.ts` proxying `/api` -> `http://127.0.0.1:8390` in both `server` and `preview` modes.
2. **Embedded Laravel SPA (`npm run build:embedded`):** Outputs to `dist-embedded/` and syncs assets + `spa.html` into `codebase/backend/public/` (using relative `/api/v1` base URL, orchestrated via `build.ps1` / `build.sh` / `clean-embedded.mjs`).
3. **Installable PWA (`vite-plugin-pwa` + Workbox):**
   - `index.html` captures `beforeinstallprompt` / `appinstalled` before bundle hydration into `window.__planapeInstallPrompt`, paired with `src/lib/pwaInstall.ts` (`registerSW({ immediate: true })` via `virtual:pwa-register`) and `usePwaInstall` (`useSyncExternalStore`) so install prompts are never missed on lazy routes.
   - `vite.config.ts` enables `devOptions` for local PWA testing, configures explicit manifest `id`, `192x192` + `512x512` `any` icons, dedicated `icon-maskable-512.png` (`maskable`), and `favicon.svg`, and sets `workbox.navigateFallbackDenylist` for `/api/`, `/horizon`, `/__/` (Firebase redirect auth), and `/firebase-messaging-sw.js`.
   - Client-side sharing & image cards (`src/lib/share.ts`, `src/lib/shareImage.ts`): renders `1080×1080` Canvas PNG share cards (matching active skin & Ape outfit) attached via Web Share Level 2 (`navigator.canShare({ files })`) plus Instagram/WhatsApp/Telegram/X flows, parses `?ref=<handle>` into `localStorage` (`planape-referred-by-v1`), and surfaces a 1-tap follow prompt inside `CommunityTab` without adding cleartext PII to the server.

---

## 2. Hybrid Zero-Knowledge E2EE & `.planape` Identity File

PlanApe uses a **split trust boundary**: personal life content is encrypted client-side before leaving the browser, while non-PII RPG counters and social economy state live in a server-validated cleartext envelope.

```mermaid
sequenceDiagram
    participant B as Browser (Dexie + Web Crypto)
    participant API as Laravel 12 API (/api/v1)
    B->>B: Day 1 Guest Mode (local UUID records, zero login wall)
    Note over B: Stage 1 Milestone -> "Create Anonymous Encrypted Cloud Backup"
    B->>B: Generate ECDSA P-256 identity keypair + AES-GCM 256 data key
    B->>API: POST /api/v1/auth/anonymous (registers public key, mints anonymous_id & /@handle)
    API-->>B: Returns anonymous profile + Sanctum Bearer token
    B->>B: Export portable .planape JSON file (keys + recovery code)
    B->>API: POST /api/v1/sync/batch (E2EE ciphertext for tasks/habits/money + cleartext XP/HP/events)
```

### 2.1 Web Crypto Primitives (Frontend)
- **Data Encryption Key:** Client-generated **AES-GCM 256-bit** key (`src/lib/crypto.ts`) encrypting personal JSON payloads with unique 96-bit IVs (`encryption_iv`).
- **Identity Keypair:** Client-generated **ECDSA P-256** keypair (`public` key uploaded as `anonymous_public_key`, `private` key stays strictly on-device / inside the user's `.planape` file).
- **Portable `.planape` File (`src/lib/backupFile.ts`):** Exportable/importable JSON identity + backup bundle holding `anonymous_id`, `handle`, ECDSA P-256 JWK keys, AES-GCM 256 data key, and a human-readable recovery code.

### 2.2 Encryption Boundary Matrix

| Storage Tier | Tables / Fields | Contents & Purpose |
|---|---|---|
| **Zero-Knowledge Ciphertext** *(Client-encrypted; server cannot read)* | `tasks` (`ciphertext`, `encryption_iv`)<br>`habits` (`ciphertext`, `encryption_iv`)<br>`transactions` (`ciphertext`, `encryption_iv`)<br>`budgets` (`ciphertext`, `encryption_iv`)<br>`savings_jars` (`ciphertext`, `encryption_iv`) | Task titles, notes, subtasks, custom schedule labels; habit names & notes; all Money `amount_paise`, categories, notes, payment tags (`UPI/Cash/Card/Bank`), budget names, and savings jar details. |
| **Server Cleartext Envelope** *(Non-PII progression, scheduling & social)* | `users`, `user_settings`, `user_modules`, `badges`, `user_badges`, `daily_quests`, `reward_chests`, `weekly_bosses`, `boss_participants`, `gamification_events`, `sync_logs` | `uuid`, `firebase_uid`, `anonymous_public_key`, `auth_source`, `handle`, `is_public_profile`, `power_mode`, `xp`, `level`, `coins`, `hp`, `energy`, `is_exhausted`, `rep_plus`, streaks, freezes, unlocked modules/skins/outfits, quests, chests, boss damage. |
| **Operational Metadata** *(Cleartext flags/timestamps only)* | `tasks` (`status`, `due_at`, `reminder_at`, `is_recurring`, `recurrence_rule`, `sort_order`, `completed_at`)<br>`habit_logs` (`log_date`, `status`)<br>`transactions` (`type`, `transacted_at`)<br>`budgets` (`month_year`, `alert_80_sent_at`) | Enables server-side sync tombstones (`deleted_at`), due reminder push dispatch (`DispatchDueReminders`), monthly budget month keys, and streak verification without exposing sensitive titles or rupee amounts. |
| **Social Economy** *(Server-validated ledger)* | `follows`, `borrow_requests`, `coin_loans`, `coin_donations` | Public follow graph, 0% interest borrow requests, active/repaid loan tracking, and capped `Rep+` coin donations. |

---

## 3. Authentication, Challenge Restore & Account Linking

### 3.1 Anonymous ECDSA Challenge-Verify Restore
When restoring a `.planape` file on a new browser or device:
1. Client loads the `.planape` bundle locally (recovering ECDSA P-256 private key + AES-GCM data key).
2. Client calls `POST /api/v1/auth/anonymous/challenge` with the account handle/UUID.
3. Server issues a single-use cryptographic challenge nonce.
4. Client signs the nonce with its ECDSA P-256 private key and posts to `POST /api/v1/auth/anonymous/verify`.
5. Server verifies the signature against stored `anonymous_public_key`, issues a fresh **Sanctum Bearer token**, and the client pulls & decrypts all synced E2EE records locally.

### 3.2 Firebase Auth & Apple-Domain Email Guard
- `POST /api/v1/auth/firebase` verifies Firebase ID tokens (`FirebaseTokenService`) and enforces the **Apple-domain Email Guard** (`AppleEmailGuardService`) on both client (`src/lib/appleEmail.ts`) and backend (`config/planape.php`):
  - Allowed providers: **Google Sign-In** or **Email/Password exclusively on `@icloud.com`, `@me.com`, `@mac.com`, `@privaterelay.appleid.com`**.
- **Seamless Account Upgrade:** Submitting a Firebase token alongside an existing anonymous `.planape` Sanctum Bearer session links `firebase_uid` onto that existing user record—preserving handles, unlocked modules, RPG progress, loans, and encrypted payloads.

### 3.3 Privacy, Export & Legal Routes
- `GET /api/v1/user/export`: GDPR JSON export of account metadata, progression, social ledger, and encrypted envelopes.
- `DELETE /api/v1/user`: Permanent account & token deletion.
- Public policy routes: `/privacy` and `/terms`.

---

## 4. API Surface, Sync Integrity & Anti-Abuse Guards

### 4.1 Core Route Groups (`/api/v1/*`)
- **Health & Readiness:** `GET /health`
- **Auth & Profile:** `POST /auth/anonymous`, `POST /auth/anonymous/challenge`, `POST /auth/anonymous/verify`, `POST /auth/firebase`, `POST /auth/logout`, `GET|PUT /user`, `POST /user/fcm-token`, `GET /user/export`, `DELETE /user`
- **Progression & Sync:** `GET /modules`, `POST /modules/unlock`, `POST /sync/batch`
- **RPG Engine:** `GET /rpg`, `POST /rpg/use-item`, `POST /rpg/quests/{uuid}/claim`, `POST /rpg/chests/{uuid}/open`, `POST /rpg/boss/coop-join`
- **Social Economy:** `GET /u/{handle}`, `POST|DELETE /community/follow/{handle}`, `GET /community/feed`, `GET|POST|DELETE /community/borrow-requests`, `POST /community/borrow-requests/{uuid}/lend`, `POST /community/loans/{uuid}/repay`, `GET /community/ledger`, `POST /community/donate`

### 4.2 Health Readiness & Schema Migration Guard
- **`GET /api/v1/health` (`HealthController`):** Verifies database connectivity (`SELECT 1`) and V2 schema readiness (`users.anonymous_public_key`, `modules`, `badges`). Returns HTTP `200` (`status: "ok"`, `schema: "ready"`) when ready, or HTTP `503` (`status: "degraded"`, `schema: "pending_migrations"`, with CLI `hint: "Database schema is out of date. Run: php artisan migrate --seed"`) when tables or columns are missing.
- **Masked `503 SCHEMA_NOT_MIGRATED` API Guard (`bootstrap/app.php`):** Catches missing-table/missing-column `QueryException` errors (`no such column`, `has no column named`, `no such table`, `Unknown column`, `Base table or view not found`, SQLSTATE `42S02`/`42S22`) on `api/*` and JSON requests and returns HTTP `503` with `code: "SCHEMA_NOT_MIGRATED"` and a safe migration message instead of leaking raw SQL.

### 4.3 Server-Authoritative Anti-Abuse Invariants
- **Idempotent Gamification Events:** Optimistic UI triggers micro-celebrations immediately; `POST /api/v1/sync/batch` processes `gamification_events` keyed by unique client `uuid` to prevent replay exploits.
- **Economy Caps:** Server enforces a **`300` coins/day** earning cap and action rate limits; XP/level-ups, Daily Quest progress, Weekly Boss damage, Mystery Chest drops, and Badge evaluations are computed server-side.
- **25% Automatic Loan Repayment:** Earned coins in `/sync/batch` automatically divert `25%` toward active `coin_loans` until repaid.
- **Borrow & Donation Guards:**
  - Starter activity/level gate before posting a borrow request.
  - Maximum `1` open borrow request per borrower, capped at `100` coins.
  - Daily coin transfer limits and per-unique-recipient weekly `Rep+` caps to prevent sockpuppet farming.

---

## 5. Hybrid Notifications & Background Jobs

- **Offline Local Guests:** In-app notification toast/banner queue evaluated client-side when the app is open.
- **Cloud-Backed Users (`.planape` Anonymous & Google/Apple):** Opt-in **FCM Web Push** (`theplanape` VAPID) registered via `POST /api/v1/user/fcm-token` (`fcm_tokens` storing `token_hash`).
- **Laravel Jobs & Scheduled Commands:**
  - `SendFcmNotificationJob` — Dispatches Firebase Cloud Messaging payloads safely via `NotificationService`.
  - `DispatchDueReminders` — Sends push alerts for opted-in task `reminder_at` timestamps.
  - `SendStreakRiskAlerts` — Evening nudge when active streaks or Ape HP are at risk.
  - `ProcessNightlyRpgRollover` — Applies timezone-aware (2:00 AM grace) rollover HP damage for missed due tasks/unskipped habits and transitions `0 HP` accounts to `is_exhausted = true` without revoking modules, levels, or badges.
