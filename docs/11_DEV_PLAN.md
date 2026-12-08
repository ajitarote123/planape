# 🚀 PlanApe — Development Plan

> Realistic, phase-by-phase build roadmap aligned with our 5-Pillar V1 SaaS cut and V2+ expansion backlog.

---

## Phase 0 — Repository, Architecture & Auth Wiring (Current)

**Goal:** Fresh Git repo cleanly pushed (zero secrets committed), Laravel 12 + React Vite PWA dual-build running, Firebase `theplanape` Auth + strict Apple-email guard verified, Guest-first local Checklist shell live at `/`.

- [x] Finalize design & architecture docs (`docs/00–12`)
- [x] Configure root `.gitignore` (protect Firebase Admin JSON, VAPID private key, `.env` files)
- [x] Scaffold `codebase/backend` (Laravel 12, Sanctum, `kreait/laravel-firebase`, `predis/predis`, Horizon)
- [x] Implement base migrations (`users`, `user_settings`, `modules`, `user_modules`, `streaks`, `fcm_tokens`), `ModuleSeeder`
- [x] Implement `/api/v1/health`, `/api/v1/auth/firebase` (Google + strict Apple-domain Email/Pass guard), `/api/v1/user` (profile, JSON export, account delete)
- [x] Scaffold `codebase/planape.web.app` (Vite + React + TS + Tailwind + Zustand + TanStack Query + Dexie + PWA + Recharts + Framer Motion)
- [x] Configure dual Vite build (`npm run build` -> `dist/` for Firebase Hosting `planape`, `npm run build:embedded` -> `../backend/public/spa.html`)
- [x] Implement Guest-first `/` Checklist starter + LoginPage + `/privacy` & `/terms` + Feature Lab drawer + Theme/Skin tokens
- [ ] Verify PHPUnit tests + TypeScript + both frontend builds + push initial clean commit to `origin/main`

---

## Phase 1 — Core Tasks & Offline Sync Engine

**Goal:** Complete offline-first Task Checklist + UUID Sync Engine + basic Streak & Coins.

- [ ] Backend migrations & CRUD: `tasks`, `task_subtasks`, `task_tags`, `gamification_events`
- [ ] `POST /api/v1/sync/batch` (UUID upsert, guest-to-account merge, tombstone deletes, daily coin caps)
- [ ] `StreakService` (2 AM late-night grace window, streak freeze auto-apply)
- [ ] Frontend Checklist: drag-and-drop reorder, 1-level subtasks, P1/P2/P3 priorities, tags, 3 Daily MIT focus tasks
- [ ] Inline Smart Trigger Pill detector (time/date, recurring, high-confidence currency `₹`/`rs`/`paid`)

---

## Phase 2 — Planner & Hybrid FCM Push

**Goal:** Calendar Day/Week views, due times, recurring tasks, FCM push notifications.

- [ ] Backend: `DispatchDueReminders` & `SendStreakRiskAlerts` Artisan commands + `SendFcmNotificationJob` via Redis/Horizon
- [ ] `POST /api/v1/user/fcm-token` device registration
- [ ] Frontend: Planner tab (`/planner`) with Day/Week views, due time & recurrence pickers
- [ ] FCM Web Push service worker (`firebase-messaging-sw.js`) + polite permission dialog

---

## Phase 3 — Habits Tracker

**Goal:** Daily habit check-ins, per-habit streaks, GitHub-style heatmap.

- [ ] Backend: `habits`, `habit_logs` CRUD + streak calculation + sync integration
- [ ] Frontend: Habits tab (`/habits`), one-tap check-in cards, 30-day & multi-week heatmap

---

## Phase 4 — Finance Cashbook, Budgets & Reports

**Goal:** 3-tap unified cashbook, category budgets, Recharts analytics, CSV export, Privacy Blur.

- [ ] Backend: `transactions` (`amount_paise`, `payment_method`), `budgets` (80% threshold alerts), `ReportService` (monthly P&L, category sums, 6-month series), CSV export
- [ ] Frontend: 3-tap Quick Add Transaction, Indian freelancer categories, recurring toggle, Budget bars, Privacy Blur toggle
- [ ] Dashboard (`/dashboard`): Income vs Expense grouped bar, Expense Category donut, Savings trend line, Task completion ring, Habit heatmap mini

---

## Phase 5 — Full V1 Gamification & Skin Store

**Goal:** Gems, Badges, Flashy Task Labels, 4 UI Skins, Shareable Progress Card.

- [ ] Backend: `badges`, `user_badges`, `purchased_items` + store purchase validation
- [ ] Frontend: `/rewards` page with Skin Store (4 V1 skins), Flashy Task Label shop (`SHIP IT`, `BILLABLE`, `URGENT`, `DEEP WORK`), Streak Freeze shop, Shareable PNG/Web-Share progress card

---

## Phase 6 — V1 Launch Hardening & Production Deploy

**Goal:** Lighthouse ≥ 90 PWA score, security & rate-limit audit, staging + prod deployment.

- [ ] Accessibility & mobile 44×44px audit + offline/error boundaries
- [ ] Custom PWA install prompt (3rd session trigger)
- [ ] GitHub Actions CI (Laravel tests + Vite standalone & embedded build checks)
- [ ] Production deploy: `planape.web.app` (Firebase Hosting) + Laravel/MySQL/Redis/Horizon backend

---

## Phase 7+ — V2 Expansion Backlog (Post-Traction)

- [ ] Daily 3 Quests + Mystery Loot Crate + Zero-Spend Day bonus + Web Audio chimes
- [ ] DomPDF GST Invoices + Client CRM + TDS/GST Registers + Multi-Currency + Multi-Wallet
- [ ] Pomodoro Focus Timer + Weekly Review Wizard + Mood & Learning Trackers
- [ ] Gemini AI Auto-Categorisation & Smart Insights + Friend Leaderboards + Razorpay Monetization

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
