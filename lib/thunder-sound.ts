// Lend Me Your Thunder: all sound is made here. A catch is a snap and thunder a beat later; a throw is a climbing scale, a silence, a boom.
import type { Ev, Game } from './thunder-state.js';
import { promised } from './thunder-path.js';
const SCALE = [0, 2, 3, 7, 9],
  note = (i: number) => 130.81 * Math.pow(2, Math.floor(i / 5) + SCALE[((i % 5) + 5) % 5] / 12);
interface O {
  t?: number;
  a?: number;
  type?: OscillatorType;
  drop?: number;
  to?: AudioNode;
  wet?: number;
}
interface H {
  t?: number;
  a?: number;
  type?: BiquadFilterType;
  f1?: number;
  buf?: AudioBuffer;
  to?: AudioNode;
  wet?: number;
}
export class ThunderSound {
  private ac: AudioContext | null = null;
  private out!: GainNode;
  private duck!: GainNode;
  private music!: GainNode;
  private rev!: GainNode;
  private noise!: AudioBuffer;
  private brown!: AudioBuffer;
  private bed!: GainNode;
  private hum: { g: GainNode; f: BiquadFilterNode; o: OscillatorNode[] } | null = null;
  private next = 0;
  private beat = 0;
  private last: Record<string, number> = {};
  private seen = 0;
  private ok = false;
  private on_ = true;
  /** the page is on a card, or stands still */ private quiet = false;
  start(on: boolean) {
    this.on_ = on;
    if (!on && !this.ac) return;
    if (!this.ac) this.boot();
    if (on && this.ac!.state !== 'running') void this.ac!.resume();
    this.level();
  }
  set(on: boolean) {
    this.start(on);
  }
  hush(q: boolean) {
    this.quiet = q;
    if (q) this.offHum();
    this.level();
  }
  private level() {
    if (!this.ac) return;
    this.out.gain.setTargetAtTime(this.on_ ? 0.62 : 0, this.ac.currentTime, 0.03);
    this.music.gain.setTargetAtTime(this.quiet ? 0.22 : 0.5, this.ac.currentTime, 0.1);
  }
  /** the three noises everything is cut from: white, brown, and the room the thunder rolls in */
  private stock: AudioBuffer[] = [];
  private made(i: number) {
    if (this.stock[i]) return this.stock[i];
    const R = 48000,
      b = new AudioBuffer({ numberOfChannels: i > 1 ? 2 : 1, length: [R, R * 2, Math.floor(R * 1.8)][i], sampleRate: R });
    for (let c = 0; c < b.numberOfChannels; c++) {
      const d = b.getChannelData(c);
      let v = 0;
      for (let k = 0; k < d.length; k++) {
        const r = Math.random() * 2 - 1,
          u = k / d.length;
        if (i === 0) d[k] = r;
        else if (i === 1) d[k] = (v = (v + 0.02 * r) / 1.02) * 3.5;
        else d[k] = (v += (r - v) * (0.5 - 0.42 * u)) * Math.pow(1 - u, 2.6) * 1.6;
      }
    }
    return (this.stock[i] = b);
  }
  /** while the page is still loading: opening the sound holds everything up for a tenth of a second, and the key that starts the game must
   *  not have to wait for it. It stays silent until that key */
  prime(on: boolean) {
    this.on_ = on;
    if (this.ac) return;
    this.boot();
    this.level();
  }
  private boot() {
    const ac = (this.ac = new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 })),
      lim = ac.createDynamicsCompressor(),
      soft = ac.createWaveShaper(),
      cv = new Float32Array(1025);
    lim.threshold.value = -10;
    lim.ratio.value = 14;
    lim.attack.value = 0.001;
    lim.release.value = 0.14;
    for (let i = 0; i < 1025; i++) cv[i] = 0.82 * Math.tanh((i / 512 - 1) * 1.3);
    soft.curve = cv;
    this.out = ac.createGain();
    this.out.gain.value = 0.62;
    // small speakers give nothing back below 150 Hz: less down there, more in the middle, where one hears that it is thunder
    const low = ac.createBiquadFilter(),
      mid = ac.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 120;
    low.gain.value = -6;
    mid.type = 'peaking';
    mid.frequency.value = 620;
    mid.Q.value = 0.55;
    mid.gain.value = 5;
    this.out.connect(low);
    low.connect(mid);
    mid.connect(lim);
    lim.connect(soft);
    soft.connect(ac.destination);
    this.noise = this.made(0);
    this.brown = this.made(1);
    const ir = this.made(2);
    const con = ac.createConvolver();
    con.buffer = ir;
    this.rev = ac.createGain();
    this.rev.gain.value = 0.42;
    this.rev.connect(con);
    con.connect(this.out);
    this.duck = ac.createGain();
    this.duck.connect(this.out);
    this.music = ac.createGain();
    this.music.gain.value = 0.5;
    this.music.connect(this.duck);
    const loop = (b: AudioBuffer, f: number, q: number, g0: number, type: BiquadFilterType) => {
      const s = ac.createBufferSource(),
        fl = ac.createBiquadFilter(),
        g = ac.createGain();
      s.buffer = b;
      s.loop = true;
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      g.gain.value = g0;
      s.connect(fl);
      fl.connect(g);
      g.connect(this.duck);
      s.start();
      return g;
    };
    this.bed = loop(this.brown, 420, 0.5, 0.34, 'lowpass');
    loop(this.noise, 1500, 0.4, 0.012, 'bandpass');
    this.next = ac.currentTime + 0.15;
  }
  private get t() {
    return this.ac!.currentTime;
  }
  private env(t: number, a: number, v: number, d: number) {
    const g = this.ac!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  private send(g: AudioNode, o: { to?: AudioNode; wet?: number }) {
    g.connect(o.to ?? this.out);
    if (!o.wet) return;
    const w = this.ac!.createGain();
    w.gain.value = o.wet;
    g.connect(w);
    w.connect(this.rev);
  }
  private tone(f0: number, f1: number, d: number, v: number, o: O = {}) {
    const t = o.t ?? this.t,
      q = this.ac!.createOscillator(),
      g = this.env(t, o.a ?? 0.002, v, d);
    q.type = o.type ?? 'sine';
    q.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) q.frequency.exponentialRampToValueAtTime(f1, t + (o.drop ?? d));
    q.connect(g);
    this.send(g, o);
    q.start(t);
    q.stop(t + d + (o.a ?? 0) + 0.05);
  }
  private hiss(f: number, Q: number, d: number, v: number, o: H = {}) {
    const t = o.t ?? this.t,
      q = this.ac!.createBufferSource(),
      b = this.ac!.createBiquadFilter(),
      g = this.env(t, o.a ?? 0.001, v, d);
    q.buffer = o.buf ?? this.noise;
    q.loop = true;
    b.type = o.type ?? 'bandpass';
    b.Q.value = Q;
    b.frequency.setValueAtTime(f, t);
    if (o.f1) b.frequency.exponentialRampToValueAtTime(o.f1, t + d);
    q.connect(b);
    b.connect(g);
    this.send(g, o);
    q.start(t, Math.random());
    q.stop(t + d + (o.a ?? 0) + 0.05);
  }
  private chord(l: number[], gap: number, d: number, v: number, o: O = {}) {
    const t = o.t ?? this.t;
    l.forEach((n, i) => this.tone(note(n), note(n), d, v, { type: 'triangle', wet: 0.7, ...o, t: t + i * gap }));
  }
  private push(to: number, back: number) {
    const t = this.t,
      g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to, t, 0.008);
    g.setTargetAtTime(1, t + 0.08, back);
  }
  private gate(k: string, s: number) {
    if ((this.last[k] ?? -9) + s > this.t) return false;
    this.last[k] = this.t;
    return true;
  }
  /** a handful of tiny clicks at uneven spacing sounds like tearing air; one hiss does not */
  private crack(v: number, t = this.t) {
    this.hiss(5200, 0.4, 0.035, v, { t, type: 'highpass' });
    this.hiss(2300, 0.5, 0.09, v * 0.9, { t });
    let u = t;
    for (let i = 0; i < 7; i++) {
      u += 0.004 + Math.random() * 0.018;
      this.hiss(2500 + Math.random() * 5000, 1.2, 0.012 + Math.random() * 0.02, v * (0.8 - i * 0.08), { t: u });
    }
    this.tone(2400, 160, 0.09, v * 0.35, { t, type: 'sawtooth', drop: 0.06 });
    this.tone(190, 45, 0.2, v * 0.9, { t, drop: 0.09 });
  }
  private thunder(v: number, t = this.t, len = 1.6) {
    this.tone(72, 27, len * 0.7, v * 0.95, { t, drop: 0.35, a: 0.006 });
    this.tone(118, 36, 0.35, v * 0.7, { t, drop: 0.16 });
    this.hiss(900, 0.3, 0.16, v * 0.8, { t, type: 'lowpass', wet: 0.5 });
    // the part that rolls: it is heard through any speaker
    for (let i = 0; i < 3; i++) this.hiss(620 - i * 130, 0.5, (0.45 + Math.random() * 0.3) * len * 0.7, v * (0.5 - i * 0.1), { t: t + 0.03 + i * (0.14 + Math.random() * 0.14) * len * 0.7, f1: 190, a: 0.03, wet: 0.6 });
    for (let i = 0; i < 4; i++) this.hiss(240 - i * 30, 0.4, 0.35 + Math.random() * 0.3, v * (1.5 - i * 0.28), { t: t + i * (0.1 + Math.random() * 0.12) * len * 0.8, type: 'lowpass', buf: this.brown, a: 0.02, wet: 0.6 });
  }
  private offHum() {
    if (!this.hum || !this.ac) return;
    const t = this.t;
    this.hum.g.gain.cancelScheduledValues(t);
    this.hum.g.gain.setTargetAtTime(0, t, 0.025);
    this.hum.o.forEach((o) => o.stop(t + 0.2));
    this.hum = null;
  }
  /** each beast has a throat of its own, all of them low: the Elk bellows, the Bell is struck, the Heron croaks, the Eel hisses under water,
   *  and the Storm breathes in */
  private voice(kind: string, v: number, u = 1) {
    if (kind === 'elk') return this.roar(v, u);
    const t = this.t;
    if (kind === 'bell') {
      // a church bell under the sea: its partials are not in tune with each other, and the low ones ring longest
      for (const [f, k, d] of [
        [0.5, 0.5, 5],
        [1, 0.42, 4],
        [1.19, 0.3, 3],
        [1.5, 0.22, 2.4],
        [2, 0.26, 1.8],
        [2.74, 0.1, 1],
      ]) this.tone(98 * f * u, 97 * f * u, d, v * k, { t, a: 0.012, wet: 0.7 });
      this.hiss(420, 1.2, 0.09, v * 0.5, { t });
    } else if (kind === 'heron') {
      for (let i = 0; i < 5; i++) {
        this.tone(132 * u * (1 - i * 0.05), 74 * u, 0.15, v * (0.62 - i * 0.07), { t: t + i * 0.13, type: 'sawtooth', drop: 0.12, wet: 0.5 });
        this.hiss(640 * u, 2.4, 0.11, v * 0.5, { t: t + i * 0.13, f1: 300 });
      }
    } else if (kind === 'eel') {
      this.hiss(260, 1.6, 1.7, v * 1.2, { t, a: 0.25, f1: 1100, buf: this.brown, wet: 0.7 });
      this.tone(52 * u, 38, 1.7, v * 0.7, { t, a: 0.2, drop: 1.5, wet: 0.5 });
      for (let i = 0; i < 9; i++) this.tone(150 + Math.random() * 190, 330 + Math.random() * 260, 0.07, v * 0.16, { t: t + 0.2 + i * 0.13 + Math.random() * 0.05 });
    } else {
      this.hiss(180, 0.8, 1.2, v * 1.5, { t, a: 1.1, f1: 900, buf: this.brown, wet: 0.6 });
      for (const f of [41, 61.6, 87]) this.tone(f * u, f * u * 0.7, 1.9, v * 0.34, { t: t + 0.9, a: 0.3, type: 'triangle', drop: 1.7, wet: 0.7 });
      this.thunder(v * 0.6, t + 1.1, 2.6);
    }
  }
  /** thunder from behind the horizon. The nearer the storm, the harder it begins */
  far(near: number) {
    if (!this.ac || !this.on_ || this.quiet || this.ac.state !== 'running') return;
    const t = this.t,
      v = 0.1 + 0.16 * near;
    for (let i = 0; i < 5; i++) this.hiss(150 + 130 * near - i * 14, 0.5, 0.8 + Math.random() * 0.7, v * (1.5 - i * 0.22), { t: t + i * (0.3 + Math.random() * 0.25), type: 'lowpass', buf: this.brown, a: 0.22 - 0.15 * near, wet: 0.9 });
    this.tone(46, 33, 1.8, v * 0.7, { t, a: 0.25, wet: 0.5 });
  }
  private roar(v: number, u = 1) {
    const t = this.t,
      ac = this.ac!;
    for (const [f, k] of [
      [62, 1],
      [93.5, 0.7],
      [125, 0.45],
      [188, 0.3],
    ]) {
      const o = ac.createOscillator(),
        g = this.env(t, 0.12, v * 0.3 * k, 1.7),
        l = ac.createOscillator(),
        lg = ac.createGain(),
        fl = ac.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * u, t);
      o.frequency.exponentialRampToValueAtTime(f * u * 1.35, t + 0.35);
      o.frequency.exponentialRampToValueAtTime(f * 0.62, t + 1.8);
      l.frequency.value = 23;
      lg.gain.value = f * 0.09;
      l.connect(lg);
      lg.connect(o.frequency);
      fl.type = 'lowpass';
      fl.frequency.setValueAtTime(300, t);
      fl.frequency.exponentialRampToValueAtTime(1500, t + 0.4);
      fl.frequency.exponentialRampToValueAtTime(200, t + 1.7);
      o.connect(fl);
      fl.connect(g);
      this.send(g, { wet: 0.8 });
      o.start(t);
      l.start(t);
      o.stop(t + 2);
      l.stop(t + 2);
    }
  }
  ui(k: 'move' | 'go' | 'no' | 'buy') {
    if (!this.ac || !this.on_) return;
    if (k === 'move') this.tone(520, 560, 0.05, 0.12, { type: 'triangle' });
    if (k === 'no') this.tone(180, 140, 0.12, 0.2, { type: 'square' });
    if (k === 'go') this.chord([10, 15], 0.05, 0.25, 0.13);
    if (k === 'buy') {
      this.crack(0.5);
      this.chord([12, 15, 17, 20, 22], 0.05, 0.35, 0.13);
    }
  }
  on(e: Ev, g: Game) {
    if (!this.ac || !this.on_ || this.ac.state !== 'running') return;
    const t = this.t,
      n = e.n ?? 0,
      i = e.i ?? 0;
    switch (e.type) {
      case 'raise': {
        this.offHum();
        const ac = this.ac,
          q = ac.createGain(),
          f = ac.createBiquadFilter(),
          o = [55, 110.6, 165.3].map((h, k) => {
            const s = ac.createOscillator();
            s.type = k ? 'sawtooth' : 'square';
            s.frequency.setValueAtTime(h, t);
            s.frequency.exponentialRampToValueAtTime(h * 1.5, t + 0.3);
            s.connect(f);
            s.start();
            return s;
          });
        f.type = 'lowpass';
        f.frequency.setValueAtTime(240, t);
        f.frequency.exponentialRampToValueAtTime(2600, t + 0.3);
        q.gain.setValueAtTime(0.0001, t);
        q.gain.exponentialRampToValueAtTime(0.12, t + 0.28);
        f.connect(q);
        q.connect(this.out);
        this.hum = { g: q, f, o };
        this.hiss(700, 1, 0.3, 0.14, { f1: 5200, a: 0.24 });
        this.seen = 0;
        this.ok = false;
        break;
      }
      case 'catch': {
        const lv = e.gift ? 3 : (e.lv as number);
        this.push(0.06, 0.5);
        this.crack(0.75 + 0.1 * lv);
        this.thunder(0.5 + 0.17 * lv, t + 0.24, 1.2 + lv * 0.4);
        this.chord([9 + lv * 2], 0, 0.7, 0.1);
        const h = this.hum;
        if (h) {
          h.f.frequency.setTargetAtTime(420 + 260 * lv, t, 0.05);
          h.g.gain.cancelScheduledValues(t);
          h.g.gain.setTargetAtTime(0.045 + 0.02 * lv, t, 0.05);
          h.o.forEach((o, k) => o.frequency.setTargetAtTime([55, 110.6, 165.3][k] * (1 + 0.25 * (lv - 1)), t, 0.04));
        }
        break;
      }
      case 'shake':
        // it wants to go: three quick knocks, then it goes
        for (let k = 0; k < 6; k++) this.tone(note(14 + k), note(14 + k), 0.08, 0.1 + k * 0.015, { t: t + k * 0.19, type: 'square', wet: 0.3 });
        break;
      case 'throw':
        this.offHum();
        this.push(0.05, 0.7);
        this.crack(0.55);
        this.hiss(900, 0.8, 0.12, 0.4, { f1: 4000 });
        break;
      case 'zap': {
        // one note higher with every link; the higher it is, the rounder and softer, or a long chain would hurt
        const k = Math.min(20, i),
          f = note(5 + k),
          soft = 1 - (k / 20) * 0.45;
        this.tone(f, f, 0.16, 0.17 * soft * (k < 9 ? 1 : 1.5), { type: k < 9 ? 'square' : 'triangle', wet: 0.35 });
        if (k < 9) this.tone(f * 2.01, f * 2, 0.07, 0.08, { type: 'sawtooth' });
        else this.tone(f / 2, f / 2, 0.12, 0.12, { type: 'triangle' });
        this.hiss(2600 + k * 60, 1.2, 0.03, 0.36 * soft);
        if (e.kind === 'brute') this.tone(150, 60, 0.15, 0.5, { drop: 0.08 });
        break;
      }
      case 'climb': {
        const f = note(14 + Math.min(10, i));
        this.tone(f, f, 0.14, 0.24, { type: 'triangle', wet: 0.5 });
        this.tone(f / 2, f / 2, 0.14, 0.1, { type: 'square' });
        this.hiss(3200, 1.2, 0.03, 0.34);
        break;
      }
      case 'boom': {
        const w = Math.min(1, n / 16);
        this.push(0.1, 0.6);
        this.thunder(0.45 + 0.6 * w, t, 0.7 + w * 1.6);
        this.hiss(3400, 0.4, 0.07 + 0.08 * w, 0.4 + 0.4 * w);
        if (n >= 8) this.chord([5, 7, 8, 10, 12], 0, 0.9, 0.06 + 0.05 * w, { type: 'sawtooth', a: 0.01 });
        break;
      }
      case 'burst':
        if (this.gate('b', 0.022)) this.hiss(500 + Math.random() * 1500, 1.2, 0.08, 0.2);
        break;
      case 'fizz':
        this.offHum();
        this.hiss(3000, 1, 0.18, 0.25, { f1: 600 });
        break;
      case 'pay':
        for (let k = 0; k < Math.min(12, 1 + n / 2); k++) this.tone(note(20 + (k % 9)), note(20 + (k % 9)) * 1.01, 0.07, 0.045, { t: t + 0.42 + k * 0.035, wet: 0.3 });
        break;
      case 'swallow':
        this.tone(420, 70, 0.22, 0.5, { drop: 0.16 });
        this.hiss(1200, 0.8, 0.14, 0.4, { f1: 180 });
        this.tone(88, 150, 0.16, 0.3, { t: t + 0.42, type: 'sawtooth', a: 0.03 });
        break;
      case 'punt':
        this.tone(260, 700, 0.2, 0.4, { drop: 0.12 });
        this.tone(120, 50, 0.16, 0.7, { drop: 0.07 });
        this.hiss(900, 0.8, 0.09, 0.5);
        break;
      case 'lamp':
        this.crack(0.8);
        this.thunder(0.7, t + 0.05, 1.4);
        this.chord([12, 15, 17], 0.07, 0.9, 0.12, { t: t + 0.1 });
        break;
      case 'mast':
        this.crack(1);
        this.thunder(1, t + 0.05, 2.4);
        this.chord([10, 12, 14, 15, 17, 20], 0.075, 1.4, 0.12, { t: t + 0.18 });
        break;
      case 'wound':
        this.crack(1);
        this.thunder(1, t + 0.03, e.last ? 4 : 2.6);
        this.voice(g.b.kind, e.last ? 1 : 0.8, 1.35);
        if (e.last) this.thunder(1, t + 1.75, 4);
        break;
      case 'win':
        this.chord([5, 7, 10, 12, 15, 17, 20, 25], 0.11, 2.4, 0.11, { t: t + (g.fight ? 2.6 : 0.5), wet: 0.9 });
        break;
      case 'roar':
        this.voice(g.b.kind, 0.6);
        break;
      case 'lift':
        for (let k = 0; k < 3; k++) this.tone(note(4), note(3), 0.2, 0.2, { t: t + k * 0.45, type: 'sawtooth', wet: 0.4 });
        this.hiss(300, 1, 1.2, 0.2, { a: 1, f1: 1600 });
        break;
      case 'crouch':
        for (let k = 0; k < 4; k++) this.tone(480 + k * 60, 620 + k * 60, 0.1, 0.1, { t: t + k * 0.24, type: 'square' });
        break;
      case 'strike':
        if (e.kind === 'leap') {
          this.tone(150, 60, 0.12, 0.35, { drop: 0.08 });
          break;
        }
        if (e.kind === 'surge') {
          // a whole wave on planks, and then it runs off
          this.push(0.2, 0.4);
          this.hiss(1500, 0.4, 0.9, 0.8, { f1: 320, wet: 0.3 });
          this.hiss(260, 0.5, 0.7, 1, { buf: this.brown });
          this.hiss(2400, 0.6, 1.5, 0.16, { t: t + 0.35, a: 0.3, f1: 700 });
          break;
        }
        if (e.kind === 'bolt') this.crack(0.9);
        this.push(0.3, 0.4);
        this.thunder(0.9, t + (e.kind === 'bolt' ? 0.14 : 0), 1.2);
        if (e.take) this.chord([12, 15, 17, 20], 0.05, 0.5, 0.12);
        break;
      case 'hurt':
        this.offHum();
        this.push(0.2, 0.4);
        this.tone(310, 60, 0.3, 0.6, { type: 'square', drop: 0.22 });
        this.hiss(700, 0.8, 0.14, 0.7);
        if (e.lost) this.hiss(4500, 1, 0.4, 0.3, { f1: 300 });
        break;
      case 'past':
        this.tone(330, 180, 0.35, 0.16, { type: 'triangle', drop: 0.3, wet: 0.5 });
        break;
      case 'light':
        this.chord([15, 22, 27], 0.05, 1.1, 0.12, { t: t + 0.05, wet: 0.8 });
        break;
      case 'toll':
        this.voice('bell', 0.55, 1.35);
        this.hiss(220, 0.6, 2, 0.5, { t: t + 0.1, a: 1.6, f1: 1300, buf: this.brown });
        break;
      case 'arch':
        this.hiss(500, 0.6, 0.5, 0.5, { f1: 1500 });
        this.tone(58, 92, 0.6, 0.4, { drop: 0.5, wet: 0.3 });
        break;
      case 'tail':
        this.hiss(300, 0.7, 1.3, 0.35, { f1: 1800 });
        break;
      case 'splash':
        this.hiss(900, 0.6, 0.4, 0.6, { f1: 300 });
        break;
      case 'down':
        this.tone(200, 40, 0.8, 0.5, { type: 'sawtooth', drop: 0.7, wet: 0.4 });
        break;
      case 'dash':
        this.hiss(900, 0.9, 0.16, 0.34, { f1: 3600, a: 0.01 });
        break;
      case 'ride':
        this.crack(0.7);
        this.tone(300, 1500, 0.3, 0.3, { type: 'sawtooth' });
        break;
      case 'shade':
        this.roar(0.9, 0.6);
        this.tone(e.n ? 400 : 90, e.n ? 45 : 500, 1.4, 0.22, { type: 'sawtooth', drop: 1.3, wet: 0.6 });
        break;
      case 'spoil':
        this.tone(note(14 + n), note(14 + n), 0.12, 0.2, { type: 'square', wet: 0.4 });
        break;
      case 'home':
        this.chord([17, 15, 14, 12], 0.035, 0.14, 0.14, { type: 'square' });
        this.crack(0.4, t + 0.14);
        break;
      case 'steal':
        // feet, and it is away with the lamp
        for (let k = 0; k < 7; k++) this.tone(300 + (k % 2) * 90, 240, 0.05, 0.16, { t: t + k * 0.08, type: 'triangle' });
        this.chord([15, 12, 9], 0.07, 0.2, 0.12, { type: 'square' });
        break;
      case 'brave':
        this.chord([15, 17, 22], 0.05, 0.22, 0.12);
        break;
      case 'scare':
        this.tone(900, 420, 0.18, 0.2, { type: 'triangle' });
        break;
      case 'squeak':
        this.tone(1250, 2100, 0.16, 0.22, { type: 'triangle', drop: 0.1 });
        this.tone(1500, 900, 0.2, 0.18, { t: t + 0.2, type: 'triangle' });
        break;
      case 'boil':
        // a second and a half that climbs, and then it is there
        this.tone(note(5), note(17), 1.5, 0.2, { type: 'sawtooth', a: 0.4, drop: 1.45, wet: 0.4 });
        this.hiss(400, 0.7, 1.5, 0.4, { a: 0.5, f1: 2600 });
        break;
      case 'met':
        this.crack(0.6);
        break;
      case 'across':
        this.chord([12, 15, 17, 22], 0.06, 0.5, 0.13);
        break;
      case 'ask':
        if (e.kind === 'save') this.chord([20, 24, 20], 0.16, 0.35, 0.12, { wet: 0.7 });
        else if (e.kind === 'hush') this.voice('eel', 0.6, 0.7);
        else this.hiss(700, 0.8, 1.3, 0.5, { a: 0.25, f1: 260 });
        break;
      case 'aboard':
        if (!e.n) this.hiss(900, 0.8, 0.5, 0.4, { f1: 300 });
        this.chord([12, 17, 20, 24], 0.07, 0.4, 0.14);
        break;
      case 'hushed':
        this.voice('eel', 0.8, 0.45);
        break;
      case 'lantern':
        this.crack(0.45);
        this.chord([10 + (e.n as number) * 3, 15 + (e.n as number) * 3], 0.05, 0.7, 0.15);
        break;
      case 'glass':
        // the sea goes hard: a run of high glass
        for (let k = 0; k < 14; k++) this.tone(note(20 + ((k * 3) % 11)), note(20 + ((k * 3) % 11)), 0.4, 0.07, { t: t + k * 0.035, wet: 0.7 });
        this.hiss(5200, 1, 0.5, 0.3, { f1: 1600 });
        break;
      case 'crack':
        if (this.gate('k', 0.07)) this.hiss(2600 + Math.random() * 3000, 3, 0.06, 0.42);
        break;
      case 'aim':
        // two seconds, and each knock higher: it is about to throw
        for (let k = 0; k < 7; k++) this.tone(150 + k * 34, 150 + k * 34, 0.12, 0.13 + k * 0.012, { t: t + k * 0.29, type: 'sawtooth', wet: 0.3 });
        break;
      case 'rival':
        this.crack(0.7);
        this.thunder(0.6, t + 0.08, 0.8);
        break;
      case 'snatch':
        this.tone(700, 130, 0.3, 0.3, { type: 'square', drop: 0.24 });
        this.chord([15, 20, 24], 0.05, 0.3, 0.13);
        break;
      case 'guard':
        this.crack(0.5);
        this.tone(660, 640, 0.6, 0.25, { type: 'triangle', wet: 0.6 });
        break;
      case 'turn':
        this.voice(g.b.kind, 1, 0.8);
        this.thunder(0.9, t + 0.5, 2.4);
        break;
      case 'rear':
        this.roar(0.5, 1.7);
        break;
      case 'wind':
        this.hiss(500, 0.7, 2.6, 0.5, { a: 0.6, f1: 1500 });
        break;
      case 'whip':
      case 'jab':
      case 'close':
        this.hiss(400, 1, 0.9, 0.28, { a: 0.7, f1: 2400 });
        this.tone(95, 150, 0.9, 0.2, { type: 'sawtooth', a: 0.4 });
        break;
      case 'gaze':
        this.tone(1320, 1180, 1.4, 0.09, { type: 'sine', a: 0.3, wet: 0.8 });
        this.tone(1396, 1240, 1.4, 0.07, { type: 'sine', a: 0.3, wet: 0.8 });
        break;
      case 'feast':
        for (let k = 0; k < 9; k++) this.crack(0.55, t + 0.1 + k * 0.09);
        this.thunder(1, t + 0.2, 4);
        this.chord([12, 15, 17, 20, 24, 27, 29], 0.09, 1.6, 0.13, { t: t + 0.3, wet: 0.9 });
        break;
      case 'beat':
        this.chord([5, 10], 0.12, 0.8, 0.12);
        break;
    }
  }
  /** every frame: the count as it grows, and the beat of the drums ahead of time */
  tick(g: Game) {
    const ac = this.ac;
    if (!ac || ac.state !== 'running' || !this.on_) return;
    if (!g.p.hold && this.hum) this.offHum();
    const n = promised(g);
    if (!this.quiet && n) {
      if (n > this.seen && this.gate('t', 0.03)) this.tone(note(6 + Math.min(20, n)), note(6 + Math.min(20, n)), 0.06, 0.11, { type: 'triangle' });
      this.seen = n;
      if (g.hit && !this.ok) this.chord([15, 20], 0.06, 0.35, 0.16, { type: 'square' });
      this.ok = !!g.hit;
    }
    const day = g.state === 'day';
    this.bed.gain.setTargetAtTime(day ? 0.12 : 0.34, ac.currentTime, 0.4);
    this.music.gain.setTargetAtTime(this.quiet ? 0.22 : day ? 1.25 : 0.5, ac.currentTime, 0.3);
    if (this.next < ac.currentTime - 0.3) this.next = ac.currentTime;
    const lvl = this.quiet || day || g.state !== 'play' ? 0 : g.fight ? 3 : g.room + 1,
      to = this.music;
    while (this.next < ac.currentTime + 0.12) {
      const t = this.next,
        i = this.beat % 16,
        root = (day ? [0, 5, -4, 0] : [0, 0, -4, -2])[(this.beat >> 4) % 4],
        f = (s: number) => 65.4 * Math.pow(2, (root + s) / 12);
      if (day) {
        // the sun is out: no drums. The notes a chain climbs by night, one link after the other, now slowly, and home again
        const line = [7, 8, 9, 10, 12, 0, 10, 9, 8, 9, 10, 12, 14, 0, 12, 10, 9, 10, 12, 14, 15, 0, 14, 12, 10, 9, 8, 7, 5, 0, 7, 0],
          q = i % 2 ? 0 : line[(this.beat >> 1) % line.length];
        if (q) {
          this.tone(note(q), note(q), 0.9, 0.11, { t, to, type: 'triangle', wet: 0.6 });
          this.tone(note(q) * 2, note(q) * 2, 0.35, 0.025, { t, to, wet: 0.7 });
        }
        // birds, seldom, and never two alike
        if (i % 4 === 1 && Math.random() < 0.09)
          for (let k = 0, f0 = 1700 + Math.random() * 900; k < 2 + Math.random() * 3; k++) this.tone(f0 * (1 + 0.12 * (k % 2)), f0 * (1.25 - 0.1 * k), 0.07, 0.022, { t: t + k * 0.1, to, a: 0.012, wet: 0.8 });
        if (!i) for (const s of [0, 7, 12, 16]) this.tone(f(s), f(s), 2, 0.06, { t, to, type: 'triangle', a: 0.2 });
      } else {
        if ([0, 3, 6, 10].includes(i) || (lvl > 2 && [8, 13, 14, 15].includes(i))) {
          this.tone(i ? 118 : 96, 46, 0.26, i ? 0.5 : 0.85, { t, to, drop: 0.1 });
          this.hiss(300, 0.8, 0.07, 0.3, { t, to });
        }
        if (lvl && i % 4 === 2) this.hiss(6800, 1.4, 0.03, 0.14, { t, to });
        if (lvl > 1 && i % 8 === 4) {
          this.hiss(1500, 0.8, 0.1, 0.3, { t, to });
          this.tone(240, 150, 0.08, 0.3, { t, to });
        }
        if (!i) for (const s of lvl > 1 ? [0, 7, 12, 15] : [0, 7]) this.tone(f(s), f(s), 1.7, 0.075, { t, to, type: 'sawtooth', a: 0.12, wet: 0.2 });
        if (lvl > 2 && i % 2 === 0) {
          const q = note([10, 12, 13, 15, 13, 12, 14, 11][(this.beat >> 1) % 8]) * Math.pow(2, root / 12);
          this.tone(q, q, 0.1, 0.06, { t, to, type: 'square', wet: 0.3 });
        }
      }
      this.beat++;
      this.next += 60 / (day ? 84 : 104 + lvl * 7) / 4;
    }
  }
  end() {
    void this.ac?.close();
    this.ac = null;
  }
}
