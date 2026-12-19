# PlanApe V2 — Phased Development Plan

> **Strategy:** Execute PlanApe V2 from a clean slate while preserving verified infrastructure (`Laravel 12`, `React 18 / Vite`, `Firebase`, dual build scripts, and `.env` configurations).

---

## Phase 0 — Snapshot, Clean Slate Reset & Architecture Docs
- [x] Preserve V1 baseline in Git (commit `053d90f`) and archive V1 documentation into [`docs/v1-archive/`](./v1-archive/) *(optional `v1-archive` Git tag pending user preference)*
- [x] Write V2 documentation suite ([`00_INDEX.md`](./00_INDEX.md), [`01_SPECIFICATION.md`](./01_SPECIFICATION.md), [`02_PROGRESSION_GAMIFICATION.md`](./02_PROGRESSION_GAMIFICATION.md), [`03_TECH_E2EE_SOCIAL.md`](./03_TECH_E2EE_SOCIAL.md), [`11_DEV_PLAN.md`](./11_DEV_PLAN.md), [`12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md))
- [x] Preserve `.gitignore`, `assets/firebase/`, `.env` setups, `build.ps1`/`build.sh`, Laravel bootstrap/health infra, and Vite/PWA/Tailwind/Firebase configs
- [x] Wipe V1 app-layer models, migrations, controllers, seeders, tests, and old React feature modules for the clean-slate V2 rebuild

## Phase 1 — Core Identity, E2EE Engine, `.planape` Backup & Auth
- [x] Frontend Web Crypto AES-GCM 256 + ECDSA P-256 keypair module (`src/lib/crypto.ts`) and `.planape` JSON backup import/export (`src/lib/backupFile.ts`)
- [x] Backend migrations & models (`5` V2 migrations, `23` models) for `users` (anonymous keypair + Firebase UID + `/@handle` + RPG stats), `user_settings`, `modules`, `user_modules`, `sync_logs`
- [x] Anonymous auth & challenge-verify endpoints (`POST /api/v1/auth/anonymous`, `/challenge`, `/verify` supporting SPKI PEM + ASN.1 DER / IEEE P1363 signatures)
- [x] Firebase Google + Apple-domain Email/Password endpoint (`POST /api/v1/auth/firebase`) with seamless anonymous-to-Firebase account linking
- [x] Account management, GDPR export (`GET /api/v1/user/export`), deletion (`DELETE /api/v1/user`), and `/privacy` & `/terms` pages

## Phase 2 — `Today` Focus Hub, Celebrations Engine & Progressive Unlock Core
- [x] Sensory Celebration Engine: Web Audio API synthesizer (`src/lib/sound.ts`), haptics (`src/lib/haptics.ts`), `ConfettiCanvas`, `FlyingParticles`, `PlanApeMascot` (moods + outfits), and `CelebrationOverlay`
- [x] Progression Engine (Stages 0–6: `today`, `habits`, `schedule`, `rpg_battle`, `money`, `community`, `insights`), smart-intent detector (`useSmartTrigger`), and Settings Power Mode (`normal`, `expedited`, `direct`)
- [x] `Today` Pillar: Day-1 ultra-minimal checklist + 2 guided starter wins -> Stage 2 Schedule/Week strip, reminders & hideable floating `"Power Up"` toggle (*Top-3 Focus, Important/Urgent, subtasks, drag-reorder*)
- [x] Bidirectional E2EE `/api/v1/sync/batch` + Dexie IndexedDB schema (`src/lib/db.ts`, `src/lib/sync.ts`)

## Phase 3 — `Habits` Pillar & Hybrid Push Notifications
- [x] `Habits` Pillar: Stage 1 1-tap daily check-ins + streak flames; Stage 2 `"Rest Day"` skip via Power Up; Stage 3 12-week (`84`-day) Consistency Heatmap Grid & weekly targets
- [x] Hybrid Notification pipeline: local guest toast/banner queue + `fcm_tokens`, `SendFcmNotificationJob`, `DispatchDueReminders` (`planape:dispatch-reminders`), and `SendStreakRiskAlerts` (`planape:streak-risk-alerts`) for both `.planape` anonymous & Google/Apple accounts

## Phase 4 — Full Habitica-Style RPG Engine (`Progress -> Quests & Boss`)
- [x] Server-validated `RpgService`, `StreakService` (2 AM grace + Streak Freezes), `BadgeEvaluatorService` (`11` badges), Daily 3 Quests, Mystery Loot Chests, and earned Skins/Outfits (zero shop)
- [x] Ape HP & Energy lifecycle (`planape:nightly-rpg-rollover`, `0 HP` Exhausted recovery mode, `potion`, `freeze`, `boss_strike`, `boss_shield`, `quest_reroll`)
- [x] Weekly Boss Battles (Solo scaled Bosses + optional mutual-friend Co-Op Mega Boss Raids) with animated critical-hit combat UI

## Phase 5 — `Money` Pillar (Tier-1 Daily Log -> Tier-2 Full Cashbook)
- [x] Money Tier-1 (Stage 4): Ultra-minimal daily `₹` expense log (integer paise), single monthly spend limit, and 1-tap Privacy Blur toggle (E2EE ciphertext payloads)
- [x] Money Tier-2 Upgrade (Stage 5 or prominent upgrade): Full Income/Expense Cashbook, everyday Indian categories, `UPI/Cash/Card/Bank` tags, Monthly Category Budgets (80% alert), Savings Jars, Recurring bills, and UTF-8 BOM CSV Export

## Phase 6 — Social Economy (`Progress -> Community`, `/@handle`) & `Full Insights`
- [x] Backend migrations, anti-abuse guards, and endpoints for `follows`, `borrow_requests` (1 active, `5`–`100` coins), `coin_loans` (0% interest, 25% auto-repay + 1-tap Repay Early), and `coin_donations` (capped `Rep+`)
- [x] Community UI: Following Inspiration Feed, Borrow Requests Board, Lend/Donate modals, Borrow/Lend Ledger, and opt-in public `/u/:handle` & `/@:handle` Showcase Card
- [x] Stage 6 `Full Insights` inside `Progress`: Recharts analytics across Tasks, Habits & Money + complete Trophy & Outfit showcase

## Phase 7 — Hardening, Security Audit, Verification & Deployment Prep
- [x] Full-stack audit & repair pass (`2026-12-14`): migrated/seeded stale V1 `database.sqlite` (`php artisan migrate:fresh --seed`), added `HealthController` V2 schema check & `503 SCHEMA_NOT_MIGRATED` guard (`bootstrap/app.php`), fixed backend timezone (`Asia/Calcutta` via `timezone:all_with_bc` + `normalizeTimezone`/`safeTimezone`), ECDSA key normalization & replay/transaction locking, `SyncController` `reminder_sent_at` reset + UTC/LWW/streak order, `RpgService::joinCoopBoss` solo-to-Co-Op transition & friend priority, and `NotificationService` local Firebase fallback; fixed frontend `.env.example` (`:8390`) + `vite.config.ts` `/api` proxy, 401 refresh & error sanitization, E2EE backup rollback/conflict recovery & isolated `.planape` restore, `QuestsBossTab` solo `boss_uuid` & `active_boss` preservation, HTML5 `step="any"` on Money inputs, and coalesced `syncWithCloud()` queue draining
- [x] Run PHPUnit test suite (`cd codebase/backend; php artisan test`) after final edits: **18 passed (308 assertions)** across `Unit\ExampleTest` (1), `AuthAndProfileTest` (4), `CommunitySocialEconomyTest` (4), `HealthTest` (3), `ModulesAndSyncTest` (3), and `RpgAndCommandsTest` (3), plus `php -l` (`88` PHP files OK), `php artisan route:list --path=api/v1` (`30` routes), `php artisan schedule:list` (`3` commands), and `php artisan migrate:status` (`8/8` `[1] Ran`)
- [x] Frontend verification after final edits (`npm run lint` exit `0`, `npx tsc -p tsconfig.app.json --noEmit` exit `0`, `npm run build` `2859` modules, `npm run build:embedded` exit `0` -> `codebase/backend/public/spa.html`)
- [x] Live full-stack FE <-> BE headless Chrome CDP E2E (`ALL_LIVE_FE_BE_E2E_PASSED=true`: `58` real API calls, `0` console errors, `0` page errors, `0` failed API responses) across Flows 1–10 (Day-1 `Today` -> `Habits` unlock `CelebrationOverlay` -> Anonymous E2EE Cloud Backup & `.planape` download -> `Habits` & Smart Intent -> `Money` Tier-1 to Tier-2 with `₹300` budget cap & `+₹500` jar deposit -> `Schedule`, `Power Up` & `Rest Day` -> `Settings` Dark Mode & Export -> `Quests & Boss` incl. `Switch to Co-Op` & `boss_strike` -> 2-user `Community` Borrow/Lend/Repay/Donate -> `/@handle` Public Profile -> fresh-origin `.planape` ECDSA challenge-verify & AES-GCM Cloud Restore)
- [x] Finalize [`docs/12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md), [`docs/03_TECH_E2EE_SOCIAL.md`](./03_TECH_E2EE_SOCIAL.md), and pre-deployment handoff checklist
- [ ] Deploy to live Firebase Hosting (`planape.web.app`) and Linux Laravel/MySQL/Redis/Horizon production server *(pending user infra)*

## Phase 8 — Mobile-First UX, Auth Continuity, Archive & Time Slots (`2026-12-16`)
- [x] Mobile legibility & theme polish (`color-scheme`, higher-contrast `--text-muted`, `16px` mobile inputs, 2-row `<sm` header in `AppShell`, top-center safe-area toasts)
- [x] Account-switch module/state isolation (`progressionStore` `replaceModules`, `authStore` `offlineOwnerUuid` + `resetLocalAccountState()`, `sync.ts` clean switch & `applyDecryptionKeysAndResync()`)
- [x] Mobile auth flows (`signInWithRedirect` + `consumeGoogleRedirectResult()` fallback, collapsible Apple Email with reset/reveal, `SignOutSheet`, `EncryptedVaultUnlockModal`, `navigator.share` `.planape` backup)
- [x] Non-obstructive 5-step visual User Guide (`guideStore` + `UserGuideSheet` + header `? Guide` pill + Day-1 Quick Tour strip)
- [x] Full editability (`MoneyEditSheet`, all-task editing in `TaskRow`, habit emoji/archive, budget & jar edits) + `ArchivePanel` with 5-second Undo toasts and 1-tap restore
- [x] E2EE task dates & time slots (`start_time` / `end_time`), past/future date picker in `ScheduleWeekStrip`, per-date completed task history & `%` progress bar, and 4-tab `SettingsPage` layout

## Phase 9 — Share (with Image & Instagram), Studio Credits & Installable PWA Hardening (`2026-12-18`–`2026-12-19`)
- [x] Share & Image Card engine (`src/lib/share.ts`, `src/lib/shareImage.ts`, `public/og-share.png`): Canvas `1080×1080` PNG share card generator (matching active skin & Ape outfit), Web Share API file attachment, Instagram share support (mobile native sheet or PNG save + caption copy + Instagram launch), WhatsApp/Telegram/X links, `ShareCard`, `ShareSheet`, and integrations across `SettingsPage`, `ProfileTab`, `CommunityTab`, `QuestsBossTab`, `CelebrationOverlay`, and `LoginPage`
- [x] Studio Credits (`src/components/common/CreditsFooter.tsx`): minimal editorial colophon footer in `AppShell` and partner showcase `CreditsCard` (`#credits` on `SettingsPage` with `MS`/`EW` monogram tiles) crediting **Mandal Softwares** (`https://mandalsoft.in`) in association with **Etora Web Studio** (`https://etora.site`) for frontend design and development
- [x] Installable PWA & discoverability fixes: inline `beforeinstallprompt` capture in `index.html` + `src/lib/pwaInstall.ts` (`registerSW` via `virtual:pwa-register`, `useSyncExternalStore`), `vite.config.ts` `devOptions`, PlanApe mascot PNG app icons (`icon-192.png`, `icon-512.png`, `icon-maskable-512.png`) & SVG logos (`favicon.svg`, `planape-logo.svg`), wearable-connected dynamic tab/Apple icons (`src/lib/appIcon.ts`, `PlanApeLogo.tsx`, `navigator.setAppBadge`), `navigateFallbackDenylist` for `/__/` & `/firebase-messaging-sw.js`, Open Graph / Twitter metadata in `index.html`, header `Install`/`Update` pills in `AppShell`, `PwaInstallBanner` on `TodayPage`, and always-visible PWA status/install card in `SettingsPage`
