# ⚙️ PlanApe — Tech Stack Decisions

---

## 1. Overview

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Backend API | **Laravel 12** (`codebase/backend`, PHP 8.2+) | Mature Eloquent ORM, Sanctum, Horizon, clean validation, rapid API delivery |
| Frontend PWA | **React 18 + Vite + TypeScript** (`codebase/planape.web.app`) | Fast HMR, strict typing, dual build support (standalone & embedded) |
| Styling | **TailwindCSS + shadcn/ui** + CSS custom properties | Themeable skin tokens, accessible components, crisp developer aesthetic |
| State & Data | **Zustand + TanStack Query v5** | Lightweight global UI state + smart caching |
| Offline DB | **IndexedDB via Dexie.js** | Guest-first local storage, UUID records, instant offline writes |
| Sync Layer | **Client-UUID Action Sync Engine** | Merges guest & offline mutations cleanly into Laravel with daily caps |
| PWA | **vite-plugin-pwa (Workbox)** | App shell precaching, runtime caching, offline fallback, custom install prompt |
| Auth & Push | **Firebase (`theplanape`)** — Auth + FCM Web Push | Google OAuth, strict Apple-domain Email/Pass, VAPID push notifications |
| Database | **MySQL 8** | ACID-safe relational storage for multi-user tasks & financial records |
| Queues & Cache | **Redis + Laravel Horizon** | Production job orchestration, scheduled reminders, rate limiting |
| Charts | **Recharts** | Responsive, themeable pie/donut/bar/trend charts |
| Motion | **Framer Motion** | Lightweight micro-animations (no external Lottie packs in V1) |
| Hosting (FE) | **Firebase Hosting** (`https://planape.web.app`) OR **Embedded in Laravel `public/`** | Dual build strategy supports both deployments seamlessly |
| Hosting (BE) | **Linux VPS / PaaS** (Laravel + MySQL + Redis + Horizon + Cron) | Full background job & FCM reminder scheduler support |

---

## 2. Local Windows Dev vs. Production Parity Note

> Verified local environment: `PHP 8.2.12` (XAMPP), `Composer 2.9.7`, `Node v22.22.2`, `npm 10.9.7`, `Git 2.53.0`.

- **Laravel Horizon** requires POSIX extensions (`ext-pcntl`, `ext-posix`) that do not exist natively on Windows PHP.
- **Strategy:**
  - Install `predis/predis` (pure PHP Redis client) + configure `laravel/horizon` for Linux staging/production (`--ignore-platform-req=ext-pcntl --ignore-platform-req=ext-posix` during Composer installs on Windows if needed, or run Horizon in Docker/WSL2).
  - On Windows local development, run `php artisan queue:work` using `QUEUE_CONNECTION=database` (or Redis via `predis`) and `php artisan schedule:work`.
  - In Linux production, run Supervisor + `php artisan horizon` + system cron `* * * * * php artisan schedule:run`.

---

## 3. Dual Frontend Build Strategy (`codebase/planape.web.app`)

The frontend supports two independent build/deployment targets with zero code changes:

| Mode | Command | Output | API Base URL | Hosting |
|------|---------|--------|--------------|---------|
| **Standalone (Default)** | `npm run build` | `codebase/planape.web.app/dist/` | `VITE_API_BASE_URL` (e.g. `https://api.planape.in/api/v1`) | Firebase Hosting (`site: planape` -> `planape.web.app`) or CDN |
| **Embedded in Laravel** | `npm run build:embedded` | Static assets + `sw.js` + `manifest.webmanifest` -> `codebase/backend/public/`; SPA entry -> `codebase/backend/public/spa.html` | Empty / same-origin `/api/v1` | Served directly by Laravel (`routes/web.php` fallback serves `public/spa.html`) |

**Key Embedded Safety Rules:**
- `emptyOutDir: false` so `backend/public/index.php`, `.htaccess`, `robots.txt`, and `storage/` are NEVER deleted.
- Built HTML is written as `spa.html` (not `index.html`) so Apache/Nginx always routes through Laravel's `index.php` for `/api/*`, `/horizon*`, and SPA fallback!

---

## 4. Firebase Project Configuration (`theplanape` + `planape.web.app`)

Real Firebase assets live locally in `assets/firebase/` (gitignored secrets!):
- **Project ID:** `theplanape`
- **Hosting Site ID:** `planape` (`https://planape.web.app` / `https://planape.firebaseapp.com`)
- **Web Config:** `assets/firebase/firebase.js` (`authDomain: theplanape.firebaseapp.com`, `measurementId: G-3QT5X222R2`)
- **Admin SDK JSON:** `assets/firebase/theplanape-firebase-adminsdk-jlwoz-12fd5a1392.json` *(NEVER commit to git; referenced by Laravel `.env` `FIREBASE_CREDENTIALS`)*
- **Web Push VAPID Keys:** `assets/firebase/fb-push-notif-public-key.txt` (frontend `VITE_FIREBASE_VAPID_KEY`) & `assets/firebase/fb-push-notif-private-key.txt` *(NEVER commit to git; server `.env` only)*

> **Console Action Needed:** Ensure `planape.web.app` and `planape.firebaseapp.com` are listed under **Firebase Console -> Project `theplanape` -> Authentication -> Settings -> Authorized domains**, and confirm the `planape` Hosting site is attached to `theplanape` (or update `.firebaserc` if `planape` is hosted on a separate project).

---

## 5. Core V1 Database Schema (High-Level)

```sql
-- Identity & Modules
users                   -- id (bigint), uuid, firebase_uid, email, auth_source, name, avatar, level, coins, gems, xp, timezone, created_at
user_settings           -- user_id, active_skin, color_mode (light/dark/system), privacy_blur, notifications_enabled, currency
modules                 -- id, slug (checklist, scheduler, habits, finance, dashboard, skin_store), name
user_modules            -- user_id, module_id, unlocked_via (auto/manual), unlocked_at
fcm_tokens              -- id, user_id, token, device_label, last_seen_at

-- V1 Pillar 1 & 2: Tasks & Planner
tasks                   -- uuid (PK/unique), user_id, title, notes, priority (p1/p2/p3), status (todo/done), is_mit, mit_date, due_at, reminder_at, reminder_sent_at, is_recurring, recurrence_rule, flair_label, sort_order, completed_at, updated_at, deleted_at
task_subtasks           -- uuid, task_uuid, title, is_done, sort_order, updated_at
task_tags               -- task_uuid, tag

-- V1 Pillar 3: Habits
habits                  -- uuid, user_id, name, category, target_frequency, current_streak, longest_streak, archived_at, updated_at
habit_logs              -- uuid, habit_uuid, user_id, log_date, completed_at, unique(habit_uuid, log_date)

-- V1 Pillar 4: Finance & Reports (Unified Cashbook)
transactions            -- uuid, user_id, type (income/expense), amount_paise (bigint), category, payment_method (upi/bank/card/cash/null), note, is_recurring, recurrence_rule, transacted_at, updated_at, deleted_at
budgets                 -- uuid, user_id, category, amount_paise, month_year (YYYY-MM), alert_80_sent_at, updated_at

-- V1 Pillar 5: Gamification & Sync
streaks                 -- user_id, current_streak, longest_streak, last_active_date, freezes_available, freezes_used_total
badges                  -- id, slug, name, description, icon
user_badges             -- user_id, badge_id, earned_at
gamification_events     -- uuid, user_id, event_type, entity_uuid, coins_awarded, gems_awarded, xp_awarded, occurred_at
purchased_items         -- user_id, item_type (skin/label/freeze), item_slug, purchased_at
sync_logs               -- id, user_id, client_batch_id, processed_count, synced_at
```

*Note: Storing monetary amounts as `BIGINT` paise (`amount_paise = ₹100 * 100`) eliminates floating-point rounding bugs.*

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
