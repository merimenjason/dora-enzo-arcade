// Chinchilla Cosmic Odyssey: procedural Web Audio SFX & adaptive space synth.
// Pure Web Audio API (no external audio assets), silent until first user interaction.
import type { GameEvent, GameState } from '@/lib/cosmic-odyssey-game';

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const _ = null;

interface SynthTrack {
  bpm: number;
  wave: OscillatorType;
  mel: (number | null)[];
  bass: number[];
  vol: number;
  dec: number;
}

const TRACKS: Record<'explore' | 'boss' | 'victory', SynthTrack> = {
  explore: {
    bpm: 112,
    wave: 'triangle',
    vol: 0.065,
    dec: 0.36,
    mel: [
      74,
      _,
      78,
      81,
      _,
      78,
      76,
      _,
      71,
      _,
      74,
      78,
      _,
      76,
      74,
      _,
      79,
      _,
      81,
      86,
      _,
      81,
      78,
      _,
      76,
      74,
      71,
      _,
      74,
      _,
      _,
      _,
    ],
    bass: [50, 50, 47, 47, 43, 43, 45, 45],
  },
  boss: {
    bpm: 146,
    wave: 'sawtooth',
    vol: 0.042,
    dec: 0.2,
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
      62,
      65,
      67,
      65,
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
  victory: {
    bpm: 124,
    wave: 'triangle',
    vol: 0.075,
    dec: 0.42,
    mel: [
      72,
      76,
      79,
      _,
      84,
      _,
      79,
      _,
      81,
      84,
      88,
      _,
      86,
      _,
      _,
      _,
      79,
      83,
      86,
      _,
      88,
      _,
      86,
      84,
      83,
      79,
      84,
      _,
      _,
      _,
      _,
      _,
    ],
    bass: [48, 52, 53, 55, 48, 55, 53, 48],
  },
};

export class CosmicSound {
  private ac: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private beamOsc: OscillatorNode | null = null;
  private beamGain: GainNode | null = null;
  private thrustGain: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private track: 'explore' | 'boss' | 'victory' = 'explore';
  private nextNoteTime = 0;
  private stepIndex = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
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

    this.sfxBus = ac.createGain();
    this.sfxBus.gain.value = 1;
    this.sfxBus.connect(this.master);

    this.musicBus = ac.createGain();
    this.musicBus.gain.value = 0.55;
    this.musicBus.connect(this.master);

    // Noise buffer for thrusters and impacts
    const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuf = buf;

    // Continuous Tractor Beam hum (modulated smoothly in update())
    const bOsc = ac.createOscillator();
    bOsc.type = 'sine';
    bOsc.frequency.value = 210;
    const bGain = ac.createGain();
    bGain.gain.value = 0;
    bOsc.connect(bGain);
    bGain.connect(this.sfxBus);
    bOsc.start();
    this.beamOsc = bOsc;
    this.beamGain = bGain;

    // Continuous subtle thruster hiss
    const tSrc = ac.createBufferSource();
    tSrc.buffer = buf;
    tSrc.loop = true;
    const tFilter = ac.createBiquadFilter();
    tFilter.type = 'bandpass';
    tFilter.frequency.value = 480;
    tFilter.Q.value = 0.9;
    const tGain = ac.createGain();
    tGain.gain.value = 0;
    tSrc.connect(tFilter);
    tFilter.connect(tGain);
    tGain.connect(this.sfxBus);
    tSrc.start();
    this.thrustGain = tGain;

    this.nextNoteTime = ac.currentTime + 0.08;
    this.timer = setInterval(() => this.scheduleMusic(), 45);
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    void this.ac?.close();
    this.ac = null;
    this.beamOsc = null;
    this.beamGain = null;
    this.thrustGain = null;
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

  update(
    state: GameState,
    beamActive: boolean,
    beamLocked: boolean,
    thrust: number,
    paused: boolean,
  ): void {
    const ac = this.ac;
    if (
      !ac ||
      !this.beamGain ||
      !this.beamOsc ||
      !this.thrustGain ||
      !this.musicBus
    )
      return;

    const activePlay =
      !paused && (state === 'EXPLORING' || state === 'BOSS_FIGHT');
    const targetBeam =
      activePlay && beamActive ? (beamLocked ? 0.14 : 0.07) : 0;
    this.beamGain.gain.setTargetAtTime(targetBeam, ac.currentTime, 0.06);
    this.beamOsc.frequency.setTargetAtTime(
      beamLocked ? 310 : 210,
      ac.currentTime,
      0.08,
    );

    const targetThrust = activePlay ? 0.01 + thrust * 0.04 : 0;
    this.thrustGain.gain.setTargetAtTime(targetThrust, ac.currentTime, 0.12);

    const wantTrack: 'explore' | 'boss' | 'victory' =
      state === 'BOSS_FIGHT'
        ? 'boss'
        : state === 'VICTORY'
          ? 'victory'
          : 'explore';
    if (wantTrack !== this.track) {
      this.track = wantTrack;
      this.stepIndex = 0;
    }
    this.musicBus.gain.setTargetAtTime(
      paused ? 0.18 : 0.55,
      ac.currentTime,
      0.15,
    );
  }

  private scheduleMusic(): void {
    const ac = this.ac;
    if (!ac || !this.musicBus || this.muted) return;
    const tr = TRACKS[this.track];
    const stepDur = 60 / tr.bpm / 2;
    if (this.nextNoteTime < ac.currentTime)
      this.nextNoteTime = ac.currentTime + 0.05;
    while (this.nextNoteTime < ac.currentTime + 0.16) {
      const idx = this.stepIndex % tr.mel.length;
      const t = this.nextNoteTime;
      const note = tr.mel[idx];
      if (note !== null) {
        this.tone(this.musicBus, tr.wave, mtof(note), t, tr.dec, tr.vol);
      }
      if (idx % 4 === 0) {
        const bNote = tr.bass[(idx / 4) % tr.bass.length];
        this.tone(
          this.musicBus,
          'triangle',
          mtof(bNote),
          t,
          stepDur * 3.1,
          tr.vol * 1.4,
        );
      }
      this.stepIndex++;
      this.nextNoteTime += stepDur;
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
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== undefined)
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        t + dec,
      );
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dec + 0.03);
  }

  private noise(
    t: number,
    dec: number,
    vol: number,
    freq: number,
    type: BiquadFilterType = 'lowpass',
  ): void {
    const ac = this.ac;
    if (!ac || !this.sfxBus || !this.noiseBuf) return;
    const src = ac.createBufferSource();
    src.buffer = this.noiseBuf;
    const filt = ac.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = freq;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxBus);
    src.start(t, Math.random());
    src.stop(t + dec + 0.03);
  }

  private arpeggio(
    notes: number[],
    wave: OscillatorType,
    gap: number,
    dec: number,
    vol: number,
  ): void {
    const ac = this.ac;
    if (!ac || !this.sfxBus) return;
    notes.forEach((n, i) => {
      this.tone(
        this.sfxBus!,
        wave,
        mtof(n),
        ac.currentTime + i * gap,
        dec,
        vol,
      );
    });
  }

  ui(ok = true): void {
    this.arpeggio(ok ? [74, 81] : [58, 55], 'sine', 0.045, 0.12, 0.09);
  }

  fx(events: GameEvent[]): void {
    const ac = this.ac;
    if (!ac || !this.sfxBus) return;
    const t = ac.currentTime;
    for (const ev of events) {
      switch (ev.k) {
        case 'pellet':
          this.arpeggio(
            ev.golden ? [81, 86, 91, 95] : [79, 86],
            'sine',
            0.045,
            0.18,
            0.11,
          );
          break;
        case 'beam-lock':
          this.tone(this.sfxBus, 'sine', 340, t, 0.12, 0.08, 620);
          break;
        case 'shoot':
          this.tone(this.sfxBus, 'square', 680, t, 0.075, 0.055, 220);
          break;
        case 'boost':
          this.tone(this.sfxBus, 'sawtooth', 180, t, 0.28, 0.09, 520);
          this.noise(t, 0.26, 0.14, 1400, 'bandpass');
          break;
        case 'upgrade':
          this.arpeggio([72, 76, 79, 84, 88], 'triangle', 0.055, 0.24, 0.12);
          break;
        case 'hit-player':
          this.tone(this.sfxBus, 'sawtooth', 160, t, 0.25, 0.18, 48);
          this.noise(t, 0.22, 0.18, 820);
          break;
        case 'hazard-break':
          this.noise(t, 0.24, 0.14, 1100);
          this.tone(this.sfxBus, 'triangle', 220, t, 0.16, 0.1, 75);
          break;
        case 'sector-clear':
          this.arpeggio([72, 76, 79, 84], 'triangle', 0.085, 0.34, 0.13);
          break;
        case 'boss-unlock':
          this.arpeggio([64, 67, 71, 76, 79], 'sawtooth', 0.08, 0.3, 0.09);
          break;
        case 'vault-open':
          this.arpeggio([72, 79, 84], 'sine', 0.05, 0.16, 0.09);
          break;
        case 'vault-win':
          this.arpeggio([74, 78, 81, 86, 90], 'triangle', 0.07, 0.32, 0.12);
          break;
        case 'vault-miss':
          this.tone(this.sfxBus, 'sawtooth', 180, t, 0.2, 0.1, 110);
          break;
        case 'boss-hit':
          this.tone(
            this.sfxBus,
            ev.crit ? 'square' : 'triangle',
            ev.crit ? 520 : 280,
            t,
            0.11,
            0.11,
            120,
          );
          break;
        case 'armor-crack':
          this.noise(t, 0.2, 0.16, 1500, 'bandpass');
          this.tone(this.sfxBus, 'sawtooth', 260, t, 0.2, 0.12, 95);
          break;
        case 'armor-rip':
          this.noise(t, 0.35, 0.22, 900);
          this.arpeggio([67, 71, 74, 79], 'square', 0.05, 0.22, 0.1);
          break;
        case 'boss-phase2':
          // Cat-like cosmic synth roar!
          this.tone(this.sfxBus, 'sawtooth', 420, t, 0.65, 0.16, 92);
          this.noise(t, 0.55, 0.18, 650);
          break;
        case 'boss-telegraph':
          this.tone(this.sfxBus, 'square', 330, t, 0.14, 0.07, 460);
          break;
        case 'victory':
          this.arpeggio(
            [72, 76, 79, 84, 79, 84, 88],
            'triangle',
            0.11,
            0.45,
            0.14,
          );
          break;
        case 'gameover':
          this.arpeggio([64, 62, 59, 55, 52], 'triangle', 0.16, 0.45, 0.12);
          break;
      }
    }
  }
}
