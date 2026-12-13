export type HapticPattern = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error';

let hapticsEnabled = true;

export function setHapticsEnabled(enabled: boolean): void {
  hapticsEnabled = enabled;
}

export function getHapticsEnabled(): boolean {
  return hapticsEnabled;
}

const PATTERNS: Record<HapticPattern, number | number[]> = {
  light: 12,
  medium: 24,
  heavy: 45,
  success: [15, 45, 25],
  warning: [30, 50, 30],
  error: [50, 40, 50],
};

export function triggerHaptic(pattern: HapticPattern = 'light'): void {
  if (!hapticsEnabled || typeof navigator === 'undefined' || !navigator.vibrate) {
    return;
  }
  try {
    navigator.vibrate(PATTERNS[pattern]);
  } catch {
    // Ignore unsupported platforms
  }
}
