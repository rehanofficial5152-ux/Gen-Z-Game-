let audioCtx: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  endFreq?: number
) {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationMs / 1000);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationMs / 1000 + 0.02);
}

export const soundFx = {
  click(enabled: boolean) {
    if (!enabled) return;
    playTone(540, 55, 'triangle', 0.05, 680);
  },
  flip(enabled: boolean) {
    if (!enabled) return;
    playTone(360, 75, 'sine', 0.05, 520);
  },
  tick(enabled: boolean) {
    if (!enabled) return;
    playTone(720, 35, 'square', 0.025, 620);
  },
  win(enabled: boolean) {
    if (!enabled) return;
    playTone(523.25, 130, 'triangle', 0.08);
    setTimeout(() => playTone(659.25, 130, 'triangle', 0.08), 80);
    setTimeout(() => playTone(783.99, 220, 'triangle', 0.09, 1046.5), 160);
  },
  loss(enabled: boolean) {
    if (!enabled) return;
    playTone(260, 150, 'sawtooth', 0.05, 180);
    setTimeout(() => playTone(190, 220, 'sawtooth', 0.04, 110), 100);
  },
  claim(enabled: boolean) {
    if (!enabled) return;
    playTone(587.33, 100, 'sine', 0.07);
    setTimeout(() => playTone(880, 180, 'sine', 0.08), 70);
  },
};
