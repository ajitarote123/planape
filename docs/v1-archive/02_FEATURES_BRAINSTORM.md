# 🧠 PlanApe — Features Scope (V1 Launch vs. V2+ Backlog)

> Every feature brainstormed is preserved here and explicitly separated into **V1 Launch Scope** (lean, effective, realistic) and **V2+ Backlog** (future expansion after traction).

---

## 1. Progressive Disclosure Model (5-Pillar V1 Architecture)

Instead of scattering 12 disconnected tabs across the screen, V1 consolidates functionality into **5 clean pillars** + a separate **Dashboard** tab:

```
START (Day 1)
  └─ ✅ Tasks (Default Home `/`, always active)
       ├─ 🔔 Planner (unlocks on due time / reminder or Feature Lab)
       ├─ 🔥 Habits (unlocks on recurring task or Feature Lab)
       ├─ 💰 Finance & Reports (unlocks on currency pill `₹`/`rs`/`paid` or Feature Lab)
       └─ 📊 Dashboard / Analytics (unlocks once 2+ modules are active)
            └─ 🎨 Rewards & Skins (Streak/Coins strip always visible; Skin Store unlocks at 150 coins or Feature Lab)
```

---

## 2. V1 Launch Scope (Must Ship Cleanly)

### Pillar 1: Tasks (Checklist — Default `/`)
- [x] Guest-first local IndexedDB CRUD (zero login wall) + cloud UUID sync
- [ ] Add, complete, undo, edit, delete tasks
- [ ] 1-level subtasks (checklist inside a task)
- [ ] Priority levels (`P1 / P2 / P3`) + color dots
- [ ] Simple tags (`Work`, `Client`, `Personal`, `Urgent`)
- [ ] Daily Focus **MIT** (pin up to 3 Most Important Tasks for today)
- [ ] Drag-and-drop reordering
- [ ] Flashy purchasable task labels (`🚀 SHIP IT`, `💰 BILLABLE`, `⚡ URGENT`, `🧠 DEEP WORK`)
- [ ] Non-intrusive inline smart pill detector (`4pm tomorrow`, `₹450`, `repeat daily`)

### Pillar 2: Planner (Scheduler)
- [ ] Due date & reminder time picker on tasks
- [ ] Calendar Day & Week views (plus Today / Upcoming agenda)
- [ ] Recurring task patterns (`Daily`, `Weekdays`, `Weekly`, `Monthly`)
- [ ] Hybrid notifications: in-app alerts while offline/guest + **FCM Web Push** via `theplanape` VAPID keys once signed in

### Pillar 3: Habits
- [ ] Dedicated habit list (Health, Learning, Work, Finance)
- [ ] One-tap daily habit check-in
- [ ] Per-habit streak counter
- [ ] GitHub-style consistency heatmap (30-day mobile / 12-week+ desktop)

### Pillar 4: Finance & Reports (Unified Cashbook)
- [ ] 3-tap Quick Add Transaction (Income / Expense toggle, amount, category, optional note)
- [ ] Optional payment method tag (`UPI`, `Bank`, `Card`, `Cash`) — single unified cashbook, no multi-wallet transfer math
- [ ] Indian freelancer preset categories (Project Payment, Retainer, Consultation, Software/AWS, Internet, Food, Transport, Rent, etc.)
- [ ] Recurring transactions (subscriptions & monthly retainers)
- [ ] Monthly category budgets + 80% budget alert
- [ ] Reports & Charts (Income vs Expense 6-month bar, Expense Category donut, Savings Rate trend, Monthly P&L summary)
- [ ] CSV export for CA / spreadsheets
- [ ] Privacy Blur toggle (hide ₹ numbers on screen in cafes/co-working spaces)

### Pillar 5: Dashboard & Rewards
- [ ] Separate **Dashboard / Analytics** tab (Task completion ring, Habit heatmap mini, Financial summary & charts)
- [ ] Daily Streak + Streak Freeze (`❄️` indicator, auto-apply on missed day, max 3 held)
- [ ] Coins & Gems (100% earned via real actions; personal V1 economy with server-validated sync logs & daily caps)
- [ ] XP & Levels (`Seedling` → `Legend`) + Badges
- [ ] 4 Built-in UI Skins (*Classic Jungle*, *Midnight Hustle*, *Desi Gold*, *Matrix Terminal*) + Light/Dark toggle
- [ ] Shareable weekly/milestone summary card (PNG/Web Share API for WhatsApp / X)
- [ ] Public SaaS essentials: Onboarding flow, `/privacy`, `/terms`, 1-click JSON/CSV data export, 1-click Account Delete

---

## 3. V2+ Backlog (Preserved Ideas — Deferred Past V1)

> Great ideas captured during brainstorming — deliberately kept out of V1 so launch stays fast and focused.

### Gamification & Dopamine Tricks (V2+)
- **Daily 3 Quests + Mystery Loot Crate** (finish 3 rotating daily quests → random coin/gem crate)
- **"Zero-Spend Day" Bonus** (+15 coins for days with ₹0 non-essential expense logged)
- **Combo Multiplier** (complete 3 tasks in a day → `x1.5` coin boost)
- **Subtle Web Audio Synth Chimes** (zero-asset tactile completion audio, mutable)
- **Habitica-Style RPG Layer** (Ape avatar HP/Energy + weekly "Deadline Boss" battles)
- **Friend-Only / Dev-Circle Leaderboards** (opt-in invite codes for weekly XP comparison)
- **Custom Ape Mascot Expression Packs & Lottie Celebrations**

### Finance & Freelance ERP (V2+)
- **Server-Side DomPDF GST Invoice Generator** (line items, PAN/GSTIN, bank/UPI details, auto-mark Paid)
- **Client CRM & Client Health Score** (client revenue leaderboard, average days to pay, follow-up alerts)
- **GST Register & 10% TDS (Form 16A) Register**
- **Multi-Currency Support** (USD/EUR/GBP → INR conversion tracking for international clients)
- **Multi-Wallet / Account Balances** (separate HDFC, ICICI, Cash, Credit Card + inter-account transfers)
- **Advance & Milestone Payment Tracking**
- **Runway Calculator & 30% Advance Tax Estimator**
- **Natural Language / Voice / SMS-UPI Auto-Import**

### Productivity & Insights (V2+)
- **Pomodoro / Focus Timer** linked to tasks + distraction log
- **Weekly Review 5-Question Wizard & Daily Journal**
- **Mood & Energy Tracker** correlated with productive days
- **Learning & Skill Hours Tracker**
- **Quick Brain-Dump Notes & Voice Notes**
- **AI Smart Insights & Auto-Categorisation** (Gemini API)
- **Google Calendar Sync**
- **Transactional Email Digests & iOS Email Reminder Fallback** (Mailgun/SES)
- **Monetization / Pro Tier** (Razorpay UPI Pro subscription or cosmetic add-ons after initial traction)
- **Native Mobile Wrapper** (Capacitor / Play Store TWA)

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
