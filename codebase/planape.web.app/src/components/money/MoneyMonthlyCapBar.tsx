import { useState } from 'react';
import { Check, Eye, EyeOff, Pencil, ShieldCheck, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { PrivacyAmount } from '@/components/common/PrivacyAmount';
import { CURRENCY_OPTIONS } from '@/constants/categories';
import { userApi } from '@/lib/api';
import { cn } from '@/lib/cn';
import { parseMajorToPaise } from '@/lib/format';
import { markSettingsDirty } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';

interface MoneyMonthlyCapBarProps {
  spentPaise: number;
  monthLabel: string;
}

export function MoneyMonthlyCapBar({ spentPaise, monthLabel }: MoneyMonthlyCapBarProps) {
  const currency = useMoneyStore((s) => s.currency);
  const monthlySpendLimitPaise = useMoneyStore((s) => s.monthlySpendLimitPaise);
  const privacyBlur = useMoneyStore((s) => s.privacyBlur);
  const togglePrivacyBlur = useMoneyStore((s) => s.togglePrivacyBlur);
  const setMonthlySpendLimitPaise = useMoneyStore((s) => s.setMonthlySpendLimitPaise);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);

  const [editing, setEditing] = useState(false);
  const [draftMajor, setDraftMajor] = useState('');

  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === currency) ?? CURRENCY_OPTIONS[0];
  const limit = Math.max(1, monthlySpendLimitPaise);
  const pct = Math.min(100, Math.round((spentPaise / limit) * 100));
  const isOver = spentPaise > monthlySpendLimitPaise && monthlySpendLimitPaise > 0;
  const isWarning = !isOver && pct >= 80;

  const openEditor = () => {
    setDraftMajor(String(Math.round(monthlySpendLimitPaise / 100)));
    setEditing(true);
  };

  const saveLimit = async () => {
    const nextPaise = parseMajorToPaise(draftMajor);
    if (nextPaise <= 0) {
      toast.error('Please enter a monthly limit above 0.');
      return;
    }
    setMonthlySpendLimitPaise(nextPaise);
    setEditing(false);
    toast.success('Monthly spend limit updated');
    if (isCloudBacked) {
      void userApi.updateProfile({ monthly_spend_limit_paise: nextPaise }).catch(() => {
        markSettingsDirty();
      });
    } else {
      markSettingsDirty();
    }
  };

  const handleTogglePrivacy = () => {
    const nextBlur = !privacyBlur;
    togglePrivacyBlur();
    if (isCloudBacked) {
      void userApi.updateProfile({ privacy_blur: nextBlur }).catch(() => {
        markSettingsDirty();
      });
    } else {
      markSettingsDirty();
    }
  };

  return (
    <div className="card-tactile p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
            {monthLabel} Spend Limit
          </span>
          <span
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"
            title="Amounts are encrypted with AES-256-GCM before cloud sync"
          >
            <ShieldCheck className="h-3 w-3" />
            E2EE
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleTogglePrivacy}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-bold transition-colors',
              privacyBlur
                ? 'border-accent-primary/40 bg-accent-primary/10 text-accent-primary'
                : 'border-border bg-bg-secondary text-text-secondary hover:text-text-primary',
            )}
            aria-label={privacyBlur ? 'Disable privacy blur' : 'Enable privacy blur'}
          >
            {privacyBlur ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{privacyBlur ? 'Hidden' : 'Blur'}</span>
          </button>

          {!editing && (
            <button
              type="button"
              onClick={openEditor}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-bg-secondary px-2.5 py-1 text-xs font-bold text-text-secondary hover:text-text-primary"
            >
              <Pencil className="h-3 w-3" />
              <span>Cap</span>
            </button>
          )}
        </div>
      </div>

      {editing ? (
        <div className="mt-3 flex items-center gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-text-muted">
              {currencyMeta.symbol}
            </span>
            <input
              type="number"
              min="1"
              step="any"
              value={draftMajor}
              onChange={(e) => setDraftMajor(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void saveLimit();
                if (e.key === 'Escape') setEditing(false);
              }}
              placeholder="20000"
              autoFocus
              className="w-full rounded-xl border border-border bg-bg-primary py-2 pl-8 pr-3 font-mono text-sm font-bold text-text-primary focus:border-accent-primary focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void saveLimit()}
            className="btn-tactile-primary px-3 py-2 text-xs"
            aria-label="Save monthly limit"
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="btn-tactile-secondary px-3 py-2 text-xs"
            aria-label="Cancel edit"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <>
          <div className="mt-2.5 flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-1.5">
              <PrivacyAmount
                paise={spentPaise}
                className={cn(
                  'text-2xl font-extrabold',
                  isOver
                    ? 'text-rose-600 dark:text-rose-400'
                    : isWarning
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-text-primary',
                )}
              />
              <span className="text-xs font-semibold text-text-muted">
                of <PrivacyAmount paise={monthlySpendLimitPaise} />
              </span>
            </div>

            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 font-mono text-xs font-extrabold num-tabular',
                isOver
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                  : isWarning
                    ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
              )}
            >
              {isOver ? `${Math.round((spentPaise / limit) * 100)}% · Over cap` : `${pct}% used`}
            </span>
          </div>

          <div className="mt-3 h-3 w-full overflow-hidden rounded-full bg-bg-secondary">
            <div
              className={cn(
                'h-full rounded-full transition-all duration-300',
                isOver ? 'bg-rose-500' : isWarning ? 'bg-amber-500' : 'bg-accent-primary',
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
        </>
      )}
    </div>
  );
}
