import { Download, Smartphone, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { usePwaInstall } from '@/hooks/usePwaInstall';

export function PwaInstallBanner() {
  const { canInstall, isInstalled, isIosSafari, bannerDismissed, promptInstall, dismissBanner } =
    usePwaInstall();

  if (isInstalled || bannerDismissed || (!canInstall && !isIosSafari)) {
    return null;
  }

  const handleInstall = async () => {
    const accepted = await promptInstall();
    if (accepted) {
      toast.success('PlanApe installed!');
    }
  };

  return (
    <div className="card-tactile relative border-accent-primary/35 bg-accent-primary/[0.07] px-3.5 py-3">
      <button
        type="button"
        onClick={dismissBanner}
        aria-label="Dismiss install prompt"
        className="absolute right-2 top-2 rounded-xl p-1.5 text-text-muted hover:bg-bg-card/80 hover:text-text-primary transition-colors"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="flex flex-wrap items-center justify-between gap-2.5 pr-7">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-accent-primary text-white">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-extrabold text-text-primary">Install PlanApe App</p>
            <p className="text-xs sm:text-sm text-text-secondary">
              {canInstall
                ? 'Add to your home screen or desktop for instant offline speed.'
                : 'In Safari, tap Share ⬆️ then “Add to Home Screen” for full offline mode.'}
            </p>
          </div>
        </div>

        {canInstall && (
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="btn-tactile-primary shrink-0 px-3.5 py-2 text-xs sm:text-sm"
          >
            <Download className="h-4 w-4" />
            <span>Install App</span>
          </button>
        )}
      </div>
    </div>
  );
}
