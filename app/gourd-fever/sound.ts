/**
 * Gourd Fever — Procedural Clockwork Marimba & Brass Bell Web Audio Synth
 * Pentatonic rising combo bounce scale, brass gear thumps, portal warp chimes,
 * Relic trigger sparkles, slow-mo heartbeat pulses, and FEVER TIME! fanfares.
 */

import type { GourdEvent } from '@/lib/gourd-fever-game';

// Lush 3-octave C-major pentatonic marimba/bell scale
const PENTATONIC_HZ = [
  261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
];

export class GourdFeverSound {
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
    o.frequency.setValueAtTime(Math.max(30, f1), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  playUiTick(): void {
    if (this.muted) return;
    this.tone(620, 840, 0.055, 'triangle', 0.055, 0);
  }

  playEvents(events: GourdEvent[]): void {
    if (this.muted || events.length === 0) return;

    for (const ev of events) {
      switch (ev.k) {
        case 'launch':
          this.tone(240, 520, 0.11, 'triangle', 0.09, 0);
          this.tone(420, 680, 0.08, 'sine', 0.05, 0.02);
          if (ev.twin) {
            this.tone(360, 760, 0.12, 'triangle', 0.07, 0.05);
          }
          break;

        case 'peg': {
          const noteIdx = Math.min(
            PENTATONIC_HZ.length - 1,
            Math.max(0, ev.combo - 1),
          );
          const baseHz = PENTATONIC_HZ[noteIdx];
          if (ev.kind === 'fever') {
            // Radiant marimba + brass bell harmonic!
            this.tone(baseHz, baseHz * 1.005, 0.18, 'triangle', 0.11, 0);
            this.tone(baseHz * 2, baseHz * 2.01, 0.22, 'sine', 0.075, 0.01);
          } else if (ev.kind === 'mult') {
            // Crystalline ×2 prism chord
            this.tone(baseHz, baseHz * 1.5, 0.16, 'sine', 0.09, 0);
            this.tone(baseHz * 2, baseHz * 3, 0.2, 'triangle', 0.07, 0.03);
          } else if (ev.kind === 'coin') {
            // Bright minted coin clink
            this.tone(1318.5, 1975.5, 0.08, 'sine', 0.085, 0);
            this.tone(1760, 2637, 0.12, 'triangle', 0.07, 0.04);
          } else if (ev.kind === 'bomb') {
            // Deep alchemical detonation
            this.tone(150, 42, 0.3, 'sawtooth', 0.13, 0);
            this.tone(280, 75, 0.22, 'triangle', 0.1, 0.01);
          } else {
            // Crisp woody-brass marimba bounce
            this.tone(baseHz, baseHz * 0.99, 0.11, 'triangle', 0.08, 0);
            this.tone(baseHz * 2, baseHz * 1.98, 0.07, 'sine', 0.035, 0);
          }
          break;
        }

        case 'gear':
          // Resonant clockwork brass bumper thump + ring
          this.tone(195, 110, 0.14, 'triangle', 0.11, 0);
          this.tone(660, 990, 0.12, 'sine', 0.07, 0.01);
          break;

        case 'portal':
          // Swirling clockwork warp chime
          this.tone(440, 1175, 0.18, 'sine', 0.09, 0);
          this.tone(660, 1568, 0.2, 'triangle', 0.07, 0.04);
          break;

        case 'bomb':
          this.tone(110, 36, 0.32, 'sawtooth', 0.12, 0);
          break;

        case 'lightning':
          this.tone(1280, 520, 0.1, 'sawtooth', 0.075, 0);
          this.tone(1680, 920, 0.09, 'triangle', 0.06, 0.03);
          break;

        case 'split':
          this.tone(523.25, 783.99, 0.12, 'triangle', 0.085, 0);
          this.tone(783.99, 1046.5, 0.14, 'sine', 0.075, 0.04);
          break;

        case 'ghost':
          this.tone(330, 880, 0.24, 'sine', 0.09, 0);
          this.tone(495, 1320, 0.22, 'triangle', 0.06, 0.05);
          break;

        case 'bucket':
          // Joyful Free-Ball Catch double-chime!
          this.tone(523.25, 659.25, 0.12, 'triangle', 0.1, 0);
          this.tone(659.25, 1046.5, 0.18, 'triangle', 0.11, 0.07);
          this.tone(1046.5, 1567.98, 0.22, 'sine', 0.085, 0.14);
          break;

        case 'relic':
          // Sparkling Balatro relic trigger ping!
          this.tone(1046.5, 1567.98, 0.09, 'sine', 0.075, 0);
          this.tone(1318.51, 2093, 0.12, 'triangle', 0.065, 0.05);
          break;

        case 'slowmo':
          // Dramatic slow-mo heartbeat pulse!
          this.tone(92, 54, 0.16, 'sine', 0.12, 0);
          this.tone(78, 46, 0.18, 'sine', 0.09, 0.17);
          break;

        case 'fever-time':
          // Glorious brass-and-bell FEVER TIME! fanfare!
          this.tone(523.25, 523.25, 0.14, 'triangle', 0.11, 0);
          this.tone(659.25, 659.25, 0.14, 'triangle', 0.11, 0.1);
          this.tone(783.99, 783.99, 0.16, 'triangle', 0.12, 0.2);
          this.tone(1046.5, 1318.51, 0.36, 'triangle', 0.13, 0.32);
          this.tone(1567.98, 2093.0, 0.42, 'sine', 0.09, 0.42);
          break;

        case 'shot-bank':
          if (ev.total >= 2000) {
            this.tone(587.33, 880, 0.12, 'triangle', 0.09, 0);
            this.tone(880, 1174.66, 0.18, 'sine', 0.09, 0.08);
          } else if (ev.total > 0) {
            this.tone(440, 659.25, 0.11, 'triangle', 0.075, 0);
          }
          break;

        case 'ante-clear':
          this.tone(523.25, 659.25, 0.12, 'triangle', 0.1, 0);
          this.tone(659.25, 783.99, 0.12, 'triangle', 0.1, 0.09);
          this.tone(783.99, 1046.5, 0.22, 'triangle', 0.11, 0.18);
          this.tone(1046.5, 1567.98, 0.32, 'sine', 0.09, 0.28);
          break;

        case 'shop-buy':
          this.tone(659.25, 987.77, 0.1, 'triangle', 0.095, 0);
          this.tone(987.77, 1318.51, 0.16, 'sine', 0.09, 0.07);
          break;

        case 'shop-reroll':
          this.tone(440, 330, 0.08, 'triangle', 0.07, 0);
          this.tone(330, 587.33, 0.1, 'triangle', 0.075, 0.06);
          break;

        case 'run-over':
          this.tone(330, 261.63, 0.2, 'triangle', 0.1, 0);
          this.tone(261.63, 196, 0.24, 'triangle', 0.1, 0.16);
          this.tone(196, 146.83, 0.38, 'sawtooth', 0.085, 0.34);
          break;
      }
    }
  }
}
