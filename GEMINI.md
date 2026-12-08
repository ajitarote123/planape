# PlanApe — Project Rules

## 1. Context & Token Economy (Always Follow)
- **Session Entry Point:** Read `docs/12_STATUS_TRACKER.md` first (and `docs/11_DEV_PLAN.md` if planning work). Only read other `docs/*.md` files when working directly on that module.
- **Targeted Reading:** Use `rg` / `Select-String` to locate symbols, then read only relevant line ranges. Do not scan the whole repo.
- **Off-Limits Directories/Files (Never read or grep):**
  - `node_modules/`, `vendor/`, `dist/`, `dist-embedded/`, `dev-dist/`, `storage/`, `bootstrap/cache/`, `codebase/backend/public/assets/`
  - Lockfiles (`package-lock.json`, `composer.lock`)
  - **Secrets (NEVER read, print, or commit):** `.env`, `.env.local`, `.env.*.local`, `assets/firebase/*adminsdk*.json`, `assets/firebase/*private*`, `*.key`, `*.pem`
- **Shell:** Windows PowerShell 5.1 — use `;` (not `&&`/`||`) and PowerShell cmdlets instead of POSIX flags.

## 2. Architecture & Non-Negotiable Invariants
- **Backend (`codebase/backend/`):** Laravel 12, PHP ^8.2, Sanctum, `kreait/laravel-firebase`, `predis/predis`, Horizon (Linux prod) / `php artisan queue:work` (Windows local dev). Local port: `8390`.
- **Frontend (`codebase/planape.web.app/`):** React 18, Vite, TypeScript, Tailwind, Zustand, TanStack Query, Dexie (IndexedDB), Recharts, Framer Motion, Vite PWA + Firebase Web/FCM (`theplanape`). Local port: `5173`/`5174+`.
- **Guest-First Sync:** Data is created offline with `crypto.randomUUID()` and synced/merged via `POST /api/v1/sync/batch`. Preserve offline-first behavior.
- **Auth Guard:** Google Sign-In + Apple-domain-only Email/Password (`@icloud.com`, `@me.com`, `@mac.com`, `@privaterelay.appleid.com`) enforced on both client and backend.
- **Money Precision:** Store and calculate currency in integer paise (`amount_paise`), formatted as INR (`₹`) in UI.
- **Dual FE Build:** `npm run build` outputs standalone `dist/` (Firebase Hosting `planape.web.app`); `npm run build:embedded` outputs into `codebase/backend/public/`.

## 3. Verification Commands (Run After Code Changes)
- **Backend changes:** `cd codebase/backend; php artisan test`
- **Frontend changes:** `cd codebase/planape.web.app; npm run lint; npm run build`
- **Build / Routing / PWA / Embedded changes:** also run `npm run build:embedded` in `codebase/planape.web.app`.
- Only report checks as passing if run after the final edit with all assertions passing.

## 4. Mandatory End-of-Task Routine (Docs & Git)
After completing and verifying any task, bugfix, or feature:
1. **Update Docs:** Update `docs/12_STATUS_TRACKER.md` (Phase Progress, Current Sprint, Decisions/User Actions if changed, and Changelog). Update `docs/11_DEV_PLAN.md` checkboxes and affected `docs/0X_*.md` only if architecture or scope changed.
2. **Update Git:** Check `git status`, stage safe tracked/source/doc changes (never secrets or ignored build artifacts), and create a concise conventional commit (`feat:`, `fix:`, `docs:`, `chore:`). Push only when requested by the user or when a verified milestone is ready and safe to push.
3. **User Handoff:** Reply concisely with:
   - What changed (clickable file links)
   - Exact test/lint/build commands run and their results
   - Doc & git commit status
   - Short manual test steps for the user (and whether local dev servers need restarting)
