let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  return sharedCtx;
}

/**
 * Unlock Web Audio API inside a direct user click/tap gesture so background completion
 * chimes play reliably across Chrome, Safari, and mobile WebViews.
 */
export function unlockChimeAudio(): void {
  try {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume();
    }
  } catch {
    // Ignore audio restrictions silently
  }
}

/**
 * Play a calm, resonant two-note harmonic bell chime using Web Audio API (zero audio asset bloat).
 */
export function playGentleChime(kind: "work-done" | "break-done" = "work-done"): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const notes = kind === "work-done" ? [523.25, 659.25, 783.99] : [440, 523.25];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.22);

      gain.gain.setValueAtTime(0.0001, now + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.14, now + i * 0.22 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.22 + 1.15);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.22);
      osc.stop(now + i * 0.22 + 1.2);
    });
  } catch {
    // Ignore audio playback errors
  }
}
