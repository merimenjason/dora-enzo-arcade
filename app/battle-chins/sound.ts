// WebAudio synth cues for The Battle Chins. No external audio files required.
import type { SfxName } from '@/lib/battle-chins-game';

export class BattleChinsSound {
  private ctx: AudioContext | null = null;
  private enabled: () => boolean;
  private lastAt: Partial<Record<SfxName, number>> = {};

  constructor(enabled: () => boolean) {
    this.enabled = enabled;
  }

  wake() {
    if (!this.enabled() || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  play(n: SfxName) {
    if (!this.enabled()) return;
    const nowMs = performance.now();
    const gap = n === 'hit' || n === 'coin' ? 65 : 40;
    if (this.lastAt[n] && nowMs - this.lastAt[n]! < gap) return;
    this.lastAt[n] = nowMs;
    this.wake();
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;

    const tone = (freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, delay = 0) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t + delay);
      o.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + delay + dur);
      g.gain.setValueAtTime(vol, t + delay);
      g.gain.exponentialRampToValueAtTime(0.001, t + delay + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t + delay); o.stop(t + delay + dur + 0.02);
    };

    if (n === 'deploy') {
      tone(340, 560, 0.09, 'triangle', 0.14);
    } else if (n === 'hit') {
      tone(190, 75, 0.07, 'square', 0.06);
    } else if (n === 'kb') {
      tone(280, 620, 0.11, 'triangle', 0.13);
      tone(620, 260, 0.12, 'triangle', 0.1, 0.09);
    } else if (n === 'coin') {
      tone(780, 1180, 0.08, 'sine', 0.08);
    } else if (n === 'upgrade') {
      tone(440, 554, 0.09, 'triangle', 0.14, 0);
      tone(554, 659, 0.09, 'triangle', 0.14, 0.08);
      tone(659, 880, 0.16, 'triangle', 0.15, 0.16);
    } else if (n === 'cannon') {
      tone(520, 95, 0.42, 'sawtooth', 0.16);
      tone(260, 55, 0.45, 'triangle', 0.18, 0.04);
    } else if (n === 'boss') {
      tone(140, 95, 0.35, 'sawtooth', 0.16, 0);
      tone(110, 72, 0.45, 'sawtooth', 0.18, 0.18);
    } else if (n === 'win') {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.01, 0.18, 'triangle', 0.15, i * 0.1));
    } else if (n === 'lose') {
      [392, 349, 311, 261].forEach((f, i) => tone(f, f * 0.96, 0.22, 'sawtooth', 0.11, i * 0.13));
    }
  }

  dispose() {
    if (this.ctx) { void this.ctx.close(); this.ctx = null; }
  }
}
