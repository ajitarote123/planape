# PlanApe V2 — Progression, RPG & Social Economy

> **Philosophy:** Start ultra-clean in 5 seconds, earn complexity only when ready, treat coins strictly as survival & raid fuel (zero cosmetic shop), and reward generosity with `Rep+`.

---

## 1. The 7-Stage Progressive Unlock Ladder (`Stage 0` – `Stage 6`)

PlanApe opens with a single list (`Today`) and introduces capabilities across **7 progressive stages** (`slug` identifiers aligned across backend and frontend):

```mermaid
flowchart TD
    S0["Stage 0 · today (Minute 0): Ultra-Minimal Flat List"] -->|"2 tasks completed"| S1["Stage 1 · habits (Lvl 2): Habits + Anonymous E2EE Backup Prompt"]
    S1 -->|"5 total actions"| S2["Stage 2 · schedule (Lvl 3): Schedule, Reminders & Floating Power-Up"]
    S2 -->|"8 actions / Lvl 4"| S3["Stage 3 · rpg_battle (Lvl 4): RPG Battle (HP, Quests, Chests, Boss) + Habit Grid"]
    S3 -->|"12 actions / Day 2"| S4["Stage 4 · money (Lvl 5): Money Tier-1 Daily Expense Log + Blur"]
    S4 -->|"18 actions / Lvl 6"| S5["Stage 5 · community (Lvl 6): Community (Borrow/Lend/Donate, Rep+, /@handle) + Money Tier-2"]
    S5 -->|"25 actions / Lvl 7"| S6["Stage 6 · insights (Lvl 7): Full Insights Charts + Trophy Showcase"]
```

### 1.1 Stage Trigger & Inside-Module Matrix

| Stage | Module Slug | Natural Milestone Trigger | Smart-Intent Shortcut | What Unlocks | Inside-Module Progression (`Tier 1` -> `Tier 2`) |
|---|---|---|---|---|---|
| **0** | `today` | App First Open | — | **`Today`** Home + Top Progress Pill | **Tier 1:** Flat list (title + 1-tap check-off; zero subtasks/tags/priorities). |
| **1** | `habits` | `2` tasks completed | `"daily"`, `"every morning"`, `"habit"` | **`Habits`** tab + **Anonymous E2EE Backup Prompt** | **Tier 1:** 1-tap daily check-ins + per-habit streak flames. |
| **2** | `schedule` | `5` total actions | `"4pm"`, `"tomorrow"`, `"remind"` | **Schedule & Reminders** inside `Today` + **Floating `"Power Up"` Button** | **Schedule:** Due time, Today/Week strip, recurring rules, alerts.<br>**Power Up (hideable):** *Top-3 Focus stars, Important/Urgent pills, simple subtasks, drag-reorder, Habit `"Rest Day"` skip*. |
| **3** | `rpg_battle` | `8` actions / Lvl 4 | — | **`Progress -> Quests & Boss`** + **Habits Tier 2** | **RPG:** Ape HP/Energy, 3 Daily Quests, Mystery Chests, Weekly Boss.<br>**Habits Tier 2:** 12-week Consistency Grid + weekly targets. |
| **4** | `money` | `12` actions / Day 2 | `"₹250"`, `"500 rs"`, `"paid 100"`, `"spent"` | **`Money` (Tier 1)** | **Tier 1:** Daily `₹` Expense Log + single monthly spend limit + **Privacy Blur**. |
| **5** | `community` | `18` actions / Lvl 6 | — | **`Progress -> Community`** + **Money Tier 2** | **Community:** Follow feed, Borrow Requests, Lend/Donate (`Rep+`), Borrow/Lend Ledger, `/@handle` public card.<br>**Money Tier 2:** Full Income/Expense Cashbook, Indian categories, `UPI/Cash/Card/Bank`, Category Budgets (80% alert), Savings Jars, Recurring bills, CSV export. |
| **6** | `insights` | `25` actions / Lvl 7 | — | **`Progress -> Full Insights`** | Cross-pillar Recharts analytics + full Trophy & Outfit gallery. |

---

## 2. Smart-Intent Triggers & Power Mode Escape Hatch

### 2.1 High-Confidence Smart-Intent Detection
- When a user types clear intent into Quick Add (e.g., `"Drink water every morning"` -> `habits`; `"Pay electricity tomorrow 4pm remind"` -> `schedule`; `"Paid ₹250 chai"` or `"spent 500 rs"` -> `money`), a non-intrusive smart pill offers to unlock that module early (`unlocked_via: "smart_intent"`).
- Pattern matching is precision-guarded against false positives (e.g., `"Error #404"` or `"Room 101"` will **not** trigger Money).
- Dismissing a smart suggestion never blocks entry and records dismissal cleanly so the user isn't nagged repeatedly.

### 2.2 `Settings -> Power Mode` (Escape Hatch)
Before switching out of `normal` progression, Settings shows an explicit upfront notice:
> *"You'll earn more rewards, XP bonuses & achievement chests by unlocking naturally!"*

Available modes (`users.power_mode`):
1. **`normal`:** Standard milestone ladder + full unlock bonuses.
2. **`expedited`:** Cuts remaining milestone action thresholds by **~50%** while preserving the thrill of milestone unlocks.
3. **`direct`:** Unlocks selected or all modules immediately (`unlocked_via: "direct"`), **forfeiting milestone unlock coin/chest bonuses for skipped stages**.

*(Signing into or restoring a cloud account with saved unlocks automatically restores modules via `unlocked_via: "sync_restore"`.)*

---

## 3. Zero-Shop Philosophy & Earned Cosmetics

- **Strictly NO Cosmetic Shop:** PlanApe V2 intentionally removes all coin-purchased skins or vanity shops.
- **Every Cosmetic Must Be Earned:**
  - **App Skins (`4`):** `classic-jungle`, `sunset-saffron`, `midnight-arcade`, `royal-gold` — unlocked via Level milestones, Weekly Boss victories, streak achievements, and `Rep+` tiers.
  - **Ape Mascot Outfits (`5`):** `starter`, `shades`, `crown`, `zen-robe`, `golden-aura` — unlocked via streaks, Boss victories, `Rep+` generosity ranks, and badges.
  - **Badges & Trophies:** Evaluated server-side (`BadgeEvaluatorService`) on verified activity, Boss raids, and community generosity.

---

## 4. Coin (`🪙`) Utility — Pure RPG Survival & Raid Fuel

Because cosmetics cannot be bought, Coins serve as practical, high-stakes gameplay resources—creating authentic demand for lending and mutual support:

| Item Key | Name | Gameplay Effect |
|---|---|---|
| `potion` | **Healing Potion** | Restores Ape HP after missed tasks or Boss retaliation; pulls an `Exhausted` Ape back above `0 HP`. |
| `freeze` | **Streak Freeze (`❄️`)** | Protects an active daily streak across a missed day (also awarded on 30-day streak milestones). |
| `boss_strike` | **Boss Raid Strike** | Deals burst critical damage directly to the active Weekly Solo or Co-Op Boss. |
| `boss_shield` | **Boss Shield** | Blocks incoming Weekly Boss retaliation / rollover HP damage. |
| `quest_reroll` | **Daily Quest Reroll** | Swaps an active uncompleted Daily Quest for a fresh one. |

---

## 5. Forgiving Habitica-Style RPG Rules

### 5.1 HP, Energy, Combos & Nightly Rollover
- **Max HP / Energy:** `100` HP, `100` Energy.
- **Reward Loop:** Completing tasks, habits, and Daily Quests awards server-validated XP & Coins (up to the `300` coins/day anti-abuse cap), restores Energy, builds **Session Combo Multipliers** (`x1.5`, `x2`), and fires animated critical hits at the Weekly Boss.
- **2 AM Night-Owl Grace Window:** Day rollover respects user timezone with a 2:00 AM grace buffer so late-night completions count for the intended day.
- **Rollover Damage:** Unchecked due tasks or missed non-`"Rest Day"` habits inflict moderate HP damage at nightly rollover (`ProcessNightlyRpgRollover`).

### 5.2 `0 HP` = "Exhausted" Recovery State (Zero Punitive Wipeouts)
- If HP hits `0`, the Ape enters **`is_exhausted = true`**:
  - Bonus XP/coin combo multipliers and Boss attacks pause while exhausted.
  - **Users NEVER lose unlocked modules, Levels, Streak records (if frozen), or earned Badges.**
  - **Recovery Paths:** Complete **2 real tasks**, drink a **Healing Potion** (`potion`), or receive Coins via **Borrow/Donation** to heal above `0 HP`.

### 5.3 Daily 3 Quests, Mystery Chests & Weekly Bosses
- **Daily 3 Quests:** Three daily goals generated per user (`daily_quests`). Completing and claiming each awards Coins + XP.
- **Mystery Loot Chests (`reward_chests`):** Dropped by milestone unlocks, quest completions, and Boss victories; opening triggers a full-screen chest reveal awarding Coins, XP, and occasional earned Skins/Outfits.
- **Weekly Bosses (`weekly_bosses` & `boss_participants`):**
  - Every week spawns a themed **Solo Boss** scaled to user level (`max_hp`, `current_hp`).
  - Users can opt into or invite mutual followers/friends into a **Co-Op Mega Boss Raid** (`is_coop = true`), pooling damage together to unlock a Mystery Chest + exclusive Boss Trophy/Outfit.

---

## 6. Social Economy (`Progress -> Community`)

```mermaid
flowchart LR
    B["Needy User (Low HP / Needs Freeze)"] -->|"Posts 1 Capped Borrow Request (Level/Activity Gate)"| Board["Community Board"]
    L["Achiever / Surplus Coins"] -->|"Lends Coins (0% Interest)"| Ledger["Borrow / Lend Ledger"]
    L -->|"Donates Coins"| DonorRep["Earns Capped Rep+ & Patron Badges"]
    B -->|"Earns Coins -> 25% Auto-Repay + 1-Tap Repay Now"| Ledger
    Achiever["Public /@handle Profile"] -->|"Followed by Users"| Feed["Following Inspiration Feed"]
```

### 6.1 `0%` Interest Borrowing & Lending
- **Eligibility Gate:** User must pass a starter anti-spam activity milestone before requesting a borrow.
- **Request Limits:** Max **1 open `borrow_request`** per user at a time, capped at **100 Coins**, paired with a concise reason pill (e.g., *"Need 30 🪙 for Streak Freeze"*).
- **Lending:** Community members with surplus coins can fund part or all of an open request at **0% interest** (`coin_loans`).
- **Repayment Mechanics:**
  - **25% Automatic Repayment:** Every time a borrower earns coins via synced tasks/habits/quests, **25%** is automatically diverted toward active `coin_loans` in FIFO order until repaid.
  - **1-Tap Early Repay:** Borrowers can settle any active loan immediately via `POST /api/v1/community/loans/{uuid}/repay`.
- **Transparent Borrow/Lend Ledger:** Both borrower and lender see exact counterparty handles, principal, repaid progress, timestamps, and status (`active` / `repaid`).

### 6.2 Donations & `Rep+`
- Users can donate coins directly to help fellow users recover or sustain streaks (`coin_donations`).
- Donors earn **`Rep+`** (`rep_plus`) and Patron/Generosity Badges, unlocking prestigious cosmetics like the **`golden-aura`** Ape outfit.
- Strict anti-farming caps (per-unique-recipient weekly `Rep+` cap + daily transfer limits) prevent sockpuppet abuse.

### 6.3 Public `/@handle` & Following Inspiration Feed
- Every cloud-backed account receives a friendly auto-generated handle (e.g., `mango-ape-42`), accessible at `planape.web.app/@handle` when `is_public_profile` is enabled.
- Public showcases display **only non-PII achievements**: level, streak, `Rep+`, earned badges, Boss victories, and active Ape outfit.
- Users can follow friends and top achievers (`follows`) to view a calm, supportive **Following Inspiration Feed** of level-ups, Boss defeats, and streak milestones.
