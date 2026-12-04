import confetti from 'canvas-confetti';
import type { MilestoneStage } from '../types';

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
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

function playTone(freq: number, startTime: number, duration: number, gainPeak: number, type: OscillatorType = 'sine') {
  const ctx = getAudioContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(gainPeak, startTime + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

export function playMilestoneSound(stage: MilestoneStage, muted: boolean) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (stage === 'PROPOSED') {
    playTone(523.25, now, 0.16, 0.09, 'triangle'); // C5
    playTone(659.25, now + 0.06, 0.22, 0.08, 'sine'); // E5
  } else if (stage === 'SIT') {
    playTone(587.33, now, 0.16, 0.09, 'triangle'); // D5
    playTone(783.99, now + 0.06, 0.24, 0.09, 'sine'); // G5
  } else if (stage === 'UAT') {
    playTone(659.25, now, 0.15, 0.09, 'triangle'); // E5
    playTone(880.0, now + 0.06, 0.18, 0.09, 'sine'); // A5
    playTone(1046.5, now + 0.12, 0.28, 0.08, 'sine'); // C6
  } else {
    // PROD grand warm harmonic arpeggio
    playTone(523.25, now, 0.22, 0.1, 'triangle'); // C5
    playTone(659.25, now + 0.06, 0.24, 0.1, 'triangle'); // E5
    playTone(783.99, now + 0.12, 0.28, 0.1, 'sine'); // G5
    playTone(1046.5, now + 0.18, 0.45, 0.12, 'sine'); // C6
    playTone(1318.5, now + 0.24, 0.55, 0.08, 'sine'); // E6
  }
}

export function playAchievementSound(muted: boolean) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(783.99, now, 0.18, 0.08, 'sine'); // G5
  playTone(987.77, now + 0.08, 0.2, 0.09, 'sine'); // B5
  playTone(1174.66, now + 0.16, 0.35, 0.1, 'triangle'); // D6
  playTone(1567.98, now + 0.24, 0.45, 0.07, 'sine'); // G6
}

let wheelNoiseBuf: AudioBuffer | null = null;

export function playWheelTick(muted?: boolean) {
  if (muted ?? (typeof localStorage !== 'undefined' && localStorage.getItem('milestone_muted') === '1')) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (!wheelNoiseBuf) {
    const len = Math.floor(ctx.sampleRate * 0.014);
    wheelNoiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = wheelNoiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.25));
    }
  }
  const src = ctx.createBufferSource();
  src.buffer = wheelNoiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(2100, now);
  bp.Q.setValueAtTime(3.6, now);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.22, now);
  ng.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
  src.connect(bp);
  bp.connect(ng);
  ng.connect(ctx.destination);
  src.start(now);

  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(860, now);
  osc.frequency.exponentialRampToValueAtTime(260, now + 0.012);
  og.gain.setValueAtTime(0.065, now);
  og.gain.exponentialRampToValueAtTime(0.0005, now + 0.014);
  osc.connect(og);
  og.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.016);
}

const STAGE_PALETTES: Record<MilestoneStage, string[]> = {
  PROPOSED: ['#3B6EA5', '#6BA3D6', '#E8B84B', '#CBD5E1'],
  SIT: ['#C67D1B', '#E8A838', '#F4D06F', '#D97706'],
  UAT: ['#1F8A70', '#38B29A', '#E8B84B', '#A7F3D0'],
  PROD: ['#D4A017', '#F5C842', '#15803D', '#34D399', '#C85A17', '#FFFBEB'],
};

export function triggerMilestoneConfetti(stage: MilestoneStage, clientX?: number, clientY?: number) {
  const x = clientX !== undefined ? Math.min(0.95, Math.max(0.05, clientX / window.innerWidth)) : 0.5;
  const y = clientY !== undefined ? Math.min(0.9, Math.max(0.1, clientY / window.innerHeight)) : 0.5;
  const colors = STAGE_PALETTES[stage];

  if (stage === 'PROD') {
    // Grand celebration: focused burst + twin side ribbons
    confetti({
      particleCount: 55,
      spread: 75,
      startVelocity: 34,
      scalar: 0.95,
      ticks: 180,
      origin: { x, y },
      colors,
      disableForReducedMotion: true,
    });
    setTimeout(() => {
      confetti({
        particleCount: 38,
        angle: 60,
        spread: 58,
        startVelocity: 44,
        scalar: 0.9,
        origin: { x: 0.08, y: 0.72 },
        colors,
        disableForReducedMotion: true,
      });
      confetti({
        particleCount: 38,
        angle: 120,
        spread: 58,
        startVelocity: 44,
        scalar: 0.9,
        origin: { x: 0.92, y: 0.72 },
        colors,
        disableForReducedMotion: true,
      });
    }, 110);
  } else {
    confetti({
      particleCount: stage === 'UAT' ? 34 : stage === 'SIT' ? 26 : 20,
      spread: 58,
      startVelocity: 24,
      gravity: 1.15,
      scalar: 0.78,
      ticks: 120,
      origin: { x, y },
      colors,
      disableForReducedMotion: true,
    });
  }
}

export function triggerAchievementConfetti() {
  confetti({
    particleCount: 32,
    angle: 205,
    spread: 55,
    startVelocity: 28,
    scalar: 0.8,
    origin: { x: 0.92, y: 0.12 },
    colors: ['#D4A017', '#F5C842', '#C85A17', '#FDE68A', '#1F8A70'],
    disableForReducedMotion: true,
  });
}
