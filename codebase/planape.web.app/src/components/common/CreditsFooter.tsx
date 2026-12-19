import { ArrowUpRight, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CREDIT_PARTNERS } from '@/lib/share';

interface CreditsFooterProps {
  onOpenShare?: () => void;
}

export function CreditsFooter({ onOpenShare }: CreditsFooterProps) {
  return (
    <footer className="mt-10 border-t border-border/70 pt-5 pb-3 text-center space-y-2">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-bold text-text-muted">
        {onOpenShare && (
          <>
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex items-center gap-1 text-accent-primary hover:underline"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
            <span aria-hidden="true">·</span>
          </>
        )}
        <Link to="/privacy" className="hover:text-text-primary transition-colors">
          Privacy
        </Link>
        <span aria-hidden="true">·</span>
        <Link to="/terms" className="hover:text-text-primary transition-colors">
          Terms
        </Link>
        <span aria-hidden="true">·</span>
        <Link to="/settings#credits" className="hover:text-text-primary transition-colors">
          Credits
        </Link>
      </div>

      <div className="flex flex-col items-center gap-0.5 text-xs text-text-muted">
        <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
          <a
            href={CREDIT_PARTNERS.leadFirm.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-text-secondary hover:text-accent-primary transition-colors"
          >
            {CREDIT_PARTNERS.leadFirm.name}
          </a>
          <span aria-hidden="true" className="text-text-muted/60">
            ×
          </span>
          <a
            href={CREDIT_PARTNERS.associateStudio.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-text-secondary hover:text-accent-primary transition-colors"
          >
            {CREDIT_PARTNERS.associateStudio.name}
          </a>
        </div>
        <p className="text-[11px] text-text-muted/75">Frontend Design &amp; Development</p>
      </div>
    </footer>
  );
}

export function CreditsCard() {
  const partners = [
    {
      ...CREDIT_PARTNERS.leadFirm,
      tagline: 'Product Engineering & Architecture',
      badgeClass: 'from-emerald-500 to-teal-600 text-white shadow-emerald-500/20',
      pillClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
    },
    {
      ...CREDIT_PARTNERS.associateStudio,
      tagline: 'Frontend Design & Development',
      badgeClass: 'from-indigo-500 to-violet-600 text-white shadow-indigo-500/20',
      pillClass: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
    },
  ];

  return (
    <section
      id="credits"
      className="card-tactile relative overflow-hidden p-5 sm:p-6 space-y-4"
    >
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500"
      />

      <div className="flex flex-wrap items-start justify-between gap-2 pt-0.5">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-accent-primary">
            Engineering &amp; Design
          </p>
          <h2 className="mt-0.5 text-base sm:text-lg font-extrabold text-text-primary">
            Crafted by Studio Partners
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-text-secondary leading-relaxed">
            Built by software development firm{' '}
            <a
              href={CREDIT_PARTNERS.leadFirm.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-text-primary hover:text-accent-primary underline decoration-border underline-offset-2 transition-colors"
            >
              {CREDIT_PARTNERS.leadFirm.name}
            </a>{' '}
            in association with{' '}
            <a
              href={CREDIT_PARTNERS.associateStudio.url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-text-primary hover:text-accent-primary underline decoration-border underline-offset-2 transition-colors"
            >
              {CREDIT_PARTNERS.associateStudio.name}
            </a>{' '}
            for frontend design and development.
          </p>
        </div>

        <span className="rounded-full border border-border bg-bg-secondary px-2.5 py-1 font-mono text-[11px] font-bold text-text-muted">
          PlanApe V2
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {partners.map((partner) => (
          <a
            key={partner.name}
            href={partner.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg-secondary/50 p-3.5 hover:border-accent-primary/50 hover:bg-bg-elevated transition-all"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${partner.badgeClass} font-mono text-sm font-extrabold shadow-md`}
              >
                {partner.shortCode}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-text-primary group-hover:text-accent-primary transition-colors">
                  {partner.name}
                </p>
                <span
                  className={`mt-1 inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${partner.pillClass}`}
                >
                  {partner.tagline}
                </span>
                <p className="mt-1 font-mono text-[11px] font-semibold text-text-muted">
                  {partner.domain}
                </p>
              </div>
            </div>

            <ArrowUpRight className="h-4 w-4 shrink-0 text-text-muted group-hover:text-accent-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
          </a>
        ))}
      </div>
    </section>
  );
}
