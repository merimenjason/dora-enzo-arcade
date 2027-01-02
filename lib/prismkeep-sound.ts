// Prismkeep's score and effects share a glass-harp scale and a compressor.
// No audio nodes are created before a player gesture.
import type { PrismEvent, PrismkeepState } from './prismkeep-game.js';

const CELESTA = [329.63, 369.99, 415.3, 466.16, 493.88, 554.37, 659.25, 739.99, 830.61];
const SANCTUM_PHRASES = [
  [0, 2, 4, 6, 7, 6, 4, 2, 1, 3, 5, 7, 8, 7, 5, 3],
  [2, 4, 6, 8, 7, 5, 4, 2, 0, 4, 6, 7, 6, 4, 2, 0],
  [0, 3, 4, 7, 6, 4, 3, 1, 2, 4, 7, 8, 7, 4, 3, 2],
  [0, 4, 6, 8, 7, 8, 6, 4, 1, 4, 7, 8, 6, 4, 2, 0],
];
const BANKS = [659.25, 830.61, 987.77, 1318.51, 1661.22];
const LEVEL = 0.44;

export class PrismkeepAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private voices = new Set<AudioScheduledSourceNode>();
  private musicStep = 0;
  private fraction = 0;
  private ticking = 0;
  private windowOpen = false;
  private telegraph = false;
  private scene = -1;

  public setMuted(m: boolean) {
    if (m === this.muted) return;
    this.muted = m;
    if (!this.master || !this.ctx) return;
    const now = this.ctx.currentTime,
      level = this.master.gain;
    level.cancelScheduledValues(now);
    level.setValueAtTime(level.value, now);
    level.linearRampToValueAtTime(m ? 0 : LEVEL, now + 0.016);
    if (m) this.stopVoices(now + 0.018);
    else this.resume();
  }

  private stopVoices(at: number) {
    for (const source of this.voices) source.stop(at);
    this.voices.clear();
  }

  private resume() {
    const ctx = this.ctx;
    if (ctx && !this.muted && !document.hidden && ctx.state !== 'running' && ctx.state !== 'closed') {
      // Safari can interrupt the context. The next gesture can retry a denied resume.
      void ctx.resume().catch(() => {});
    }
  }

  private visibility = () => {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    if (document.hidden) {
      this.stopVoices(ctx.currentTime);
      void ctx.suspend().catch(() => {});
    } else this.resume();
  };

  public unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      // A system audio device can be unavailable even when Web Audio is installed.
      try {
        const ctx = (this.ctx = new AC());
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : LEVEL;
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -11;
        limiter.knee.value = 7;
        limiter.ratio.value = 14;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.18;
        this.master.connect(limiter).connect(ctx.destination);
        this.noiseBuf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.45), ctx.sampleRate);
        const channel = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
        document.addEventListener('visibilitychange', this.visibility);
      } catch {
        this.dispose();
        return;
      }
    }
    this.resume();
  }

  public dispose() {
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.visibility);
    const ctx = this.ctx;
    if (ctx && ctx.state !== 'closed') {
      this.stopVoices(ctx.currentTime);
      this.master?.disconnect();
      void ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.master = null;
    this.noiseBuf = null;
  }

  public playUi(freq = 659.25) {
    this.note(freq, 0.14, 0.095, 0, 'sine', freq * 1.08);
  }

  // A short attack protects sharp, quantised hits from clicks. Noise and tonal
  // voices are both one-shots, including delayed notes in a bank cascade.
  private note(
    hz: number,
    duration: number,
    level: number,
    delay = 0,
    type: 'sine' | 'triangle' | 'noise' = 'sine',
    end = hz,
    attack = 0.004,
  ) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.muted || !this.master || this.voices.size >= 52) return;
    const start = ctx.currentTime + delay;
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(level, start + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    envelope.connect(this.master);
    let source: AudioScheduledSourceNode;
    let pitch: AudioParam;
    if (type === 'noise') {
      const hiss = ctx.createBufferSource();
      hiss.buffer = this.noiseBuf;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      hiss.connect(band).connect(envelope);
      source = hiss;
      pitch = band.frequency;
    } else {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.connect(envelope);
      source = osc;
      pitch = osc.frequency;
    }
    pitch.setValueAtTime(hz, start);
    if (end !== hz) pitch.exponentialRampToValueAtTime(end, start + duration);
    this.voices.add(source);
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      envelope.disconnect();
    };
    source.start(start);
    source.stop(start + duration + 0.01);
  }

  public update(state: PrismkeepState, dt: number) {
    if (this.muted || this.ctx?.state !== 'running' || document.hidden || state.paused) return;
    const active = state.phase === 'playing',
      p = state.player;
    const boss = active ? state.enemies.find((e) => e.alive && e.isBoss) : undefined;
    if (this.scene !== state.sceneVersion) {
      this.scene = state.sceneVersion;
      this.windowOpen = this.telegraph = false;
      this.ticking = 0;
    }
    const windup = boss?.aiState === 'telegraph';
    // A single web or parry can strike many targets in one simulation step.
    // Give each effect one voice group, preserving the number of banks.
    const cues = new Set<PrismEvent['type']>();
    let mirrors = 0;
    for (const event of state.events) {
      if (event.type === 'bank' && event.intensity >= 0.8) mirrors++;
      else cues.add(event.type);
    }
    if (windup && !this.telegraph) cues.add('warning');
    this.telegraph = windup;
    if (cues.has('boss_ko') || cues.has('victory')) cues.delete('chamber_clear');
    if (cues.has('victory')) cues.delete('boss_ko');
    for (const cue of cues) this.effect(cue);
    // The engine emits a bank event on mirrors only. Walls count in shotBanks.
    const banks = Math.max(mirrors, cues.has('slice') ? state.shotBanks : 0);
    for (let i = 0; i < Math.min(banks, BANKS.length); i++) {
      const f = BANKS[i],
        delay = 0.026 + i * 0.062;
      this.note(f, 0.29, 0.12, delay);
      this.note(f * 2.01, 0.11, 0.032, delay);
    }
    if (!active && state.phase !== 'workshop' && state.phase !== 'route') return;
    const ticking = active && p.timeSlowActive && state.chamberKind !== 'puzzle';
    const ready = active && p.aiming && p.charge >= 0.66 && p.charge <= 0.9 && p.sliceCd <= 0 && state.chamberKind !== 'puzzle';
    if (ready && !this.windowOpen) this.note(1479.98, 0.11, 0.072, 0, 'sine', 1661.22);
    this.windowOpen = ready;
    this.ticking = ticking ? this.ticking + dt : 0;
    if (this.ticking >= 0.28) {
      this.ticking %= 0.28;
      if (!ready) this.note(p.timeMeter < 0.2 ? 466 : 1175, 0.073, 0.05, 0, 'triangle', 640);
    }
    // Integrate a fractional step so tempo changes never release a backlog of notes.
    const stage = boss?.phase ?? 0,
      combo = active ? Math.min(2, Math.floor(p.combo / 4)) : 0;
    const interval = !active ? 0.46 : ticking ? 0.51 : (stage ? 0.235 - 0.019 * stage : 0.28) - 0.017 * combo;
    this.fraction += dt / interval;
    if (this.fraction >= 1) {
      this.fraction %= 1;
      this.tickCathedral(state.sanctumIndex, !active || ticking, stage, combo);
      this.musicStep = (this.musicStep + 1) % 64;
    }
  }

  private tickCathedral(sanctum: number, calm: boolean, stage: number, combo: number) {
    const n = this.musicStep % 16;
    const phrase = SANCTUM_PHRASES[sanctum % 4];
    const melody = CELESTA[phrase[n]];
    const pedal = CELESTA[[0, 5, 1, 4][Math.floor(this.musicStep / 16)]] / 4;
    if (n % 2 === 0 || (!calm && stage)) {
      this.note(melody, calm ? 0.65 : 0.38, calm ? 0.032 : 0.046, 0, 'sine', melody, 0.009);
      if (n % 4 === 0) this.note(melody * 2.01, 0.19, 0.013);
    }
    if (n % 8 === 0) {
      this.note(pedal * 2, 1.4, 0.034, 0, 'sine', pedal * 2, 0.18);
      this.note(pedal * 3, 1.35, 0.022, 0.015, 'sine', pedal * 3, 0.17);
    }
    if (calm) return;
    if (n % 4 === 0) this.note(pedal, 0.36, stage ? 0.083 : 0.056, 0, 'triangle');
    if (stage && n % 4 === 0) this.note(143, 0.23, 0.1, 0, 'sine', 44);
    if (stage >= 2 && (n === 3 || n === 7 || n === 10 || n === 14)) this.note(3200, 0.12, 0.082, 0, 'noise', 900);
    if (stage >= 3 && n % 4 === 2) this.note(pedal * 1.5, 0.23, 0.059, 0, 'triangle');
    if (combo && n % 4 === 3) {
      this.note(melody * 2, 0.19, 0.031);
      if (combo >= 2) this.note(CELESTA[phrase[(n + 1) % 16]] * 2, 0.14, 0.026, 0.085);
    }
  }

  private effect(type: PrismEvent['type']) {
    switch (type) {
      case 'slice':
        this.note(3200, 0.17, 0.23, 0, 'noise', 620);
        this.note(880, 0.093, 0.075, 0, 'sine', 554);
        break;
      case 'bank': // Mirror adjustment
        this.note(988, 0.062, 0.072, 0, 'triangle', 1046);
        break;
      case 'perfect':
        this.note(415.3, 0.51, 0.114);
        this.note(1244.5, 0.42, 0.096, 0.041);
        this.note(2489, 0.19, 0.027, 0.05);
        break;
      case 'recall':
        this.note(430, 0.26, 0.2, 0, 'noise', 3600, 0.14);
        this.note(1318.51, 0.28, 0.095, 0, 'sine', 329.63, 0.07);
        this.note(659.25, 0.28, 0.082, 0.09, 'sine', 164.81);
        break;
      case 'warning':
        for (const delay of [0, 0.16]) this.note(293.66, 0.15, 0.128, delay, 'triangle', 207.65);
        break;
      case 'pulse':
        this.note(987.77, 0.24, 0.112);
        this.note(493.88, 0.37, 0.11, 0, 'sine', 987.77);
        break;
      case 'domino':
      case 'boss_phase2':
      case 'bell':
        this.note(1800, 0.24, 0.24, 0, 'noise', 220);
        this.note(196, 0.28, 0.24, 0, 'sine', 48);
        this.note(1046.5, 0.22, 0.077);
        if (type !== 'domino') {
          this.note(329.63, 1.15, 0.11, 0.03);
          this.note(995, 1, 0.061, 0.03);
        }
        break;
      case 'hit':
        this.note(523.25, 0.095, 0.071, 0, 'sine', 356);
        break;
      case 'crit':
        this.note(1046.5, 0.18, 0.1);
        break;
      case 'parry':
        this.note(1396.91, 0.18, 0.116);
        break;
      case 'ko':
        this.note(2200, 0.16, 0.17, 0, 'noise', 750);
        break;
      case 'chamber_clear':
      case 'rose_unlock':
      case 'secret':
      case 'boss_ko':
      case 'victory':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.note(f, 0.49, 0.116, i * 0.07));
        if (type === 'boss_ko' || type === 'victory') this.note(130.81, 1.19, 0.19, 0, 'triangle');
        break;
      case 'hurt':
      case 'defeat':
        this.note(205, 0.25, 0.21, 0, 'triangle', 68);
        this.note(850, 0.22, 0.19, 0, 'noise', 160);
        if (type === 'defeat') this.note(130.81, 0.68, 0.103, 0.19, 'sine', 55);
        break;
    }
  }
}
