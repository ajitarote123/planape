# 🚀 PlanApe — Development Plan

> Realistic, phase-by-phase build roadmap aligned with our 5-Pillar V1 SaaS cut and V2+ expansion backlog.

---

## Phase 0 — Repository, Architecture & Auth Wiring ✅

- [x] Finalize design & architecture docs (`docs/00–12`)
- [x] Configure root `.gitignore` (protect Firebase Admin JSON, VAPID private key, `.env` files)
- [x] Scaffold `codebase/backend` (Laravel 12, Sanctum, `kreait/laravel-firebase`, `predis/predis`, Horizon)
- [x] Implement base migrations (`users`, `user_settings`, `modules`, `user_modules`, `streaks`, `fcm_tokens`), `ModuleSeeder`
- [x] Implement `/api/v1/health`, `/api/v1/auth/firebase` (Google + strict Apple-domain Email/Pass guard), `/api/v1/user` (profile, JSON export, account delete)
- [x] Scaffold `codebase/planape.web.app` (Vite + React + TS + Tailwind + Zustand + TanStack Query + Dexie + PWA + Recharts + Framer Motion)
- [x] Configure dual Vite build (`npm run build` -> `dist/`, `npm run build:embedded` -> `../backend/public/spa.html`)
- [x] Implement Guest-first `/` Checklist starter + LoginPage + `/privacy` & `/terms` + Feature Lab drawer + Theme/Skin tokens

---

## Phase 1 — Core Tasks & Offline Sync Engine ✅

- [x] Backend migrations & CRUD: `tasks`, `task_subtasks`, `gamification_events`, `sync_logs`
- [x] `POST /api/v1/sync/batch` (UUID upsert, guest-to-account merge, tombstone deletes, daily 250 coin cap)
- [x] `StreakService` (2 AM late-night grace window, automatic streak freeze)
- [x] Frontend Checklist: Framer Motion drag-and-drop reorder, 1-level subtasks, P1/P2/P3 priorities, tags, 3 Daily MIT focus tasks
- [x] Inline Smart Trigger Pill detector (time/date, recurring, high-confidence currency `₹`/`rs`/`paid`)

---

## Phase 2 — Planner & Hybrid FCM Push ✅

- [x] Backend: `DispatchDueReminders`, `SendStreakRiskAlerts`, & `ProcessRecurringEntries` Artisan commands + `SendFcmNotificationJob` via Redis/Horizon
- [x] `POST /api/v1/user/fcm-token` device registration
- [x] Frontend: Planner tab (`/planner`) with 7-day week strip, overdue & backlog moves, recurrence pickers, FCM token registration

---

## Phase 3 — Habits Tracker ✅

- [x] Backend: `habits`, `habit_logs` CRUD + streak calculation + `/sync/batch` integration
- [x] Frontend: Habits tab (`/habits`), one-tap daily check-ins, 12-week (84-day) GitHub-style consistency heatmap

---

## Phase 4 — Finance Cashbook, Budgets & Reports ✅

- [x] Backend: `transactions` (`amount_paise`, `payment_method`), `budgets` (80% threshold FCM alert), `ReportService` (monthly P&L, category sums, 6-month series), CSV export
- [x] Frontend: 3-tap Quick Add Transaction, Indian freelancer categories, recurring toggle, Budget progress bars, Privacy Blur toggle, UTF-8 CSV export
- [x] Dashboard (`/dashboard`): Income vs Expense grouped bar, Expense Category donut, Savings trend line, KPI completion summary

---

## Phase 5 — Full V1 Gamification & Skin Store ✅

- [x] Backend: `badges`, `user_badges`, `purchased_items`, `BadgeEvaluatorService`, server-authoritative `RewardsController`
- [x] Frontend: `/rewards` page with Skin Store (4 V1 skins), Flashy Task Label shop (`SHIP IT`, `BILLABLE`, `URGENT`, `DEEP WORK`), Streak Freeze shop (`5 💎`), Badges grid, Shareable progress card

---

## Phase 6 — V1 Launch Hardening & CI ✅ (Code Complete; Live Deploy Pending User Infra)

- [x] React `ErrorBoundary`, online/offline indicator pill, lazy-loaded route code-splitting
- [x] Custom PWA install prompt (3rd-session trigger, 7-day snooze)
- [x] ESLint clean configuration (`npm run lint`) + GitHub Actions CI (`.github/workflows/ci.yml`)
- [ ] Live production deploy: `firebase deploy --only hosting:planape` + Linux VPS Laravel/MySQL/Redis/Horizon setup

---

## Phase 7+ — V2 Expansion Backlog (Post-Traction)

- [ ] Daily 3 Quests + Mystery Loot Crate + Zero-Spend Day bonus + Web Audio chimes
- [ ] DomPDF GST Invoices + Client CRM + TDS/GST Registers + Multi-Currency + Multi-Wallet
- [ ] Pomodoro Focus Timer + Weekly Review Wizard + Mood & Learning Trackers
- [ ] Gemini AI Auto-Categorisation & Smart Insights + Friend Leaderboards + Razorpay Monetization

---

> **Document Status:** ✅ V1 Engineering Complete  
> **Last Updated:** 2026-12-08
