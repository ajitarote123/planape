import { AnimatePresence, motion } from 'framer-motion';
import { useRpgStore } from '@/store/rpgStore';

export function FlyingParticles() {
  const particles = useRpgStore((s) => s.flyingParticles);

  return (
    <div className="pointer-events-none fixed inset-0 z-[110] overflow-hidden" aria-hidden="true">
      <AnimatePresence>
        {particles.map((p) => {
          const isCoin = p.kind === 'coin';
          const targetX = typeof window !== 'undefined' ? window.innerWidth * 0.58 - p.x : 80;
          const targetY = 18 - p.y;

          return (
            <motion.div
              key={p.id}
              initial={{ x: p.x - 24, y: p.y - 16, scale: 0.7, opacity: 0 }}
              animate={{
                x: [p.x - 24, p.x + targetX * 0.35, p.x + targetX],
                y: [p.y - 16, p.y - 42, p.y + targetY],
                scale: [0.85, 1.15, 0.75],
                opacity: [0, 1, 1, 0],
              }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
              className={`fixed left-0 top-0 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-extrabold shadow-md font-mono num-tabular ${
                isCoin
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-indigo-500 text-white'
              }`}
            >
              <span>{isCoin ? '🪙' : '⚡'}</span>
              <span>
                +{p.amount} {isCoin ? '' : 'XP'}
              </span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
