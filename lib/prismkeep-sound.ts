// Procedural Web Audio soundscape for PRISMKEEP (Game 165).
// Luminous celesta & glass-harp arpeggios, clockwork Time-Still ticking, crystalline Mirror-Bank chimes,
// surgical Prism-Slice shimmers, domino glass-shatters, and resonant cathedral bells.

import { PrismEvent, PrismkeepState } from './prismkeep-game.js';

// Lydian bright cathedral glass-harp scale
const CELESTA_SCALE = [329.63, 369.99, 415.3, 466.16, 493.88, 554.37, 659.25, 739.99, 830.61];

export class PrismkeepAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;
  private musicTimer = 0;
  private musicStep = 0;
  private tickTimer = 0;

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.4, this.ctx.currentTime, 0.04);
    }
  }

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.4;
      this.master.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.4);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }

  public dispose() {
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }

  public playUi(freq = 659.25) {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(freq * 1.08, now + 0.08);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 0.15);
  }

  private playNoise(dur: number, f0: number, f1: number, gainVal: number) {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(f0, now);
    f.frequency.exponentialRampToValueAtTime(f1, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public update(state: PrismkeepState, dt: number) {
    if (!this.unlocked || !this.ctx || !this.master) return;
    for (const ev of state.events) {
      this.playEvent(ev);
    }

    // Subtle brass clockwork escapement tick while aiming in Time-Still!
    if (!this.muted && state.phase === 'playing' && !state.paused && state.player.timeSlowActive) {
      this.tickTimer += dt;
      if (this.tickTimer >= 0.28) {
        this.tickTimer = 0;
        this.playUi(1174.66);
      }
    }

    // Adaptive Lydian Glass-Harp & Cathedral Organ pulse
    if (!this.muted && !state.paused && (state.phase === 'playing' || state.phase === 'workshop' || state.phase === 'route')) {
      const bossActive = state.enemies.some((e) => e.alive && e.isBoss);
      const tempo = state.phase !== 'playing' ? 0.46 : state.player.timeSlowActive ? 0.55 : bossActive ? 0.21 : 0.27;
      this.musicTimer += dt;
      if (this.musicTimer >= tempo) {
        this.musicTimer -= tempo;
        this.tickCathedral(state.sanctumIndex, state.phase !== 'playing', bossActive);
        this.musicStep = (this.musicStep + 1) % 16;
      }
    }
  }

  private tickCathedral(sanctumIdx: number, calm: boolean, boss: boolean) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const motifs = [
      [0, 2, 4, 6, 7, 6, 4, 2, 1, 3, 5, 7, 8, 7, 5, 3],
      [2, 4, 6, 8, 7, 5, 4, 2, 0, 4, 6, 7, 6, 4, 2, 0],
      [0, 3, 4, 7, 6, 4, 3, 1, 2, 4, 7, 8, 7, 4, 3, 2],
      [0, 4, 6, 8, 7, 8, 6, 4, 1, 4, 7, 8, 6, 4, 2, 0],
    ];
    const pat = motifs[sanctumIdx % motifs.length];
    if (calm ? this.musicStep % 2 === 0 : this.musicStep % 2 === 0 || boss) {
      const f = CELESTA_SCALE[pat[this.musicStep] % CELESTA_SCALE.length];
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(calm ? 0.032 : boss ? 0.048 : 0.038, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (calm ? 0.42 : 0.28));
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.44);
    }
    if (!calm && this.musicStep % 4 === 0) {
      const b = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      b.type = 'triangle';
      b.frequency.setValueAtTime(this.musicStep % 8 === 0 ? 110 : 138.59, now);
      bg.gain.setValueAtTime(boss ? 0.075 : 0.045, now);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      b.connect(bg);
      bg.connect(this.master);
      b.start(now);
      b.stop(now + 0.28);
    }
  }

  private playEvent(ev: PrismEvent) {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;

    if (ev.type === 'slice') {
      this.playNoise(0.16, 2600, 620, 0.22);
      this.playUi(880);
    } else if (ev.type === 'bank' || ev.type === 'pulse') {
      this.playUi(ev.type === 'pulse' ? 987.77 : 1318.5);
      this.playNoise(0.12, 3200, 1400, 0.14);
    } else if (ev.type === 'domino' || ev.type === 'bell' || ev.type === 'boss_phase2') {
      this.playNoise(0.24, 1800, 220, 0.24);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(196, now);
      o.frequency.exponentialRampToValueAtTime(48, now + 0.26);
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.3);
      this.playUi(1046.5);
    } else if (ev.type === 'hit' || ev.type === 'crit') {
      this.playUi(ev.type === 'crit' ? 1046.5 : 523.25);
    } else if (ev.type === 'parry') {
      this.playUi(1396.91);
    } else if (ev.type === 'rose_unlock' || ev.type === 'secret' || ev.type === 'boss_ko' || ev.type === 'victory') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        if (!this.ctx || !this.master) return;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, now + idx * 0.06);
        g.gain.setValueAtTime(0.14, now + idx * 0.06);
        g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.45);
        o.connect(g);
        g.connect(this.master);
        o.start(now + idx * 0.06);
        o.stop(now + idx * 0.06 + 0.48);
      });
    } else if (ev.type === 'hurt' || ev.type === 'defeat') {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(200, now);
      o.frequency.exponentialRampToValueAtTime(68, now + 0.22);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.26);
    }
  }
}
