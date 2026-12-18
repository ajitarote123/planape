import { registerSW } from 'virtual:pwa-register';
import { isInAppBrowser } from '@/lib/firebase';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __planapeInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

const BANNER_DISMISS_KEY = 'planape-pwa-banner-dismissed-v1';

interface PwaSnapshot {
  canInstall: boolean;
  isInstalled: boolean;
  isIosSafari: boolean;
  isInApp: boolean;
  swRegistered: boolean;
  needRefresh: boolean;
  bannerDismissed: boolean;
}

type Listener = () => void;

const listeners = new Set<Listener>();
let initialized = false;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;

function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.matchMedia?.('(display-mode: window-controls-overlay)').matches ||
    Boolean((window.navigator as unknown as { standalone?: boolean }).standalone)
  );
}

function checkIsIosSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) &&
    !/crios|fxios|edgios|opios/i.test(navigator.userAgent)
  );
}

function readBannerDismissed(): boolean {
  try {
    return localStorage.getItem(BANNER_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

let state: PwaSnapshot = {
  canInstall: false,
  isInstalled: checkIsStandalone(),
  isIosSafari: checkIsIosSafari() && !checkIsStandalone(),
  isInApp: isInAppBrowser(),
  swRegistered: false,
  needRefresh: false,
  bannerDismissed: readBannerDismissed(),
};

function emit(patch: Partial<PwaSnapshot>) {
  state = { ...state, ...patch };
  state = {
    ...state,
    canInstall: Boolean(deferredPrompt) && !state.isInstalled,
    isIosSafari: checkIsIosSafari() && !state.isInstalled,
  };
  listeners.forEach((listener) => listener());
}

export function initPwaInstall(): void {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (window.__planapeInstallPrompt) {
    deferredPrompt = window.__planapeInstallPrompt;
    emit({});
  }

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    window.__planapeInstallPrompt = deferredPrompt;
    emit({});
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    window.__planapeInstallPrompt = null;
    emit({ isInstalled: true });
  });

  if (window.matchMedia) {
    const mql = window.matchMedia('(display-mode: standalone)');
    const onChange = () => emit({ isInstalled: checkIsStandalone() });
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange);
    }
  }

  try {
    updateSWFn = registerSW({
      immediate: true,
      onRegisteredSW() {
        emit({ swRegistered: true });
      },
      onNeedRefresh() {
        emit({ needRefresh: true });
      },
      onOfflineReady() {
        emit({ swRegistered: true });
      },
    });
  } catch {
    // Ignore SW registration failure on unsupported/insecure contexts
  }
}

export function subscribePwaInstall(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPwaInstallSnapshot(): PwaSnapshot {
  return state;
}

export async function promptPwaInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  if (!deferredPrompt) return 'unavailable';
  const promptEvent = deferredPrompt;
  await promptEvent.prompt();
  const choice = await promptEvent.userChoice;
  deferredPrompt = null;
  window.__planapeInstallPrompt = null;
  emit({ isInstalled: choice.outcome === 'accepted' ? true : state.isInstalled });
  return choice.outcome;
}

export async function applyPwaUpdate(): Promise<void> {
  if (updateSWFn) {
    await updateSWFn(true);
  } else if (typeof window !== 'undefined') {
    window.location.reload();
  }
}

export function dismissPwaInstallBanner(): void {
  try {
    localStorage.setItem(BANNER_DISMISS_KEY, '1');
  } catch {
    // Ignore storage error
  }
  emit({ bannerDismissed: true });
}
