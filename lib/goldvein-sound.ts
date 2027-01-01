// Procedural Web Audio soundscape for GOLDVEIN (Game 162).
// Live earth-drilling rumble, explosive surface breach whoosh, Meteor Slam sub-boom,
// jade crystal chimes, Enzo's rising compass-bell secret pings, lightning crackle, and kalimba/marimba score.

import { GoldveinEvent, GoldveinState } from './goldvein-game.js';

const SCALE = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class GoldveinAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private drillOsc: OscillatorNode | null = null;
  private drillFilter: BiquadFilterNode | null = null;
  private drillGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;
  private nextImpact = 0;
  private nextZap = 0;
  private warning = false;
  private venting = false;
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
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.4;
      this.master.connect(this.ctx.destination);

      const len = Math.floor(this.ctx.sampleRate * 0.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;

      // Continuous tactile brass auger soil-drilling rumble!
      this.drillOsc = this.ctx.createOscillator();
      this.drillOsc.type = 'sawtooth';
      this.drillOsc.frequency.value = 68;

      this.drillFilter = this.ctx.createBiquadFilter();
      this.drillFilter.type = 'lowpass';
      this.drillFilter.frequency.value = 210;
      this.drillFilter.Q.value = 2.0;

      this.drillGain = this.ctx.createGain();
      this.drillGain.gain.value = 0;

      this.drillOsc.connect(this.drillFilter);
      this.drillFilter.connect(this.drillGain);
      this.drillGain.connect(this.master);
      this.drillOsc.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    this.unlocked = true;
  }

  public dispose() {
    try {
      this.drillOsc?.stop();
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
    o.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.06);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    o.connect(g);
    g.connect(this.master);
    o.start(now);
    o.stop(now + 0.1);
  }

  public update(state: GoldveinState, dt: number) {
    if (!this.unlocked || !this.ctx || !this.master || !this.drillOsc || !this.drillFilter || !this.drillGain)
      return;
    const now = this.ctx.currentTime;

    // 1. Continuous soil-swimming auger rumble (silences crisply in open sky!)
    if (state.phase === 'playing' && !state.paused && state.player.inSoil) {
      const spd = Math.hypot(state.player.vx, state.player.vy);
      const frac = Math.min(1.4, spd / 400);
      this.drillOsc.frequency.setTargetAtTime(52 + frac * 55 + state.player.overdriveHeat * 30, now, 0.04);
      this.drillFilter.frequency.setTargetAtTime(170 + frac * 260, now, 0.05);
      this.drillGain.gain.setTargetAtTime(Math.min(1, frac) * (state.player.boosting ? 0.1 : 0.07), now, 0.06);
    } else {
      this.drillGain.gain.setTargetAtTime(0, now, 0.07);
    }

    // Keep the drill and danger signals audible even during a dense projectile burst.
    if (!this.muted && state.phase === 'playing' && !state.paused) {
      const warn = !!state.guardian && state.enemies[0]?.aiState === 'telegraph';
      if (warn && !this.warning) this.playNoiseBurst(0.36, 380, 2450, 0.27);
      this.warning = warn;
      if (state.player.overheated && !this.venting) this.playNoiseBurst(0.47, 5300, 480, 0.32);
      this.venting = state.player.overheated > 0;
    }
    for (const ev of state.events) {
      if (ev.type === 'hit' || ev.type === 'crit') {
        if (now < this.nextImpact) continue;
        this.nextImpact = now + 0.065;
      }
      if (ev.type === 'lightning') {
        if (now < this.nextZap) continue;
        this.nextZap = now + 0.12;
      }
      this.playEvent(ev);
    }

    // 2. Adaptive Kalimba/Marimba Underground Adventure Score
    if (
      !this.muted &&
      !state.paused &&
      (state.phase === 'playing' || state.phase === 'camp' || state.phase === 'route')
    ) {
      const bossActive = state.enemies.some((e) => e.alive && e.isBoss);
      const tempo = state.phase !== 'playing' ? 0.42 : bossActive ? 0.19 : 0.26;
      this.musicTimer += dt;
      if (this.musicTimer >= tempo) {
        this.musicTimer -= tempo;
        this.tickMusic(state.biomeIndex, state.phase !== 'playing', bossActive);
        this.musicStep = (this.musicStep + 1) % 16;
      }
    }
  }

  private tickMusic(biomeIdx: number, calm: boolean, boss: boolean) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const motifs = [
      [0, 2, 4, 5, 4, 2, 3, 1, 0, 4, 5, 7, 5, 4, 2, 0],
      [2, 5, 4, 7, 5, 4, 2, 0, 1, 4, 5, 8, 7, 5, 4, 2],
      [0, 3, 4, 6, 5, 3, 2, 0, 4, 6, 7, 8, 6, 4, 3, 1],
      [0, 0, 3, 5, 4, 7, 8, 7, 0, 2, 5, 7, 8, 7, 5, 3],
    ];
    const pat = motifs[biomeIdx % motifs.length];
    if (calm ? this.musicStep % 2 === 0 : this.musicStep % 2 === 0 || boss) {
      const f = SCALE[pat[this.musicStep] % SCALE.length];
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = biomeIdx === 3 ? 'sawtooth' : 'triangle';
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = calm ? 800 : 1600;
      o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(calm ? 0.032 : boss ? 0.05 : 0.038, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, now + (calm ? 0.38 : 0.22));
      o.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.4);
    }
    if (!calm && this.musicStep % 4 === 0) {
      const d = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      d.type = 'sine';
      d.frequency.setValueAtTime(this.musicStep % 8 === 0 ? 105 : 140, now);
      d.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      dg.gain.setValueAtTime(boss ? 0.09 : 0.055, now);
      dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      d.connect(dg);
      dg.connect(this.master);
      d.start(now);
      d.stop(now + 0.12);
    }
  }

  private playNoiseBurst(dur: number, freqStart: number, freqEnd: number, gainVal: number) {
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(freqStart, now);
    f.frequency.exponentialRampToValueAtTime(freqEnd, now + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  private playEvent(ev: GoldveinEvent) {
    if (!this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;

    if (ev.type === 'breach') {
      this.playNoiseBurst(0.22, 260, 1800, 0.24);
      this.playUi(523.25);
      setTimeout(() => this.playUi(783.99), 45);
    } else if (ev.type === 'dive') {
      this.playNoiseBurst(0.14, 900, 180, 0.16);
    } else if (ev.type === 'slam' || ev.type === 'amber_boom') {
      this.playNoiseBurst(0.28, 420, 80, 0.26);
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(155, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 0.24);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.28);
    } else if (ev.type === 'jade') {
      this.playUi(880 + Math.random() * 240);
    } else if (ev.type === 'compass_ping') {
      this.playUi(784 + ev.intensity * 420);
    } else if (ev.type === 'hit' || ev.type === 'crit') {
      this.playUi(ev.type === 'crit' ? 783.99 : 392);
    } else if (ev.type === 'lightning' || ev.type === 'parry') {
      this.playNoiseBurst(0.15, 2800, 900, 0.22);
      this.playUi(1046.5);
    } else if (
      ev.type === 'bell' ||
      ev.type === 'duo_unlock' ||
      ev.type === 'secret' ||
      ev.type === 'boss_ko' ||
      ev.type === 'victory'
    ) {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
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
      o.frequency.setValueAtTime(210, now);
      o.frequency.exponentialRampToValueAtTime(75, now + 0.22);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.26);
    }
  }
}
