// Halley's Backhand: all sound is made here. A return is a thump, a crack and one note of a climbing tune; the comet itself
// roars, louder and higher as it heats, and the drum hurries with it.
import type { Ev, Game } from './halley-game.js';
import { TUNES, pitch } from './halley-tunes.js';

const SCALE = [0, 2, 4, 7, 9],
  ROOT = 130.81,
  /** what a habit sounds like, in steps of the tune */
  TELL: Partial<Record<string, number[]>> = {
    guess: [5, 9],
    dents: [2, 2, 2],
    gap: [7, 4, 9],
    dark: [14, 11],
    spin: [9, 5],
    orbit: [12, 14, 16],
  },
  note = (i: number) =>
    ROOT * Math.pow(2, Math.floor(i / 5) + SCALE[((i % 5) + 5) % 5] / 12);
interface Opt {
  t?: number;
  a?: number;
  type?: OscillatorType;
  drop?: number;
  to?: AudioNode;
  wet?: number;
  f1?: number;
  filter?: BiquadFilterType;
  /** -1 left to 1 right */ pan?: number;
}
interface Loop {
  b: BiquadFilterNode;
  g: GainNode;
}

/** the first sound of a browser starts a whole service, and `new AudioContext` holds up the page until it runs: up to 400 ms.
 *  Asked what there is to play on, it starts the same service on the side */
const wakeAudio = () =>
  Promise.race([
    Promise.resolve(navigator.mediaDevices?.enumerateDevices()),
    new Promise((ok) => setTimeout(ok, 1500)),
  ]).catch(() => undefined);
export class HalleySound {
  private ac: AudioContext | null = null;
  private out!: GainNode;
  private duck!: GainNode;
  private music!: GainNode;
  private lp!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private rev!: GainNode;
  private vol = 1;
  private tunes = true;
  private gotAt = 0;
  private gotN = 0;
  private n = 0;
  private next = 0;
  private roar!: Loop & {
    o: OscillatorNode;
    og: GainNode;
    of: BiquadFilterNode;
  };
  private crowd!: { a: Loop; b: Loop };
  tap: MediaStreamAudioDestinationNode | null = null;
  /** still being opened; and whether a key has asked for sound in the meantime */
  private opening = false;
  private asked = false;
  private gone = false;
  /** everything built while the page loads, and silent: the first key only has to wake it */
  prepare(on: boolean, music: boolean) {
    this.vol = on ? 1 : 0;
    this.tunes = music;
    if (this.ac || this.opening) return;
    this.opening = true;
    void wakeAudio().then(() => {
      this.opening = false;
      if (this.gone || this.ac) return;
      this.build();
      if (this.asked) void this.ac!.resume();
    });
  }
  start(on: boolean, music: boolean) {
    this.vol = on ? 1 : 0;
    this.tunes = music;
    if (this.ac) {
      if (this.ac.state !== 'running') void this.ac.resume();
      this.setOn(on);
      this.setMusic(music);
      return;
    }
    if (this.opening) {
      this.asked = true;
      return;
    }
    this.build();
  }
  setOn(v: boolean) {
    this.vol = v ? 1 : 0;
    if (this.ac)
      this.out.gain.setTargetAtTime(0.62 * this.vol, this.ac.currentTime, 0.02);
  }
  setMusic(v: boolean) {
    this.tunes = v;
    if (this.ac)
      this.music.gain.setTargetAtTime(v ? 0.5 : 0, this.ac.currentTime, 0.05);
  }
  stop() {
    this.gone = true;
    void this.ac?.close();
    this.ac = null;
  }
  hush(on: boolean) {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    if (on) {
      this.roar.g.gain.setTargetAtTime(0, t, 0.05);
      this.roar.og.gain.setTargetAtTime(0, t, 0.05);
      this.crowd.a.g.gain.setTargetAtTime(0.012, t, 0.2);
      this.crowd.b.g.gain.setTargetAtTime(0, t, 0.2);
    }
  }
  private build() {
    const ac = (this.ac = new AudioContext({ latencyHint: 'interactive' })),
      lim = ac.createDynamicsCompressor();
    lim.threshold.value = -9;
    lim.ratio.value = 14;
    lim.attack.value = 0.002;
    lim.release.value = 0.12;
    this.out = ac.createGain();
    this.out.gain.value = 0.62 * this.vol;
    this.out.connect(lim);
    const soft = ac.createWaveShaper(),
      cv = new Float32Array(1025);
    for (let i = 0; i < 1025; i++)
      cv[i] = 0.8 * Math.tanh((i / 512 - 1) * 1.25);
    soft.curve = cv;
    lim.connect(soft);
    soft.connect(ac.destination);
    this.tap = ac.createMediaStreamDestination();
    soft.connect(this.tap);
    this.lp = ac.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 9000;
    this.duck = ac.createGain();
    this.music = ac.createGain();
    this.music.gain.value = this.tunes ? 0.5 : 0;
    this.music.connect(this.lp);
    this.lp.connect(this.duck);
    this.duck.connect(this.out);
    this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const q = ir.getChannelData(c);
      for (let i = 0; i < q.length; i++)
        q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2);
    }
    const conv = ac.createConvolver();
    conv.buffer = ir;
    this.rev = ac.createGain();
    this.rev.gain.value = 0.32;
    this.rev.connect(conv);
    conv.connect(this.out);
    this.next = ac.currentTime + 0.1;
    const loop = (f: number, q: number): Loop => {
        const s = ac.createBufferSource(),
          b = ac.createBiquadFilter(),
          g = ac.createGain();
        s.buffer = this.noise;
        s.loop = true;
        b.type = 'bandpass';
        b.frequency.value = f;
        b.Q.value = q;
        g.gain.value = 0;
        s.connect(b);
        b.connect(g);
        g.connect(this.out);
        s.start(0, Math.random());
        return { b, g };
      },
      o = ac.createOscillator(),
      og = ac.createGain(),
      of = ac.createBiquadFilter();
    o.type = 'sawtooth';
    o.frequency.value = 50;
    of.type = 'lowpass';
    of.frequency.value = 300;
    og.gain.value = 0;
    o.connect(of);
    of.connect(og);
    og.connect(this.out);
    o.start();
    this.roar = { ...loop(500, 0.7), o, og, of };
    this.crowd = { a: loop(620, 1.4), b: loop(1150, 2) };
  }
  private env(t: number, a: number, v: number, d: number) {
    const g = this.ac!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  private send(g: GainNode, o: Opt) {
    if (o.pan) {
      const p = this.ac!.createStereoPanner();
      p.pan.value = o.pan;
      g.connect(p);
      p.connect(o.to ?? this.out);
    } else g.connect(o.to ?? this.out);
    if (o.wet) {
      const w = this.ac!.createGain();
      w.gain.value = o.wet;
      g.connect(w);
      w.connect(this.rev);
    }
  }
  /** something struck: the partials of its shape, the high ones gone first, and the knock of the stick */
  private struck(
    f0: number,
    f1: number,
    d: number,
    v: number,
    o: Opt,
    parts: [number, number, number][],
    knock: number,
  ) {
    const ac = this.ac!,
      t = o.t ?? ac.currentTime;
    for (const [k, a, l] of parts) {
      if (f0 * k > 7500) continue;
      const q = ac.createOscillator(),
        g = this.env(t, o.a ?? 0.002, v * a, d * l);
      // clay sags a little as it rings
      q.frequency.setValueAtTime(f0 * k * 1.012, t);
      q.frequency.exponentialRampToValueAtTime(
        f1 * k,
        t + Math.max(0.03, f1 === f0 ? 0.05 : (o.drop ?? d)),
      );
      q.connect(g);
      this.send(g, o);
      q.start(t);
      q.stop(t + d * l + 0.05);
    }
    if (knock)
      this.hiss(Math.min(2600, f0 * 3.2), 1.1, 0.03, v * knock, { ...o, a: 0 });
  }
  /** a flowerpot, hollow and short */
  private pot(f0: number, f1: number, d: number, v: number, o: Opt = {}) {
    this.struck(
      f0,
      f1,
      Math.min(0.5, d * 1.5),
      v * 1.25,
      { ...o, a: 0.002 },
      [
        [1, 1, 1],
        [2.32, 0.34, 0.55],
        [3.9, 0.14, 0.3],
      ],
      0.9,
    );
  }
  /** a bowl: two notes that beat against each other, and a long tail */
  private bowl(f: number, d: number, v: number, o: Opt = {}) {
    this.struck(
      f,
      f,
      d,
      v,
      o,
      [
        [1, 0.8, 1],
        [1.004, 0.45, 1.1],
        [2.72, 0.3, 0.6],
        [5.1, 0.1, 0.25],
      ],
      0.18,
    );
  }
  /** the big one: it blooms after it is hit */
  private gong(f: number, d: number, v: number, o: Opt = {}) {
    this.struck(
      f,
      f * 0.985,
      d,
      v,
      { ...o, drop: d },
      [
        [1, 0.9, 1],
        [1.483, 0.55, 0.9],
        [1.932, 0.42, 0.8],
        [2.546, 0.34, 0.65],
        [3.31, 0.24, 0.5],
        [4.17, 0.16, 0.4],
      ],
      0,
    );
    this.hiss(f * 6, 0.8, d * 0.5, v * 0.22, { ...o, a: 0.14, f1: f * 3 });
  }
  private tone(f0: number, f1: number, d: number, v: number, o: Opt = {}) {
    // everything here is a vessel: short calls are pots, held ones are bowls
    if (o.type === 'square') {
      this.pot(f0, f1, d, v, o);
      return;
    }
    if (o.type === 'sawtooth' && f0 === f1) {
      this.bowl(f0, Math.max(0.6, d * 1.8), v * 1.1, o);
      return;
    }
    const ac = this.ac!,
      t = o.t ?? ac.currentTime,
      q = ac.createOscillator(),
      g = this.env(t, o.a ?? 0.002, v, d);
    q.type = o.type && o.type !== 'sawtooth' ? o.type : 'sine';
    q.frequency.setValueAtTime(f0, t);
    if (f1 !== f0)
      q.frequency.exponentialRampToValueAtTime(f1, t + (o.drop ?? d));
    q.connect(g);
    this.send(g, o);
    q.start(t);
    q.stop(t + d + 0.05);
  }
  private hiss(f: number, Q: number, d: number, v: number, o: Opt = {}) {
    const ac = this.ac!,
      t = o.t ?? ac.currentTime,
      q = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      g = this.env(t, o.a ?? 0.001, v, d);
    q.buffer = this.noise;
    b.type = o.filter ?? 'bandpass';
    b.Q.value = Q;
    b.frequency.setValueAtTime(f, t);
    if (o.f1) b.frequency.exponentialRampToValueAtTime(o.f1, t + d);
    q.connect(b);
    b.connect(g);
    this.send(g, o);
    q.start(t, Math.random() * 0.8);
    q.stop(t + d + 0.05);
  }
  private push(to: number, back: number) {
    const t = this.ac!.currentTime;
    this.duck.gain.cancelScheduledValues(t);
    this.duck.gain.setTargetAtTime(to, t, 0.01);
    this.duck.gain.setTargetAtTime(1, t + 0.06, back);
  }
  private cheer(v: number, d: number, t = this.ac!.currentTime, f = 800) {
    for (const k of [1, 1.7, 2.6])
      this.hiss(f * k, 2.2, d, (v * 0.55) / k, {
        t,
        a: d * 0.25,
        f1: f * k * 1.15,
        wet: 0.5,
      });
  }
  /** the small sounds of menus and money */
  ui(k: 'move' | 'no' | 'buy' | 'got' | 'go') {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    if (k === 'move') this.tone(420, 460, 0.05, 0.12, { type: 'square' });
    else if (k === 'no') this.tone(150, 120, 0.16, 0.25, { type: 'square' });
    else if (k === 'go') {
      this.tone(300, 900, 0.16, 0.2, { type: 'triangle' });
      this.hiss(1600, 1, 0.12, 0.2, { f1: 4000 });
    } else if (k === 'buy') {
      this.push(0.2, 0.4);
      [10, 12, 14, 15, 17].forEach((n, i) =>
        this.tone(note(n), note(n), 0.5, 0.16, {
          t: t + i * 0.055,
          type: 'triangle',
          wet: 0.6,
        }),
      );
      this.tone(180, 50, 0.3, 0.7, { drop: 0.1 });
    } else {
      if (this.gotAt + 0.03 > t) return;
      this.gotN = this.gotAt + 0.4 > t ? this.gotN + 1 : 0;
      this.gotAt = t;
      const f = note(15 + (this.gotN % 10));
      this.tone(f, f * 1.01, 0.07, 0.07, { wet: 0.3 });
    }
  }
  on(e: Ev) {
    if (!this.ac || !this.vol) return;
    const t = this.ac.currentTime,
      u = Math.min(1, e.heat / 14),
      T = this.tone.bind(this),
      S = this.hiss.bind(this),
      hits = e.hits ?? 1;
    switch (e.type) {
      case 'ready':
        T(1800, 500, 0.42, 0.1, { a: 0.02, wet: 0.4 });
        S(3000, 2, 0.42, 0.1, { f1: 700, a: 0.03 });
        T(90, 50, 0.2, 0.5, { t: t + 0.42, drop: 0.1 });
        if (e.match)
          [5, 5, 8].forEach((n, i) =>
            T(note(n) / 2, note(n) / 2, 0.22, 0.22, {
              t: t + 0.1 + i * 0.16,
              type: 'sawtooth',
              wet: 0.4,
            }),
          );
        break;
      case 'call':
        if (e.how === 'low') T(300, 180, 0.12, 0.15, { type: 'square' });
        else {
          T(170, 520, 0.22, 0.2, { type: 'triangle', a: 0.02 });
          S(700, 1.4, 0.24, 0.24, { f1: 3400, a: 0.05 });
        }
        break;
      case 'touch':
        if (e.who && e.how !== 'mate') {
          T(e.how === 'clean' ? 140 : 95, 60, 0.16, 0.6, { drop: 0.08 });
          S(e.how === 'clean' ? 420 : 260, 1.2, 0.12, 0.6);
          if (e.how === 'flop')
            T(240, 90, 0.3, 0.35, { type: 'square', drop: 0.25 });
        } else {
          T(230, 70, 0.1, 0.6, { drop: 0.04 });
          S(2400, 0.7, 0.05, 0.5);
        }
        if (e.how === 'brace') {
          this.push(0.08, 0.6);
          T(70, 210, 0.55, 0.5, { type: 'sawtooth', a: 0.05 });
          S(500, 0.7, 0.55, 0.5, { f1: 3800, a: 0.1 });
        } else if (e.how === 'flub') {
          T(420, 120, 0.25, 0.3, { type: 'square' });
        }
        if (u > 0.25) {
          T(
            note(3 + hits),
            note(3 + hits) * 1.12,
            0.05 + u * 0.3,
            0.12 * u + 0.04,
            { type: 'sawtooth', a: 0.01 },
          );
          S(5000, 1, 0.05 + u * 0.3, 0.28 * u, { a: 0.01 });
        }
        break;
      case 'hit': {
        const big =
          e.sm ||
          (e.serve && !e.who) ||
          e.kind === 'puff' ||
          e.how === 'brace' ||
          e.kind === 'backhand';
        this.push(0.35 - 0.2 * u, 0.12);
        T(
          150 - 40 * u,
          38,
          0.22 + 0.35 * u + (big ? 0.15 : 0),
          0.65 + 0.35 * u,
          { drop: 0.08 + 0.06 * u },
        );
        S(e.who ? 900 : 2800, 0.6, 0.06 + 0.1 * u, 0.55 + 0.3 * u);
        if (u > 0.3 || big)
          S(260, 0.6, 0.25 + 0.4 * u, 0.5 * (u + 0.3), { wet: 0.4 });
        const i = Math.min(26, 4 + hits),
          f = note(i);
        // one note up with every hit: his are pots, hers are bowls
        if (e.who) this.pot(f, f, 0.3, 0.26, { wet: 0.5 });
        else this.bowl(f, 0.55 + u * 0.5, 0.26, { wet: 0.5 });
        if (e.gold && !e.who) {
          T(note(i + 5), note(i + 5), 0.4, 0.14, { wet: 0.6, t: t + 0.03 });
          T(note(i + 7), note(i + 7), 0.4, 0.1, { wet: 0.6, t: t + 0.07 });
        }
        S(500 + 900 * u, 0.9, 0.35, 0.22 + 0.2 * u, { f1: 3000, a: 0.03 });
        if (e.high) {
          T(300, 1300, 0.5, 0.2, { a: 0.02, wet: 0.4 });
          this.cheer(0.16, 0.5);
        }
        break;
      }
      case 'stage':
        for (const k of [0, 2, 4, 5])
          T(
            note(k + (e.n ?? 1) * 4),
            note(k + (e.n ?? 1) * 4) * 1.01,
            0.7,
            0.1,
            { type: 'sawtooth', wet: 0.7, a: 0.01 },
          );
        S(1200, 0.5, 0.5, 0.5, { f1: 6000, a: 0.08, wet: 0.5 });
        break;
      case 'tangle':
      case 'topple':
        [660, 520, 400].forEach((n, i) =>
          T(n, n * 0.8, 0.08, 0.2, { t: t + i * 0.07, type: 'square' }),
        );
        this.cheer(0.15, 0.4);
        break;
      case 'tell': {
        // every habit has its own two or three knocks, always the same, half a second and more before it counts
        const k = TELL[e.trick!] ?? [0, 0];
        // the tune steps back for it
        this.push(0.22, 0.3);
        k.forEach((n, i) => {
          const f = note(n);
          T(f, f * 0.985, 0.22, 0.46, { t: t + i * 0.085, wet: 0.35 });
          T(f * 2.7, f * 2.68, 0.07, 0.16, { t: t + i * 0.085 });
        });
        break;
      }
      case 'heron':
        T(620, 1500, 0.1, 0.16, { a: 0.01, wet: 0.5 });
        T(1500, 900, 0.22, 0.16, { t: t + 0.1, wet: 0.6 });
        break;
      case 'crack':
      case 'thrown':
        // the pan: a gong, and something gives
        T(190, 180, 1.1, 0.5, { type: 'triangle', wet: 0.6 });
        T(507, 500, 0.9, 0.25, { wet: 0.6 });
        S(1800, 0.8, 0.22, 0.6, { wet: 0.3 });
        if (e.type === 'crack')
          [2400, 1900, 1500].forEach((n, i) =>
            T(n, n * 0.7, 0.07, 0.16, { t: t + 0.05 + i * 0.05 }),
          );
        break;
      case 'gone':
        for (let i = 0; i < 3 * (e.n ?? 1); i++) {
          const f = 2500 * 0.86 ** i;
          T(f, f * 0.7, 0.08, 0.17, { t: t + 0.04 + i * 0.06, wet: 0.3 });
        }
        break;
      case 'word':
        // nothing came of it: a soft knock, no more
        T(240, 170, 0.07, 0.14, { type: 'triangle' });
        break;
      case 'burn':
        S(700, 0.5, 0.7, 0.8, { f1: 5200, a: 0.02, wet: 0.4 });
        T(120, 420, 0.5, 0.4, { type: 'sawtooth', wet: 0.4 });
        break;
      case 'dazzle':
        T(1200, 2600, 0.5, 0.16, { wet: 0.7, a: 0.01 });
        S(7000, 0.8, 0.3, 0.3, { wet: 0.5 });
        break;
      case 'dent':
        T(80, 34, 0.35, 0.9, { drop: 0.12 });
        S(300, 0.8, 0.25, 0.6, { wet: 0.4 });
        break;
      case 'kick':
        T(200, 900, 0.16, 0.35, { type: 'square' });
        T(110, 40, 0.25, 0.8, { drop: 0.1 });
        this.cheer(0.3, 0.6);
        break;
      case 'trick':
      case 'act':
        [7, 9, 12].forEach((n, i) =>
          T(note(n) / 2, note(n) / 2, 0.3, 0.2, {
            t: t + i * 0.1,
            type: 'sawtooth',
            wet: 0.5,
          }),
        );
        break;
      case 'wind9':
        this.push(0.05, 2);
        T(60, 44, 1.6, 0.6, { type: 'sawtooth', a: 0.5, wet: 0.6 });
        T(400, 1600, 1.3, 0.1, { a: 0.8, wet: 0.8 });
        break;
      case 'brace':
        T(120, 90, 0.08, 0.6, { type: 'square' });
        S(900, 1, 0.06, 0.4);
        break;
      case 'early':
        T(200, 130, 0.15, 0.2, { type: 'square' });
        break;
      case 'strain':
        this.push(0.12, 1.2);
        T(110, 520, e.d ?? 1, 0.24, { type: 'sawtooth', a: 0.15 });
        T(112, 780, e.d ?? 1, 0.16, { type: 'square', a: 0.2 });
        S(900, 0.7, e.d ?? 1, 0.5, { f1: 6500, a: 0.2 });
        this.cheer(0.3, 1.1);
        break;
      case 'doom':
        this.push(0.02, 0.7);
        this.lp.frequency.setTargetAtTime(200, t, 0.02);
        this.lp.frequency.setTargetAtTime(9000, t + 1, 0.3);
        T(1900, 700, 0.42, 0.16, { a: 0.02, wet: 0.5 });
        break;
      case 'boom': {
        const p = e.pow ?? 0.5,
          w = e.side === 1;
        this.push(0.02, 0.8);
        if (e.how === 'sky' || e.how === 'home') {
          T(120, 30, 0.8, 1, { drop: 0.2 });
          T(300, 2600, 1.5, 0.22, { a: 0.03, wet: 0.8 });
          S(800, 0.5, 1.4, 0.6, { f1: 8000, a: 0.05, wet: 0.7 });
        } else {
          T(110, 22, 0.9 + p * 1.2, 1, { drop: 0.28 });
          T(60, 24, 1.4 + p, 0.7, { drop: 0.6, wet: 0.3 });
          S(150, 0.4, 0.8 + p, 1, { wet: 0.8 });
          S(5200, 0.4, 0.16, 0.8);
          S(900, 0.5, 0.5 + 0.6 * p, 0.6, { f1: 160, wet: 0.5 });
          this.gong(78 - 20 * p, 2 + 1.6 * p, 0.3 + 0.16 * p, { wet: 0.4 });
        }
        // the last blow, and he comes out of it ringing
        if (w && e.last && e.how !== 'home')
          [0, 2, 4, 5, 7, 9].forEach((n, i) =>
            this.bowl(note(9 + n), 1.4, 0.12, {
              t: t + 0.5 + i * 0.08,
              wet: 0.7,
            }),
          );
        // the whole moon goes into the kiln: a bowl for each place, further and further out
        if (e.how === 'home') {
          this.gong(52, 5.5, 0.62, { t: t + 0.3, wet: 0.7 });
          [0, 2, 4, 5, 7, 9, 10, 12, 14].forEach((n, i) => {
            const at = t + 0.7 + i * 0.36;
            this.bowl(note(5 + n), 2.8, 0.26 + i * 0.022, {
              t: at,
              wet: 0.8,
              pan: i % 2 ? 0.45 : -0.45,
            });
            this.bowl(note(n), 2.4, 0.2 + i * 0.018, { t: at, wet: 0.6 });
          });
          this.gong(65, 7, 0.6, { t: t + 4, wet: 0.8 });
        }
        if (e.how === 'squash' || e.how === 'bury')
          T(260, 60, 0.3, 0.4, { type: 'square', t: t + 0.08 });
        const c = t + 0.35;
        this.cheer(w ? 0.55 : 0.4, 1.8, c, w ? 900 : 420);
        if (e.how === 'fence')
          T(w ? 380 : 700, w ? 1500 : 90, 1.0, 0.13, {
            t: c,
            a: 0.05,
            type: 'triangle',
            wet: 0.4,
          });
        if (w)
          [0, 2, 4, 5, 7].forEach((n, i) =>
            T(note(10 + n), note(10 + n), 0.35, 0.13, {
              t: c + i * 0.07,
              type: 'square',
              wet: 0.4,
            }),
          );
        else
          [5, 4, 2, 0].forEach((n, i) =>
            T(note(n), note(n) * 0.97, 0.3, 0.16, {
              t: c + i * 0.13,
              type: 'sawtooth',
              wet: 0.3,
            }),
          );
        break;
      }
      case 'dive':
        T(420, 900, 0.16, 0.22, { type: 'square', a: 0.01 });
        S(1800, 1, 0.22, 0.3, { f1: 500 });
        this.cheer(0.3, 0.6);
        break;
      case 'slide':
        S(500, 0.8, 0.25, 0.35, { f1: 200 });
        break;
      case 'enzo':
        T(500, 1200, 0.18, 0.25, { type: 'square' });
        if (e.how === 'save') this.cheer(0.4, 0.8);
        break;
      case 'wind':
        [5, 9, 12, 17].forEach((n, i) =>
          T(note(n), note(n), 0.5, 0.18, {
            t: t + 0.9 + i * 0.09,
            type: 'triangle',
            wet: 0.7,
          }),
        );
        break;
      case 'over':
        (e.win ? [0, 4, 7, 12, 16, 19] : [7, 3, 0, -5]).forEach((n, i) => {
          for (const k of [1, 1.5])
            T(196 * k * 2 ** (n / 12), 196 * k * 2 ** (n / 12), 0.7, 0.13, {
              t: t + i * 0.11,
              type: 'sawtooth',
              wet: 0.5,
            });
        });
        this.cheer(e.win ? 0.7 : 0.3, 2.6);
        break;
    }
  }
  /** a beaten rival comes down on the court, hard and shining */
  thud() {
    if (!this.ac || !this.vol) return;
    const t = this.ac.currentTime;
    this.tone(120, 44, 0.3, 0.8, { drop: 0.1 });
    this.pot(196, 196, 0.4, 0.5, { wet: 0.5 });
    [0, 1, 2, 3].forEach((i) =>
      this.pot(392 + i * 60, 392 + i * 60, 0.1, 0.22 / (i + 1), {
        t: t + 0.12 + i * 0.075,
        wet: 0.5,
      }),
    );
    this.bowl(588, 1.8, 0.14, { t: t + 0.05, wet: 0.7 });
  }
  private tickAt = 0;
  /** glaze that cools ticks: `n` slabs are at it. Loudest in the quiet after a blast */
  ticks(n: number, quiet: boolean) {
    const ac = this.ac;
    if (!ac || !this.vol || ac.state !== 'running' || !n) return;
    const t = ac.currentTime;
    if (t < this.tickAt) return;
    this.tickAt = t + (0.5 + Math.random() * 1.6) / Math.min(22, 2 + n * 0.12);
    const f = 1500 + Math.random() * 1900,
      v = (quiet ? 0.075 : 0.026) * (0.4 + Math.random());
    this.tone(f, f * 0.97, 0.035, v, {
      wet: 0.5,
      pan: Math.random() * 1.4 - 0.7,
    });
    this.hiss(f * 1.2, 5, 0.012, v * 1.6, {});
  }
  /** once a frame: the comet's own voice, the crowd under it, and a drum that hurries as it heats */
  frame(g: Game) {
    const ac = this.ac;
    if (!ac || ac.state !== 'running') return;
    const t0 = ac.currentTime,
      u = Math.min(1.1, g.heat / 14),
      b = g.b,
      dark = b.f?.dark ? 0.35 : 1,
      near = b.vis
        ? Math.max(0, 1 - Math.hypot(b.x - g.p.x, b.y - 1, b.z - g.p.z) / 9)
        : 0,
      fly =
        (b.f && g.state === 'rally' ? 1 : b.hold ? 1.3 : b.vis ? 0.25 : 0) *
        dark,
      R = this.roar,
      C = this.crowd;
    R.g.gain.setTargetAtTime(fly * (0.03 + 0.24 * u) * (0.5 + near), t0, 0.04);
    R.b.frequency.setTargetAtTime(380 + 1100 * u + 700 * near, t0, 0.05);
    R.og.gain.setTargetAtTime(fly * (0.02 + 0.13 * u) * (0.5 + near), t0, 0.04);
    R.o.frequency.setTargetAtTime(42 + 60 * u + 26 * near, t0, 0.05);
    R.of.frequency.setTargetAtTime(200 + 900 * u, t0, 0.05);
    const cr = g.state === 'rally' ? 0.02 + 0.13 * u * u : 0.025;
    C.a.g.gain.setTargetAtTime(cr, t0, 0.25);
    C.b.g.gain.setTargetAtTime(cr * 0.6 * u, t0, 0.25);
    C.a.b.frequency.setTargetAtTime(560 + 380 * u, t0, 0.3);
    if (this.next < t0 - 0.3) this.next = t0;
    while (this.next < t0 + 0.12) {
      const t = this.next,
        s = this.n % 16,
        L =
          g.state !== 'rally'
            ? 0
            : g.heat < 4
              ? 1
              : g.heat < 8
                ? 2
                : g.heat < 12
                  ? 3
                  : 4,
        to = this.music,
        T = TUNES[g.who],
        s32 = this.n % 32,
        up = (v: number | null, base: number) =>
          v === null ? 0 : pitch(T, v, base);
      if (this.tunes) {
        // feet: from the first moment, and all of them when it is hot
        const x = T.feet[s];
        if (x === 'x')
          this.tone(104, 40, 0.24, L ? 0.72 : 0.36, { t, to, drop: 0.09 });
        else if (x === 'o' && L > 1)
          this.tone(92, 46, 0.16, 0.42, { t, to, drop: 0.07 });
        if (x === 'x' && L > 2)
          this.hiss(240, 0.8, 0.12, 0.4, { t, to, wet: 0.2 });
        const b = up(T.bass[s], 65.4);
        if (b && L) {
          this.pot(b * 2, b * 2, 0.3, 0.3, { t, to });
          this.tone(b, b, 0.3, 0.3, { t, to });
        }
        const m = up(T.lead[s32], 261.6);
        if (m && (L || this.n % 64 < 32))
          this.bowl(m, T.ring, L ? 0.17 : 0.11, {
            t,
            to,
            wet: 0.35,
            pan: T.sides ? (s % 16 < 8 ? -0.5 : 0.5) : 0,
          });
        // a second line of bowls below the first, then small pots, as it heats
        if (m && L > 2)
          this.bowl(up(T.lead[s32]! - 2, 261.6), T.ring * 0.7, 0.09, { t, to });
        if (T.taps[s] === 'x' && L > 1)
          this.pot(s % 4 ? 640 : 520, s % 4 ? 640 : 520, 0.07, 0.085, {
            t,
            to,
          });
        if (L > 3 && s % 2) this.hiss(2300, 1.6, 0.03, 0.1, { t, to });
      }
      this.n++;
      this.next +=
        60 / (T.bpm + Math.min(14, g.state === 'rally' ? g.heat : 0) * 3.6) / 4;
    }
  }
}
