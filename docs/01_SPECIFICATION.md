# PlanApe V2 — Product Specification

> **Status:** V2 Specification  
> **Audience:** Universal everyday Indian users (students, salaried employees, homemakers, freelancers, professionals)  
> **Core Promise:** *"Start in 5 seconds with one simple list. Unlock superpowers, battle bosses, and lift each other up as you grow."*

---

## 1. Strategic Pillars & V2 Shifts

| Area | PlanApe V2 Design |
|---|---|
| **Universal Everyday Tone** | Plain, warm, non-technical language free of developer/productivity jargon. Built around everyday Indian habits, errands, and money flows. |
| **Currency & Money Context** | **INR (`₹`) default** stored in integer paise (`amount_paise`), with optional display currency switching (`INR` / `USD` / `EUR`). Everyday categories (`Food & Chai`, `Groceries`, `Travel & Metro`, `Bills & Recharge`, `Shopping`, `Health`, `Family`, `Entertainment`, `Salary/Allowance`, `Freelance/Bonus`) and payment tags (`UPI`, `Cash`, `Card`, `Bank`). |
| **Entry & Identity** | **Guest-First Local Mode** (zero login wall) + **Anonymous E2EE Cloud Backup** (`.planape` keypair file) + **Google Sign-In & Apple-domain Email/Password**. |
| **Aesthetic & Tactile Feel** | **Playful Tactile Minimalism** (Duolingo × Things 3 clarity): crisp Light/Dark themes, 4 earned skins, tactile 3D/pill buttons, animated SVG PlanApe mascot, Web Audio synth chimes, haptics, and celebration overlays. |
| **Navigation Simplicity** | Maximum **4 top-level pillars**: `Today`, `Habits`, `Money`, `Progress` (housing `Quests & Boss`, `Community`, and `Insights` as unlocked sub-views). |
| **Progression Model** | Hybrid **7-stage progressive unlock ladder (`Stage 0`–`Stage 6`)** + **Smart-Intent triggers** + **Settings Power Mode** (`Normal`, `Expedited`, `Direct`). |
| **Gamification & Social** | Full **Habitica-style RPG** (HP, Energy, Exhausted recovery, Daily 3 Quests, Mystery Chests, Weekly Solo + Co-Op Bosses), **Strictly NO Shop** (earned cosmetics only), and **Social Economy** (0% Borrow/Lend, Donations, `Rep+`, `/@handle` Inspiration Feed). |

---

## 2. Entry Modes & Account Continuity

### 2.1 Mode 1 — Guest-First Local Mode (Minute 0)
1. Opening the app drops the user straight into **`Today`** with **zero signup or onboarding walls**.
2. All tasks, habits, money entries, and local progress use client-generated `crypto.randomUUID()` keys persisted in IndexedDB (**Dexie**).
3. Two pre-seeded starter tasks (`"Check off your first win"` and `"Add one thing you want to get done today"`) plus a 1-tap Quick Add input ensure the user triggers their first tactile reward bang within 5 seconds.

### 2.2 Mode 2 — Anonymous E2EE Cloud Backup (`.planape` File)
- Naturally introduced at **Stage 1** (`Habits` unlock) with zero email or social login required.
- Generates a client-side **ECDSA P-256** identity keypair and **AES-GCM 256** data encryption key, registers the public key on the server (`POST /api/v1/auth/anonymous`), and mints a unique `anonymous_id` + memorable handle (e.g., `mango-ape-42`).
- Exports a portable **`.planape` JSON identity + backup file** containing keys and a recovery code so users can back up and restore across devices via cryptographic challenge-response without ever giving an email address.

### 2.3 Mode 3 — Google & Apple-Domain Email/Password
- Powered by Firebase Auth (`theplanape`) exchanged for Laravel Sanctum Bearer tokens (`POST /api/v1/auth/firebase`).
- **Strict Auth Guard (Client + Backend):** Only **Google Sign-In** and **Apple-domain Email/Password** (`@icloud.com`, `@me.com`, `@mac.com`, `@privaterelay.appleid.com`) are permitted. Mobile PWAs fall back from popup to redirect OAuth cleanly, and switching accounts isolates unlocked modules and local IndexedDB state unless an unbacked guest explicitly chooses to merge.
- **Seamless Account Upgrade & Key Unlock:** A local guest or an anonymous `.planape` cloud user can link Google or Apple credentials later without losing UUIDs, unlocked modules, RPG progress, or encrypted items; signing into an existing cloud account on a new device prompts immediately to import `.planape` decryption keys if undecryptable items exist.

---

## 3. Visual Language & Sensory "Bang" System

### 3.1 Playful Tactile Minimalism
- **Layout & Surfaces:** Roomy rounded cards, generous whitespace, high-contrast surfaces in crisp **Light** and **Dark** modes, plus **4 earned color skins**:
  - `classic-jungle` (Starter)
  - `sunset-saffron`
  - `midnight-arcade`
  - `royal-gold`
- **Controls:** Tactile 3D / pill pressable primary buttons (`translateY` spring press states) and clean modal/drawer ergonomics.
- **Typography:** `Plus Jakarta Sans` for friendly everyday legibility + `JetBrains Mono` for `₹` amounts, timers, and RPG numbers.
- **Animated PlanApe Mascot (`PlanApeMascot`):** Expressive SVG + Framer Motion character with reactive moods (`happy`, `cheering`, `focus`, `attack`, `exhausted`, `sleeping`, `generous`) wearing earned outfits (`starter`, `shades`, `crown`, `zen-robe`, `golden-aura`).

### 3.2 Two-Tier Sensory Feedback
1. **Instant Non-Blocking Micro-Bangs (<150ms, never blocks fast typing or rapid check-offs):**
   - Spring checkbox pop + tactile card ripple
   - Particle burst + flying `+XP` and `+🪙` arcs aiming directly into the top header counters
   - Zero-asset **Web Audio API synthesizer** (crisp task pop, ascending combo pitch chimes for `x1.5` / `x2` streaks, coin clink, boss hit thud) + `navigator.vibrate` haptics on supported mobile devices
   - 1-tap `[🔊]` sound mute toggle directly in the top bar and Settings
2. **Dramatic Full-Screen Milestone Overlays:**
   - Triggered on **Module Unlocks**, **Tier Upgrades**, **Level-Ups**, **Streak Milestones**, **Mystery Chest Openings**, **Weekly Boss Defeats**, and **Major Badges**
   - Combines HTML5 `canvas-confetti`, multi-note fanfare synth chords, choreographed PlanApe celebration animations, and shareable milestone cards

---

## 4. 4-Pillar Navigation & Day-1 Simplicity

### 4.1 Day-1 Chrome (Stage 0)
- **Zero bottom navigation bar clutter** on initial open.
- **Top bar displays only:** `[🦍 Ape Avatar + Greeting]`, `[🔥 Streak]`, `[🪙 Coins]`, `[✨ Next Unlock Pill]`, `[🔊 Sound]`, and `[⚙️ Settings]`.

### 4.2 Progressive 4-Pillar Structure
As stages unlock, bottom navigation (mobile) / side rail (desktop) scales smoothly up to **4 pillars maximum**:

| Pillar | Unlocks At | Tier 1 (Initial Simplicity) | Tier 2 / Expanded Depth |
|---|---|---|---|
| **`Today`** | Stage 0 (Minute 0) | Clean checklist + 1-tap edit, optional date & E2EE time-slot (`start_time`–`end_time`) picker, per-date completion `%`, Undo + Archive restore, and optional 5-step Quick Tour (`UserGuideSheet`). | **Stage 2 (`schedule`):** Persistent 7-day past/future strip, Overdue/Upcoming filters, recurring tasks, reminders + **Floating `"Power Up"` toggle** (*Top-3 Focus stars, Important/Urgent pills, simple subtasks, drag-reorder*). |
| **`Habits`** | Stage 1 (`2` tasks done) | 1-tap daily habit check-ins + per-habit streak flames. | **Stage 2 Power Up:** Habit `"Rest Day"` skip without breaking streak.<br>**Stage 3:** 12-week Consistency Heatmap Grid + weekly frequency targets. |
| **`Money`** | Stage 4 (`12` actions / Day 2) | Ultra-minimal daily `₹` Expense Log + single monthly spend limit + **Privacy Blur** toggle (`****` masking). | **Stage 5 (Auto-offered / Upgrade):** Full Income & Expense Cashbook, everyday Indian categories, `UPI/Cash/Card/Bank` tags, Monthly Category Budgets (with 80% push/in-app alert), Savings Jars, Recurring bills, and UTF-8 CSV Export. |
| **`Progress`** | Stage 3 (`8` actions / Lvl 4) | **`Quests & Boss`:** Ape HP/Energy, Exhausted recovery state, 3 Daily Quests, Mystery Chests, Weekly Solo/Co-Op Boss Battle. | **Stage 5 (`Community`):** Following Inspiration Feed, Borrow Requests, Lend/Donate (`Rep+`), Borrow/Lend Ledger, `/@handle` Showcase.<br>**Stage 6 (`Insights`):** Recharts cross-pillar trend & category charts + complete Trophy & Outfit gallery. |

---

## 5. Privacy, Accessibility & Offline Guarantees

- **Privacy Blur Toggle:** Masks all `₹` amounts across `Money` cards and summaries with one tap for commuters and shared spaces.
- **Offline-First Resilience:** Core check-offs, habit taps, expense logs, and local micro-celebrations work completely offline; encrypted changes queue automatically in Dexie and reconcile on reconnect via `POST /api/v1/sync/batch`.
- **Installable PWA Experience:** Early `beforeinstallprompt` capture + Workbox offline precaching (`autoUpdate`), header `Install` / `Update` pills, dismissible `PwaInstallBanner`, iOS Safari Add-to-Home-Screen guide, and always-visible readiness status in `Settings -> Controls`.
- **Share & Studio Credits:** Client-side `?ref=@handle` share links, branded `1080×1080` Canvas PNG share cards + `og-share.png` social preview, Web Share (with image attachment) / WhatsApp / Instagram / Telegram / X / clipboard share options (`Settings`, `Profile`, `Community`, Co-Op Boss, and Milestone celebrations), plus refined colophon & partner showcase crediting **Mandal Softwares** (`https://mandalsoft.in`) in association with **Etora Web Studio** (`https://etora.site`) for frontend design and development.
- **Safe Public Sharing:** Public `/@handle` profiles are strictly **opt-in** (`is_public_profile`), exposing only progression stats, `Rep+`, badges, Boss trophies, and mascot outfits—never task titles, habit names, or money entries.
