// Zero-asset Web Audio API synthesizer for tactile PlanApe feedback

let audioCtx: AudioContext | null = null;
let isMuted = false;

export function setSoundMuted(muted: boolean): void {
  isMuted = muted;
}

export function getSoundMuted(): boolean {
  return isMuted;
}

function getAudioContext(): AudioContext | null {
  if (isMuted || typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;

  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(params: {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const start = ctx.currentTime + (params.delay ?? 0);
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = params.type ?? 'sine';
    osc.frequency.setValueAtTime(params.freq, start);
    if (params.endFreq) {
      osc.frequency.exponentialRampToValueAtTime(params.endFreq, start + params.duration);
    }

    const peak = params.gain ?? 0.14;
    gainNode.gain.setValueAtTime(0.001, start);
    gainNode.gain.exponentialRampToValueAtTime(peak, start + 0.015);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, start + params.duration);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.onended = () => {
      try {
        osc.disconnect();
        gainNode.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    };

    osc.start(start);
    osc.stop(start + params.duration + 0.02);
  } catch {
    // Ignore unsupported Web Audio environments or autoplay blocks
  }
}

// Pentatonic notes for ascending combo chimes
const COMBO_FREQS = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];

export function playTaskPop(comboCount = 1): void {
  const idx = Math.min(Math.max(0, comboCount - 1), COMBO_FREQS.length - 1);
  const baseFreq = COMBO_FREQS[idx];
  playTone({ freq: baseFreq * 0.75, endFreq: baseFreq, duration: 0.11, type: 'triangle', gain: 0.16 });
  playTone({ freq: baseFreq * 1.5, duration: 0.16, type: 'sine', gain: 0.1, delay: 0.045 });
}

export function playCoinClink(): void {
  playTone({ freq: 1318.5, duration: 0.09, type: 'sine', gain: 0.11 });
  playTone({ freq: 1975.5, duration: 0.18, type: 'sine', gain: 0.1, delay: 0.055 });
}

export function playBossHit(isCritical = false): void {
  playTone({
    freq: isCritical ? 210 : 150,
    endFreq: 48,
    duration: isCritical ? 0.22 : 0.14,
    type: 'sawtooth',
    gain: isCritical ? 0.18 : 0.13,
  });
  if (isCritical) {
    playTone({ freq: 880, endFreq: 1320, duration: 0.16, type: 'triangle', gain: 0.11, delay: 0.04 });
  }
}

export function playHpDamage(): void {
  playTone({ freq: 165, endFreq: 68, duration: 0.28, type: 'sawtooth', gain: 0.14 });
}

export function playUnlockFanfare(): void {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, i) => {
    playTone({ freq, duration: 0.22, type: 'triangle', gain: 0.13, delay: i * 0.085 });
  });
}

export function playLevelUpFanfare(): void {
  const chord = [440, 554.37, 659.25, 880, 1108.73];
  chord.forEach((freq, i) => {
    playTone({ freq, duration: 0.3, type: 'triangle', gain: 0.12, delay: i * 0.075 });
  });
}

export function playChestOpen(): void {
  const shimmer = [587.33, 739.99, 880, 1174.66, 1479.98];
  shimmer.forEach((freq, i) => {
    playTone({ freq, duration: 0.25, type: 'sine', gain: 0.11, delay: i * 0.065 });
  });
}

export function playErrorTone(): void {
  playTone({ freq: 240, endFreq: 180, duration: 0.15, type: 'sine', gain: 0.09 });
}
