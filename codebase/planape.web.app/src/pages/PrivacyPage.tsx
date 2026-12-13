import { ArrowLeft, Lock, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';

export function PrivacyPage() {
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
          <ShieldCheck className="h-6 w-6" />
          <span className="text-xs font-extrabold uppercase tracking-wider">Privacy Policy</span>
        </div>

        <h1 className="text-2xl font-extrabold text-text-primary">
          Your Plans &amp; Money Belong Exclusively to You
        </h1>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-text-primary flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-emerald-500" />
            <span>1. Client-Side End-to-End Encryption (E2EE)</span>
          </h2>
          <p>
            Task titles, notes, subtasks, habit names, cashbook amounts, categories, payment tags, budgets, and savings jars are encrypted inside your browser using AES-256-GCM before ever leaving your device. PlanApe servers only store opaque ciphertext envelopes and minimal non-PII sync timestamps.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-text-primary">
            2. Guest-First &amp; Anonymous Cloud Backups
          </h2>
          <p>
            You can use PlanApe offline as a Local Guest in IndexedDB with zero account required. Optional Anonymous Cloud Backup uses an ECDSA P-256 cryptographic keypair stored in your downloadable <code className="font-mono text-xs">.planape</code> Identity File — no email or phone number needed.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-text-primary">
            3. Opt-In Public Profile
          </h2>
          <p>
            Public <code className="font-mono text-xs">/@handle</code> pages are disabled by default. Even if you opt in to share your level, streak, Rep+, badges, and Ape outfit, your encrypted tasks, habits, and money ledger are never exposed.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-extrabold text-text-primary">
            4. Export &amp; Immediate Deletion
          </h2>
          <p>
            You can export your complete JSON or UTF-8 CSV cashbook data or permanently delete your cloud account and local IndexedDB vault anytime from{' '}
            <Link to="/settings" className="font-bold text-accent-primary underline">
              Settings
            </Link>
            .
          </p>
        </section>
      </article>
    </div>
  );
}
