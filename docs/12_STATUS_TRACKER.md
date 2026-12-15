# PlanApe V2 — Status Tracker

> **Last Updated:** 2026-12-15  
> **Active Milestone:** PlanApe V2 Full-Stack Audit, Repair & Live FE <-> BE Verification Complete — Pending Live Deployment  
> **Session Entry Rule:** Always read this tracker first (and [`docs/11_DEV_PLAN.md`](./11_DEV_PLAN.md) when planning work).

---

## 1. Phase Progress

| Phase | Scope | Status | Notes |
|---|---|---|---|
| **Phase 0** | V1 Archive, Clean Slate & V2 Docs | `Done` | V1 docs moved to [`docs/v1-archive/`](./v1-archive/); V2 documentation suite authored; infra preserved and V1 app layer wiped for rebuild. |
| **Phase 1** | Identity, E2EE Engine, `.planape` File & Auth | `Done` | AES-GCM 256 + ECDSA P-256 + `.planape` backup, `5` V2 migrations & `23` models, anonymous ECDSA challenge-verify, Google + Apple-domain Firebase auth/linking, GDPR export/delete, `/privacy` & `/terms`. |
| **Phase 2** | `Today` Hub, Celebrations & Unlock Core | `Done` | Web Audio + confetti + flying particles + `PlanApeMascot` + `CelebrationOverlay`, 7-stage unlock ladder, smart-intent triggers, Power Mode, `Today` Stage 0 -> Stage 2 Schedule/Power-Up, Dexie + `/api/v1/sync/batch`. |
| **Phase 3** | `Habits` Pillar & Hybrid FCM Push | `Done` | 1-tap habits, streak flames, Rest Day skip, 84-day heatmap grid, local guest alerts + `fcm_tokens`, `SendFcmNotificationJob`, `DispatchDueReminders`, `SendStreakRiskAlerts`. |
| **Phase 4** | Habitica-Style RPG (`Quests & Boss`) | `Done` | Server-validated `RpgService` (`300`/day coin cap), `StreakService` (2 AM grace), `BadgeEvaluatorService` (`11` badges), `0 HP` Exhausted recovery, Daily 3 Quests, Mystery Chests, Solo & Co-Op Weekly Bosses, zero-shop survival fuel. |
| **Phase 5** | `Money` Pillar (Tier 1 -> Tier 2 Cashbook) | `Done` | E2EE `₹` paise expense log + monthly limit + Privacy Blur -> Full Cashbook with Indian categories, `UPI/Cash/Card/Bank` tags, 80% budget alerts, Savings Jars, recurring bills, UTF-8 BOM CSV export. |
| **Phase 6** | Social Economy (`/@handle`, Borrow/Lend/Donate) & Insights | `Done` | `0%` Borrow/Lend (`5`–`100` coins, 25% auto-repay + 1-tap Repay Early), capped `Rep+` Donations, Following Inspiration Feed, opt-in `/u/:handle` & `/@:handle`, Stage 6 Recharts `Full Insights`. |
| **Phase 7** | Hardening, Audit Repairs, Live QA & Deploy Prep | `Verified (Dev) / Pending Deploy` | Full-stack audit + live QA fixes landed; `php artisan test` (**18 passed, 308 assertions**), FE lint/typecheck/build/embedded, and live FE <-> BE Chrome CDP E2E (`58` API calls, `0` errors across Flows 1–10) all passed; live Firebase/Linux deploy pending user infra. |

---

## 2. Final Build & Delivery Summary

| Area | Deliverable | Status |
|---|---|---|
| **V2 Documentation** | [`00_INDEX.md`](./00_INDEX.md), [`01_SPECIFICATION.md`](./01_SPECIFICATION.md), [`02_PROGRESSION_GAMIFICATION.md`](./02_PROGRESSION_GAMIFICATION.md), [`03_TECH_E2EE_SOCIAL.md`](./03_TECH_E2EE_SOCIAL.md), [`11_DEV_PLAN.md`](./11_DEV_PLAN.md), [`12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md) | `Done` |
| **Laravel 12 Backend** | Config, `5` V2 migrations (`8` total), `23` models, `9` services, `6` controllers (`30` `/api/v1/*` routes), `3` scheduled commands + `SendFcmNotificationJob`, seeders, `5` test suites (`18` tests) | `Done` |
| **Frontend Core** | Playful Tactile Minimalism CSS + 4 earned skins, Web Crypto E2EE + `.planape` backup, Dexie + coalesced sync, Zustand stores, Web Audio/Confetti/Mascot Celebration Engine, `AppShell`, `/api` dev/preview proxy | `Done` |
| **Frontend Pages** | `TodayPage`, `HabitsPage`, `MoneyPage`, `ProgressPage` (`Journey & Insights`, `Quests & Boss`, `Community`, `Profile`), `PublicProfilePage`, `SettingsPage`, `LoginPage`, `PrivacyPage`, `TermsPage`, `App.tsx` | `Done` |
| **Full-Stack Audit & Live QA** | Deep FE + BE line-by-line audit, SQLite V2 DB repair, live FE <-> BE Chrome CDP E2E (catching & verifying 3 live bugs), and post-fix verification across all 10 user flows | `Done` |

---

## 3. Architecture Decisions & Non-Negotiable Invariants

- **Universal Everyday Positioning:** Plain, warm Indian everyday defaults (`₹` INR in integer paise `amount_paise`, `UPI/Cash/Card/Bank` tags, everyday categories).
- **Zero-Shop RPG Economy:** Coins (`🪙`) strictly buy survival & raid utilities (`potion`, `freeze`, `boss_strike`, `boss_shield`, `quest_reroll`); all skins (`classic-jungle`, `sunset-saffron`, `midnight-arcade`, `royal-gold`) and Ape outfits (`starter`, `shades`, `crown`, `zen-robe`, `golden-aura`) are earned only.
- **Hybrid Zero-Knowledge E2EE:** Tasks, habits, transactions, budgets, and savings jars encrypt client-side via AES-GCM 256; portable `.planape` JSON backup pairs with ECDSA P-256 challenge-verify auth (`SPKI PEM` + `ASN.1 DER` / `IEEE P1363`) for email-free cross-device restore.
- **Strict Auth Guard:** Guest-first local mode + `.planape` anonymous cloud + Firebase (`theplanape`) restricted to Google Sign-In and Apple-domain Email/Password (`@icloud.com`, `@me.com`, `@mac.com`, `@privaterelay.appleid.com`).
- **Dual Build & Dev Connectivity:** `npm run build` (`dist/` standalone) and `npm run build:embedded` (`codebase/backend/public/spa.html` embedded), with `vite.config.ts` proxying `/api` -> `http://127.0.0.1:8390` in `server` & `preview` and `.env.example` aligned to `http://127.0.0.1:8390/api/v1`.
- **Health & Schema Readiness Guard:** `GET /api/v1/health` (`HealthController`) checks DB connectivity and V2 schema tables/columns (`503` `pending_migrations` when unmigrated), and `bootstrap/app.php` masks missing-schema `QueryException` errors on API routes as `503 SCHEMA_NOT_MIGRATED`.

---

## 4. Verification Status & Repaired Issues (2026-12-14)

### 4.1 Post-Fix Verification Matrix

| Check | Command / Scope | Result |
|---|---|---|
| **Backend PHPUnit Suite** | `cd codebase/backend; php artisan test` | `Passed` (**18 passed, 308 assertions** across `Unit\ExampleTest` [1], `AuthAndProfileTest` [4], `CommunitySocialEconomyTest` [4], `HealthTest` [3], `ModulesAndSyncTest` [3], `RpgAndCommandsTest` [3]) |
| **Backend Syntax, Routes, Schedule & DB** | `php -l` (`app,bootstrap,config,database,routes,tests`), `php artisan route:list --path=api/v1`, `php artisan schedule:list`, `php artisan migrate:status` | `Passed` (`PHP_SYNTAX_OK=88 FAIL=0`, `30` API v1 routes, `3` scheduled commands, all `8` migrations `[1] Ran` on `database/database.sqlite` cleanly restored via `migrate:fresh --seed`) |
| **Frontend Lint** | `cd codebase/planape.web.app; npm run lint` | `Passed` (`eslint .`, exit `0`) |
| **Frontend Typecheck** | `cd codebase/planape.web.app; npx tsc -p tsconfig.app.json --noEmit` | `Passed` (exit `0`) |
| **Frontend Standalone Build** | `cd codebase/planape.web.app; npm run build` | `Passed` (`tsc -b && vite build`, exit `0`, `2859` modules -> `dist/` + `dist/sw.js`) |
| **Frontend Embedded Build** | `cd codebase/planape.web.app; npm run build:embedded` | `Passed` (exit `0`, `2859` modules -> `dist-embedded/` -> synced to `codebase/backend/public/spa.html`) |
| **ECDSA P1363 -> DER Crypto Check** | Node `crypto.verify` over `60` random P-256 signatures (incl. high-R, high-S, leading-zero) | `Passed` (`ECDSA_DER_VERIFIED`, exit `0`) |
| **Live FE <-> Live BE Chrome CDP E2E** | Live `vite preview` (`127.0.0.1:4174`) <-> live Laravel API backed by `database.sqlite` | `Passed` (`ALL_LIVE_FE_BE_E2E_PASSED=true`: `TOTAL_API_CALLS=58`, `CONSOLE_ERRORS_COUNT=0`, `PAGE_EXCEPTIONS_COUNT=0`, `FAILED_API_COUNT=0` across Flows 1–10; see below) |

**Live FE <-> Live BE Chrome CDP E2E Coverage (Flows 1–10):**
1. **Day-1 `Today`:** `2` starter tasks, zero nav clutter, completing both triggers `Habits` unlock `CelebrationOverlay`.
2. **Anonymous E2EE Cloud Backup:** `POST /api/v1/auth/anonymous` (`201`) + `POST /api/v1/sync/batch` (`200`), `/@handle` assigned, `.planape` JSON bundle downloaded (`keys.aes_key_jwk`, `keys.ecdsa_private_jwk`, `recovery_code`).
3. **`Habits` & Smart Intent:** Habit check-in + Smart Intent (`₹250 lunch` -> `Unlock Money` -> `POST /api/v1/modules/unlock`).
4. **`Money` Tier-1 -> Tier-2:** Expense + Privacy Blur -> Full Cashbook (`PUT /api/v1/user`), Income, `₹300` Category Budget (`Save Cap`), `Emergency Fund` Savings Jar + `+₹500` coalesced sync deposit, and UTF-8 CSV export.
5. **`Schedule`, `Power Up` & `Rest Day`:** 7-day Week Strip, `Power View ON`, and `Habits` Tier-2 `Rest Day`.
6. **`Settings`:** Dark Mode toggle, `Direct Unlock`, `Sync (0 queued)`, and `GET /api/v1/user/export` JSON download.
7. **`Quests & Boss`:** `GET /api/v1/rpg` (`200`), Daily Quest claim (`200`), Mystery Chest open (`200`), **`Switch to Co-Op`** (`POST /api/v1/rpg/boss/coop-join` `200`), and `boss_strike` (`POST /api/v1/rpg/use-item` `200`).
8. **`Community` (2 Live SQLite Users):** Follow (`200`), `0%` Lend (`200`), Borrow Request (`201`), peer lend -> `Repay Early` (`200`), Donate `Rep+` (`201`).
9. **Public Profile:** Opt-in public toggle (`PUT /api/v1/user`) + `/@handle` (`GET /api/v1/u/{handle}` `200`).
10. **`.planape` Cloud Restore:** Cleared browser origin (`Storage.clearDataForOrigin`), uploaded Flow 2 `.planape` file -> `POST /api/v1/auth/anonymous/challenge` (`200`) -> ECDSA P-256 sign -> `POST /api/v1/auth/anonymous/verify` (`200`) -> `POST /api/v1/sync/batch` (`200`) -> AES-GCM decrypted post-backup habits and transactions restored into UI.

### 4.2 Summary of Repaired Issues

1. **Local SQLite V2 Migration & Schema Readiness Guard:**
   - Replaced stale V1 tables in `codebase/backend/database/database.sqlite` (which lacked `users.anonymous_public_key` and V2 tables, breaking `POST /api/v1/auth/anonymous`) via `php artisan migrate:fresh --seed`.
   - Added V2 schema checks to `HealthController` (`503` `schema: pending_migrations` with CLI hint) and a masked `503 SCHEMA_NOT_MIGRATED` `QueryException` handler in `codebase/backend/bootstrap/app.php`.
   - Updated `codebase/backend/config/cors.php` and `codebase/backend/.env.example` for `:4173`/`:4174` preview origins and localhost regex matching in `local` and `testing`.
2. **Backend Auth, Timezone, Sync, RPG & Push Fixes:**
   - **Timezone (`Asia/Calcutta`):** Switched `ProfileController::update` to `timezone:all_with_bc`, added `UserBootstrapService::normalizeTimezone()` and `User::safeTimezone()`, and normalized logical dates across `User::logicalDate()`, `RpgService`, `SendStreakRiskAlerts`, and `ProcessNightlyRpgRollover`.
   - **Anonymous ECDSA & Firebase Auth:** Canonicalized SPKI PEM / base64 DER public keys and drained OpenSSL error queues in `AnonymousKeyService`; lowercased UUID/`@handle` lookups, enforced identifier validation, atomic `Cache::forget` replay protection, `409` duplicate registration guard, and `rpg` snapshot parity in `AnonymousAuthController`; returned `503` when Firebase Admin credentials are missing locally and hardened transactional anonymous-to-Firebase account linking in `FirebaseTokenService` / `FirebaseAuthController`.
   - **Sync & Concurrency:** Fixed `SyncController` `tasks.reminder_sent_at` reset when `reminder_at` changes, normalized timestamps via `parseUtc()` and lowercased UUIDs, added `habit_logs` collision guards + `updated_at` LWW + `settings.*` validation, prevented `StreakService::recordActivity` from rewinding `last_active_date` on older offline events, and enforced `DB::transaction` + `lockForUpdate` across `SyncController`, `RpgService`, `BadgeEvaluatorService`, `ModuleService`, and `CommunityController`.
   - **Co-Op Boss Transition (Live QA Catch):** Updated `RpgService::joinCoopBoss` to prioritize `friend_handle` when supplied and transition the caller's own active Solo Weekly Boss (`boss_uuid`) into an active Co-Op raid instead of returning `404` (foreign solo boss UUIDs still `404`).
   - **FCM Push Resilience:** Updated `NotificationService` to skip safely when local `FIREBASE_CREDENTIALS` is absent and prune `FcmToken` records only on `NotFound`/unregistered token errors.
3. **Frontend Connectivity, E2EE Backup/Restore, Sync & UI Fixes:**
   - **Dev Config & API Client:** Aligned `codebase/planape.web.app/.env.example` `VITE_API_BASE_URL` to `http://127.0.0.1:8390/api/v1` and added `/api` -> `http://127.0.0.1:8390` proxy in `vite.config.ts` (`server` & `preview`). Hardened `src/lib/api.ts` and `src/lib/firebase.ts` (`waitForFirebaseAuthReady()`, `hasFirebaseConfig()` guard, anonymous `public_key` 404 refresh fallback, dead-token sign-out cleanup, validation error unwrapping, and `5xx` `SQLSTATE` sanitization), plus `getSafeTimezone()` and clipboard fallback in `src/lib/format.ts`.
   - **E2EE Backup & `.planape` Restore (`src/lib/crypto.ts`, `src/lib/backupFile.ts`, `src/lib/sync.ts`, `src/lib/db.ts`):** Hardened `ieeeP1363ToAsn1Der`, `base64ToUint8Array`, `decryptJsonPayload`, and added `safeRandomUuid()`; prevented `createAnonymousCloudBackup()` from clobbering local settings/RPG state before initial sync, added `409` auto-recovery and full rollback on partial sync/network failure, extracted shared `createAndDownloadAnonymousBackup()` with delayed `URL.revokeObjectURL`, and isolated `restoreFromPlanApeBackup()` by resetting previous session/Dexie/stores (`resetToDefaults()`) before decrypting cloud records.
   - **Live QA Fixes & Sync Coalescing:** Fixed `QuestsBossTab.tsx` to omit solo `boss_uuid` on `Switch to Co-Op` and preserve `active_boss` across non-boss `useItem` calls; changed 4 Money `min="1"` inputs (`MoneyBudgetsPanel.tsx`, `MoneyMonthlyCapBar.tsx`, and both inputs in `MoneySavingsJarsPanel.tsx`) from `step="50"`/`step="100"` to `step="any"` so round INR amounts submit cleanly; replaced `inFlightSync` early-return in `src/lib/sync.ts` with coalesced `queuedSyncPromise`/`queuedSyncOptions` draining + queue `created_at` snapshot protection and non-blocking `syncWithCloud()` calls from `TodayPage` and `HabitsPage`.
   - **UI/Store Stability:** Fixed `ConfettiCanvas` `onComplete` ref flicker, `sound.ts` node cleanup, `ProfileTab` sync/restore input staleness, `PublicProfilePage` 404 vs network error handling, `SettingsPage` backup error catch & `fileInputRef` handling, `PowerUpFab`/`MoneyPage` dirty settings sync, and `authStore` sign-out `authApi.logout()` + `resetToDefaults()`.

---

## 5. User Actions Needed (Local Dev & Pre-Launch)

1. **Local Dev Restart & `.env` Sync:**
   - If local dev servers were already running, restart Laravel (`cd codebase/backend; php artisan serve --port=8390`, plus `php artisan queue:work` and `php artisan schedule:work` if active) and Vite (`cd codebase/planape.web.app; npm run dev`).
   - Verify `codebase/planape.web.app/.env` / `.env.local` sets `VITE_API_BASE_URL=http://127.0.0.1:8390/api/v1` (matching `.env.example`, or omit `VITE_API_BASE_URL` when using Vite's `/api` proxy). Verify `codebase/backend/.env` matches `CORS_ALLOWED_ORIGINS` if using custom preview ports.
   - Local `codebase/backend/database/database.sqlite` is cleanly migrated & seeded (`8/8` migrations `[1] Ran`). For target MySQL environments, run `cd codebase/backend; php artisan migrate --seed`.
2. **Production Deployment (Pending User Infra):**
   - Deploy `codebase/planape.web.app/dist/` to Firebase Hosting (`planape.web.app`, built via `npm run build -- --mode firebase` or `.env.production`) and package `codebase/backend/` using `cd codebase/backend; npm run deploy:pack` ([`scripts/package-deploy.mjs`](../codebase/backend/scripts/package-deploy.mjs) / [`scripts/package-deploy.ps1`](../codebase/backend/scripts/package-deploy.ps1)), then upload the generated `.zip` from `codebase/backend/dist-deploy/` to MilesWeb mPanel (`planape.mandalsoft.in`) and run `bash deploy.sh` (`--target=...` for safe updates).
3. **Optional Git Tag:** Create `git tag v1-archive 053d90f` if an explicit V1 archive tag is desired alongside [`docs/v1-archive/`](./v1-archive/).

---

## 6. Changelog

- **2026-12-15 (Deployment Packager & Server Deploy Automation):** Added [`codebase/backend/scripts/package-deploy.mjs`](../codebase/backend/scripts/package-deploy.mjs), [`codebase/backend/scripts/package-deploy.ps1`](../codebase/backend/scripts/package-deploy.ps1), `deploy:*` npm scripts in [`codebase/backend/package.json`](../codebase/backend/package.json), and `dist-deploy/` gitignore rules in [`.gitignore`](../.gitignore) and [`codebase/backend/.gitignore`](../codebase/backend/.gitignore). Supports interactive or CLI-flagged packaging across `fresh` vs `update`, `api` vs `embedded` frontend, `with` vs `without` vendor (offline `--no-dev --no-scripts` pruning), and `public` vs `root-rewrite` `.htaccess` targets; excludes `.env*`, `database/*.sqlite`, logs, compiled views, and `bootstrap/cache/*.php`; isolates `update` archives from `storage/`, `.env`, and `.htaccess` (`*.recommended` + mPanel PHP handler preservation); generates LF-normalized `deploy.sh`, `.deploy-meta.json`, and `DEPLOY_README.txt`. Verified `node --check`, `--type=update --include-prod-env` guard (`exit 1`), `fresh+api+without` (`146` entries, `0` forbidden), `update+api+without+root-rewrite` (`123` entries, `0` forbidden, `HAS_STORAGE=NO`), `fresh+embedded+with-vendor` (`9335` entries, `11.90 MB`, `0` PHPUnit / `0` forbidden), `clean-embedded.mjs`, and `php artisan route:list --path=api/v1` (`exit 0`). Note: `php artisan test` inside the Windows sandbox hit PHPUnit's Windows AppContainer `is_readable()` limitation (`fopen()` succeeded on `vendor/autoload.php`).
- **2026-12-14 (Full-Stack Audit, Repair & Live FE <-> BE Verification):** Completed deep line-by-line backend + frontend audit and live Chrome CDP verification; repaired stale V1 `database.sqlite` via `php artisan migrate:fresh --seed`, added `HealthController` V2 schema readiness + `503 SCHEMA_NOT_MIGRATED` API guard in `bootstrap/app.php`, resolved backend timezone (`Asia/Calcutta` via `timezone:all_with_bc` + `normalizeTimezone`/`safeTimezone`), ECDSA SPKI/P1363/replay, `SyncController` `reminder_sent_at`/UTC/LWW/streak ordering, `DB::transaction`/`lockForUpdate`, `RpgService::joinCoopBoss` solo-to-Co-Op transition, and `NotificationService` local Firebase fallback fixes; resolved frontend `.env.example` (`:8390`) + `vite.config.ts` `/api` proxy, 401 refresh & error sanitization, E2EE backup rollback/conflict recovery & isolated `.planape` restore, `QuestsBossTab` solo `boss_uuid` & `active_boss` state preservation, Money `step="any"` validation, and coalesced `syncWithCloud()` draining. Verified after final edits: `php artisan test` (**18 passed, 308 assertions**), `php -l` (`PHP_SYNTAX_OK=88`), `30` API v1 routes, `3` scheduled commands, `8/8` migrations `[1] Ran`, FE `npm run lint`, `tsc --noEmit`, `npm run build` (`2859` modules), `npm run build:embedded`, and live FE <-> BE Chrome CDP E2E (`58` API calls, `0` console/page/API errors across Flows 1–10). Updated [`docs/03_TECH_E2EE_SOCIAL.md`](./03_TECH_E2EE_SOCIAL.md), [`docs/11_DEV_PLAN.md`](./11_DEV_PLAN.md), and [`docs/12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md).
- **2026-12-13 (Final Verification Update):** Completed Phases 0–6 implementation across Laravel 12 backend and React/Vite/Dexie frontend; resolved QA alignment and runtime bugs; fixed Sanctum guard reset in `tests/TestCase.php` and deterministic ECDSA P-256 fixture in `tests/Feature/AuthAndProfileTest.php`; verified `php artisan test` (**13 passed, 209 assertions**), FE lint/build/embedded + headless Chrome CDP E2E (`ERRORS_COUNT=0`), and backend syntax/routes/schedule + 10-step SQLite `:memory:` `HttpKernel` E2E (`ALL_BACKEND_KERNEL_E2E_PASSED`). Updated [`docs/11_DEV_PLAN.md`](./11_DEV_PLAN.md) and [`docs/12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md) with final test results and deployment checklist.
- **2026-12-13 (Initialization):** Archived V1 documentation into [`docs/v1-archive/`](./v1-archive/); initialized V2 documentation suite (`00_INDEX.md`, `01_SPECIFICATION.md`, `02_PROGRESSION_GAMIFICATION.md`, `03_TECH_E2EE_SOCIAL.md`, `11_DEV_PLAN.md`, `12_STATUS_TRACKER.md`) for the clean-slate V2 rebuild.
