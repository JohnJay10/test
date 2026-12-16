let sharedAudioCtx: AudioContext | null = null;
let ringtoneTimer: ReturnType<typeof setInterval> | null = null;
let ringbackTimer: ReturnType<typeof setInterval> | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

export function unlockAudio(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
}

function playTone(freq: number, startOffsetSec: number, durationSec: number, peakGain = 0.08): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }
  try {
    const now = ctx.currentTime + startOffsetSec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  } catch {
    // Ignore audio context errors when browser blocks autoplay
  }
}

export function playMessageSound(): void {
  playTone(659.25, 0, 0.11, 0.08);
  playTone(880, 0.09, 0.16, 0.07);
}

function playIncomingRingBurst(): void {
  playTone(587.33, 0, 0.18, 0.1);
  playTone(783.99, 0.16, 0.22, 0.1);
  playTone(587.33, 0.45, 0.18, 0.09);
  playTone(783.99, 0.61, 0.24, 0.09);
}

export function startIncomingRingtone(): void {
  stopRingtone();
  playIncomingRingBurst();
  ringtoneTimer = setInterval(playIncomingRingBurst, 2400);
}

export function stopRingtone(): void {
  if (ringtoneTimer) {
    clearInterval(ringtoneTimer);
    ringtoneTimer = null;
  }
}

function playRingbackBurst(): void {
  playTone(440, 0, 0.55, 0.045);
  playTone(480, 0, 0.55, 0.035);
}

export function startRingbackTone(): void {
  stopRingbackTone();
  playRingbackBurst();
  ringbackTimer = setInterval(playRingbackBurst, 3000);
}

export function stopRingbackTone(): void {
  if (ringbackTimer) {
    clearInterval(ringbackTimer);
    ringbackTimer = null;
  }
}
