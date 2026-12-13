# 🖥️ PlanApe — Dashboard & UI Design Plan

---

## 1. Navigation & Screen Model: Task-First Always

1. **`/` is ALWAYS Tasks (Checklist):** Opening PlanApe drops the user straight into Today's MITs (up to 3 pinned focus tasks), Quick Add bar (with inline smart pill detection), and task list.
2. **Separate `/dashboard` Tab:** Unlocks once **2+ modules** are active (e.g., Tasks + Finance or Tasks + Habits), showing clean modern Recharts graphs without getting in the way of quick task entry.
3. **Privacy Blur Mode:** One-click eye toggle (`👁️ / 🙈`) in the header blurs all `₹` amounts across Dashboard & Finance views for working safely in cafes or during calls.

---

## 2. Dashboard Layout (`/dashboard`)

### Desktop Grid
```
┌────────────────────────────────────────────────────────┐
│  🔥 23d Streak (❄️2)   🪙 420   💎 8   🥷 Level 4 [👁️]  │
├──────────────────────────┬─────────────────────────────┤
│  📊 Income vs Expense    │  🍩 Expense Breakdown       │
│  (6-Month Grouped Bar)   │  (Category Donut + ₹ Total) │
├──────────────────────────┼─────────────────────────────┤
│  📈 Savings Rate Trend   │  ✅ Weekly Task Velocity    │
│  (Line Chart + % KPI)    │  (Completion Ring + MITs)   │
├──────────────────────────┴─────────────────────────────┤
│  🔥 Habit Consistency Heatmap + Category Budget Bars   │
└────────────────────────────────────────────────────────┘
```

*Note: Widgets dynamically render ONLY for modules the user has unlocked — zero empty placeholder boxes!*

---

## 3. V1 Built-In Skins (4 Themes + Light/Dark Toggle)

All themes operate via CSS custom properties (`data-theme` + `.dark` class) so switching is instant with zero JS overhead:

| Skin | Default Mode | Palette Highlights | Unlock |
|------|-------------|-------------------|--------|
| `classic-jungle` | Light & Dark | Jungle Emerald (`#10B981`), Gold (`#F59E0B`), Slate surfaces | Free |
| `midnight-hustle` | Dark | Deep Indigo (`#0F172A`), Neon Rose (`#F43F5E`), Electric Violet | 10 Gems / 250 Coins |
| `desi-gold` | Dark | Forest Charcoal (`#0B1F17`), Saffron Gold (`#F59E0B`), Warm Ivory | 8 Gems / 200 Coins |
| `matrix-terminal` | Dark | Obsidian (`#050A06`), Phosphor Green (`#22C55E`), Monospace badges | 12 Gems / 300 Coins |

---

## 4. Motion & Asset Discipline (V1)

- **Icons:** Crisp `lucide-react` icons + bespoke minimal geometric Ape SVG (`planape-logo.svg`).
- **Animations:** Subtle Framer Motion transitions (checkbox strike, `+5 🪙` float-up, streak flame pulse, smooth modal/drawer transitions).
- **Accessibility:** Respect `prefers-reduced-motion`, WCAG AA contrast, 44×44px mobile touch targets, keyboard shortcuts (`/` or `n` to quick-add task).

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
