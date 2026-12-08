# 🦍 PlanApe

Self-management, progressive habit & unified cashbook SaaS PWA built for Indian freelance software developers.

## Architecture

- **`codebase/backend/`** — Laravel 12 API + MySQL + Redis + Horizon (`php artisan queue:work` on Windows local dev, Horizon on Linux production)
- **`codebase/planape.web.app/`** — React 18 + Vite + TypeScript + Tailwind + Dexie IndexedDB PWA (Guest-first offline mode + Firebase Auth + FCM Web Push)
- **`docs/`** — Product & engineering design docs (`00_INDEX.md` to `12_STATUS_TRACKER.md`)
- **`assets/firebase/`** — Local Firebase `theplanape` assets (service account JSON & VAPID private key are gitignored)

## Build & Deployment Strategies

1. **Standalone FE (`https://planape.web.app`) + Standalone API Backend:**
   ```bash
   # Frontend
   cd codebase/planape.web.app
   npm install
   npm run build
   # Deploy dist/ via: firebase deploy --only hosting:planape

   # Backend (API-only mode)
   cd codebase/backend
   composer build:api          # or: ./scripts/build.sh --mode=api --prod
   ```

2. **Unified Embedded Build (React PWA served inside Laravel `public/`):**
   ```bash
   cd codebase/backend
   composer build:embedded     # or: ./scripts/build.sh --mode=embedded --prod
   # Or on Windows PowerShell: .\scripts\build.ps1 -Mode embedded -Prod
   # (Running `npm run build` inside codebase/backend also builds the embedded PWA)
   ```

## Local Development

```bash
# Terminal 1 — Backend API (port 8390)
cd codebase/backend
php artisan serve --port=8390

# Terminal 2 — Frontend Vite PWA (ports 5173/5174 auto-allowed in local CORS)
cd codebase/planape.web.app
npm run dev
```

See [`docs/03_TECH_STACK.md`](docs/03_TECH_STACK.md) and [`docs/12_STATUS_TRACKER.md`](docs/12_STATUS_TRACKER.md).
