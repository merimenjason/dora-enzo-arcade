/**
 * Whisker Smash: Pickleball Overdrive — Procedural Shonen Sports Web Audio SFX
 * Crisp hollow pickleball *POP!*, high-velocity meteor booms, anime cut-in flash chimes,
 * Just-Frame Clash Parry metallic rings, Velvet Hop whooshes, and victory fanfares.
 */

import type { SmashEvent } from '@/lib/whisker-smash-game';

export class WhiskerSmashSound {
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
    vol = 0.09,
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

  playShopChime(isMax = false): void {
    if (this.muted) return;
    this.tone(587.3, 880, 0.09, 'triangle', 0.1, 0);
    this.tone(880, 1174.7, 0.12, 'triangle', 0.11, 0.07);
    if (isMax) {
      this.tone(1174.7, 1760, 0.24, 'sine', 0.12, 0.14);
    }
  }

  playEvents(events: SmashEvent[]): void {
    if (this.muted || events.length === 0) return;
    for (const ev of events) {
      switch (ev.k) {
        case 'hit':
          if (ev.kind.startsWith('super-')) {
            // Explosive anime meteor crack!
            this.tone(180, 48, 0.24, 'sawtooth', 0.13, 0);
            this.tone(880, 1520, 0.14, 'triangle', 0.09, 0.02);
          } else if (ev.kind === 'dink') {
            // Signature hollow wooden-plastic pickleball dink POP!
            this.tone(680, 420, 0.065, 'triangle', 0.09, 0);
          } else if (ev.kind === 'lob') {
            this.tone(420, 760, 0.11, 'sine', 0.08, 0);
          } else {
            // Snappy paddle drive crack
            this.tone(540, 210, 0.085, 'triangle', 0.1, 0);
            this.tone(920, 460, 0.05, 'sine', 0.05, 0.01);
          }
          break;
        case 'bounce':
          if (ev.crater) {
            this.tone(130, 36, 0.28, 'sawtooth', 0.12, 0);
          } else {
            // Hollow pickleball court bounce tick
            this.tone(360, 220, 0.045, 'sine', 0.055, 0);
          }
          break;
        case 'parry':
          // Iconic anime Just-Frame metallic clash ring!
          this.tone(1046, 2093, 0.16, 'triangle', 0.12, 0);
          this.tone(1568, 2637, 0.22, 'sine', 0.1, 0.03);
          this.tone(240, 80, 0.18, 'sawtooth', 0.08, 0);
          break;
        case 'cutin':
          // Dramatic shonen cut-in slash chime!
          this.tone(523, 784, 0.1, 'triangle', 0.11, 0);
          this.tone(784, 1318, 0.16, 'sawtooth', 0.08, 0.07);
          this.tone(1046, 1568, 0.24, 'sine', 0.09, 0.14);
          break;
        case 'dash':
          this.tone(320, 680, 0.09, 'sine', 0.06, 0);
          break;
        case 'fault':
          this.tone(220, 120, 0.22, 'sawtooth', 0.1, 0);
          this.tone(165, 95, 0.24, 'sawtooth', 0.09, 0.12);
          break;
        case 'point':
          if (ev.winner === 'left') {
            this.tone(523, 659, 0.1, 'triangle', 0.09, 0);
            this.tone(659, 1046, 0.18, 'triangle', 0.1, 0.08);
          } else {
            this.tone(330, 220, 0.18, 'triangle', 0.08, 0);
          }
          break;
        case 'match-end':
          if (ev.won) {
            this.tone(523, 523, 0.11, 'triangle', 0.1, 0);
            this.tone(659, 659, 0.11, 'triangle', 0.1, 0.1);
            this.tone(784, 784, 0.12, 'triangle', 0.1, 0.2);
            this.tone(1046, 1318, 0.34, 'triangle', 0.12, 0.32);
          } else {
            this.tone(349, 293, 0.2, 'triangle', 0.09, 0);
            this.tone(293, 220, 0.32, 'triangle', 0.09, 0.18);
          }
          break;
      }
    }
  }
}
