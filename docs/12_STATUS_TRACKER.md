# 📋 PlanApe — Status Tracker

> **Living document** — update at the end of every work session.  
> Last Updated: 2026-12-08

---

## 🗓️ Current Sprint

**Phase:** 0 — Repo Setup, Planning Lock & Dual-Build Auth Scaffold  
**Sprint Goal:** Finalize docs, clean Git push to `ajitarote123/planape.git`, scaffold Laravel 12 + React Vite PWA wired to Firebase `theplanape` (`planape.web.app`)  
**Started:** 2026-12-08

---

## 📊 Phase Progress

| Phase | Name | Status | % Done | Notes |
|-------|------|--------|--------|-------|
| 0 | Project Setup & Auth Scaffold | ✅ Done | 100% | Scaffolded, tested, dual-built, and pushed cleanly |
| 1 | Tasks & UUID Offline Sync | ✅ Done | 100% | Backend + Frontend subtasks, drag-reorder, MIT & UUID `/sync/batch` |
| 2 | Planner & FCM Web Push | 🟡 In Progress | 50% | Backend commands, FCM jobs & tests done; FE PlannerPage next |
| 3 | Habit Tracker | 🟡 In Progress | 50% | Backend habits, streaks, logs & sync done; FE HabitsPage next |
| 4 | Finance Cashbook & Reports | 🟡 In Progress | 50% | Backend paise cashbook, budgets, 80% alerts & CSV done; FE next |
| 5 | Gamification & Skin Store | 🟡 In Progress | 50% | Backend store, badges & freeze purchases done; FE RewardsPage next |
| 6 | Launch Hardening & Deploy | ⬜ Not Started | 0% | |
| 7+ | V2 Expansion Backlog | ⬜ Backlog | 0% | Deferred until post-launch traction |

**Legend:** ⬜ Not Started | 🟡 In Progress | ✅ Done | ❌ Blocked | ⏸️ Paused

---

## 🔧 Phase 0 Checklist

### Git & Hygiene
| Task | Status | Notes |
|------|--------|-------|
| Root `.gitignore` (protect Firebase Admin JSON, VAPID private key, `.env`) | ✅ | |
| Fresh git repo + force clean push to `https://github.com/ajitarote123/planape.git` | ✅ | Clean orphan initial commit |

### Backend (`codebase/backend`)
| Task | Status | Notes |
|------|--------|-------|
| Laravel 12 scaffold + Sanctum + `kreait/laravel-firebase` + `predis/predis` + Horizon | ✅ | Windows uses `queue:work`; Linux prod uses Horizon |
| Base migrations (`users`, `user_settings`, `modules`, `user_modules`, `streaks`, `fcm_tokens`) | ✅ | |
| `ModuleSeeder` seeded (V1 pillars) | ✅ | |
| `HealthController` + `FirebaseAuthController` (Google + strict Apple-domain guard) | ✅ | |
| `ProfileController` (get/update, JSON export, account delete) | ✅ | |
| Embedded SPA fallback in `routes/web.php` + CORS config | ✅ | |
| Feature tests (`HealthTest`, `FirebaseAuthTest`) | ✅ | 7 tests, 21 assertions passing |

### Frontend (`codebase/planape.web.app`)
| Task | Status | Notes |
|------|--------|-------|
| React 18 + Vite + TS + Tailwind + Zustand + TanStack Query + Dexie + Recharts + Framer Motion | ✅ | |
| Dual Vite build (`dist/` standalone + `../backend/public/spa.html` embedded) | ✅ | Both verified |
| `firebase.json` + `.firebaserc` targeting hosting site `planape` on project `theplanape` | ✅ | |
| Firebase SDK (`theplanape`) + strict Apple-email validator + Guest-first Dexie DB | ✅ | |
| `/` Task-first Guest Checklist starter + `/login` + `/privacy` + `/terms` + Feature Lab + 4 Skin CSS tokens | ✅ | |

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

## ⚠️ User Actions Needed on Firebase Console

| # | Action | Where | Status |
|---|--------|-------|--------|
| 1 | Verify `planape` hosting site link (`theplanape` project vs separate project) | Firebase Console → Hosting | ⏳ User Check |
| 2 | Confirm `planape.web.app` & `planape.firebaseapp.com` in Authorized Domains | Firebase Console (`theplanape`) → Auth → Settings | ⏳ User Check |
| 3 | Confirm Google & Email/Password sign-in providers are enabled | Firebase Console (`theplanape`) → Auth → Sign-in method | ⏳ User Check |

---

## 📝 Changelog

```
2026-11-28 — Initial 13 planning docs created.
2026-12-08 — Completed /grill-me design review; finalized V1 5-pillar cut, dual-build architecture,
             guest-first UUID sync, strict Apple-email rule, and Firebase "theplanape" / "planape.web.app" wiring.
             Scaffolded Phase 0 backend (Laravel 12) + frontend (React+Vite PWA), verified tests & dual builds.
```
