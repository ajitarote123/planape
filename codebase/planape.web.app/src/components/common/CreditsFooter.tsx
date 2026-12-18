import { Code2, ExternalLink, HeartHandshake, Share2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { CREDIT_PARTNERS } from '@/lib/share';

interface CreditsFooterProps {
  onOpenShare?: () => void;
}

export function CreditsFooter({ onOpenShare }: CreditsFooterProps) {
  return (
    <footer className="mt-8 border-t border-border/70 pt-4 pb-2 text-center text-xs text-text-muted space-y-2">
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-bold">
        {onOpenShare && (
          <>
            <button
              type="button"
              onClick={onOpenShare}
              className="inline-flex items-center gap-1 text-accent-primary hover:underline"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share / Refer</span>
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
      </div>

      <p className="leading-relaxed">
        Credits:{' '}
        <a
          href={CREDIT_PARTNERS.leadFirm.url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-extrabold text-text-secondary hover:text-accent-primary underline decoration-border underline-offset-2 transition-colors"
        >
          {CREDIT_PARTNERS.leadFirm.name}
        </a>{' '}
        in association with{' '}
        <a
          href={CREDIT_PARTNERS.associateStudio.url}
          target="_blank"
          rel="noopener noreferrer"
          className="font-extrabold text-text-secondary hover:text-accent-primary underline decoration-border underline-offset-2 transition-colors"
        >
          {CREDIT_PARTNERS.associateStudio.name}
        </a>{' '}
        for frontend design and development.
      </p>
    </footer>
  );
}

interface CreditsCardProps {
  onOpenShare?: () => void;
}

export function CreditsCard({ onOpenShare }: CreditsCardProps) {
  return (
    <section className="card-tactile p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
            <Code2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-text-primary">
              Credits &amp; Studio Partners
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary mt-0.5 leading-relaxed">
              Engineered by development software firm{' '}
              <a
                href={CREDIT_PARTNERS.leadFirm.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-accent-primary hover:underline"
              >
                {CREDIT_PARTNERS.leadFirm.name}
              </a>{' '}
              in association with{' '}
              <a
                href={CREDIT_PARTNERS.associateStudio.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-extrabold text-accent-primary hover:underline"
              >
                {CREDIT_PARTNERS.associateStudio.name}
              </a>{' '}
              for frontend design and development.
            </p>
          </div>
        </div>

        {onOpenShare && (
          <button
            type="button"
            onClick={onOpenShare}
            className="btn-tactile-secondary px-3 py-1.5 text-xs shrink-0"
          >
            <HeartHandshake className="h-3.5 w-3.5 text-accent-primary" />
            <span>Refer a Friend</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <a
          href={CREDIT_PARTNERS.leadFirm.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg-secondary/60 px-3.5 py-2.5 hover:border-accent-primary/60 transition-colors"
        >
          <div>
            <p className="text-xs font-extrabold text-text-primary">
              {CREDIT_PARTNERS.leadFirm.name}
            </p>
            <p className="text-[11px] font-semibold text-text-muted">
              {CREDIT_PARTNERS.leadFirm.role} · mandalsoft.in
            </p>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-text-muted" />
        </a>

        <a
          href={CREDIT_PARTNERS.associateStudio.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-bg-secondary/60 px-3.5 py-2.5 hover:border-accent-primary/60 transition-colors"
        >
          <div>
            <p className="text-xs font-extrabold text-text-primary">
              {CREDIT_PARTNERS.associateStudio.name}
            </p>
            <p className="text-[11px] font-semibold text-text-muted">
              {CREDIT_PARTNERS.associateStudio.role} · etora.site
            </p>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-text-muted" />
        </a>
      </div>
    </section>
  );
}
