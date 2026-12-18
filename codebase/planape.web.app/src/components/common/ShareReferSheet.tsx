import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { ShareReferCard } from '@/components/common/ShareReferCard';

interface ShareReferSheetProps {
  open: boolean;
  onClose: () => void;
}

export function ShareReferSheet({ open, onClose }: ShareReferSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="sheet-backdrop z-[110]"
          role="dialog"
          aria-modal="true"
          aria-label="Share and refer PlanApe"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="sheet-panel space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
                Invite Friends
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close share dialog"
                className="rounded-xl p-1.5 text-text-muted hover:bg-bg-secondary hover:text-text-primary transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <ShareReferCard className="border-0 shadow-none p-0 sm:p-0 bg-transparent" />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
