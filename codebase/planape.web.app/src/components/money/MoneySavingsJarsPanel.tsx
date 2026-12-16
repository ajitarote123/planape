import { useState, type FormEvent } from 'react';
import { Pencil, PiggyBank, Plus, Sparkles, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { PrivacyAmount } from '@/components/common/PrivacyAmount';
import { CURRENCY_OPTIONS } from '@/constants/categories';
import { useSoundEffects } from '@/hooks/useSoundEffects';
import { safeRandomUuid } from '@/lib/crypto';
import { restoreSavingsJarLocal, saveSavingsJarLocal } from '@/lib/db';
import { parseMajorToPaise } from '@/lib/format';
import { syncWithCloud } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useMoneyStore } from '@/store/moneyStore';
import type { SavingsJarItem } from '@/types';

interface MoneySavingsJarsPanelProps {
  jars: SavingsJarItem[];
}

const JAR_PRESETS = [
  { name: 'Emergency Fund', icon: '🛡️', targetMajor: '25000', color: '#10B981' },
  { name: 'Weekend Trip', icon: '✈️', targetMajor: '12000', color: '#06B6D4' },
  { name: 'Tech & Gear', icon: '💻', targetMajor: '35000', color: '#6366F1' },
] as const;

export function MoneySavingsJarsPanel({ jars }: MoneySavingsJarsPanelProps) {
  const currency = useMoneyStore((s) => s.currency);
  const isCloudBacked = useAuthStore((s) => s.isCloudBacked);
  const { onCoinEarn, onChestOpen } = useSoundEffects();

  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🏺');
  const [targetInput, setTargetInput] = useState('');
  const [customDepositJarId, setCustomDepositJarId] = useState<string | null>(null);
  const [customDepositInput, setCustomDepositInput] = useState('');
  const [editingJarId, setEditingJarId] = useState<string | null>(null);
  const [editJarIcon, setEditJarIcon] = useState('🏺');
  const [editJarName, setEditJarName] = useState('');
  const [editJarTarget, setEditJarTarget] = useState('');

  const currencyMeta = CURRENCY_OPTIONS.find((c) => c.code === currency) ?? CURRENCY_OPTIONS[0];

  const createJar = async (
    jarName: string,
    jarIcon: string,
    targetMajor: string,
    color = '#10B981',
  ): Promise<boolean> => {
    const targetPaise = parseMajorToPaise(targetMajor);
    if (!jarName.trim() || targetPaise <= 0) {
      toast.error('Provide a jar name and positive target.');
      return false;
    }
    try {
      const now = new Date().toISOString();
      await saveSavingsJarLocal({
        uuid: safeRandomUuid(),
        name: jarName.trim(),
        target_paise: targetPaise,
        saved_paise: 0,
        icon: jarIcon,
        color,
        created_at: now,
        updated_at: now,
        deleted_at: null,
      });
      toast.success(`Created "${jarName.trim()}" jar!`);
      if (isCloudBacked) {
        void syncWithCloud();
      }
      return true;
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create savings jar.');
      return false;
    }
  };

  const handleSubmitNew = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await createJar(name, icon, targetInput);
    if (ok) {
      setName('');
      setTargetInput('');
    }
  };

  const handleAddFunds = async (jar: SavingsJarItem, deltaPaise: number) => {
    if (deltaPaise <= 0) {
      toast.error('Enter an amount greater than 0 to add.');
      return;
    }
    try {
      const wasComplete = jar.saved_paise >= jar.target_paise;
      const nextSaved = jar.saved_paise + deltaPaise;
      await saveSavingsJarLocal({ ...jar, saved_paise: nextSaved });

      if (!wasComplete && nextSaved >= jar.target_paise) {
        onChestOpen();
        toast.success(`🎉 "${jar.name}" jar reached 100% goal!`);
      } else {
        onCoinEarn();
        toast.success(`Added to ${jar.name}`);
      }
      setCustomDepositJarId(null);
      setCustomDepositInput('');
      if (isCloudBacked) {
        void syncWithCloud();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add funds to jar.');
    }
  };

  const handleDeleteJar = async (jar: SavingsJarItem) => {
    try {
      await saveSavingsJarLocal({ ...jar, deleted_at: new Date().toISOString() });
      toast(
        (t) => (
          <div className="flex items-center gap-2 text-sm font-semibold">
            <span>Removed &ldquo;{jar.name}&rdquo; jar</span>
            <button
              type="button"
              onClick={() => {
                void restoreSavingsJarLocal(jar.uuid).then(() => {
                  if (isCloudBacked) void syncWithCloud();
                });
                toast.dismiss(t.id);
              }}
              className="font-extrabold text-emerald-600 dark:text-emerald-400 underline"
            >
              Undo
            </button>
          </div>
        ),
        { duration: 5000 },
      );
      if (isCloudBacked) {
        void syncWithCloud();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not delete savings jar.');
    }
  };

  const handleSaveJarEdit = async (jar: SavingsJarItem, e: FormEvent) => {
    e.preventDefault();
    const cleanName = editJarName.trim();
    const targetPaise = parseMajorToPaise(editJarTarget);
    if (!cleanName || targetPaise <= 0) {
      toast.error('Enter a valid jar name and target amount.');
      return;
    }
    try {
      await saveSavingsJarLocal({
        ...jar,
        name: cleanName,
        icon: editJarIcon.trim() || '🏺',
        target_paise: targetPaise,
      });
      setEditingJarId(null);
      toast.success(`Updated "${cleanName}"`);
      if (isCloudBacked) {
        void syncWithCloud();
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update jar.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Quick Creator */}
      <form onSubmit={handleSubmitNew} className="card-tactile p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-text-primary">Savings Jars</h3>
            <p className="text-xs text-text-secondary">
              Ring-fence money for Emergency, Trips, or goals — encrypted on-device.
            </p>
          </div>
          <PiggyBank className="h-5 w-5 text-accent-primary" />
        </div>

        {/* Starter Presets */}
        <div className="flex flex-wrap gap-1.5">
          {JAR_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              onClick={() => void createJar(preset.name, preset.icon, preset.targetMajor, preset.color)}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-bg-secondary/70 px-2.5 py-1 text-xs font-bold text-text-secondary hover:border-accent-primary hover:text-text-primary transition-colors"
            >
              <span>{preset.icon}</span>
              <span>+ {preset.name}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[64px_1fr_140px_auto]">
          <input
            type="text"
            maxLength={4}
            value={icon}
            onChange={(e) => setIcon(e.target.value || '🏺')}
            aria-label="Jar emoji"
            className="rounded-2xl border border-border bg-bg-primary px-3 py-2 text-center text-base"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jar name (e.g. Goa Trip)"
            aria-label="Jar name"
            required
            className="rounded-2xl border border-border bg-bg-primary px-3.5 py-2 text-sm font-semibold text-text-primary focus:border-accent-primary focus:outline-none"
          />
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-text-muted">
              {currencyMeta.symbol}
            </span>
            <input
              type="number"
              min="1"
              step="any"
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              placeholder="Target"
              aria-label="Jar target amount"
              required
              className="w-full rounded-2xl border border-border bg-bg-primary py-2 pl-8 pr-3 font-mono text-sm font-bold text-text-primary focus:border-accent-primary focus:outline-none"
            />
          </div>
          <button type="submit" className="btn-tactile-primary px-4 py-2 text-xs">
            <Plus className="h-4 w-4" />
            <span>Create Jar</span>
          </button>
        </div>
      </form>

      {/* Active Jars */}
      {jars.length === 0 ? (
        <div className="card-tactile p-6 text-center text-xs text-text-secondary">
          No Savings Jars yet. Tap a preset above (Emergency Fund or Weekend Trip) to start in 1 tap.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {jars.map((jar) => {
            const pct =
              jar.target_paise > 0
                ? Math.min(100, Math.round((jar.saved_paise / jar.target_paise) * 100))
                : 0;
            const isComplete = jar.saved_paise >= jar.target_paise && jar.target_paise > 0;
            const isDepositingCustom = customDepositJarId === jar.uuid;

            return (
              <div key={jar.uuid} className="card-tactile p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500/15 text-xl">
                      {jar.icon || '🏺'}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-extrabold text-text-primary">{jar.name}</p>
                        {isComplete && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400">
                            <Sparkles className="h-2.5 w-2.5" />
                            Goal Met
                          </span>
                        )}
                      </div>
                      <p className="text-xs font-semibold text-text-muted">
                        <PrivacyAmount paise={jar.saved_paise} /> /{' '}
                        <PrivacyAmount paise={jar.target_paise} />
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        if (editingJarId === jar.uuid) {
                          setEditingJarId(null);
                        } else {
                          setEditingJarId(jar.uuid);
                          setEditJarIcon(jar.icon || '🏺');
                          setEditJarName(jar.name);
                          setEditJarTarget(String(jar.target_paise / 100));
                        }
                      }}
                      aria-label={`Edit ${jar.name} jar`}
                      className="rounded-lg p-1 text-text-muted hover:text-accent-primary"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteJar(jar)}
                      aria-label={`Delete ${jar.name} jar`}
                      className="rounded-lg p-1 text-text-muted hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {editingJarId === jar.uuid && (
                  <form
                    onSubmit={(e) => void handleSaveJarEdit(jar, e)}
                    className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-bg-secondary/60 p-2.5"
                  >
                    <input
                      type="text"
                      maxLength={4}
                      value={editJarIcon}
                      onChange={(e) => setEditJarIcon(e.target.value)}
                      aria-label="Edit jar emoji"
                      className="w-11 rounded-xl border border-border bg-bg-primary px-2 py-1.5 text-center text-base"
                    />
                    <input
                      type="text"
                      value={editJarName}
                      onChange={(e) => setEditJarName(e.target.value)}
                      aria-label="Edit jar name"
                      required
                      className="min-w-0 flex-1 rounded-xl border border-border bg-bg-primary px-2.5 py-1.5 text-sm font-semibold text-text-primary"
                    />
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={editJarTarget}
                      onChange={(e) => setEditJarTarget(e.target.value)}
                      aria-label="Edit jar target"
                      required
                      className="w-24 rounded-xl border border-border bg-bg-primary px-2.5 py-1.5 font-mono text-sm font-bold text-text-primary"
                    />
                    <button type="submit" className="btn-tactile-primary px-3 py-1.5 text-xs">
                      Save
                    </button>
                  </form>
                )}

                <div className="h-2.5 w-full overflow-hidden rounded-full bg-bg-secondary">
                  <div
                    className="h-full rounded-full bg-accent-primary transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-xs font-extrabold text-accent-primary">
                    {pct}% saved
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleAddFunds(jar, 50_000)}
                      className="rounded-xl border border-border bg-bg-secondary px-2.5 py-1 font-mono text-xs font-bold text-text-primary hover:border-accent-primary"
                    >
                      +{currencyMeta.symbol}500
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAddFunds(jar, 100_000)}
                      className="rounded-xl border border-border bg-bg-secondary px-2.5 py-1 font-mono text-xs font-bold text-text-primary hover:border-accent-primary"
                    >
                      +{currencyMeta.symbol}1k
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCustomDepositJarId(isDepositingCustom ? null : jar.uuid)
                      }
                      className="rounded-xl border border-accent-primary/40 bg-accent-primary/10 px-2.5 py-1 text-xs font-bold text-accent-primary"
                    >
                      Custom
                    </button>
                  </div>
                </div>

                {isDepositingCustom && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={customDepositInput}
                      onChange={(e) => setCustomDepositInput(e.target.value)}
                      placeholder="Amount to add"
                      className="flex-1 rounded-xl border border-border bg-bg-primary px-3 py-1.5 font-mono text-xs font-bold text-text-primary focus:border-accent-primary focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddFunds(jar, parseMajorToPaise(customDepositInput))}
                      className="btn-tactile-primary px-3 py-1.5 text-xs"
                    >
                      Add
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
