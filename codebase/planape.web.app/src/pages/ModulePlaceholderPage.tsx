import { Link } from 'react-router-dom';

export function ModulePlaceholderPage({
  title,
  phase,
  summary,
}: {
  title: string;
  phase: string;
  summary: string;
}) {
  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-border bg-bg-card p-6">
      <span className="rounded-full bg-accent-primary/15 px-2.5 py-1 text-[11px] font-bold text-accent-primary">
        {phase} Ready in Scaffold
      </span>
      <h1 className="mt-3 text-xl font-extrabold">{title}</h1>
      <p className="mt-2 text-sm text-text-secondary">{summary}</p>
      <Link
        to="/"
        className="mt-5 inline-flex rounded-xl bg-accent-primary px-4 py-2 text-xs font-bold text-white"
      >
        Back to Checklist
      </Link>
    </div>
  );
}
