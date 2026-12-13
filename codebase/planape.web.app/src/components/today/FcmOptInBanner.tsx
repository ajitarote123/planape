import { useState } from 'react';
import { Bell, Loader2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { getSanctumToken, userApi } from '@/lib/api';
import { requestFcmPushToken } from '@/lib/firebase';
import { useNotificationStore } from '@/store/notificationStore';
import { useProgressionStore } from '@/store/progressionStore';

const DISMISS_KEY = 'planape-fcm-banner-dismissed-v2';

export function FcmOptInBanner() {
  const isUnlocked = useProgressionStore((s) => s.isUnlocked);
  const pushPermission = useNotificationStore((s) => s.pushPermission);
  const fcmRegistered = useNotificationStore((s) => s.fcmRegistered);
  const setPushPermission = useNotificationStore((s) => s.setPushPermission);
  const setFcmRegistered = useNotificationStore((s) => s.setFcmRegistered);

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(false);

  if (
    !isUnlocked('schedule') ||
    dismissed ||
    fcmRegistered ||
    pushPermission === 'granted' ||
    pushPermission === 'denied' ||
    pushPermission === 'unsupported'
  ) {
    return null;
  }

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Ignore storage error
    }
  };

  const handleEnablePush = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const token = await requestFcmPushToken();
      if (typeof Notification !== 'undefined') {
        setPushPermission(Notification.permission);
      }

      if (token && getSanctumToken()) {
        await userApi.registerFcmToken(token, 'web');
        await userApi.updateProfile({ notifications_enabled: true });
        setFcmRegistered(true);
        toast.success('Push reminders are active!');
      } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        if (getSanctumToken()) {
          await userApi.updateProfile({ notifications_enabled: true }).catch(() => {});
        }
        setFcmRegistered(true);
        toast.success('Browser reminder permission enabled!');
      } else {
        toast('Reminder permission was not granted.');
      }
    } catch {
      toast.error('Could not enable push reminders on this browser.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card-tactile relative border-indigo-500/30 bg-indigo-500/10 p-3.5">
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss reminder prompt"
        className="absolute right-2.5 top-2.5 rounded-xl p-1 text-text-muted hover:bg-bg-card/80 hover:text-text-primary transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between pr-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-indigo-500 text-white">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-extrabold text-text-primary">
              Turn on gentle task & streak reminders?
            </p>
            <p className="text-[11px] text-text-secondary">
              Never miss a due time or break a streak accidentally.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleEnablePush}
          disabled={loading}
          className="btn-tactile-secondary shrink-0 px-3 py-1.5 text-xs font-bold"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Enabling...</span>
            </>
          ) : (
            <>
              <Bell className="h-3.5 w-3.5 text-indigo-500" />
              <span>Enable Reminders</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
