// Game #166 — Tinkervale: Procedural Web Audio Toy-Theater Music-Box & Workshop Foley Engine

import type { TinkerEvent } from './tinkervale-game';

const MUSIC_BOX_NOTES = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 880.0, 783.99, 659.25, 587.33];

export class TinkervaleAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicTimer = 0;
  private noteIdx = 0;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playUi(freq = 659.25): void {
    this.tone(freq, 0.14, 'triangle', 0.06, freq * 1.15);
  }

  public tickMusic(dt: number, active: boolean): void {
    if (!active || this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 0.48;
      const f = MUSIC_BOX_NOTES[this.noteIdx % MUSIC_BOX_NOTES.length];
      this.noteIdx++;
      this.tone(f, 0.34, 'sine', 0.022);
    }
  }

  public playEvents(events: TinkerEvent[]): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    for (const ev of events) {
      switch (ev.type) {
        case 'bash':
          this.tone(240, 0.11, 'triangle', 0.08, 120);
          break;
        case 'key_spark':
          this.tone(740, 0.12, 'triangle', 0.065, 1180);
          break;
        case 'swap':
          this.tone(587.33, 0.11, 'sine', 0.06, 880);
          break;
        case 'spring':
          this.tone(210, 0.2, 'sine', 0.075, 590);
          break;
        case 'domino':
          this.tone(420, 0.12, 'triangle', 0.07, 680);
          break;
        case 'mortar':
          this.tone(135, 0.18, 'sawtooth', 0.06, 55);
          break;
        case 'saw':
          this.tone(330, 0.07, 'sawtooth', 0.032, 410);
          break;
        case 'tesla':
          this.tone(920, 0.11, 'square', 0.04, 1480);
          break;
        case 'resin':
          this.tone(280, 0.14, 'sine', 0.05, 190);
          break;
        case 'cannon':
          this.tone(175, 0.16, 'square', 0.065, 68);
          break;
        case 'place':
          this.tone(440, 0.13, 'triangle', 0.07, 660);
          break;
        case 'upgrade':
        case 'overclock':
          this.tone(587.33, 0.15, 'triangle', 0.07, 880);
          break;
        case 'pulse':
          this.tone(523.25, 0.28, 'sine', 0.085, 1046.5);
          break;
        case 'cog':
          this.tone(987.77, 0.08, 'sine', 0.038, 1318.5);
          break;
        case 'ko':
          this.tone(392, 0.1, 'triangle', 0.055, 587.33);
          break;
        case 'hearth_hit':
          this.tone(150, 0.26, 'sawtooth', 0.09, 70);
          break;
        case 'masterwork':
        case 'boss_ko':
        case 'victory':
          this.tone(523.25, 0.24, 'triangle', 0.09, 1046.5);
          break;
        case 'defeat':
          this.tone(293.66, 0.35, 'sawtooth', 0.08, 146.83);
          break;
        default:
          break;
      }
    }
  }
}
