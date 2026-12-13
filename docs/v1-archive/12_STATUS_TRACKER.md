# 📋 PlanApe — Status Tracker

> **Living document** — update at the end of every work session.  
> Last Updated: 2026-12-08

---

## 🗓️ Current Sprint

**Phase:** V1 Complete — Ready for Firebase Hosting & Production Deployment  
**Sprint Goal:** Complete Phases 1–6 across backend & frontend, verify tests + lint + dual builds, push clean repo  
**Started:** 2026-12-08

---

## 📊 Phase Progress

| Phase | Name | Status | % Done | Notes |
|-------|------|--------|--------|-------|
| 0 | Project Setup & Auth Scaffold | ✅ Done | 100% | Scaffolded, tested, dual-built, pushed |
| 1 | Tasks & UUID Offline Sync | ✅ Done | 100% | Subtasks, drag-reorder, MITs, smart pills & `/sync/batch` |
| 2 | Planner & FCM Web Push | ✅ Done | 100% | 7-day Planner, recurring rollover & queued FCM alerts |
| 3 | Habit Tracker | ✅ Done | 100% | Habits, daily streaks, 84-day heatmap & UUID sync |
| 4 | Finance Cashbook & Reports | ✅ Done | 100% | Unified cashbook, budgets + 80% alerts, CSV & Recharts dashboard |
| 5 | Gamification & Skin Store | ✅ Done | 100% | 4 UI skins, flashy labels, freezes, badges & shareable card |
| 6 | Hardening, CI & Deploy Prep | ✅ Done | 95% | ErrorBoundary, PWA install prompt, ESLint, CI ready; live hosting deploy pending user server |
| 7+ | V2 Expansion Backlog | ⬜ Backlog | 0% | Deferred until post-launch traction |

**Legend:** ⬜ Not Started | 🟡 In Progress | ✅ Done | ❌ Blocked | ⏸️ Paused

---

## 📌 Finalized Decisions Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-12-08 | Public multi-user SaaS from Day 1, free launch first | Legal/onboarding/scale built in; defer Razorpay paywall until post-traction |
| 2026-12-08 | Guest-first local PWA + UUID cloud sync | Zero Day-1 signup wall; `crypto.randomUUID()` merges guest data cleanly into Laravel |
| 2026-12-08 | Google Auth + strictly Apple-domain Email/Password | `@icloud.com`, `@me.com`, `@mac.com`, `@privaterelay.appleid.com` only; enforced on client + backend |
| 2026-12-08 | Split `codebase/backend` + `codebase/planape.web.app` with dual FE build | FE deploys independently (`planape.web.app`) OR embedded in `backend/public/` |
| 2026-12-08 | Laravel 12 + Windows PHP dev (`queue:work` + `predis`) + Linux Horizon prod | PHP 8.2 XAMPP lacks `ext-pcntl`; Laravel 12 passes Composer security audit cleanly |
| 2026-12-08 | Razor-sharp 5-Pillar V1 scope | Tasks (`/`), Planner, Habits, Finance Cashbook + Charts, Dashboard & Rewards; defer ERP/RPG/AI to V2 |
| 2026-12-08 | Unified Finance Cashbook (`amount_paise` + payment tag) | 3-tap speed without multi-wallet transfer math; Privacy Blur toggle for cafes |
| 2026-12-08 | Smart inline unlock pills + Feature Lab toggle | High-confidence patterns only (no `#404` false triggers) + manual bypass anytime |
| 2026-12-08 | Clean & minimal V1 gamification (personal + daily earn caps) | Streaks + freezes, coins/gems, flashy labels, 4 UI skins; no public leaderboard or RPG HP guilt |
| 2026-12-08 | Hybrid FCM Push (`theplanape` VAPID) + in-app guest alerts | In-app offline alerts for guests; prompt sign-in for scheduled background FCM push |

---

## ⚠️ User Actions Needed Before Going Live

| # | Action | Where | Status |
|---|--------|-------|--------|
| 1 | Verify `planape` hosting site link (`theplanape` project vs separate project) | Firebase Console → Hosting | ⏳ User Check |
| 2 | Confirm `planape.web.app` & `planape.firebaseapp.com` in Authorized Domains | Firebase Console (`theplanape`) → Auth → Settings | ⏳ User Check |
| 3 | Confirm Google & Email/Password sign-in providers are enabled | Firebase Console (`theplanape`) → Auth → Sign-in method | ⏳ User Check |
| 4 | Deploy FE (`firebase deploy --only hosting:planape`) & provision prod MySQL/Redis/Horizon server | Firebase CLI + Linux Server | ⏳ Ready when infra provisioned |

---

## 📝 Changelog

```
2026-11-28 — Initial 13 planning docs created.
2026-12-08 — Completed /grill-me design review & Phase 0 scaffold.
2026-12-08 — Implemented full V1 Phases 1–6 across Laravel 12 backend and React+Vite PWA:
             Tasks/Subtasks/MIT/Drag-reorder, Planner/FCM Push/Recurring rollover,
             Habits/84-day Heatmap, Unified INR Cashbook/Budgets/CSV/Recharts Dashboard,
             Rewards/Skins/Labels/Freezes/Badges/Share Card, and PWA install prompt + CI.
2026-12-08 — Hardened bootstrap & pre-prod readiness: dynamic local CORS patterns (:5173/:5174+),
             Laravel build/deploy scripts (scripts/build.ps1, build.sh, composer build:api / build:embedded),
             base_path() Firebase credentials resolution, DB health check, trusted proxies, JSON API exceptions,
             401 auto-refresh interceptor, Apple-email verification check, fcm_tokens token_hash, and GDPR delete UI.
2026-12-08 — Added root GEMINI.md project rules (token hygiene, architecture invariants, verification commands, doc/git cadence).
```
