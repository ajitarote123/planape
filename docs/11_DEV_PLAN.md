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
- [x] Server-validated `GamificationService`, `StreakService` (2 AM grace + Streak Freezes), `BadgeEvaluatorService` (`11` badges), Daily 3 Quests, Mystery Loot Chests, and earned Skins/Outfits (zero shop)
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
- [x] Run PHPUnit test suite (`cd codebase/backend; php artisan test`) and verify backend: **13 passed (209 assertions)** across `Unit\ExampleTest`, `AuthAndProfileTest`, `CommunitySocialEconomyTest`, `HealthTest`, `ModulesAndSyncTest`, and `RpgAndCommandsTest` (with Sanctum guard reset in `tests/TestCase.php` and deterministic ECDSA P-256 fixture in `tests/Feature/AuthAndProfileTest.php`), plus `php -l` (`84` PHP files OK), `php artisan route:list --path=api/v1` (`30` routes), `php artisan schedule:list` (`3` commands), and 10-step SQLite `:memory:` Laravel `HttpKernel` E2E (`ALL_BACKEND_KERNEL_E2E_PASSED`)
- [x] Frontend verification (`npm run lint` exit `0`, `npm run build` `2859` modules, `npm run build:embedded` synced to `codebase/backend/public/spa.html`)
- [x] Live headless Chrome CDP E2E QA (`ERRORS_COUNT=0`, `ALL_BROWSER_E2E_PASSED`) across Day-1 `Today` -> `Habits` unlock `CelebrationOverlay` -> `Habits` -> Smart Intent -> Settings Power Mode -> `Money` Full Cashbook Dark Mode -> `Quests & Boss` -> `/@handle`
- [x] Finalize [`docs/12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md) and pre-deployment handoff checklist
- [ ] Deploy to live Firebase Hosting (`planape.web.app`) and Linux Laravel/MySQL/Redis/Horizon production server *(pending user infra)*
