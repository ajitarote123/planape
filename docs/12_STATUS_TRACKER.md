# PlanApe V2 — Status Tracker

> **Last Updated:** 2026-12-13  
> **Active Milestone:** PlanApe V2 Build Complete & All Automated Tests/Builds Verified — Pending Live Deployment  
> **Session Entry Rule:** Always read this tracker first (and [`docs/11_DEV_PLAN.md`](./11_DEV_PLAN.md) when planning work).

---

## 1. Phase Progress

| Phase | Scope | Status | Notes |
|---|---|---|---|
| **Phase 0** | V1 Archive, Clean Slate & V2 Docs | `Done` | V1 docs moved to [`docs/v1-archive/`](./v1-archive/); V2 documentation suite authored; infra preserved and V1 app layer wiped for rebuild. |
| **Phase 1** | Identity, E2EE Engine, `.planape` File & Auth | `Done` | AES-GCM 256 + ECDSA P-256 + `.planape` backup, `5` V2 migrations & `23` models, anonymous ECDSA challenge-verify, Google + Apple-domain Firebase auth/linking, GDPR export/delete, `/privacy` & `/terms`. |
| **Phase 2** | `Today` Hub, Celebrations & Unlock Core | `Done` | Web Audio + confetti + flying particles + `PlanApeMascot` + `CelebrationOverlay`, 7-stage unlock ladder, smart-intent triggers, Power Mode, `Today` Stage 0 -> Stage 2 Schedule/Power-Up, Dexie + `/api/v1/sync/batch`. |
| **Phase 3** | `Habits` Pillar & Hybrid FCM Push | `Done` | 1-tap habits, streak flames, Rest Day skip, 84-day heatmap grid, local guest alerts + `fcm_tokens`, `SendFcmNotificationJob`, `DispatchDueReminders`, `SendStreakRiskAlerts`. |
| **Phase 4** | Habitica-Style RPG (`Quests & Boss`) | `Done` | Server-validated `GamificationService` (`300`/day coin cap), `StreakService` (2 AM grace), `BadgeEvaluatorService` (`11` badges), `0 HP` Exhausted recovery, Daily 3 Quests, Mystery Chests, Solo & Co-Op Weekly Bosses, zero-shop survival fuel. |
| **Phase 5** | `Money` Pillar (Tier 1 -> Tier 2 Cashbook) | `Done` | E2EE `₹` paise expense log + monthly limit + Privacy Blur -> Full Cashbook with Indian categories, `UPI/Cash/Card/Bank` tags, 80% budget alerts, Savings Jars, recurring bills, UTF-8 BOM CSV export. |
| **Phase 6** | Social Economy (`/@handle`, Borrow/Lend/Donate) & Insights | `Done` | `0%` Borrow/Lend (`5`–`100` coins, 25% auto-repay + 1-tap Repay Early), capped `Rep+` Donations, Following Inspiration Feed, opt-in `/u/:handle` & `/@:handle`, Stage 6 Recharts `Full Insights`. |
| **Phase 7** | Hardening, Tests, QA & Deployment Prep | `Verified (Dev) / Pending Deploy` | `php artisan test` (**13 passed, 209 assertions**), FE lint/build/embedded, headless Chrome CDP E2E (`ERRORS_COUNT=0`), and backend syntax/routes/schedule/`HttpKernel` E2E all passed; live Firebase/Linux deploy pending user infra. |

---

## 2. Final Build & Delivery Summary

| Area | Deliverable | Status |
|---|---|---|
| **V2 Documentation** | [`00_INDEX.md`](./00_INDEX.md), [`01_SPECIFICATION.md`](./01_SPECIFICATION.md), [`02_PROGRESSION_GAMIFICATION.md`](./02_PROGRESSION_GAMIFICATION.md), [`03_TECH_E2EE_SOCIAL.md`](./03_TECH_E2EE_SOCIAL.md), [`11_DEV_PLAN.md`](./11_DEV_PLAN.md), [`12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md) | `Done` |
| **Laravel 12 Backend** | Config, `5` migrations, `23` models, services, `6` controllers (`30` `/api/v1/*` routes), `3` scheduled commands + `SendFcmNotificationJob`, seeders, `4` V2 feature test suites + `HealthTest` | `Done` |
| **Frontend Core** | Playful Tactile Minimalism CSS + 4 earned skins, Web Crypto E2EE + `.planape` backup, Dexie + sync, Zustand stores, Web Audio/Confetti/Mascot Celebration Engine, `AppShell` | `Done` |
| **Frontend Pages** | `TodayPage`, `HabitsPage`, `MoneyPage`, `ProgressPage` (`Journey & Insights`, `Quests & Boss`, `Community`, `Profile`), `PublicProfilePage`, `SettingsPage`, `LoginPage`, `PrivacyPage`, `TermsPage`, `App.tsx` | `Done` |
| **Independent QA** | FE/BE contract audit (resolved `#18` & `#22` bugs), dual build + headless Chrome CDP E2E + backend Laravel `HttpKernel` E2E | `Done` |

---

## 3. Architecture Decisions & Non-Negotiable Invariants

- **Universal Everyday Positioning:** Plain, warm Indian everyday defaults (`₹` INR in integer paise `amount_paise`, `UPI/Cash/Card/Bank` tags, everyday categories).
- **Zero-Shop RPG Economy:** Coins (`🪙`) strictly buy survival & raid utilities (`potion`, `freeze`, `boss_strike`, `boss_shield`, `quest_reroll`); all skins (`classic-jungle`, `sunset-saffron`, `midnight-arcade`, `royal-gold`) and Ape outfits (`starter`, `shades`, `crown`, `zen-robe`, `golden-aura`) are earned only.
- **Hybrid Zero-Knowledge E2EE:** Tasks, habits, transactions, budgets, and savings jars encrypt client-side via AES-GCM 256; portable `.planape` JSON backup pairs with ECDSA P-256 challenge-verify auth (`SPKI PEM` + `ASN.1 DER` / `IEEE P1363`) for email-free cross-device restore.
- **Strict Auth Guard:** Guest-first local mode + `.planape` anonymous cloud + Firebase (`theplanape`) restricted to Google Sign-In and Apple-domain Email/Password (`@icloud.com`, `@me.com`, `@mac.com`, `@privaterelay.appleid.com`).
- **Dual Build Preserved:** `npm run build` (`dist/` standalone) and `npm run build:embedded` (`codebase/backend/public/spa.html` embedded).

---

## 4. Verification Status

| Check | Command / Scope | Result |
|---|---|---|
| **Frontend Lint** | `cd codebase/planape.web.app; npm run lint` | `Passed` (`eslint .`, exit `0`, `0` warnings/errors) |
| **Frontend Standalone Build** | `cd codebase/planape.web.app; npm run build` | `Passed` (`tsc -b && vite build`, exit `0`, `2859` modules -> `dist/` + `dist/sw.js`) |
| **Frontend Embedded Build** | `cd codebase/planape.web.app; npm run build:embedded` | `Passed` (exit `0`, synced `dist-embedded/` -> `codebase/backend/public/spa.html` preserving `index.php` & `.htaccess`) |
| **Headless Chrome CDP E2E** | `vite preview` (`127.0.0.1:4174`) live browser suite | `Passed` (`ERRORS_COUNT=0`, `ALL_BROWSER_E2E_PASSED`: Day-1 Today `2` starter tasks, Habits unlock `CelebrationOverlay`, Habits check-in, Smart Intent `#404` non-trigger & `Paid ₹250 lunch` trigger, Settings Power Mode, Money Full Cashbook Dark Mode, Quests & Boss, `/@mango-ape-42`) |
| **Backend Syntax, Routes & Schedule** | `php -l` (`app/`, `config/`, `database/`, `routes/`, `tests/`), `php artisan route:list --path=api/v1`, `php artisan schedule:list` | `Passed` (`PHP_SYNTAX_OK=84`, `30` API v1 routes, `3` scheduled commands) |
| **Backend Laravel `HttpKernel` E2E** | `10`-step SQLite `:memory:` kernel run (with mocked `FirebaseTokenService` for Apple-domain guard test) | `Passed` (`ALL_BACKEND_KERNEL_E2E_PASSED`: `/health`, ECDSA P-256 DER/P1363 + replay `401`, `@gmail.com` `422` vs `@icloud.com` + Google link, E2EE `/sync/batch`, RPG items/quests/chests, borrow -> `0%` lend -> `25%` auto-repay -> `Rep+` cap -> `/u/{handle}`, nightly rollover, export/delete) |
| **Backend PHPUnit Suite** | `cd codebase/backend; php artisan test` | `Passed` (**13 passed, 209 assertions** across `Unit\ExampleTest`, `AuthAndProfileTest`, `CommunitySocialEconomyTest`, `HealthTest`, `ModulesAndSyncTest`, `RpgAndCommandsTest` — after Sanctum guard reset in `tests/TestCase.php` and deterministic ECDSA P-256 fixture in `tests/Feature/AuthAndProfileTest.php`) |

---

## 5. User Actions Needed (Pre-Launch & Deploy)

1. **Database & Queue Setup:** Run `cd codebase/backend; php artisan migrate --seed` on target MySQL database and run `php artisan queue:work` + `php artisan schedule:work` locally (or Horizon + cron in Linux production).
2. **Production Deployment (Pending User Infra):** Deploy `codebase/planape.web.app/dist/` to Firebase Hosting (`planape.web.app`) and `codebase/backend/` to the Linux Laravel/MySQL/Redis/Horizon server.
3. **Optional Git Tag:** Create `git tag v1-archive 053d90f` if an explicit V1 archive tag is desired alongside [`docs/v1-archive/`](./v1-archive/).

---

## 6. Changelog

- **2026-12-13 (Final Verification Update):** Completed Phases 0–6 implementation across Laravel 12 backend and React/Vite/Dexie frontend; resolved QA alignment and runtime bugs; fixed Sanctum guard reset in `tests/TestCase.php` and deterministic ECDSA P-256 fixture in `tests/Feature/AuthAndProfileTest.php`; verified `php artisan test` (**13 passed, 209 assertions**), FE lint/build/embedded + headless Chrome CDP E2E (`ERRORS_COUNT=0`), and backend syntax/routes/schedule + 10-step SQLite `:memory:` `HttpKernel` E2E (`ALL_BACKEND_KERNEL_E2E_PASSED`). Updated [`docs/11_DEV_PLAN.md`](./11_DEV_PLAN.md) and [`docs/12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md) with final test results and deployment checklist.
- **2026-12-13 (Initialization):** Archived V1 documentation into [`docs/v1-archive/`](./v1-archive/); initialized V2 documentation suite (`00_INDEX.md`, `01_SPECIFICATION.md`, `02_PROGRESSION_GAMIFICATION.md`, `03_TECH_E2EE_SOCIAL.md`, `11_DEV_PLAN.md`, `12_STATUS_TRACKER.md`) for the clean-slate V2 rebuild.
