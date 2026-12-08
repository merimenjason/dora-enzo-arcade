/**
 * Defense of the Ancient Gourd — Procedural Web Audio Dota 2 SFX
 * Crisp last-hit gold coin clink, metallic Deny clang, Q/W/E/R spell stingers,
 * Blink Acorn whoosh, BKB golden chime, Hero Kill horn, Tower crumble, & Victory fanfare.
 */

import type { MobaEvent } from '@/lib/ancient-gourd-game';

export class AncientGourdSound {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
    freqEnd?: number,
  ): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, freqEnd),
        t0 + dur,
      );
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  playUiTick(): void {
    this.tone(580, 0.06, 'triangle', 0.055, 0, 740);
  }

  playEvents(events: MobaEvent[]): void {
    if (this.muted || events.length === 0) return;
    for (const ev of events) {
      switch (ev.k) {
        case 'last-hit':
          // Iconic Dota gold coin jingle!
          this.tone(1180, 0.09, 'sine', 0.085, 0);
          this.tone(1560, 0.14, 'triangle', 0.09, 0.045);
          break;
        case 'deny':
          // Crisp metallic deny clang
          this.tone(420, 0.11, 'square', 0.05, 0, 290);
          this.tone(860, 0.09, 'triangle', 0.06, 0.02, 620);
          break;
        case 'skill': {
          const base = 320 + ev.slot * 115;
          this.tone(
            base,
            0.2,
            ev.slot === 3 ? 'sawtooth' : 'triangle',
            0.08,
            0,
            base * 1.45,
          );
          if (ev.slot === 3) {
            this.tone(base * 0.5, 0.38, 'sine', 0.1, 0.04, 110);
          }
          break;
        }
        case 'item-buy':
          this.tone(784, 0.09, 'triangle', 0.08, 0);
          this.tone(1046.5, 0.15, 'triangle', 0.09, 0.06);
          break;
        case 'item-use':
          this.tone(480, 0.18, 'sine', 0.08, 0, 960);
          break;
        case 'hero-kill':
          this.tone(220, 0.25, 'sawtooth', 0.075, 0);
          this.tone(330, 0.3, 'triangle', 0.09, 0.08);
          this.tone(440, 0.4, 'triangle', 0.1, 0.16);
          break;
        case 'tower-down':
          this.tone(140, 0.55, 'sawtooth', 0.09, 0, 58);
          break;
        case 'rune':
          this.tone(523.25, 0.16, 'sine', 0.08, 0);
          this.tone(783.99, 0.22, 'triangle', 0.085, 0.06);
          this.tone(1046.5, 0.26, 'sine', 0.085, 0.12);
          break;
        case 'roshan-down':
        case 'aegis-revive':
          this.tone(196, 0.4, 'sawtooth', 0.08, 0, 146);
          this.tone(587.33, 0.45, 'triangle', 0.1, 0.1);
          this.tone(880, 0.55, 'triangle', 0.1, 0.2);
          break;
        case 'level-up':
          this.tone(523.25, 0.12, 'triangle', 0.08, 0);
          this.tone(659.25, 0.14, 'triangle', 0.08, 0.06);
          this.tone(1046.5, 0.26, 'triangle', 0.09, 0.12);
          break;
        case 'match-end': {
          const chord =
            ev.winner === 'radiant'
              ? [261.63, 329.63, 392.0, 523.25, 659.25]
              : [220, 207.65, 196, 164.81];
          chord.forEach((f, idx) => {
            this.tone(f, 0.65, 'triangle', 0.1, idx * 0.09);
          });
          break;
        }
      }
    }
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
