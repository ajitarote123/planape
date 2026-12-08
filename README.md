# 🦍 PlanApe

Self-management, progressive habit & unified cashbook SaaS PWA built for Indian freelance software developers.

## Architecture

- **`codebase/backend/`** — Laravel 11 API + MySQL + Redis + Horizon (`php artisan queue:work` on Windows local dev, Horizon on Linux production)
- **`codebase/planape.web.app/`** — React 18 + Vite + TypeScript + Tailwind + Dexie IndexedDB PWA (Guest-first offline mode + Firebase Auth + FCM Web Push)
- **`docs/`** — Product & engineering design docs (`00_INDEX.md` to `12_STATUS_TRACKER.md`)
- **`assets/firebase/`** — Local Firebase `theplanape` assets (service account JSON & VAPID private key are gitignored)

## Dual Frontend Build Strategies

1. **Standalone SPA/PWA (`https://planape.web.app`):**
   ```bash
   cd codebase/planape.web.app
   npm install
   npm run build
   # Outputs to dist/ (deploy via `firebase deploy --only hosting:planape`)
   ```
2. **Embedded into Laravel `public/`:**
   ```bash
   cd codebase/planape.web.app
   npm run build:embedded
   # Writes static PWA assets + sw.js + spa.html into codebase/backend/public/
   ```

## Local Setup

See [`docs/03_TECH_STACK.md`](docs/03_TECH_STACK.md) and [`docs/12_STATUS_TRACKER.md`](docs/12_STATUS_TRACKER.md).
