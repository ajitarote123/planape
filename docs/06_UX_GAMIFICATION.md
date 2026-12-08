# 🎮 PlanApe — UX & Gamification Design

---

## 1. V1 Philosophy: Clean & Minimal Dopamine

In V1, PlanApe avoids RPG clutter (no HP bars, no boss damage guilt, no noisy sound packs). Motivation relies on **4 sharp mechanics**:
1. **Daily Streaks + Streak Freeze**
2. **Coins & Gems (100% earned)**
3. **Flashy Task Labels**
4. **4 Distinct UI Skins + Shareable Progress Card**

**Trust & Offline Sync Model:**
- Gamification in V1 is **personal** (no public/global leaderboard yet).
- Offline guest/user actions show **optimistic coin/streak rewards immediately** in the UI.
- On sync, Laravel validates completed action logs (`gamification_events`) with **sensible daily earn caps** so coins/gems stay meaningful and future-proofed before V2 leaderboards/monetization.

---

## 2. Daily Streaks & Streak Freeze

### Rules
- **Qualifying action:** Complete ≥ 1 task OR check in ≥ 1 habit OR log ≥ 1 transaction in a local calendar day.
- **2-hour late-night grace window:** Actions before 2:00 AM count toward the previous day if yesterday had no activity (protects Indian night-owl devs!).
- **Streak Freeze (`❄️`):**
  - Start with `1` complimentary freeze on sign-in (or after first 7-day streak).
  - Earn `+1` freeze every 30-day streak milestone (max `3` held).
  - Buy extra freezes with Gems (`5 gems` = 1 freeze).
  - Auto-applies when a day is missed and shows `"❄️ Freeze kept your streak safe!"`.

### Streak Visual Tier Colours
| Days | Accent | Badge |
|------|--------|-------|
| 0 | Slate | Start today |
| 1–6 | Emerald | `🔥 Xd 🌱` |
| 7–29 | Sky Blue | `🔥 Xd 🔵` |
| 30–99 | Violet | `🔥 Xd 💜` |
| 100+ | Gold | `🔥 Xd 🏆` |

---

## 3. Coins 🪙 & Gems 💎 Economy (V1)

### Earning Coins (Daily Soft Cap: `250 coins/day`)
| Action | Coins |
|--------|-------|
| Complete a task | +5 |
| Complete P1 priority task | +10 bonus |
| Complete all 3 Daily MIT tasks | +25 bonus |
| Check in a habit | +5 |
| Log a finance transaction | +3 (max 5 rewarded/day) |
| Unlock a module | +15 |

### Earning Gems (Milestone Currency)
| Milestone | Gems |
|-----------|------|
| First task completed | +1 |
| First transaction logged | +1 |
| 7-day streak | +2 |
| 30-day streak | +5 |
| 100-day streak | +15 |
| Perfect habit week (7/7) | +3 |
| Monthly category budget stayed under 100% | +2 |
| Earn any badge | +1 |

### Spending Coins & Gems in V1
**Flashy Task Labels (Coins):**
- `🚀 SHIP IT` — 40 coins
- `💰 BILLABLE` — 50 coins
- `⚡ URGENT` — 40 coins
- `🧠 DEEP WORK` — 60 coins
- Custom priority dot themes — 80 coins

**UI Skins & Utilities (Gems / Coins):**
| Skin Slug | Name | Unlock Cost | Aesthetic |
|-----------|------|-------------|-----------|
| `classic-jungle` | Classic Jungle | Free (Default) | Crisp white / slate dark + Emerald & Gold |
| `midnight-hustle` | Midnight Hustle | 10 gems (or 250 coins) | Deep indigo + neon rose accents |
| `desi-gold` | Desi Gold | 8 gems (or 200 coins) | Warm dark forest + saffron gold |
| `matrix-terminal` | Matrix Terminal | 12 gems (or 300 coins) | Retro hacker green on obsidian |
| Extra Streak Freeze | Streak Freeze `❄️` | 5 gems | Protects 1 missed day |

---

## 4. XP & Levels (V1)

- Task completed: `10 XP` | Habit logged: `8 XP` | Transaction logged: `5 XP`
- Levels: `Seedling` (0) → `Sprout` (150) → `Explorer` (500) → `Hustler` (1,200) → `Ninja` (2,800) → `Maestro` (6,000) → `Legend` (15,000)

---

## 5. Shareable Progress Card

Generate a clean summary card (streak count, tasks done this week, level badge, savings rate if unblurred) exportable via Web Share API / PNG download for WhatsApp Status or X.

---

## 6. V2+ Gamification Backlog (Saved for Later)

> Deliberately deferred from V1 to keep launch clean and focused:
- **Daily 3 Quests + Mystery Loot Crate** (finish 3 rotating daily bounties → random 10–50 coins or 1 gem)
- **"Zero-Spend Day" Bonus** (+15 coins when user logs a zero-spend day)
- **Combo Multiplier** (`x1.5` coins after 3 consecutive tasks in a session)
- **Subtle Web Audio Synth Chimes** (zero-asset tactile completion sounds)
- **Habitica-style RPG Avatar HP & Weekly "Deadline Boss" Fights**
- **Friend-Only / Dev-Circle Leaderboards** (opt-in invite codes)
- **Custom Ape Mascot Expression Packs & Lottie Celebrations**

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
