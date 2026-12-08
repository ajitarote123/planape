# 🗺️ PlanApe — Progressive Module Activation Roadmap

> Defines V1's 5-pillar progressive unlock flow, smart inline pill triggers, and manual Feature Lab bypass.

---

## 1. Progressive Disclosure Philosophy

- **Task-First Always (`/`):** Day 1 opens directly to a crisp, distraction-free Checklist + top Streak/Coins header.
- **No False Positives:** Bare numbers like `"Fix bug #404"` or `"Update React 18"` NEVER trigger Finance.
- **Non-Intrusive Smart Pills:** High-confidence patterns show a subtle 1-tap pill beneath the input without hijacking typing:
  - `💰 Unlock & Log ₹450 in Finance?`
  - `🔔 Set Reminder at 4pm & Unlock Planner?`
  - `🔥 Track as Daily Habit & Unlock Habits?`
- **Feature Lab Escape Hatch:** Impatient or returning power users can open **Menu / Settings -> Feature Lab** at any time to toggle-enable any module manually (and still collect its unlock bonus!).

---

## 2. V1 Module Pillars & Triggers

| # | Slug | Nav Label | Default State | Smart Trigger / Auto-Unlock Rule |
|---|------|-----------|---------------|----------------------------------|
| 1 | `checklist` | ✅ Tasks | **Active Day 1** (`/` always) | Never hidden |
| 2 | `scheduler` | 🔔 Planner | Hidden | User taps clock/date icon OR smart pill detects time/date (`4pm`, `tomorrow`, `next monday`) |
| 3 | `habits` | 🔥 Habits | Hidden | User marks a task as recurring OR smart pill detects daily/habit keyword (`daily`, `every morning`, `streak`) |
| 4 | `finance` | 💰 Finance | Hidden | Smart pill detects currency/finance intent (`₹450`, `500 rs`, `inr`, `+25000`, `-300`, `paid 500`, `spent 200`, `received 15k`) |
| 5 | `dashboard` | 📊 Dashboard | Hidden | Auto-unlocks automatically once **2+ pillars** are active (e.g. Tasks + Planner, or Tasks + Finance) |
| 6 | `skin_store` | 🎨 Rewards | Teaser badge in header | Header Streak/Coins always visible; full Skin & Label Store unlocks at **150 coins** OR tapping the Coins/Gems badge |

---

## 3. Smart Trigger Regex / Heuristic Examples

### Finance Trigger (High-Confidence Only)
**Triggers:**
- Explicit currency: `₹\s?\d+`, `\b\d+(\.\d+)?\s?(rs|inr)\b`, `\brs\.?\s?\d+`
- Signed cash amount: `^[+-]\d+(k|l)?\b`
- Finance verb + number: `\b(paid|spent|received|earned|billed|expense|income|salary|upi)\s+\d+(k|l)?\b`

**Does NOT trigger:**
- `Fix issue #404`
- `Upgrade Node 22`
- `Call 2 clients`
- `Sprint 3 planning`

### Planner Trigger
- Natural time/date cues: `\b(\d{1,2}(:\d{2})?\s?(am|pm)|today|tomorrow|tmrw|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b`
- Or clicking the due-date icon on any task item.

### Habits Trigger
- Recurring cues: `\b(daily|every day|weekdays|every morning|habit)\b`
- Or toggling repeat on a task.

---

## 4. Navigation Evolution

### Day 1 (Guest or Brand-New User)
```
Header:   [🦍 PlanApe]         [🔥 0]  [🪙 0]  [⚙️]
Screen:   Today's Checklist (MIT focus + Quick Add + Tasks)
Bottom:   Hidden (clean single-page focus until 2nd module unlocks)
```

### Once Finance + Planner Unlock
```
Bottom / Sidebar Nav:
  ✅ Tasks (/)
  🔔 Planner (/planner)
  💰 Finance (/finance)
  📊 Dashboard (/dashboard)   ← Auto-unlocked!
  🎨 Rewards (/rewards)
```

---

## 5. V2+ Planned Modules (Deferred Beyond V1)

Recorded for future expansion in `11_DEV_PLAN.md`:
- `pomodoro` (Focus timer linked to tasks)
- `invoices` & `clients` (DomPDF GST/TDS invoices & Client CRM)
- `journal` & `weekly_review` (Sunday reflection wizard)
- `mood` & `learning` (Daily energy + learning hours)
- `insights` (Gemini AI productivity & spend insights)

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
