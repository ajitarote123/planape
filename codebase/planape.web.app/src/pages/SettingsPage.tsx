import { Bell, Download, LogOut, Moon, Palette, RefreshCw, Sparkles, Sun, Trash2, UserX } from 'lucide-react';
import toast from 'react-hot-toast';
import { SKIN_CATALOG } from '@/constants/skins';
import { api } from '@/lib/api';
import { db } from '@/lib/db';
import { firebaseAuth, requestFcmPushToken } from '@/lib/firebase';
import { syncPendingQueue } from '@/lib/sync';
import { useAuthStore } from '@/store/authStore';
import { useModuleStore } from '@/store/moduleStore';
import { useThemeStore } from '@/store/themeStore';

export function SettingsPage() {
  const { colorMode, toggleColorMode, activeSkin, setSkin } = useThemeStore();
  const { setFeatureLabOpen } = useModuleStore();
  const { isGuest, user, logout } = useAuthStore();

  const handleManualSync = async () => {
    if (isGuest) {
      toast('Sign in to sync with cloud');
      return;
    }
    const { synced } = await syncPendingQueue();
    toast.success(`Synced cleanly (${synced} items processed)`);
  };

  const handleCloudExport = async () => {
    try {
      const res = await api.get('/user/export');
      const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `planape-cloud-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Downloaded cloud account export');
    } catch {
      toast.error('Cloud export failed');
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Permanently delete your PlanApe cloud account and all synced data?')) {
      return;
    }
    try {
      await api.delete('/user');
      await firebaseAuth.currentUser?.delete().catch(() => undefined);
      await logout();
      toast.success('Account deleted permanently');
    } catch {
      toast.error('Please re-login recently and try again to delete your account.');
    }
  };

  const handleEnablePush = async () => {
    try {
      const fcmToken = await requestFcmPushToken();
      if (!fcmToken) {
        toast.error('Push permission denied or unsupported in this browser.');
        return;
      }
      if (!isGuest) {
        await api.post('/user/fcm-token', { token: fcmToken });
      }
      toast.success('Push reminders enabled!');
    } catch {
      toast.error('Unable to configure notifications.');
    }
  };

  const handleExportLocal = async () => {
    const [tasks, habits, transactions] = await Promise.all([
      db.tasks.toArray(),
      db.habits.toArray(),
      db.transactions.toArray(),
    ]);
    const payload = {
      exportedAt: new Date().toISOString(),
      tasks,
      habits,
      transactions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `planape-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Exported local backup JSON');
  };

  const handleClearGuestData = async () => {
    await Promise.all([
      db.tasks.clear(),
      db.subtasks.clear(),
      db.habits.clear(),
      db.habitLogs.clear(),
      db.transactions.clear(),
      db.budgets.clear(),
      db.gamificationEvents.clear(),
      db.meta.clear(),
    ]);
    toast.success('Cleared local IndexedDB records');
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="rounded-2xl border border-border bg-bg-card p-5">
        <h1 className="text-lg font-extrabold">Settings &amp; Appearance</h1>
        <p className="mt-1 text-xs text-text-secondary">
          {isGuest ? 'Guest Offline Mode' : `Signed in as ${user?.email}`}
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={toggleColorMode}
            className="flex items-center justify-between rounded-xl border border-border bg-bg-primary p-3.5 text-sm font-semibold"
          >
            <span className="flex items-center gap-2">
              {colorMode === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
              Color Mode
            </span>
            <span className="text-xs uppercase text-accent-primary">{colorMode}</span>
          </button>

          <button
            type="button"
            onClick={() => setFeatureLabOpen(true)}
            className="flex items-center justify-between rounded-xl border border-border bg-bg-primary p-3.5 text-sm font-semibold"
          >
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-accent-primary" />
              Feature Lab
            </span>
            <span className="text-xs text-text-secondary">Manage Modules</span>
          </button>

          <button
            type="button"
            onClick={handleEnablePush}
            className="flex items-center justify-between rounded-xl border border-border bg-bg-primary p-3.5 text-sm font-semibold"
          >
            <span className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-accent-gold" />
              Push Reminders
            </span>
            <span className="text-xs text-accent-primary">Configure</span>
          </button>

          <button
            type="button"
            onClick={handleExportLocal}
            className="flex items-center justify-between rounded-xl border border-border bg-bg-primary p-3.5 text-sm font-semibold"
          >
            <span className="flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export Backup
            </span>
            <span className="text-xs text-text-secondary">JSON</span>
          </button>

          {!isGuest && (
            <>
              <button
                type="button"
                onClick={handleManualSync}
                className="flex items-center justify-between rounded-xl border border-border bg-bg-primary p-3.5 text-sm font-semibold"
              >
                <span className="flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-accent-primary" />
                  Cloud Sync Now
                </span>
                <span className="text-xs text-accent-primary">Sync Pending</span>
              </button>

              <button
                type="button"
                onClick={handleCloudExport}
                className="flex items-center justify-between rounded-xl border border-border bg-bg-primary p-3.5 text-sm font-semibold"
              >
                <span className="flex items-center gap-2">
                  <Download className="h-4 w-4 text-accent-gold" />
                  Cloud Account Export
                </span>
                <span className="text-xs text-text-secondary">GDPR JSON</span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-bg-card p-5">
        <div className="flex items-center gap-2">
          <Palette className="h-4 w-4 text-accent-primary" />
          <h2 className="text-sm font-bold">Theme Skin Preview</h2>
        </div>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {SKIN_CATALOG.map((skin) => (
            <button
              key={skin.slug}
              type="button"
              onClick={() => setSkin(skin.slug)}
              className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${
                activeSkin === skin.slug
                  ? 'border-accent-primary bg-accent-primary/10'
                  : 'border-border bg-bg-primary hover:bg-bg-secondary'
              }`}
            >
              <span
                className="h-8 w-8 shrink-0 rounded-lg border border-white/20"
                style={{
                  background: `linear-gradient(135deg, ${skin.previewBg}, ${skin.previewAccent})`,
                }}
              />
              <div>
                <div className="text-xs font-bold">{skin.name}</div>
                <div className="text-[11px] text-text-muted">{skin.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-bg-card p-5">
        <button
          type="button"
          onClick={handleClearGuestData}
          className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 px-3.5 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Reset Local Cache</span>
        </button>

        {!isGuest && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 px-3.5 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10"
            >
              <UserX className="h-3.5 w-3.5" />
              <span>Delete Account</span>
            </button>
            <button
              type="button"
              onClick={logout}
              className="flex items-center gap-1.5 rounded-xl bg-bg-secondary px-4 py-2 text-xs font-bold hover:opacity-90"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
