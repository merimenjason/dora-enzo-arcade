/**
 * Whiskerwatch: Rodent Bastion — Lightweight Procedural Web Audio SFX
 * Custom voices for Guinea Pig "WHEEEK!", Hamster cheek-mortar boom, Gerbil wind gust,
 * Black Velvet Chinchilla crossbow twang, Capybara spa splash, and Boss Condor horn.
 */

import type { GameEvent } from '@/lib/whiskerwatch-game';

export class WhiskerwatchSound {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    f1: number,
    f2: number,
    dur: number,
    type: OscillatorType = 'triangle',
    vol = 0.08,
    delay = 0,
  ): void {
    const c = this.ensure();
    if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  playEvents(events: GameEvent[]): void {
    if (this.muted || events.length === 0) return;
    for (const ev of events) {
      switch (ev.k) {
        case 'build':
          this.tone(240, 480, 0.12, 'triangle', 0.09);
          break;
        case 'deny':
          this.tone(170, 110, 0.14, 'sawtooth', 0.07);
          break;
        case 'evolve':
          this.tone(440, 660, 0.12, 'triangle', 0.09, 0);
          this.tone(660, 990, 0.16, 'triangle', 0.09, 0.09);
          break;
        case 'sell':
          this.tone(520, 740, 0.1, 'sine', 0.07);
          break;
        case 'shoot':
          this.tone(540, 220, 0.06, 'triangle', 0.045);
          break;
        case 'boom':
          this.tone(130, 38, 0.22, 'sawtooth', 0.085);
          break;
        case 'gust':
          this.tone(260, 640, 0.18, 'sine', 0.085);
          break;
        case 'wheek':
          // Iconic cheerful guinea-pig "WHEEEK!" + copper bell harmonic
          this.tone(720, 1280, 0.14, 'sine', 0.07);
          this.tone(1080, 780, 0.18, 'triangle', 0.05, 0.05);
          break;
        case 'smoke':
          this.tone(220, 95, 0.18, 'sine', 0.06);
          break;
        case 'move':
          this.tone(420, 620, 0.07, 'sine', 0.055);
          break;
        case 'bale':
          this.tone(160, 68, 0.28, 'sawtooth', 0.1);
          break;
        case 'ko':
          this.tone(620, 880, 0.08, 'triangle', 0.05);
          break;
        case 'breach':
          this.tone(150, 75, 0.26, 'sawtooth', 0.11);
          break;
        case 'wave-start':
          if (ev.boss) {
            this.tone(145, 105, 0.65, 'sawtooth', 0.12);
          } else {
            this.tone(330, 440, 0.16, 'triangle', 0.08);
          }
          break;
        case 'victory':
          this.tone(523, 523, 0.12, 'triangle', 0.09, 0);
          this.tone(659, 659, 0.12, 'triangle', 0.09, 0.11);
          this.tone(784, 1046, 0.28, 'triangle', 0.1, 0.22);
          break;
        default:
          break;
      }
    }
  }
}
