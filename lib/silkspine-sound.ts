// Procedural Web Audio soundscape for SILKSPINE (Game 164).
// Plucked koto/shamisen Japanese pentatonic score, crisp silk-tether zip, resonant Kintsugi bronze-cleave chime,
// taiko boss drums, Raijin thunder crackle, and Ink-Focus breath shimmer.

import { SilkEvent, SilkspineState } from './silkspine-game.js';

// Hirajoshi / Yo Japanese pentatonic frequencies
const KOTO_SCALE = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class SilkspineAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;
  private musicTimer = 0;
  private musicStep = 0;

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

      const len = Math.floor(this.ctx.sampleRate * 0.45);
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
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }

  public playUi(freq = 587.33) {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.06);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 0.12);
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

  public update(state: SilkspineState, dt: number) {
    if (!this.unlocked || !this.ctx || !this.master) return;
    for (const ev of state.events) {
      this.playEvent(ev);
    }

    if (!this.muted && !state.paused && (state.phase === 'playing' || state.phase === 'atelier' || state.phase === 'route')) {
      const boss = state.enemies.find((e) => e.alive && e.isBoss);
      const bossActive = !!boss;
      const tempo =
        state.phase !== 'playing' ? 0.44 : state.player.focusActive ? 0.36 : boss?.phase === 3 ? 0.158 : bossActive ? 0.19 : 0.25;
      this.musicTimer += dt;
      if (this.musicTimer >= tempo) {
        this.musicTimer -= tempo;
        this.tickKotoTaiko(state.actIndex, state.phase !== 'playing', bossActive);
        this.musicStep = (this.musicStep + 1) % 16;
      }
    }
  }

  private tickKotoTaiko(actIdx: number, calm: boolean, boss: boolean) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const motifs = [
      [0, 3, 4, 7, 5, 4, 3, 2, 0, 4, 5, 8, 7, 5, 4, 3],
      [2, 4, 6, 7, 6, 4, 2, 0, 3, 5, 7, 8, 7, 5, 3, 2],
      [0, 2, 5, 7, 5, 4, 2, 0, 4, 7, 8, 7, 5, 4, 2, 1],
      [0, 0, 4, 6, 7, 8, 7, 6, 0, 3, 5, 7, 8, 7, 4, 2],
    ];
    const pat = motifs[actIdx % motifs.length];
    if (calm ? this.musicStep % 2 === 0 : this.musicStep % 2 === 0 || boss) {
      const f = KOTO_SCALE[pat[this.musicStep] % KOTO_SCALE.length];
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = actIdx === 3 ? 'sawtooth' : 'triangle';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(calm ? 1050 : 2200, now);
      lp.frequency.exponentialRampToValueAtTime(340, now + 0.28);
      o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(calm ? 0.032 : boss ? 0.048 : 0.038, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (calm ? 0.36 : 0.24));
      o.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.38);
    }
    if (!calm && this.musicStep % 4 === 0) {
      const d = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      d.type = 'sine';
      d.frequency.setValueAtTime(this.musicStep % 8 === 0 ? 112 : 148, now);
      d.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      dg.gain.setValueAtTime(boss ? 0.1 : 0.06, now);
      dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
      d.connect(dg);
      dg.connect(this.master);
      d.start(now);
      d.stop(now + 0.14);
    }
  }

  private playEvent(ev: SilkEvent) {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;

    if (ev.type === 'warning') {
      this.playNoise(0.3, 210, 820, 0.17);
      this.playUi(196);
    } else if (ev.type === 'perfect') {
      this.playNoise(0.18, 2800, 5800, 0.09);
      this.playUi(1320);
    } else if (ev.type === 'tether') {
      this.playNoise(0.11, 900, 2600, 0.18);
      this.playUi(659.25);
    } else if (ev.type === 'cleave' || ev.type === 'wave') {
      this.playNoise(0.18, 2200, 420, 0.22);
      this.playUi(880);
    } else if (ev.type === 'seal_shatter' || ev.type === 'stamp' || ev.type === 'boss_phase2') {
      this.playNoise(0.26, 600, 110, 0.24);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(175, now);
      o.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.32);
      this.playUi(1046.5);
    } else if (ev.type === 'hit' || ev.type === 'crit') {
      this.playUi(ev.type === 'crit' ? 880 : 440);
    } else if (ev.type === 'lightning' || ev.type === 'parry') {
      this.playNoise(0.15, 3000, 950, 0.22);
      this.playUi(1174.66);
    } else if (ev.type === 'dual_unlock' || ev.type === 'secret' || ev.type === 'boss_ko' || ev.type === 'victory') {
      [587.33, 659.25, 880, 1174.66].forEach((f, idx) => {
        if (!this.ctx || !this.master) return;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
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
      o.frequency.setValueAtTime(215, now);
      o.frequency.exponentialRampToValueAtTime(72, now + 0.22);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.26);
    }
  }
}
