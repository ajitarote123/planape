# 🔐 PlanApe — Auth & Security Plan

---

## 1. Auth Architecture Overview

PlanApe uses **Guest-First Local Mode** plus optional **Firebase Auth (`theplanape`)** synced to **Laravel Sanctum**:

```
First Visit (Guest Mode)
  └─ Works immediately in IndexedDB (client UUIDs) — zero login barrier

User clicks "Sign In to Sync" (or adds a scheduled push reminder)
  ├─ Option A: Google Sign-In (OAuth 2.0 via Firebase)
  └─ Option B: Email + Password (STRICTLY Apple/iPhone domains only!)
        │
        ▼
  Firebase issues ID Token
        │
        ▼
  POST /api/v1/auth/firebase  (Laravel Backend)
        ├─ Verifies Firebase ID Token via kreait/laravel-firebase (Admin SDK)
        ├─ Enforces strict Apple-domain guard when sign_in_provider === 'password'
        ├─ Creates or loads User record (`firebase_uid`)
        └─ Issues Sanctum Bearer Token + returns user profile/modules
        │
        ▼
  Client runs POST /api/v1/sync/batch to merge Guest IndexedDB UUIDs into Cloud
```

---

## 2. Firebase Project Details (`theplanape` + `planape.web.app`)

Using credentials from `assets/firebase/`:
- **Project ID:** `theplanape`
- **Auth Domain:** `theplanape.firebaseapp.com`
- **Hosting Domain:** `https://planape.web.app` (site `planape`)
- **Admin SDK JSON:** `assets/firebase/theplanape-firebase-adminsdk-jlwoz-12fd5a1392.json` *(strictly gitignored)*

### Checklist in Firebase Console (`theplanape`)
- [x] Web App registered (`1:259739496819:web:ae95812a69084658189506`)
- [x] Service Account JSON downloaded
- [x] Web Push VAPID keys generated
- [ ] Enable **Google** & **Email/Password** providers under Authentication → Sign-in method
- [ ] Verify **`planape.web.app`** and **`planape.firebaseapp.com`** (plus `localhost` for dev) are in **Authentication → Settings → Authorized domains**

---

## 3. Strict Apple-Email Enforcement on Email/Password

**Product Rule:** Non-Apple emails (Gmail, Outlook, Yahoo, custom domains) sign in via **1-tap Google Sign-In**. Email + Password is strictly reserved for **Apple / iPhone email domains**:

```php
// config/planape.php
'apple_email_domains' => [
    'icloud.com',
    'me.com',
    'mac.com',
    'privaterelay.appleid.com',
],
```

### Dual-Layer Enforcement
1. **Frontend (`src/lib/appleEmail.ts`):**
   - Validates email domain live on the Email/Password tab before calling Firebase SDK.
   - If user enters `@gmail.com` or other non-Apple domain, displays friendly guidance: *"Email & Password sign-in is reserved for Apple/iCloud emails (`@icloud.com`, `@me.com`, `@mac.com`). Please use Continue with Google above."*
2. **Backend (`AppleEmailGuardService` inside `FirebaseAuthController`):**
   - Inspects `firebase.sign_in_provider` claim inside the verified Firebase ID token.
   - If `sign_in_provider === 'password'` and domain is NOT in `config('planape.apple_email_domains')`, Laravel **rejects login with `422 Unprocessable Entity`** (`APPLE_EMAIL_ONLY`).
   - Also requires `email_verified === true` on `password` provider logins (`403 EMAIL_VERIFICATION_REQUIRED`), preventing unverified email squatting; client sends verification email on Apple signup.
   - *(Note: Google Sign-In works for any email via OAuth, and Phase 2 can add native Sign in with Apple when an Apple Developer account is added.)*

---

## 4. Public SaaS Account & Legal Controls

Because PlanApe launches as a public multi-user SaaS from Day 1:
- **Legal Routes:** Public `/privacy` and `/terms` pages accessible without auth.
- **Full Data Export (`GET /api/v1/user/export`):** Downloads user's tasks, habits, transactions, budgets, and stats as JSON.
- **Account Deletion (`DELETE /api/v1/user`):** Revokes Sanctum tokens, purges user data cleanly, and prompts Firebase user deletion.
- **Secrets Hygiene:**
  - `assets/firebase/*adminsdk*.json`, `assets/firebase/*private*`, `.env`, `.env.local` are **never committed to Git**.
  - Sanctum API tokens are scoped (`planape-pwa`), paired with CORS restricted to `planape.web.app` / configured app URLs, and throttled (`throttle:60,1`).

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
