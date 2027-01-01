// Procedural Web Audio soundscape for Crown of the Gasing.
// Live RPM gyroscopic wood-and-brass hum, low-spin wobble rattle, whip-cord cracks,
// pentatonic bronze clash chimes, temple gong swells, and an adaptive gamelan-marimba soundtrack.

import { GameEvent, GasingState } from './gasing-game.js';

// Southeast Asian slendro / pelog-inspired pentatonic frequencies (Hz)
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class GasingAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private humOsc: OscillatorNode | null = null;
  private humSub: OscillatorNode | null = null;
  private humFilter: BiquadFilterNode | null = null;
  private humGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;
  private musicTimer = 0;
  public music = true;
  private musicStep = 0;
  private noiseBuffer: AudioBuffer | null = null;

  public setMuted(m: boolean) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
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
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);

      // Build reusable white noise buffer for whip snaps and spark bursts
      const len = this.ctx.sampleRate * 0.6;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;

      // Continuous gyroscopic wood-and-brass spin hum!
      this.humOsc = this.ctx.createOscillator();
      this.humOsc.type = 'triangle';
      this.humOsc.frequency.value = 110;

      this.humSub = this.ctx.createOscillator();
      this.humSub.type = 'sine';
      this.humSub.frequency.value = 55;

      this.humFilter = this.ctx.createBiquadFilter();
      this.humFilter.type = 'bandpass';
      this.humFilter.frequency.value = 280;
      this.humFilter.Q.value = 2.4;

      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0.0;

      this.humOsc.connect(this.humFilter);
      this.humSub.connect(this.humFilter);
      this.humFilter.connect(this.humGain);
      this.humGain.connect(this.master);

      this.humOsc.start();
      this.humSub.start();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
  }

  public dispose() {
    try {
      this.humOsc?.stop();
      this.humSub?.stop();
      void this.ctx?.close();
    } catch {
      // ignore close errors
    }
    this.ctx = null;
    this.master = null;
    this.humOsc = null;
    this.humSub = null;
    this.humFilter = null;
    this.humGain = null;
  }

  public update(state: GasingState, dt: number) {
    if (
      !this.unlocked ||
      !this.ctx ||
      !this.master ||
      !this.humOsc ||
      !this.humSub ||
      !this.humFilter ||
      !this.humGain
    ) {
      return;
    }

    const now = this.ctx.currentTime;

    // 1. Update live spinning hum pitch & volume from Dora's RPM
    if (state.phase === 'duel' && !state.paused && state.player.alive && !state.player.ringOut) {
      const rpmRatio = Math.max(0, Math.min(1.25, state.player.rpm / Math.max(1, state.player.maxRpm)));
      const wobbleJitter =
        state.player.wobble > 0.12 ? Math.sin(state.elapsed * 32) * state.player.wobble * 16 : 0;
      const baseFreq = 92 + rpmRatio * 145 + wobbleJitter;
      this.humOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
      this.humSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
      this.humFilter.frequency.setTargetAtTime(220 + rpmRatio * 720, now, 0.06);
      this.humGain.gain.setTargetAtTime(0.055 + rpmRatio * 0.065, now, 0.08);
    } else if (state.phase === 'launch' && state.launchCharging) {
      // Rising silk-cord tension hum!
      const f = 140 + state.launchCharge * 240;
      this.humOsc.frequency.setTargetAtTime(f, now, 0.03);
      this.humSub.frequency.setTargetAtTime(f * 0.5, now, 0.03);
      this.humFilter.frequency.setTargetAtTime(420 + state.launchCharge * 600, now, 0.04);
      this.humGain.gain.setTargetAtTime(0.06, now, 0.05);
    } else {
      this.humGain.gain.setTargetAtTime(0.0, now, 0.12);
    }

    // 2. React to all deterministic engine events!
    for (const ev of state.events) {
      this.playEvent(ev, state.arenaIndex);
    }

    // 3. Adaptive Gamelan-Marimba Procedural Soundtrack!
    if (
      this.music &&
      !this.muted &&
      !state.paused &&
      (state.phase === 'duel' || state.phase === 'launch' || state.phase === 'forge')
    ) {
      const bossPhase2 = state.rivals.some((r) => !r.isDecoy && r.alive && r.aiPhase >= 2);
      const tempo = state.phase === 'forge' ? 0.44 : bossPhase2 ? 0.19 : 0.25;
      this.musicTimer += dt;
      if (this.musicTimer >= tempo) {
        this.musicTimer -= tempo;
        this.playMusicTick(state.arenaIndex, state.phase === 'forge', bossPhase2);
        this.musicStep = (this.musicStep + 1) % 16;
      }
    }
  }

  private playMusicTick(arenaIdx: number, calm: boolean, intense: boolean) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    // Arena-flavored melodic motif over pentatonic scale
    const patterns = [
      [0, 2, 4, 2, 5, 4, 3, 2, 0, 3, 4, 6, 5, 4, 2, 1],
      [2, 4, 5, 7, 5, 4, 2, 4, 0, 2, 5, 4, 3, 2, 4, 5],
      [0, 3, 4, 7, 6, 4, 3, 0, 2, 4, 7, 8, 7, 5, 4, 2],
      [4, 2, 0, 4, 5, 7, 5, 4, 3, 2, 0, 3, 4, 6, 5, 2],
      [0, 0, 4, 3, 5, 4, 7, 5, 0, 2, 4, 7, 8, 7, 4, 3],
      [2, 5, 4, 7, 8, 7, 5, 4, 2, 4, 6, 5, 4, 2, 0, 2],
      [0, 4, 5, 7, 9, 7, 5, 4, 2, 5, 7, 9, 8, 7, 5, 4],
    ];
    const pat = patterns[arenaIdx % patterns.length];
    const noteIdx = pat[this.musicStep];
    const playLead = calm ? this.musicStep % 2 === 0 : this.musicStep % 2 === 0 || intense;

    if (playLead) {
      const freq = PENTATONIC[noteIdx % PENTATONIC.length] * (calm ? 1.0 : intense ? 1.0 : 1.0);
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = arenaIdx >= 5 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(calm ? 0.04 : intense ? 0.055 : 0.042, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + (calm ? 0.42 : 0.24));
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.45);
    }

    // Warm kompang / wood-drum pulse on beats 0, 4, 8, 12 (and syncopation in Phase 2!)
    if (!calm && (this.musicStep % 4 === 0 || (intense && this.musicStep % 4 === 2))) {
      const drum = this.ctx.createOscillator();
      const dg = this.ctx.createGain();
      drum.type = 'sine';
      const pitch = this.musicStep % 8 === 0 ? 118 : 152;
      drum.frequency.setValueAtTime(pitch, now);
      drum.frequency.exponentialRampToValueAtTime(52, now + 0.09);
      dg.gain.setValueAtTime(this.musicStep % 8 === 0 ? 0.08 : 0.045, now);
      dg.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
      drum.connect(dg);
      dg.connect(this.master);
      drum.start(now);
      drum.stop(now + 0.12);
    }
  }

  public playUiClick(pitch = 523.25) {
    if (!this.unlocked || !this.ctx || !this.master || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.18, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  private playWhipCrack(perfect: boolean) {
    if (!this.ctx || !this.master || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 0.08);
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now);
    src.stop(now + 0.16);

    if (perfect) {
      // Shimmering golden triad
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        if (!this.ctx || !this.master) return;
        const o = this.ctx.createOscillator();
        const og = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, now + idx * 0.045);
        og.gain.setValueAtTime(0.12, now + idx * 0.045);
        og.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.045 + 0.36);
        o.connect(og);
        og.connect(this.master);
        o.start(now + idx * 0.045);
        o.stop(now + idx * 0.045 + 0.4);
      });
    }
  }

  private playBellClash(intensity: number, counter: boolean, gong: boolean) {
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const baseFreq = gong
      ? 146.83
      : PENTATONIC[Math.min(PENTATONIC.length - 1, Math.floor(intensity * 5) + (counter ? 3 : 1))];
    const partials = counter ? [1, 2.02, 2.98, 4.21] : gong ? [1, 1.5, 2.41, 3.18] : [1, 2.42, 3.85];
    partials.forEach((ratio, i) => {
      if (!this.ctx || !this.master) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i === 0 ? 'triangle' : 'sine';
      o.frequency.setValueAtTime(baseFreq * ratio, now);
      const amp = (counter ? 0.22 : gong ? 0.24 : 0.14 * Math.min(1.3, intensity)) / (i + 1);
      const dur = gong ? 1.45 : counter ? 0.72 : 0.34;
      g.gain.setValueAtTime(amp, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + dur + 0.03);
    });
    // Sub-bass kinetic thump
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(counter ? 165 : 130, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    sg.gain.setValueAtTime(counter ? 0.32 : 0.18 * Math.min(1.2, intensity), now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    sub.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.18);
  }

  private playEvent(ev: GameEvent, arenaIdx: number) {
    if (!this.ctx || !this.master || this.muted) return;
    if (ev.type === 'launch') {
      this.playWhipCrack(Boolean(ev.perfect));
    } else if (ev.type === 'whip') {
      this.playWhipCrack(false);
      this.playUiClick(659.25);
    } else if (ev.type === 'clash') {
      this.playBellClash(ev.intensity, false, arenaIdx === 6);
    } else if (ev.type === 'guard' || ev.type === 'whiff') {
      this.playUiClick(ev.type === 'guard' ? 185 : 113);
    } else if (ev.type === 'cut' || ev.type === 'break') {
      this.playWhipCrack(true);
      this.playBellClash(0.9, true, false);
    } else if (ev.type === 'counter') {
      this.playBellClash(1.4, true, false);
    } else if (ev.type === 'gongwave') {
      this.playBellClash(ev.intensity, false, true);
    } else if (ev.type === 'ringout' || ev.type === 'spinout') {
      this.playBellClash(1.5, true, true);
    } else if (ev.type === 'phase2') {
      this.playBellClash(1.3, false, true);
    } else if (ev.type === 'coaster' || ev.type === 'spark' || ev.type === 'decoy_break') {
      this.playUiClick(ev.type === 'spark' ? 783.99 : 659.25);
    } else if (ev.type === 'blaze') {
      this.playUiClick(440);
      this.playUiClick(659.25);
    } else if (ev.type === 'bumper') {
      this.playBellClash(0.65, false, false);
    } else if (ev.type === 'victory' || ev.type === 'wave_clear') {
      const now = this.ctx.currentTime;
      [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        if (!this.ctx || !this.master) return;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, now + i * 0.085);
        g.gain.setValueAtTime(0.14, now + i * 0.085);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.085 + 0.55);
        o.connect(g);
        g.connect(this.master);
        o.start(now + i * 0.085);
        o.stop(now + i * 0.085 + 0.6);
      });
    } else if (ev.type === 'defeat') {
      const now = this.ctx.currentTime;
      [392.0, 329.63, 293.66, 220.0].forEach((f, i) => {
        if (!this.ctx || !this.master) return;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, now + i * 0.12);
        g.gain.setValueAtTime(0.12, now + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.45);
        o.connect(g);
        g.connect(this.master);
        o.start(now + i * 0.12);
        o.stop(now + i * 0.12 + 0.48);
      });
    }
  }
}
