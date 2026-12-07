/**
 * Game 126 · Bullet Slice — Procedural Synth-Noir Web Audio SFX
 * Slow-mo bass drop/whoosh, razor katana slash, metallic bullet-deflect parry ring,
 * crystalline glass shatter, laser zap, enemy KO slice, shield clang/break,
 * and stage-clear synthwave chord.
 */

import type { GameEvent } from '@/lib/bullet-slice-game';

export class BulletSliceSound {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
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
    o.frequency.setValueAtTime(Math.max(24, f1), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(24, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private noiseBurst(
    dur: number,
    highpassHz: number,
    vol = 0.08,
    delay = 0,
  ): void {
    const c = this.ensure();
    if (!c) return;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = c.createBufferSource();
    src.buffer = buf;

    const filter = c.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = highpassHz;

    const g = c.createGain();
    const t = c.currentTime + delay;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter).connect(g).connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playEvents(events: GameEvent[]): void {
    if (this.muted || events.length === 0) return;

    for (const ev of events) {
      switch (ev.k) {
        case 'slowmo_in':
          // Deep synth bass drop + air whoosh
          this.tone(170, 42, 0.24, 'sine', 0.13, 0);
          this.tone(95, 34, 0.28, 'triangle', 0.09, 0.02);
          this.noiseBurst(0.14, 900, 0.04, 0);
          break;

        case 'slowmo_out':
          // Crisp time-resume snap
          this.tone(120, 340, 0.09, 'sine', 0.06, 0);
          break;

        case 'dash_slash':
          // Razor katana unsheathe & slash whoosh
          this.noiseBurst(0.13, 2200, 0.11, 0);
          if (ev.hero === 'dora') {
            this.tone(1480, 520, 0.12, 'sawtooth', 0.07, 0);
            this.tone(2400, 1100, 0.09, 'triangle', 0.06, 0.01);
          } else {
            // Dual-blade stereo-like double zing
            this.tone(1760, 660, 0.09, 'sawtooth', 0.07, 0);
            this.tone(2200, 880, 0.1, 'triangle', 0.07, 0.035);
          }
          break;

        case 'deflect':
          // Iconic metallic katana-vs-bullet parry ring!
          this.tone(1318, 2637, 0.18, 'triangle', 0.13, 0);
          this.tone(1975, 3136, 0.24, 'sine', 0.11, 0.02);
          this.tone(420, 140, 0.12, 'sawtooth', 0.08, 0);
          this.noiseBurst(0.06, 3600, 0.08, 0);
          break;

        case 'glass_shatter':
          // Crystalline shatter + sparkling shards
          this.noiseBurst(0.18, 3400, 0.12, 0);
          this.tone(3200, 1900, 0.08, 'sine', 0.07, 0);
          this.tone(4100, 2600, 0.11, 'triangle', 0.06, 0.03);
          this.tone(2800, 1600, 0.12, 'sine', 0.05, 0.06);
          break;

        case 'enemy_kill': {
          // Visceral anime KO slice + combo pitch lift
          const lift = Math.min(ev.combo, 6) * 55;
          this.tone(320 + lift, 88, 0.15, 'sawtooth', 0.1, 0);
          this.tone(
            920 + lift * 2,
            1640 + lift * 2,
            0.1,
            'triangle',
            0.07,
            0.02,
          );
          break;
        }

        case 'shield_clang':
          // Heavy metallic deflection thud
          this.tone(240, 110, 0.14, 'square', 0.09, 0);
          this.tone(620, 390, 0.1, 'triangle', 0.07, 0);
          break;

        case 'shield_break':
          // Energetic shield shatter
          this.noiseBurst(0.16, 1800, 0.11, 0);
          this.tone(780, 1560, 0.14, 'sawtooth', 0.09, 0);
          this.tone(1560, 2340, 0.16, 'triangle', 0.08, 0.04);
          break;

        case 'laser_zap':
          // High-voltage plasma zap
          this.tone(620, 95, 0.24, 'sawtooth', 0.12, 0);
          this.tone(180, 52, 0.28, 'square', 0.09, 0.02);
          break;

        case 'gunshot':
          if (ev.kind === 'sniper') {
            this.noiseBurst(0.12, 1200, 0.11, 0);
            this.tone(480, 90, 0.14, 'sawtooth', 0.09, 0);
          } else if (ev.kind === 'shotgun') {
            this.noiseBurst(0.14, 650, 0.12, 0);
            this.tone(210, 58, 0.14, 'triangle', 0.1, 0);
          } else if (ev.kind === 'feather') {
            this.noiseBurst(0.08, 2800, 0.08, 0);
            this.tone(1100, 440, 0.09, 'triangle', 0.07, 0);
          } else {
            this.noiseBurst(0.06, 1500, 0.07, 0);
            this.tone(360, 120, 0.07, 'square', 0.06, 0);
          }
          break;

        case 'boss_phase':
          // Dramatic taiko boom + rising synth swell
          this.tone(120, 38, 0.36, 'sine', 0.16, 0);
          this.tone(220, 440, 0.28, 'sawtooth', 0.09, 0.05);
          this.tone(330, 660, 0.3, 'triangle', 0.08, 0.1);
          break;

        case 'player_die':
          // Tape-stop power down
          this.tone(320, 42, 0.26, 'sawtooth', 0.12, 0);
          this.tone(180, 34, 0.32, 'sine', 0.1, 0.04);
          break;

        case 'stage_clear':
          // Synthwave major-9th victory chord!
          this.tone(440, 440, 0.35, 'triangle', 0.09, 0);
          this.tone(554.37, 554.37, 0.38, 'triangle', 0.08, 0.06);
          this.tone(659.25, 659.25, 0.42, 'sine', 0.08, 0.12);
          this.tone(987.77, 987.77, 0.48, 'sine', 0.08, 0.18);
          break;

        case 'hero_swap':
          if (ev.hero === 'dora') {
            this.tone(660, 990, 0.09, 'triangle', 0.08, 0);
          } else {
            this.tone(520, 1040, 0.09, 'sine', 0.08, 0);
          }
          break;
      }
    }
  }
}
