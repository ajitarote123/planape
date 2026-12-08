# 🦍 PlanApe — App Concept & Vision

---

## 1. The Name: **PlanApe**

- **Plan** → productivity, planning, structure
- **Ape** → primal instinct, go-getter energy
- **Hosting / Web App:** `https://planape.web.app` (Firebase Project: `theplanape`, Hosting Site: `planape`)
- **Tagline ideas:**
  - *"Plan Smart. Live Free."*
  - *"The freelancer's brain — organised."*
  - *"Start with a checklist. Unlock the rest when you need it."*

---

## 2. Product Positioning & Launch Strategy

**Model:** Public multi-user SaaS product from Day 1 (clean onboarding, legal pages `/privacy` & `/terms`, data export/delete, multi-tenant cloud sync), **launching 100% free first** — monetization/paywall deferred until after initial traction and retention validation.

**Zero-Friction Entry (Guest-First PWA):**
Anyone opening `planape.web.app` starts immediately in **Guest Local Mode** with zero login wall. Tasks, streaks, coins, and transactions live locally in IndexedDB using client-generated UUIDs (`crypto.randomUUID()`). When they sign in with Google or an Apple email, local data merges seamlessly into their cloud account.

---

## 3. The Target User

**Primary:** Indian freelance software developer, age 22–38

**Their reality:**
- Works from home, cafes, or co-working spaces
- Multiple clients, irregular income, variable workload
- Uses UPI (GPay/PhonePe) daily, spreadsheets or mental math for expenses
- Struggles with: procrastination, losing track of micro-expenses, bloated productivity tools that overwhelm on Day 1
- Motivated by: visible progress, clean developer-grade UI, financial clarity, streaks and rewards

---

## 4. Core Design Pillars

### 1. Task-First Always (`/`)
Opening PlanApe always lands directly on the user's **Tasks Checklist** so daily execution takes under 1 second. Analytics live in a separate **Dashboard** tab that unlocks once multiple modules are active.

### 2. Progressive Disclosure ("Start Simple, Unlock Naturally")
- Day 1 shows only the Checklist + minimal Streak/Coins header.
- Smart, high-confidence inline suggestions (`🔔 Set Reminder & Unlock Planner?`, `💰 Unlock & Log ₹450 in Finance?`) reveal modules cleanly when real intent is detected.
- Power users can also toggle any module anytime via **Feature Lab** in Settings/Menu.

### 3. Clean & Minimal Dopamine (V1)
Real discipline without RPG clutter or guilt:
- **Daily Streaks + Streak Freezes**
- **Coins & Gems** (100% earned via action; server-validated on sync with daily earn caps)
- **Flashy Task Labels** (`SHIP IT`, `BILLABLE`, `URGENT`, `DEEP WORK`)
- **4 Distinct UI Skins** + Shareable Progress Card

### 4. Built for the Indian Freelancer
- Default currency: **₹ (INR)**
- Payment method tags tailored to India: `UPI / Bank / Card / Cash`
- Privacy Blur toggle on financial amounts (safe for cafes & screen sharing)

---

## 5. Brand & Visual Direction

| Element | Decision |
|---------|----------|
| Aesthetic | Clean developer-grade Light & Dark default (Linear/Raycast clarity + Duolingo reward polish) |
| Default Palette | Jungle Emerald (`#1B4332` / `#10B981`), Gold (`#F59E0B`), crisp slate surfaces |
| Accent | Coral (`#F43F5E`) for streak flame & expense highlights |
| Typography | `Plus Jakarta Sans` / `Inter` + `JetBrains Mono` for ₹ amounts & badges |
| Iconography | `lucide-react` + minimalist bespoke PlanApe geometric ape SVG icon |
| Motion | Framer Motion CSS/SVG micro-animations (no heavy Lottie or external mascot packs in V1) |

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
