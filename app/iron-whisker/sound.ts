// Iron Whisker Express — procedural Web Audio steam rhythm, brass whistle, mortar boom, and synth tracks.
import type { GameEvent, GameState } from '@/lib/iron-whisker-game';

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const _ = null;

interface Track {
  bpm: number;
  wave: OscillatorType;
  mel: (number | null)[];
  bass: number[];
  vol: number;
}

const TRACKS: Record<'ride' | 'boss' | 'depot', Track> = {
  ride: {
    bpm: 132,
    wave: 'triangle',
    vol: 0.065,
    mel: [
      69,
      _,
      72,
      76,
      _,
      74,
      72,
      _,
      69,
      _,
      72,
      76,
      79,
      _,
      76,
      _,
      81,
      _,
      79,
      76,
      _,
      74,
      72,
      _,
      74,
      72,
      69,
      _,
      69,
      _,
      _,
      _,
    ],
    bass: [45, 52, 43, 50, 41, 48, 43, 50],
  },
  boss: {
    bpm: 152,
    wave: 'sawtooth',
    vol: 0.042,
    mel: [
      64,
      67,
      71,
      70,
      64,
      67,
      72,
      71,
      62,
      65,
      69,
      67,
      64,
      67,
      71,
      _,
      64,
      67,
      71,
      74,
      72,
      71,
      67,
      64,
      63,
      66,
      69,
      66,
      64,
      _,
      64,
      _,
    ],
    bass: [40, 40, 43, 43, 38, 38, 35, 35],
  },
  depot: {
    bpm: 96,
    wave: 'sine',
    vol: 0.06,
    mel: [
      72,
      _,
      76,
      _,
      79,
      _,
      76,
      _,
      74,
      _,
      76,
      72,
      69,
      _,
      _,
      _,
      72,
      _,
      76,
      79,
      81,
      _,
      79,
      _,
      76,
      _,
      74,
      _,
      72,
      _,
      _,
      _,
    ],
    bass: [48, 55, 45, 52, 41, 48, 43, 50],
  },
};

export class IronWhiskerSound {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private music: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextT = 0;
  private stepIdx = 0;
  private chugT = 0;
  private track: 'ride' | 'boss' | 'depot' = 'ride';
  private muted = false;

  start(): void {
    if (this.ac) {
      if (this.ac.state === 'suspended') void this.ac.resume();
      return;
    }
    try {
      this.ac = new AudioContext();
    } catch {
      return;
    }
    const ac = this.ac;
    this.master = ac.createGain();
    this.master.gain.value = this.muted ? 0 : 0.72;
    this.master.connect(ac.destination);

    this.sfx = ac.createGain();
    this.sfx.gain.value = 1;
    this.sfx.connect(this.master);

    this.music = ac.createGain();
    this.music.gain.value = 0.55;
    this.music.connect(this.master);

    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    this.nextT = ac.currentTime + 0.08;
    this.chugT = ac.currentTime + 0.12;
    this.timer = setInterval(() => this.tick(), 45);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ac?.close();
    this.ac = null;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ac) {
      this.master.gain.setTargetAtTime(
        muted ? 0 : 0.72,
        this.ac.currentTime,
        0.04,
      );
    }
  }

  update(state: GameState, speed: number, paused: boolean): void {
    const ac = this.ac;
    if (!ac || !this.music) return;
    const want: 'ride' | 'boss' | 'depot' =
      state === 'BOSS'
        ? 'boss'
        : state === 'DEPOT' || state === 'TITLE'
          ? 'depot'
          : 'ride';
    if (want !== this.track) {
      this.track = want;
      this.stepIdx = 0;
    }
    this.music.gain.setTargetAtTime(paused ? 0.16 : 0.55, ac.currentTime, 0.12);

    // Rhythmic steam train chug-chug scaled by speed!
    if (!paused && !this.muted && (state === 'RIDING' || state === 'BOSS')) {
      const interval = Math.max(0.11, 0.32 - (speed / 140) * 0.18);
      if (ac.currentTime >= this.chugT) {
        this.chugT = ac.currentTime + interval;
        this.hiss(ac.currentTime, 0.065, 0.045, 1100, 'bandpass');
      }
    }
  }

  private tick(): void {
    const ac = this.ac;
    if (!ac || !this.music || this.muted) return;
    const tr = TRACKS[this.track];
    const dur = 60 / tr.bpm / 2;
    if (this.nextT < ac.currentTime) this.nextT = ac.currentTime + 0.05;
    while (this.nextT < ac.currentTime + 0.16) {
      const i = this.stepIdx % tr.mel.length;
      const t = this.nextT;
      const note = tr.mel[i];
      if (note !== null)
        this.tone(this.music, tr.wave, mtof(note), t, dur * 1.6, tr.vol);
      if (i % 4 === 0) {
        this.tone(
          this.music,
          'triangle',
          mtof(tr.bass[(i / 4) % tr.bass.length]),
          t,
          dur * 3.1,
          tr.vol * 1.4,
        );
      }
      this.stepIdx++;
      this.nextT += dur;
    }
  }

  private tone(
    out: AudioNode,
    wave: OscillatorType,
    freq: number,
    t: number,
    dec: number,
    vol: number,
    endFreq?: number,
  ): void {
    const ac = this.ac;
    if (!ac) return;
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    if (endFreq !== undefined)
      o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dec);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + dec + 0.03);
  }

  private hiss(
    t: number,
    dec: number,
    vol: number,
    freq: number,
    type: BiquadFilterType = 'lowpass',
  ): void {
    const ac = this.ac;
    if (!ac || !this.sfx || !this.noiseBuf) return;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = ac.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    src.start(t, Math.random());
    src.stop(t + dec + 0.03);
  }

  private chord(
    notes: number[],
    wave: OscillatorType,
    dec: number,
    vol: number,
  ): void {
    const ac = this.ac;
    if (!ac || !this.sfx) return;
    const t = ac.currentTime;
    for (const n of notes) this.tone(this.sfx, wave, mtof(n), t, dec, vol);
  }

  whistle(): void {
    // Classic warm brass two-tone steam train whistle!
    this.chord([69, 73, 76], 'triangle', 0.55, 0.08);
  }

  ui(ok = true): void {
    const ac = this.ac;
    if (!ac || !this.sfx) return;
    this.tone(
      this.sfx,
      'sine',
      ok ? 660 : 280,
      ac.currentTime,
      0.09,
      0.08,
      ok ? 880 : 210,
    );
  }

  fx(events: GameEvent[]): void {
    const ac = this.ac;
    if (!ac || !this.sfx) return;
    const t = ac.currentTime;
    for (const ev of events) {
      switch (ev.k) {
        case 'shovel':
          this.hiss(t, 0.09, 0.07, 1400, 'bandpass');
          break;
        case 'shoot':
          if (ev.kind === 'lightning') {
            this.tone(this.sfx, 'sawtooth', 980, t, 0.12, 0.07, 320);
          } else {
            this.tone(this.sfx, 'triangle', 220, t, 0.13, 0.12, 65);
            this.hiss(t, 0.08, 0.07, 900);
          }
          break;
        case 'enemy-ko':
          this.tone(this.sfx, 'triangle', 520, t, 0.14, 0.1, 880);
          break;
        case 'yeet':
          this.tone(this.sfx, 'sine', 240, t, 0.28, 0.12, 920);
          break;
        case 'fire-out':
          this.hiss(t, 0.25, 0.12, 2200, 'highpass');
          break;
        case 'car-hit':
          this.tone(this.sfx, 'sawtooth', 140, t, 0.18, 0.14, 52);
          break;
        case 'uncouple':
          this.tone(this.sfx, 'square', 320, t, 0.22, 0.12, 90);
          this.hiss(t, 0.3, 0.15, 700);
          break;
        case 'depot-arrive':
          this.whistle();
          break;
        case 'synergy-new':
          this.chord([72, 76, 79, 84], 'triangle', 0.35, 0.08);
          break;
        case 'boss-start':
        case 'boss-phase2':
          this.tone(this.sfx, 'sawtooth', 160, t, 0.6, 0.14, 55);
          break;
        case 'victory':
          this.whistle();
          break;
        case 'gameover':
          this.tone(this.sfx, 'triangle', 260, t, 0.45, 0.12, 110);
          break;
        default:
          break;
      }
    }
  }
}
