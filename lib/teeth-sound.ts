// The Road Has Teeth: sound, all made here. The engine, the wind, the tyres and the wakes run all the time and follow the car;
// everything else is a hit in two or three layers. Each driver has a voice: a few vowels at their own pitch, as long as the line.
import type { Ev, Game } from './teeth-game.js';
import type { Who } from './teeth-world.js';

const SC = [0, 3, 5, 7, 10],
  note = (i: number) => 110 * Math.pow(2, Math.floor(i / 5) + SC[((i % 5) + 5) % 5] / 12);
type Opt = { t?: number; a?: number; type?: OscillatorType; drop?: number; to?: AudioNode; wet?: number };
type Bed = { b: BiquadFilterNode; v: GainNode };
type Voice = { o: OscillatorNode; v: GainNode };
interface Loops {
  e1: Voice;
  e2: Voice;
  e3: Voice;
  ef: BiquadFilterNode;
  eg: GainNode;
  wind: Bed;
  hiss: Bed;
  tyre: Bed;
  h1: Voice;
  h2: Voice;
  sq: GainNode;
  c1: Voice;
  c2: Voice;
  cg: GainNode;
  foe: Bed;
  scrape: Bed;
  hum: Voice;
  hum2: Voice;
  jaws: Bed;
}
/** pitch, how quick the syllables come, how rough */
const VOICE: Record<Who, [number, number, OscillatorType]> = {
  slipper: [170, 0.13, 'triangle'],
  nib: [620, 0.055, 'square'],
  clatter: [330, 0.07, 'sawtooth'],
  fandango: [260, 0.1, 'sawtooth'],
  wick: [480, 0.085, 'triangle'],
  ballast: [82, 0.15, 'sawtooth'],
  thunder: [104, 0.12, 'square'],
  quicksilver: [720, 0.16, 'sine'],
};

export class TeethSound {
  private ac: AudioContext | null = null;
  private out!: GainNode;
  private duck!: GainNode;
  private music!: GainNode;
  private lp!: BiquadFilterNode;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private rev!: GainNode;
  private L: Loops | null = null;
  private last: Record<string, number> = {};
  private beat = 0;
  private next = 0;
  private low = 0;
  private on_ = true;
  private quiet = false;
  /** the last line spoken, for the checks */ spoken = '';
  setOn(v: boolean) {
    this.on_ = v;
    if (this.ac) this.master.gain.setTargetAtTime(v && !this.quiet ? 1 : 0, this.ac.currentTime, 0.03);
  }
  /** hushed while the game is paused */
  hush(v: boolean) {
    this.quiet = v;
    this.setOn(this.on_);
  }
  stop() {
    void this.ac?.close();
    this.ac = null;
  }
  boot() {
    if (this.ac) {
      if (this.ac.state !== 'running') void this.ac.resume();
      return;
    }
    const ac = (this.ac = new AudioContext({ latencyHint: 'interactive' })),
      lim = ac.createDynamicsCompressor();
    lim.threshold.value = -10;
    lim.ratio.value = 12;
    lim.attack.value = 0.002;
    lim.release.value = 0.14;
    const out = (this.out = ac.createGain());
    out.gain.value = 0.6;
    out.connect(lim);
    const soft = ac.createWaveShaper(),
      cv0 = new Float32Array(1025);
    for (let i = 0; i < 1025; i++) cv0[i] = 0.82 * Math.tanh((i / 512 - 1) * 1.25);
    soft.curve = cv0;
    lim.connect(soft);
    const master = (this.master = ac.createGain());
    master.gain.value = this.on_ ? 1 : 0;
    soft.connect(master);
    master.connect(ac.destination);
    const lp = (this.lp = ac.createBiquadFilter());
    lp.type = 'lowpass';
    lp.frequency.value = 9000;
    this.duck = ac.createGain();
    this.music = ac.createGain();
    this.music.gain.value = 0.42;
    this.music.connect(lp);
    lp.connect(this.duck);
    this.duck.connect(out);
    const noise = (this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)),
      d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 2.2, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const q = ir.getChannelData(c);
      for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3);
    }
    const cv = ac.createConvolver();
    cv.buffer = ir;
    this.rev = ac.createGain();
    this.rev.gain.value = 0.3;
    this.rev.connect(cv);
    cv.connect(out);
    this.next = ac.currentTime + 0.1;
    const osc = (type: OscillatorType, f: number, to: AudioNode, g: number): Voice => {
        const o = ac.createOscillator(),
          v = ac.createGain();
        o.type = type;
        o.frequency.value = f;
        v.gain.value = g;
        o.connect(v);
        v.connect(to);
        o.start();
        return { o, v };
      },
      bed = (type: BiquadFilterType, f: number, Q: number): Bed => {
        const s = ac.createBufferSource(),
          b = ac.createBiquadFilter(),
          v = ac.createGain();
        s.buffer = noise;
        s.loop = true;
        b.type = type;
        b.frequency.value = f;
        b.Q.value = Q;
        v.gain.value = 0;
        s.connect(b);
        b.connect(v);
        v.connect(out);
        s.start(0, Math.random());
        return { b, v };
      };
    const ef = ac.createBiquadFilter(),
      eg = ac.createGain(),
      sh = ac.createWaveShaper(),
      cu = new Float32Array(257);
    for (let i = 0; i < 257; i++) cu[i] = Math.tanh((i / 128 - 1) * 2.6);
    sh.curve = cu;
    ef.type = 'lowpass';
    ef.Q.value = 2.2;
    ef.frequency.value = 500;
    eg.gain.value = 0;
    sh.connect(ef);
    ef.connect(eg);
    eg.connect(out);
    const cg = ac.createGain();
    cg.gain.value = 0;
    cg.connect(out);
    const sq = ac.createGain(),
      sf = ac.createBiquadFilter();
    sf.type = 'bandpass';
    sf.frequency.value = 1100;
    sf.Q.value = 1.6;
    sq.gain.value = 0;
    sq.connect(sf);
    sf.connect(out);
    this.L = {
      e1: osc('sawtooth', 60, sh, 0.5),
      e2: osc('sawtooth', 90, sh, 0.32),
      e3: osc('square', 30, sh, 0.35),
      ef,
      eg,
      wind: bed('lowpass', 500, 0.4),
      hiss: bed('bandpass', 2600, 0.7),
      tyre: bed('bandpass', 1500, 1.1),
      h1: osc('sawtooth', 520, sq, 0.5),
      h2: osc('triangle', 662, sq, 0.6),
      sq,
      c1: osc('triangle', 220, cg, 0.5),
      c2: osc('sine', 330, cg, 0.4),
      cg,
      foe: bed('bandpass', 180, 3),
      scrape: bed('bandpass', 900, 0.8),
      hum: osc('triangle', 220, out, 0),
      hum2: osc('sine', 331, out, 0),
      jaws: bed('lowpass', 120, 2),
    };
  }
  private env(t: number, a: number, v: number, d: number) {
    const g = this.ac!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  private wetTo(g: AudioNode, w?: number) {
    if (!w) return;
    const q = this.ac!.createGain();
    q.gain.value = w;
    g.connect(q);
    q.connect(this.rev);
  }
  private tone(f0: number, f1: number, d: number, v: number, o: Opt = {}) {
    const ac = this.ac!,
      t = o.t ?? ac.currentTime,
      q = ac.createOscillator(),
      g = this.env(t, o.a ?? 0.002, v, d);
    q.type = o.type ?? 'sine';
    q.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) q.frequency.exponentialRampToValueAtTime(f1, t + (o.drop ?? d));
    q.connect(g);
    g.connect(o.to ?? this.out);
    this.wetTo(g, o.wet);
    q.start(t);
    q.stop(t + d + (o.a ?? 0) + 0.05);
  }
  private hiss(f: number, Q: number, d: number, v: number, o: Opt & { f1?: number } = {}) {
    const ac = this.ac!,
      t = o.t ?? ac.currentTime,
      q = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      g = this.env(t, o.a ?? 0.001, v, d);
    q.buffer = this.noise;
    b.type = 'bandpass';
    b.Q.value = Q;
    b.frequency.setValueAtTime(f, t);
    if (o.f1) b.frequency.exponentialRampToValueAtTime(o.f1, t + d);
    q.connect(b);
    b.connect(g);
    g.connect(o.to ?? this.out);
    this.wetTo(g, o.wet);
    q.start(t, Math.random());
    q.stop(t + d + (o.a ?? 0) + 0.05);
  }
  private gate(k: string, s: number) {
    const t = this.ac!.currentTime;
    if ((this.last[k] ?? -9) + s > t) return false;
    this.last[k] = t;
    return true;
  }
  private push(to: number, back: number) {
    const t = this.ac!.currentTime,
      g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to, t, 0.01);
    g.setTargetAtTime(1, t + 0.06, back);
  }
  private growl(v: number, len: number) {
    const ac = this.ac!,
      t = ac.currentTime;
    for (const [f, k] of [
      [46, 1],
      [69.5, 0.7],
      [93, 0.5],
    ]) {
      const o = ac.createOscillator(),
        m = ac.createOscillator(),
        mg = ac.createGain(),
        b = ac.createBiquadFilter(),
        g = this.env(t, 0.18, v * k, len);
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.7, t);
      o.frequency.linearRampToValueAtTime(f * 1.5, t + len * 0.35);
      o.frequency.linearRampToValueAtTime(f * 0.6, t + len);
      m.frequency.value = 23 + k * 6;
      mg.gain.value = f * 0.32;
      m.connect(mg);
      mg.connect(o.frequency);
      b.type = 'bandpass';
      b.Q.value = 1.1;
      b.frequency.setValueAtTime(240, t);
      b.frequency.linearRampToValueAtTime(900, t + len * 0.35);
      b.frequency.linearRampToValueAtTime(200, t + len);
      o.connect(b);
      b.connect(g);
      g.connect(this.out);
      this.wetTo(g, 0.9);
      o.start(t);
      m.start(t);
      o.stop(t + len + 0.3);
      m.stop(t + len + 0.3);
    }
    this.hiss(300, 0.5, len, v * 0.9, { a: 0.2, f1: 160, wet: 0.8 });
    this.tone(38, 28, len, v, { a: 0.1 });
  }
  private arp(ns: number[], gap: number, d: number, v: number, type: OscillatorType = 'triangle', wet = 0.45) {
    const t = this.ac!.currentTime;
    ns.forEach((q, i) => this.tone(note(q), note(q), d, v, { t: t + i * gap, type, wet }));
  }
  /** somebody says something: vowels at their own pitch, up at the end of a shout */
  speak(who: Who, text: string, near = 1) {
    this.spoken = text;
    const ac = this.ac;
    if (!ac || ac.state !== 'running') return;
    const [f, gap, type] = VOICE[who],
      n = Math.min(9, Math.max(2, Math.round(text.replace(/[^aeiouy]/gi, '').length))),
      t = ac.currentTime + 0.05;
    for (let i = 0; i < n; i++) {
      const up =
          (text.endsWith('?') ? i / n : text.endsWith('!') ? 0.25 - (i / n) * 0.2 : -(i / n) * 0.2) +
          Math.sin(i * 2.7 + text.length) * 0.16,
        q = f * Math.pow(2, up),
        o = ac.createOscillator(),
        b = ac.createBiquadFilter(),
        g = this.env(t + i * gap, 0.012, 0.26 * near, gap * 0.85);
      o.type = type;
      o.frequency.setValueAtTime(q, t + i * gap);
      o.frequency.linearRampToValueAtTime(q * 0.92, t + (i + 1) * gap);
      b.type = 'bandpass';
      b.Q.value = 2.4;
      const F = [700, 1150, 480, 1700, 900][(i * 3 + text.length) % 5];
      b.frequency.setValueAtTime(F, t + i * gap);
      b.frequency.linearRampToValueAtTime(F * 1.3, t + (i + 1) * gap);
      o.connect(b);
      b.connect(g);
      g.connect(this.out);
      this.wetTo(g, 0.2);
      o.start(t + i * gap);
      o.stop(t + (i + 1) * gap + 0.1);
    }
  }
  tick() {
    if (this.ac) this.tone(520, 520, 0.05, 0.12, { type: 'triangle' });
  }
  no() {
    if (this.ac) {
      this.tone(150, 90, 0.14, 0.4);
    }
  }
  buy() {
    if (!this.ac) return;
    this.arp([12, 14, 16, 19], 0.06, 0.3, 0.16);
    this.tone(140, 50, 0.25, 0.7, { drop: 0.1 });
    this.hiss(2600, 0.8, 0.12, 0.4);
  }

  on(e: Ev, g: Game) {
    const ac = this.ac;
    if (!ac) return;
    const t = ac.currentTime,
      { tone, hiss } = { tone: this.tone.bind(this), hiss: this.hiss.bind(this) };
    switch (e.type) {
      case 'drop':
        hiss(400, 0.6, 0.6, 0.5, { a: 0.05, f1: 2600 });
        tone(700, 90, 0.65, 0.22, { type: 'triangle' });
        break;
      case 'land': {
        const k = Math.min(1.3, e.v / 36);
        if (k < 0.25) return;
        tone(130, 34, 0.25 + k * 0.4, 0.85 * k, { drop: 0.12 });
        hiss(260, 0.6, 0.2 + 0.2 * k, 0.6 * k);
        if (e.big) {
          this.push(0.2, 0.3);
          tone(70, 26, 1.1, 0.9, { drop: 0.4, wet: 0.3 });
          hiss(3000, 0.5, 0.12, 0.6);
          if (g.time < 2) this.growl(0.2, 1.1);
        }
        break;
      }
      case 'drift':
        hiss(1900, 0.9, 0.14, 0.4, { a: 0.004 });
        tone(300, 150, 0.1, 0.3, { type: 'triangle' });
        tone(760, 1250, 0.09, 0.09, { type: 'square' });
        break;
      case 'tier':
        this.arp(
          [0, 2, 4].slice(0, e.tier).map((q) => 11 + e.tier * 2 + q),
          0.045,
          0.22,
          0.17,
        );
        hiss(5200, 1.5, 0.08, 0.2);
        tone(180, 90, 0.1, 0.35);
        break;
      case 'scream':
        hiss(3400, 4, 0.5, 0.35, { a: 0.02, f1: 5200 });
        break;
      case 'spin':
        this.push(0.3, 0.4);
        tone(900, 180, 0.7, 0.24, { type: 'sawtooth' });
        hiss(2400, 1.4, 0.7, 0.55, { f1: 500 });
        tone(120, 40, 0.4, 0.7);
        break;
      case 'side':
        this.arp([14, 17, 20], 0.03, 0.22, 0.16);
        hiss(1700, 0.8, 0.2, 0.4);
        break;
      case 'letgo': {
        if (!e.tier) {
          hiss(900, 1, 0.08, 0.15);
          return;
        }
        const k = e.tier / 3;
        this.push(0.3, 0.25);
        tone(170, 38, 0.45 + 0.4 * k, 0.75 + 0.25 * k, { drop: 0.16 });
        hiss(500, 0.5, 0.5 + 0.7 * k, 0.55 + 0.3 * k, { a: 0.02, f1: 3600, wet: 0.3 });
        hiss(5600, 0.6, 0.12, 0.4);
        tone(note(5 + e.tier), note(10 + e.tier), 0.35 + 0.4 * k, 0.16, { type: 'sawtooth', drop: 0.2, wet: 0.4 });
        break;
      }
      case 'boost':
        this.push(0.4, 0.2);
        if (e.why === 'bell')
          for (const [m, v] of [
            [1, 0.3],
            [2.4, 0.2],
            [3.9, 0.12],
          ])
            tone(392 * m, 390 * m, 1.1 / m, v, { type: 'triangle', wet: 0.5 });
        tone(200, 46, 0.5, 0.7, { drop: 0.15 });
        hiss(700, 0.5, 0.6, 0.6, { a: 0.02, f1: 4200, wet: 0.3 });
        tone(note(7), note(12), 0.4, 0.15, { type: 'sawtooth', drop: 0.18, wet: 0.4 });
        break;
      case 'dot': {
        const f = note(Math.min(22, 10 + e.n));
        tone(f, f, 0.16, 0.12, { type: 'triangle', wet: 0.45 });
        tone(f * 2, f * 2, 0.07, 0.06);
        break;
      }
      case 'ring':
        this.arp([15 + (e.n % 4), 17 + (e.n % 4), 20 + (e.n % 4)], 0.035, 0.4, 0.15, 'triangle', 0.7);
        hiss(1200, 0.8, 0.3, 0.3, { f1: 5000 });
        break;
      case 'lip':
        if (this.gate('l', 0.2)) {
          tone(150, 60, 0.14, 0.45);
          hiss(1200, 0.8, 0.12, 0.35);
        }
        break;
      case 'toss':
        if (this.gate('t', 0.15)) {
          tone(420, 1100, 0.22, 0.13, { type: 'square' });
          tone(100, 40, 0.3, 0.5);
        }
        break;
      case 'knock':
        tone(230, 55, 0.25, 0.9, { drop: 0.08 });
        hiss(2400, 0.6, 0.09, 0.7);
        if (e.big) {
          this.push(0.15, 0.3);
          for (const [m, v] of [
            [1, 0.25],
            [1.5, 0.18],
            [2.6, 0.14],
            [4.1, 0.1],
          ])
            tone(310 * m, 306 * m, 0.7 / Math.sqrt(m), v, { type: 'triangle', wet: 0.4 });
        }
        break;
      case 'say':
        this.speak(e.r.who, e.text, Math.max(0.35, 1 - Math.abs(e.r.gap) / 70));
        break;
      case 'pass':
        this.arp(e.first ? [12, 13, 14, 16, 19] : [12, 14], 0.07, 0.3, 0.17);
        hiss(700, 0.7, 0.4, 0.4, { f1: 2600, a: 0.05 });
        break;
      case 'lost':
        tone(300, 180, 0.35, 0.15, { type: 'square' });
        break;
      case 'fall':
        this.push(0.2, 0.5);
        tone(500, 60, 0.5, 0.35, { type: 'triangle' });
        hiss(500, 0.6, 0.5, 0.6);
        break;
      case 'back':
        tone(90, 260, 0.25, 0.5);
        hiss(300, 0.6, 0.2, 0.5);
        break;
      case 'rfall':
        tone(400, 90, 0.5, 0.14, { type: 'triangle' });
        break;
      case 'shiver':
        this.growl(0.14, 0.9);
        break;
      case 'hop':
        this.push(0.15, 0.8);
        tone(120, 36, 0.4, 0.8);
        hiss(400, 0.5, 1.3, 0.6, { f1: 1800, wet: 0.5 });
        this.arp([10, 12, 15, 17], 0.07, 1.2, 0.09, 'sawtooth', 0.8);
        break;
      case 'roar':
        this.push(0.12, 0.9);
        this.growl(0.62, 2.6);
        break;
      case 'chase':
        this.push(0.05, 1.6);
        this.growl(0.8, 3.2);
        break;
      case 'gulp':
        this.push(0.02, 1.5);
        tone(160, 30, 0.6, 1);
        this.growl(0.7, 1.4);
        break;
      case 'mouth':
        this.push(0.1, 1.2);
        this.growl(0.7, 2.2);
        break;
      case 'place':
        if (e.k === 'dive') {
          hiss(900, 0.5, 2.2, 0.35, { f1: 180, a: 0.1, wet: 0.5 });
          tone(220, 38, 2.4, 0.4, { a: 0.05 });
        }
        if (e.k === 'burst' || e.k === 'throat') this.arp([10, 12, 14, 15], 0.06, 1.8, 0.09, 'sawtooth', 0.8);
        break;
      case 'leap':
        this.push(0.05, 1.4);
        tone(140, 30, 1.2, 0.9, { drop: 0.3 });
        hiss(300, 0.4, 2.2, 0.7, { f1: 1400, a: 0.05, wet: 0.7 });
        this.growl(0.55, 1.5);
        this.arp([10, 12, 14, 15, 17], 0.08, 2.2, 0.1, 'triangle', 0.8);
        break;
      case 'snap':
        this.push(0.1, 0.5);
        tone(190, 34, 0.5, 1, { drop: 0.1 });
        hiss(2600, 0.5, 0.1, 0.9);
        for (const [m, v] of [
          [1, 0.3],
          [1.6, 0.2],
          [2.7, 0.14],
        ])
          tone(180 * m, 176 * m, 0.5 / m, v, { type: 'triangle', wet: 0.5 });
        break;
      case 'over':
        this.arp(e.won ? [12, 16, 19, 22] : [8, 7, 5], 0.1, 0.7, 0.14, 'triangle', 0.6);
        break;
    }
    void t;
  }
  /** once a frame: the loops follow the car, and the music is laid a little way ahead */
  follow(g: Game, under: number) {
    const ac = this.ac,
      L = this.L;
    if (!ac || !L || ac.state !== 'running') return;
    const t = ac.currentTime,
      c = g.c,
      set = (p: AudioParam, v: number, k = 0.03) => p.setTargetAtTime(v, t, k),
      play = g.state === 'play',
      air = g.h > 0.6 || !!g.hop || g.state === 'leap',
      dr = g.drift && !air ? 1 : 0,
      bo = g.boost > 0 ? 1 : 0,
      cry = g.over > 0 && dr ? 1 : 0,
      wet = g.t.wet[(g.S / 4) | 0] ? 1 : 0;
    const rev = 52 + (c.rpm / 7600) * 92 + g.heat * 26 + (air ? 34 : 0) + bo * 16;
    set(L.e1.o.frequency, rev);
    set(L.e2.o.frequency, rev * 1.503);
    set(L.e3.o.frequency, rev * 0.5);
    set(L.ef.frequency, 380 + g.vd * 9 + bo * 900 + dr * 200);
    set(L.eg.gain, play ? 0.105 + bo * 0.06 : g.state === 'ready' ? 0.045 : 0.03, 0.05);
    const w = Math.min(1.3, g.vd / 85),
      tow = g.tow;
    set(L.wind.v.gain, (play || air ? (air ? 0.34 : 0.2) * w * w * (1 - tow * 0.6) : 0) + 0.02, 0.08);
    set(L.wind.b.frequency, 260 + 900 * w - tow * 300);
    set(L.hiss.v.gain, play ? 0.05 * w * w * w + bo * 0.03 : 0, 0.06);
    set(L.tyre.v.gain, dr * (wet ? 0.12 : 0.17) + (play && !air && Math.abs(c.slipR) > 0.16 ? 0.05 : 0), 0.025);
    set(L.tyre.b.frequency, wet ? 3200 : 1500);
    set(L.sq.gain, dr * (wet ? 0.02 : 0.05) + cry * 0.09, 0.03);
    const f = 640 + g.vd * 3 + Math.abs(c.slipR) * 220 + Math.sin(t * 38) * 14 + cry * (420 + g.over * 500);
    set(L.h1.o.frequency, f);
    set(L.h2.o.frequency, f * 1.27);
    set(L.cg.gain, g.drift ? 0.03 + g.charge * 0.05 : 0, 0.03);
    set(L.c1.o.frequency, 196 * Math.pow(2, g.charge * 1.6));
    set(L.c2.o.frequency, 294 * Math.pow(2, g.charge * 1.6) + Math.sin(t * 50) * 9 * (g.tier > 2 ? 1 : 0));
    let near = 0,
      fv = 50;
    for (const r of g.rivals) {
      const n = Math.max(0, 1 - Math.abs(r.gap) / 34);
      if (n > near && !r.gone) {
        near = n;
        fv = r.v;
      }
    }
    set(L.foe.v.gain, play ? near * near * 0.5 : 0, 0.05);
    set(L.foe.b.frequency, 170 + fv * 1.1);
    set(L.scrape.v.gain, play && Math.abs(g.d) > 5.15 && !air ? (g.walled ? 0.1 : 0.2) : 0, 0.02);
    set(L.hum.v.gain, g.vein && play ? 0.085 : 0, 0.05);
    set(L.hum2.v.gain, g.vein && play ? 0.06 : 0, 0.05);
    const jaw = g.chase?.on && play ? Math.max(0, 1 - g.chase.gap / 100) : 0;
    set(L.jaws.v.gain, jaw * 0.9, 0.08);
    set(L.jaws.b.frequency, 90 + jaw * 160 + Math.sin(t * 9) * 40 * jaw);
    const heat = g.heat;
    this.low += (under - this.low) * 0.05;
    set(
      this.lp.frequency,
      g.state === 'ready' ? 380 : g.state === 'leap' ? 700 : air && (g.h > 4 || g.hop) ? 900 : 9500 - this.low * 7000,
      0.09,
    );
    if (this.next < t - 0.3) this.next = t;
    while (this.next < t + 0.12) {
      const n0 = this.next,
        s = this.beat % 16,
        bar = (this.beat >> 4) % 4,
        to = this.music,
        full = play && g.time > 0.6,
        root = [
          [0, 0, -4, -2],
          [0, -2, -4, -5],
          [0, 3, -2, 1],
          [0, -1, -4, -1],
        ][g.race.serpent][bar],
        P = (q: number) => 55 * Math.pow(2, (root + q) / 12);
      if (full) {
        if (s % 4 === 0) this.tone(150, 44, 0.17, 0.8, { t: n0, to, drop: 0.06 });
        if (s % 8 === 4) {
          this.hiss(1800, 0.7, 0.13, 0.42, { t: n0, to });
          this.tone(230, 170, 0.07, 0.25, { t: n0, to });
        }
        this.hiss(8600, 1.4, s % 4 === 2 ? 0.07 : 0.022, s % 4 === 2 ? 0.17 : 0.08, { t: n0, to });
      }
      if (s % 2 === 0 || heat > 0.45) {
        const q = [0, 0, 12, 0, 0, 7, 12, 0, 0, 0, 12, 0, 10, 0, 7, 3][s];
        this.tone(P(q), P(q), 0.11, full ? 0.4 : 0.2, { t: n0, to, type: 'sawtooth' });
      }
      if (heat > 0.22 && [0, 3, 6, 10, 12].includes(s))
        for (const q of [24, 27, 31]) this.tone(P(q), P(q), 0.1, 0.075, { t: n0, to, type: 'square' });
      if (heat > 0.6 && full) {
        const q = [36, 39, 43, 46, 48, 46, 43, 39][this.beat % 8];
        this.tone(P(q), P(q), 0.07, 0.07, { t: n0, to, type: 'square', wet: 0.2 });
      }
      this.beat++;
      this.next += 60 / (138 + heat * 16 + (g.chase?.on ? 14 : 0)) / 4;
    }
  }
}
