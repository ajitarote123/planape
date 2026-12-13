import { ArrowLeft, ScrollText } from 'lucide-react';
import { Link } from 'react-router-dom';

export function TermsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link
        to="/settings"
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-text-secondary hover:text-text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to Settings</span>
      </Link>

      <article className="card-tactile p-6 sm:p-8 space-y-5 text-sm leading-relaxed text-text-secondary">
        <div className="flex items-center gap-2 text-accent-primary">
          <ScrollText className="h-6 w-6" />
          <span className="text-xs font-extrabold uppercase tracking-wider">Terms of Service</span>
        </div>

        <h1 className="text-2xl font-extrabold text-text-primary">
          Simple, Fair Terms for PlanApe
        </h1>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-text-primary">
            1. Personal Productivity &amp; Cashbook Tool
          </h2>
          <p>
            PlanApe helps you organize tasks, habits, and personal expense tracking. It is not a bank, financial advisor, payment processor, or licensed credit institution.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-text-primary">
            2. In-App Coins, Borrow Requests &amp; Rep+
          </h2>
          <p>
            PlanApe Coins, XP, Healing Potions, Streak Freezes, Boss Raids, Borrow Requests (0% interest, capped at 100 coins), and Rep+ donations are strictly virtual in-app gameplay mechanics with zero monetary value and cannot be exchanged for real currency.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-text-primary">
            3. Your Responsibility for E2EE Keys
          </h2>
          <p>
            Because your data is encrypted client-side, PlanApe cannot recover lost AES encryption keys if you wipe your device without downloading your <code className="font-mono text-xs">.planape</code> Identity File or linking an account.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-text-primary">
            4. Community Conduct
          </h2>
          <p>
            Keep public handles, borrow request reasons, and donation notes respectful. PlanApe reserves the right to hide or remove abusive public profiles.
          </p>
        </section>
      </article>
    </div>
  );
}
