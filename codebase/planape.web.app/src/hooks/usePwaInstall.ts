import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const SESSION_KEY = 'planape_session_count';
const DISMISS_KEY = 'planape_install_dismissed_until';

export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    const count = Number(localStorage.getItem(SESSION_KEY) || '0') + 1;
    localStorage.setItem(SESSION_KEY, String(count));

    const dismissedUntil = Number(localStorage.getItem(DISMISS_KEY) || '0');
    const canShowBySession = count >= 3 && Date.now() > dismissedUntil;

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (canShowBySession) {
        setShowBanner(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const install = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setShowBanner(false);
  };

  const dismiss = () => {
    // Snooze for 7 days
    localStorage.setItem(DISMISS_KEY, String(Date.now() + 7 * 86400 * 1000));
    setShowBanner(false);
  };

  return { canInstall: Boolean(deferredPrompt), showBanner, install, dismiss };
}
