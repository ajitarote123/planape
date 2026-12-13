# 🏗️ PlanApe — Workspace, App Structure & Assets Organisation

> Exact folder and file layout for the PlanApe repository.

---

## 1. Root Repository Layout

```
PlanApe/
├── .gitignore                   ← Protects Firebase secrets, .env files, vendor/, node_modules/
├── README.md                    ← Quickstart, dual-build instructions, architecture summary
│
├── assets/                      ← Raw local credentials & design source assets
│   └── firebase/                ← (Secrets gitignored; never commit service account or private keys!)
│       ├── firebase.js
│       ├── fb-push-notif-public-key.txt
│       ├── fb-push-notif-private-key.txt         (GITIGNORED)
│       └── theplanape-firebase-adminsdk-*.json   (GITIGNORED)
│
├── docs/                        ← Product, architecture & status documentation (00–12)
│
├── codebase/
│   ├── backend/                 ← Laravel 12 API + MySQL + Redis + Horizon
│   └── planape.web.app/         ← React 18 + Vite + TypeScript PWA (standalone + embedded builds)
│
└── .github/
    └── workflows/               ← CI checks (PHPUnit/Laravel + TypeScript/Vite dual builds)
```

---

## 2. Backend Structure (`codebase/backend/`)

```
codebase/backend/
├── app/
│   ├── Console/Commands/
│   │   ├── DispatchDueReminders.php      ← Checks reminder_at & queues FCM push jobs
│   │   ├── SendStreakRiskAlerts.php      ← 9 PM local timezone streak warning
│   │   └── ProcessRecurringEntries.php   ← Daily recurring tasks & transactions
│   ├── Http/
│   │   ├── Controllers/Api/V1/
│   │   │   ├── HealthController.php
│   │   │   ├── Auth/
│   │   │   │   ├── FirebaseAuthController.php  ← Verifies token + enforces Apple-email rule
│   │   │   │   └── ProfileController.php       ← Profile, FCM token, JSON export, account delete
│   │   │   ├── Tasks/
│   │   │   │   ├── TaskController.php
│   │   │   │   └── SubtaskController.php
│   │   │   ├── Habits/
│   │   │   │   ├── HabitController.php
│   │   │   │   └── HabitLogController.php
│   │   │   ├── Finance/
│   │   │   │   ├── TransactionController.php
│   │   │   │   ├── BudgetController.php
│   │   │   │   └── ReportController.php
│   │   │   ├── Gamification/
│   │   │   │   ├── RewardsController.php       ← Skins, labels, freezes & badges store
│   │   │   │   └── ModuleController.php        ← Unlock/Feature Lab status
│   │   │   └── Sync/
│   │   │       └── SyncController.php          ← UUID batch sync + guest merge
│   │   └── Middleware/
│   │       └── EnsureModuleUnlocked.php
│   ├── Models/
│   │   ├── User.php, UserSetting.php, Module.php, Streak.php, FcmToken.php
│   │   ├── Task.php, TaskSubtask.php
│   │   ├── Habit.php, HabitLog.php
│   │   ├── Transaction.php, Budget.php
│   │   └── Badge.php, GamificationEvent.php, PurchasedItem.php, SyncLog.php
│   ├── Services/
│   │   ├── FirebaseTokenService.php
│   │   ├── AppleEmailGuardService.php
│   │   ├── SyncService.php
│   │   ├── StreakService.php             ← 2 AM grace window & auto streak freezes
│   │   ├── BadgeEvaluatorService.php     ← Automatic V1 badge award checks
│   │   ├── GamificationService.php       ← Server-authoritative caps + XP/levels
│   │   ├── ReportService.php             ← Monthly P&L, category donuts, 6-mo trend
│   │   └── NotificationService.php       ← FCM dispatch via kreait/laravel-firebase
│   └── Jobs/
│       └── SendFcmNotificationJob.php
├── config/
│   ├── planape.php              ← Apple email domains, coin/gem caps, skin catalog, module slugs
│   ├── firebase.php
│   └── horizon.php
├── database/
│   ├── migrations/
│   └── seeders/
│       ├── ModuleSeeder.php
│       └── BadgeSeeder.php
├── public/                      ← Laravel public webroot (+ embedded FE build target `spa.html` & `assets/`)
├── routes/
│   ├── api.php                  ← /api/v1/*
│   ├── web.php                  ← Serves public/spa.html fallback when embedded FE is present
│   └── console.php              ← Scheduler hooks
├── scripts/
│   ├── build.ps1                ← Windows Laravel build/deploy script (-Mode api|embedded)
│   ├── build.sh                 ← Linux Laravel build/deploy script (--mode=api|embedded)
│   └── clean-embedded.mjs       ← Cleans embedded FE artifacts for API-only builds
└── tests/
    └── Feature/
```

---

## 3. Frontend PWA Structure (`codebase/planape.web.app/`)

```
codebase/planape.web.app/
├── .firebaserc                  ← Firebase project: theplanape
├── firebase.json                ← Hosting site: planape, public: dist, SPA rewrites
├── vite.config.ts               ← Dual mode (`standalone` -> dist/, `embedded` -> ../backend/public)
├── tailwind.config.ts
├── tsconfig.json
├── package.json                 ← `build` & `build:embedded` scripts
├── index.html
│
├── public/
│   ├── icons/                   ← PWA icons (192x192, 512x512)
│   │   ├── icon-192.png
│   │   └── icon-512.png
│   ├── firebase-messaging-sw.js ← Background FCM push handler
│   └── favicon.svg
│
├── scripts/
│   └── copy-embedded.mjs        ← Copies embedded Vite PWA build into backend/public/
│
└── src/
    ├── main.tsx
    ├── App.tsx                  ← Lazy routes, ErrorBoundary, ThemeProvider, AutoSync
    ├── vite-env.d.ts
    ├── assets/
    │   └── images/
    │       └── planape-logo.svg ← Minimalist geometric Ape SVG icon
    ├── components/
    │   ├── common/
    │   │   └── ErrorBoundary.tsx
    │   ├── layout/
    │   │   ├── AppShell.tsx
    │   │   └── FeatureLabDrawer.tsx
    │   └── finance/
    │       └── PrivacyAmount.tsx
    ├── pages/
    │   ├── TasksPage.tsx        ← Always `/`
    │   ├── PlannerPage.tsx
    │   ├── HabitsPage.tsx
    │   ├── FinancePage.tsx
    │   ├── DashboardPage.tsx
    │   ├── RewardsPage.tsx
    │   ├── LoginPage.tsx
    │   ├── SettingsPage.tsx     ← Feature Lab, Export, Manual Sync, Theme Skins
    │   ├── PrivacyPage.tsx      ← Public SaaS legal route
    │   └── TermsPage.tsx        ← Public SaaS legal route
    ├── hooks/
    │   ├── useSync.ts
    │   ├── useSmartTrigger.ts   ← High-confidence parser for inline unlock pills
    │   └── usePwaInstall.ts
    ├── store/
    │   ├── authStore.ts
    │   ├── moduleStore.ts
    │   ├── themeStore.ts
    │   └── gamificationStore.ts
    ├── lib/
    │   ├── api.ts               ← Relative `/api/v1` (embedded) or `VITE_API_BASE_URL` (standalone)
    │   ├── firebase.ts          ← Firebase `theplanape` Auth + FCM token helper
    │   ├── appleEmail.ts        ← Strict Apple domain validator
    │   ├── format.ts            ← INR paise formatter
    │   ├── db.ts                ← Dexie IndexedDB (client UUID schema)
    │   └── sync.ts              ← Guest merge & bidirectional sync queue
    ├── styles/
    │   ├── globals.css
    │   └── themes.css           ← CSS custom properties for Light/Dark + 4 V1 skins
    ├── constants/
    │   ├── categories.ts
    │   ├── modules.ts
    │   └── skins.ts
    └── types/
```

---

## 4. Assets & Secrets Hygiene

1. **Build Assets (`src/assets/`, `public/icons/`)**: Lightweight SVGs and PWA PNG icons bundled directly by Vite; zero heavy Lottie or multi-MB sound files in V1.
2. **Firebase Credentials (`assets/firebase/`)**:
   - Public web client settings (`firebaseConfig` & VAPID public key) populate `VITE_*` environment variables.
   - `theplanape-firebase-adminsdk-*.json` and `fb-push-notif-private-key.txt` are **strictly gitignored** and referenced only via backend `.env` on local dev / production server.

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
