# 💰 PlanApe — Finance & Accounting Module

---

## 1. V1 Design Philosophy: Fast Unified Cashbook

Indian freelance devs don't want complex double-entry bookkeeping every afternoon — they want to log **"Swiggy ₹320 UPI"** or **"Client Advance ₹40,000 Bank"** in **3 taps** and get crystal-clear monthly reports.

**Key V1 Decisions:**
- **Unified Cashbook:** Single running cashflow ledger with an optional `payment_method` tag (`UPI`, `Bank`, `Card`, `Cash`) — NO multi-wallet opening balances or inter-account transfer math in V1.
- **Paise Storage:** All amounts stored as integers in paise (`BIGINT amount_paise`) on backend to avoid rounding bugs.
- **Privacy Blur Toggle:** Header eye icon blurs all ₹ figures instantly for working in cafes or screen sharing.

---

## 2. V1 Quick Transaction Entry UX

```
Tap "+ Log Money" (or inline smart pill from Checklist) →
  1. Toggle [Income / Expense]
  2. Enter ₹ amount (auto-focused numeric keypad)
  3. Pick Category (smart top-6 chips + full dropdown)
  Optional: Payment Method (UPI / Bank / Card / Cash), Note, Recurring toggle
  → Save (works offline in Dexie!) → +3 coins
```

---

## 3. Indian Freelancer Preset Categories

**Income:**
- Project Payment
- Advance / Deposit
- Monthly Retainer
- Consultation Fee
- Referral / Bonus
- Side Income / Other

**Expense:**
- Software & Cloud (AWS, Domains, AI tools)
- Internet & Mobile
- Food & Delivery
- Transport & Fuel
- Rent & Utilities
- Co-working & Equipment
- Learning & Courses
- Health & Fitness
- Entertainment & Shopping
- Savings / SIP Transfer
- Other Expense

---

## 4. V1 Budgets, Reports & Charts

### Category Budgets
- Set monthly ₹ limit per expense category (e.g. Food: `₹8,000/mo`, Software: `₹5,000/mo`).
- Progress bars turn **Amber at 80%** (triggers in-app + FCM alert if signed in) and **Coral at 100%**.

### Reports & Visualizations
1. **Monthly P&L Card:** Total Income, Total Expenses, Net Savings, Savings Rate `%`
2. **Income vs. Expense Grouped Bar Chart (6 months)** (Recharts)
3. **Expense Breakdown Donut Chart** (by category, clickable filter)
4. **Savings Rate Trend Line** (month-over-month trajectory)
5. **CSV Export:** Clean UTF-8 CSV download (`date, type, category, payment_method, amount_inr, note`) for sharing with a CA or opening in Excel.

---

## 5. V2+ Finance Backlog (Deferred Past V1)

> Captured cleanly for future phases once V1 cashbook retention is validated:
- **Multi-Wallet / Bank Account Balances** (HDFC, ICICI, Cash, Credit Card + transfers)
- **Server-Side DomPDF GST Invoice Generator** (line items, PAN/GSTIN, UPI QR, auto-log Paid)
- **Client CRM & Client-Wise Revenue Tracking**
- **GST Register & 10% TDS (Form 16A) Register**
- **Multi-Currency Support** (`USD/EUR/GBP -> INR` exchange tracking)
- **Advance Tax Estimator (30%) & Burn Runway Calculator**
- **Voice / SMS / UPI Notification Auto-Import**

---

> **Document Status:** ✅ Finalized  
> **Last Updated:** 2026-12-08
