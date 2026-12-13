# 🦍 PlanApe V2 — Documentation Index

> **Core Promise:** *"Start in 5 seconds with one simple list. Unlock superpowers, battle bosses, and lift each other up as you grow."*  
> **Target Audience:** Universal everyday Indian users (students, salaried workers, professionals, families, freelancers).

Welcome to the PlanApe V2 documentation. All V1 specifications and trackers have been archived in [`docs/v1-archive/`](./v1-archive/) for historical reference only.

---

## V2 Documentation Map

| Document | Purpose & Scope |
|---|---|
| [`docs/00_INDEX.md`](./00_INDEX.md) | Sitemap of V2 documentation, workspace rules, and quick navigation. |
| [`docs/01_SPECIFICATION.md`](./01_SPECIFICATION.md) | Product vision, universal Indian defaults (`₹` INR, UPI/Cash/Card/Bank), Guest-First + Anonymous `.planape` + Google/Apple Auth modes, Playful Tactile Minimalism aesthetic, Sensory Celebration stack, and 4-pillar navigation. |
| [`docs/02_PROGRESSION_GAMIFICATION.md`](./02_PROGRESSION_GAMIFICATION.md) | 7-stage progressive unlock ladder (`Stage 0`–`Stage 6`), smart-intent shortcuts, Settings Power Mode (`normal` / `expedited` / `direct`), Zero-Shop earned cosmetics, Coin survival fuel, forgiving Habitica-style RPG (HP/Energy/Exhausted, Daily 3 Quests, Mystery Chests, Weekly Solo & Co-Op Bosses), and Social Economy (`Borrow/Lend/Donate`, `Rep+`, `/@handle`, Following feed). |
| [`docs/03_TECH_E2EE_SOCIAL.md`](./03_TECH_E2EE_SOCIAL.md) | Technical architecture (Laravel 12 + React 18/Vite/TS/Dexie + Firebase), dual build (`dist/` & `backend/public/spa.html`), Hybrid Zero-Knowledge E2EE boundary, portable `.planape` identity/backup file, anonymous ECDSA challenge-verify auth, server-authoritative anti-abuse guards, and hybrid FCM notifications. |
| [`docs/11_DEV_PLAN.md`](./11_DEV_PLAN.md) | Phased V2 rebuild checklist covering Phases 0 through 7 from clean-slate reset to launch verification. |
| [`docs/12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md) | Live sprint and phase progress tracker, open decisions, verification logs, and V2 changelog. |

---

## Project Rules & Entry Point

- Always start sessions by reading [`docs/12_STATUS_TRACKER.md`](./12_STATUS_TRACKER.md) (and [`docs/11_DEV_PLAN.md`](./11_DEV_PLAN.md) when planning work), per [`GEMINI.md`](../GEMINI.md).
- Keep code and documentation aligned with non-negotiable invariants:
  - **Offline-first guest sync** (`crypto.randomUUID()` -> `POST /api/v1/sync/batch`)
  - **Strict Auth Guard** (Google Sign-In + Apple-domain Email/Password + Anonymous ECDSA `.planape` backup)
  - **Integer Paise Precision** (`amount_paise`, formatted as `₹` INR by default)
  - **Dual Frontend Build** (`npm run build` -> `dist/`, `npm run build:embedded` -> `codebase/backend/public/`)
