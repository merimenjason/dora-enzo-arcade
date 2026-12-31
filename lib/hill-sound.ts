// A Nice Quiet Hill: every sound is made here. Houses are wooden bars, a ring climbs a scale; he has the two lowest octaves to
// himself. A light tune gains players as the town grows, and once he walks his feet are the drum.
import type { Ev, Game } from './hill-state.js';
import { Voices, said } from './hill-voices.js';

const SCALE = [0, 2, 4, 7, 9],
  ROOT = 196,
  note = (i: number) => ROOT * Math.pow(2, Math.floor(i / 5) + SCALE[((i % 5) + 5) % 5] / 12);
interface O {
  t?: number;
  a?: number;
  type?: OscillatorType;
  drop?: number;
  lp?: number;
  lp1?: number;
  Q?: number;
  to?: AudioNode;
  wet?: number;
}
export class HillSound {
  private ac: AudioContext | null = null;
  private out!: GainNode;
  private duck!: GainNode;
  private music!: GainNode;
  private rev!: GainNode;
  private noise!: AudioBuffer;
  private last: Record<string, number> = {};
  private n = 0;
  private next = 0;
  private coinN = 0;
  private coinT = 0;
  private hotN = 0;
  private hotT = 0;
  private vol = 0.6;
  private voices: Voices | null = null;
  /** how loud the made voices are: where a file speaks, they are only the body under it */
  private body = 1;
  /** with a press, and only then, it may be heard */
  boot() {
    this.prepare();
    this.voices ??= new Voices(this.ac!, this.out, this.rev);
    if (this.ac!.state !== 'running') void this.ac!.resume();
  }
  /** the instruments take a tenth of a second to build: behind the title, not under the first press */
  prepare() {
    if (this.ac) return;
    const ac = (this.ac = new AudioContext({ latencyHint: 'interactive' })),
      lim = ac.createDynamicsCompressor(),
      soft = ac.createWaveShaper(),
      cv = new Float32Array(1025);
    lim.threshold.value = -10;
    lim.ratio.value = 12;
    lim.attack.value = 0.002;
    lim.release.value = 0.14;
    for (let i = 0; i < 1025; i++) cv[i] = 0.8 * Math.tanh((i / 512 - 1) * 1.25);
    soft.curve = cv;
    this.out = ac.createGain();
    this.out.gain.value = this.vol;
    this.out.connect(lim);
    lim.connect(soft);
    soft.connect(ac.destination);
    this.duck = ac.createGain();
    this.music = ac.createGain();
    this.music.gain.value = 0.42;
    this.music.connect(this.duck);
    this.duck.connect(this.out);
    this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, ac.sampleRate * 2, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const q = ir.getChannelData(c);
      for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3);
    }
    const con = ac.createConvolver();
    con.buffer = ir;
    this.rev = ac.createGain();
    this.rev.gain.value = 0.34;
    this.rev.connect(con);
    con.connect(this.out);
    this.next = ac.currentTime + 0.1;
  }
  volume(v: number) {
    this.vol = v;
    if (this.ac) this.out.gain.setTargetAtTime(v, this.ac.currentTime, 0.02);
  }
  rest(on: boolean) {
    if (!this.ac) return;
    if (this.voices) void (on ? this.ac.suspend() : this.ac.resume());
  }
  close() {
    void this.ac?.close();
    this.ac = null;
    this.voices = null;
  }
  private get now() {
    return this.ac!.currentTime;
  }
  private env(t: number, a: number, v: number, d: number) {
    const g = this.ac!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return g;
  }
  private send(g: AudioNode, o: O) {
    g.connect(o.to ?? this.out);
    if (!o.wet) return;
    const w = this.ac!.createGain();
    w.gain.value = o.wet;
    g.connect(w);
    w.connect(this.rev);
  }
  private tone(f0: number, f1: number, d: number, v: number, o: O = {}) {
    const ac = this.ac!,
      t = o.t ?? this.now,
      q = ac.createOscillator(),
      g = this.env(t, o.a ?? 0.002, v, d);
    q.type = o.type ?? 'sine';
    q.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) q.frequency.exponentialRampToValueAtTime(f1, t + (o.drop ?? d));
    let e: AudioNode = q;
    if (o.lp) {
      const b = ac.createBiquadFilter();
      b.type = 'lowpass';
      b.frequency.setValueAtTime(o.lp, t);
      if (o.lp1) b.frequency.exponentialRampToValueAtTime(o.lp1, t + d);
      b.Q.value = o.Q ?? 1;
      q.connect(b);
      e = b;
    }
    e.connect(g);
    this.send(g, o);
    q.start(t);
    q.stop(t + (o.a ?? 0) + d + 0.05);
  }
  private hiss(f: number, Q: number, d: number, v: number, o: O & { f1?: number } = {}) {
    const ac = this.ac!,
      t = o.t ?? this.now,
      q = ac.createBufferSource(),
      b = ac.createBiquadFilter(),
      g = this.env(t, o.a ?? 0.001, v, d);
    q.buffer = this.noise;
    q.loop = true;
    b.type = 'bandpass';
    b.Q.value = Q;
    b.frequency.setValueAtTime(f, t);
    if (o.f1) b.frequency.exponentialRampToValueAtTime(o.f1, t + d);
    q.connect(b);
    b.connect(g);
    this.send(g, o);
    q.start(t, Math.random() * 0.8);
    q.stop(t + (o.a ?? 0) + d + 0.05);
  }
  private gate(k: string, s: number) {
    if ((this.last[k] ?? -9) + s > this.now) return false;
    this.last[k] = this.now;
    return true;
  }
  private push(to: number, back: number) {
    const t = this.now,
      g = this.duck.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(to, t, 0.01);
    g.setTargetAtTime(1, t + 0.06, back);
  }
  /** a wooden bar */
  private bar(f: number, v: number, o: O = {}) {
    this.tone(f, f, 0.32, v, { wet: 0.35, ...o });
    this.tone(f * 3.93, f * 3.92, 0.07, v * 0.45, o);
    this.tone(Math.min(9000, f * 9.2), Math.min(9000, f * 9.1), 0.02, v * 0.18, o);
  }
  private voice(f0: number, f1: number, d: number, v: number, o: { t?: number; a?: number; f?: number; g?: number } = {}) {
    const t = o.t ?? this.now;
    v *= this.body;
    for (const m of [1, 1.006, 2.01])
      this.tone(f0 * m, f1 * m, d, v / m, { t, type: 'sawtooth', a: o.a ?? 0.12, drop: d, lp: o.f ?? 420, lp1: o.g ?? 260, Q: 5, wet: 0.5 });
    this.hiss(180, 1, d, v * 0.5, { t, a: 0.1, wet: 0.4 });
  }
  private thud(v: number, f = 70) {
    this.tone(f * 2, f * 0.45, 0.3 + v * 0.3, v, { drop: 0.1 });
    this.hiss(170, 0.6, 0.2 + v * 0.2, v * 0.6);
  }
  private ding(v: number, t = this.now) {
    for (const [m, k] of [[0.5, 0.8], [1, 1], [1.19, 0.55], [1.5, 0.45], [2, 0.5], [2.74, 0.3], [3.76, 0.16], [5.1, 0.1]])
      this.tone(196 * m, 195.5 * m, 3.2 / Math.sqrt(m + 0.4), v * k, { t, wet: 0.8 });
    this.hiss(3500, 1, 0.05, v * 1.4, { t });
  }
  private tune(l: number[], v: number, gap: number, t0 = 0) {
    l.forEach((n, i) => this.bar(note(n), v, { t: this.now + t0 + i * gap }));
  }
  /** the end of the road. She has the octave below his to herself */
  private gran(s: string, t: number) {
    const chord = (l: number[], d: number, v: number, gap = 0.05) =>
      l.forEach((n, i) => {
        for (const m of [1, 2, 3]) this.tone(note(n) * m, note(n) * m, d, v / m, { t: t + i * gap, type: 'sawtooth', a: 0.12, lp: 1300, wet: 0.9 });
      });
    switch (s) {
      case 'answer':
        // a bell as large as a hill, a long way off
        for (const [m, k] of [[0.5, 1], [1, 0.8], [1.19, 0.5], [1.5, 0.4], [2, 0.3], [2.74, 0.15]])
          this.tone(82 * m, 81.6 * m, 6 / Math.sqrt(m + 0.4), 0.3 * k, { t, a: 0.05, wet: 1 });
        for (let i = 0; i < 26; i++) this.bar(note(3 + ((i * 7) % 14)), 0.05, { t: t + 1 + i * 0.17, wet: 0.9 });
        break;
      case 'eyes':
        this.push(0.02, 4);
        this.hiss(500, 1.2, 0.5, 0.8, { wet: 0.8 });
        this.thud(1, 40);
        this.voice(38, 52, 2.4, 0.5, { t: t + 0.7, a: 0.5, f: 260, g: 420 });
        break;
      case 'rise':
        this.push(0.02, 9);
        this.hiss(60, 0.7, 12, 1.1, { a: 2, f1: 140, wet: 0.5 });
        this.hiss(380, 0.6, 10, 0.3, { a: 2, f1: 170 });
        this.tone(24, 38, 12, 0.8, { a: 2 });
        for (let i = 0; i < 40; i++) this.tone(90 + Math.random() * 90, 32, 0.6, 0.22, { t: t + 1 + Math.random() * 11, drop: 0.16 });
        break;
      case 'fall':
        this.thud(0.9, 44);
        this.hiss(200, 0.5, 2.2, 0.6, { a: 0.1, f1: 90, wet: 0.7 });
        break;
      case 'stand':
        this.push(0.02, 8);
        this.voice(36, 60, 7, 0.4, { a: 1.6, f: 240, g: 700 });
        this.hiss(80, 0.7, 8.4, 1, { a: 2, f1: 240, wet: 0.5 });
        break;
      case 'stood':
        chord([-10, -8, -6, -5, -3, 0, 2, 4, 5, 7], 3.4, 0.07, 0.07);
        this.hiss(5000, 0.5, 2.4, 0.1, { a: 0.05, wet: 0.9 });
        break;
      case 'hand':
        this.hiss(130, 0.6, 2.2, 1, { a: 1.6, f1: 60, wet: 0.4 });
        break;
      case 'lift':
        this.thud(1, 40);
        this.hiss(700, 0.4, 9, 0.24, { a: 2, f1: 1600, wet: 0.7 });
        [0, 2, 4, 5, 7, 9, 10, 12].forEach((n, i) => this.tone(note(n), note(n), 2.4, 0.07, { t: t + 0.8 + i * 0.95, type: 'triangle', a: 0.3, wet: 0.9 }));
        break;
      case 'set':
        this.thud(0.8, 48);
        break;
      case 'sit':
        this.voice(58, 40, 2.4, 0.34, { a: 0.4, f: 360, g: 200 });
        this.hiss(300, 0.6, 1.4, 0.3, { a: 0.3, f1: 140 });
        break;
      case 'rest':
        [12, 9, 7, 5, 4, 2, 0].forEach((n, i) => this.tone(note(n), note(n), 2.6, 0.1, { t: t + i * 0.42, type: 'triangle', a: 0.02, wet: 0.9 }));
        break;
    }
  }
  on(e: Ev, g?: Game) {
    if (!this.ac || this.ac.state !== 'running') return;
    const t = this.now;
    this.body = 1;
    for (const s of said(e, g))
      if (this.voices?.say(s)) {
        if (!s.name.startsWith('dora') && !s.name.startsWith('enzo')) this.body = 0.34;
        if (s.dip) this.push(0.5, 2.2);
      }
    switch (e.type) {
      case 'build':
        this.push(0.4, 0.15);
        this.hiss(2600, 1, 0.1, 0.06, { f1: 700 });
        this.tone(170, 48, 0.26, 0.85, { t: t + 0.13, drop: 0.08 });
        this.hiss(900, 0.6, 0.07, 0.5, { t: t + 0.13 });
        this.hiss(300, 0.8, 0.16, 0.4, { t: t + 0.13 });
        this.bar(note(e.k + 3), 0.22, { t: t + 0.15 });
        break;
      case 'true':
        this.tune([6, 8, 10, 11, 13], 0.2, 0.065, 0.25);
        this.tone(note(11), note(11), 0.6, 0.06, { t: t + 0.5, type: 'triangle', wet: 0.8 });
        break;
      case 'pick':
        this.bar(note(5 + e.k), 0.1);
        this.hiss(3000, 2, 0.02, 0.12);
        break;
      case 'tap':
        this.tone(240, 170, 0.06, 0.2);
        this.hiss(1400, 1, 0.03, 0.14);
        break;
      case 'poor':
      case 'kept':
        if (!this.gate('p', 0.1)) break;
        this.tone(190, 150, 0.09, 0.2, { type: 'triangle' });
        this.tone(150, 120, 0.12, 0.18, { type: 'triangle', t: t + 0.08 });
        break;
      case 'pop': {
        if (e.by === 'thump') {
          if (this.gate('m', 0.03)) this.bar(note(4 + ((Math.random() * 6) | 0)), 0.08);
          break;
        }
        const v = e.by === 'enzo' ? 0.08 : 0.24,
          f = note(4 + Math.min(15, e.link));
        this.bar(f, v);
        if (e.link === 1 && e.by !== 'enzo') {
          this.tone(210, 70, 0.09, 0.34, { drop: 0.05 });
          this.hiss(2200, 0.8, 0.03, 0.22);
        }
        if (e.link >= 5) this.tone(f * 2, f * 2, 0.35, 0.05, { type: 'triangle', wet: 0.8 });
        break;
      }
      case 'dark':
      case 'thunk':
        this.tone(190, 120, 0.07, 0.2, { drop: 0.04 });
        this.hiss(900, 1.2, 0.03, 0.14);
        break;
      case 'filled':
        this.tune([7, 11], 0.12, 0.07);
        break;
      case 'floor':
      case 'storey':
        this.tune([9, 11, 13], 0.16, 0.055);
        break;
      case 'bellset':
        this.tone(120, 36, 0.5, 1, { t: t + 0.14, drop: 0.12 });
        this.hiss(300, 0.6, 0.3, 0.6, { t: t + 0.14 });
        this.ding(0.12, t + 0.17);
        break;
      case 'bong':
        this.push(e.wake ? 0.02 : 0.4, e.wake ? 2.5 : 0.4);
        this.ding(e.wake || e.last ? 0.42 : 0.22);
        if (e.wake) {
          this.ding(0.3, t + 0.02);
          this.thud(0.7, 45);
        }
        break;
      case 'eyes':
        this.hiss(700, 1.5, 0.12, 0.6);
        this.thud(0.5, 60);
        this.voice(62, 88, 0.9, 0.34, { t: t + 0.35, f: 380, g: 620 });
        break;
      case 'rise':
        this.push(0.02, 3);
        this.hiss(70, 0.7, 3.4, 1.1, { a: 0.5, f1: 160, wet: 0.4 });
        this.hiss(420, 0.6, 2.6, 0.34, { a: 0.3, f1: 200 });
        this.tone(34, 52, 3.2, 0.7, { a: 0.6 });
        this.voice(48, 74, 2.8, 0.4, { t: t + 0.3, f: 260, g: 700 });
        for (let i = 0; i < 14; i++) this.tone(120 + Math.random() * 120, 40, 0.4, 0.2, { t: t + Math.random() * 2.6, drop: 0.12 });
        break;
      case 'stood':
        [0, 2, 4, 5, 7, 9].forEach((n, i) => {
          for (const m of [1, 2, 3])
            this.tone(note(n - 5) * m, note(n - 5) * m, 1.8, 0.075 / m, { t: t + i * 0.045, type: 'sawtooth', a: 0.06, lp: 1400, wet: 0.8 });
        });
        this.hiss(5000, 0.5, 1.2, 0.1, { a: 0.02, wet: 0.8 });
        break;
      case 'step': {
        const v = e.first ? 1 : 0.42;
        this.tone(e.first ? 90 : 82, 27, e.first ? 0.9 : 0.42, v, { drop: 0.12 });
        this.hiss(110, 0.6, e.first ? 0.7 : 0.3, v * 0.7, { wet: e.first ? 0.6 : 0.15 });
        if (e.first) this.push(0.1, 0.6);
        break;
      }
      case 'sniff':
        this.hiss(900, 1.6, 0.16, 0.3, { a: 0.08, f1: 1700 });
        break;
      case 'nose':
        [9, 11, 14].forEach((n, i) => this.tone(note(n), note(n), 0.3, 0.1, { t: t + i * 0.07, type: 'triangle', wet: 0.6 }));
        this.hiss(800, 1.6, 0.2, 0.25, { a: 0.1, f1: 1700 });
        break;
      case 'tickle':
        this.hiss(700 + e.n * 240, 1.4, 0.14, 0.4, { a: 0.03, f1: 1500 + e.n * 500 });
        this.voice(80 + e.n * 16, 104 + e.n * 26, 0.24, 0.3, { a: 0.03, f: 700, g: 1200 });
        break;
      case 'inhale':
        this.push(0.1, 1.2);
        this.hiss(400, 0.8, 0.85, 0.8, { a: 0.7, f1: 3800 });
        this.voice(120, 210, 0.8, 0.34, { a: 0.2, f: 600, g: 1900 });
        break;
      case 'choo':
        this.push(0.03, 1.3);
        this.hiss(2600, 0.4, 0.75, 1.2, { f1: 300, wet: 0.6 });
        this.hiss(120, 0.5, 1.0, 1.2, { wet: 0.5 });
        this.tone(150, 26, 1.1, 1, { drop: 0.25 });
        this.voice(230, 60, 0.6, 0.6, { a: 0.01, f: 2000, g: 300 });
        this.tone(500, 1500, 1.1, 0.06, { a: 0.3, wet: 0.7 });
        break;
      case 'hot':
        this.hotN = this.hotT + 2 > t ? this.hotN + 1 : 0;
        this.hotT = t;
        this.bar(note(10 + Math.min(12, this.hotN)), 0.26);
        this.hiss(5000, 1, 0.04, 0.2);
        break;
      case 'lift':
        this.tone(260, 420, 0.09, 0.16, { type: 'triangle' });
        break;
      case 'over':
        this.bar(note(e.n ? 11 : 7), e.n ? 0.13 : 0.06);
        break;
      case 'swap':
        this.tune([8, 11], 0.18, 0.06);
        this.hiss(1800, 1, 0.08, 0.2, { f1: 600 });
        break;
      case 'landed':
        if (!this.gate('l', 0.03)) break;
        this.tone(150, 50, 0.14, 0.4, { drop: 0.06 });
        this.hiss(500, 0.8, 0.08, 0.25);
        this.bar(note(3 + (e.n % 12)), 0.1);
        break;
      case 'itch':
        this.voice(70, 60, 0.7, 0.34, { f: 300 });
        [0, 1].forEach((i) => this.tone(620, 540, 0.12, 0.12, { type: 'triangle', t: t + i * 0.16 }));
        break;
      case 'scratch':
        this.hiss(1500 + e.n * 160, 2.4, 0.09, 0.5, { f1: 900 });
        this.bar(note(4 + e.n), 0.14);
        break;
      case 'bliss':
        this.voice(92, 58, 1.7, 0.5, { f: 500, g: 240 });
        break;
      case 'thump':
        this.thud(0.8, 58);
        this.tune([6 - e.left + 5, 6 - e.left + 8], 0.14, 0);
        break;
      case 'throw':
        this.voice(e.big ? 60 : 90, e.big ? 110 : 170, 0.4, 0.4, { a: 0.05, f: 900, g: 1600 });
        this.hiss(300, 0.7, e.big ? 3.4 : 2.4, 0.3, { a: e.big ? 2.8 : 1.9, f1: 1500 });
        this.tone(900, 280, e.big ? 3.4 : 2.4, 0.07, { a: 0.4, wet: 0.5 });
        break;
      case 'early':
        this.tone(330, 180, 0.16, 0.3, { type: 'triangle' });
        break;
      case 'header':
        // a coconut, a gong, and off it goes
        this.push(0.1, 0.5);
        this.tone(e.big ? 420 : 620, e.big ? 150 : 260, 0.13, 1, { drop: 0.05 });
        this.hiss(1500, 1.2, 0.05, 0.9);
        this.thud(e.big ? 1 : 0.6, 66);
        this.ding(e.big ? 0.3 : 0.16, t + 0.02);
        this.tone(300, 1500, 0.7, 0.12, { t: t + 0.05, type: 'triangle', wet: 0.5 });
        this.tune([7, 9, 11, 14], 0.16, 0.05, 0.3);
        break;
      case 'grump':
        this.push(0.1, 0.8);
        this.voice(74, 46, 1.2, 0.5, { a: 0.05, f: 500, g: 220 });
        break;
      case 'look':
        this.push(0.15, 3.4);
        this.voice(150, 190, 0.8, 0.12, { t: t + 0.3, f: 700, g: 1100 });
        (e.on as number[]).slice(0, 18).forEach((_, i) => this.bar(note(5 + (i % 13)), 0.1, { t: t + 0.95 + i * 0.09, wet: 0.9 }));
        this.tune([10, 12, 14, 17], 0.16, 0.08, 1.25 + e.on.length * 0.09);
        break;
      case 'friend':
        this.thud(0.7, 50);
        this.voice(70, 100, 0.9, 0.4, { t: t + 0.4, f: 420, g: 800 });
        break;
      case 'tied':
        this.ding(0.2);
        this.tune([5, 7, 9, 10, 12, 14], 0.18, 0.07);
        break;
      case 'gran':
        this.gran(e.s, t);
        break;
      case 'slam':
      case 'crash':
        this.push(0.05, 0.6);
        this.thud(1, 60);
        this.hiss(1200, 0.5, 0.25, 0.7);
        break;
      case 'mend':
        this.bar(note(6), 0.14);
        this.hiss(1600, 1, 0.05, 0.3);
        break;
      case 'grab':
        if (e.d.kind === 'dream') {
          // a sweep climbs like a harp; the sweet one is a chord
          this.bar(note(7 + Math.min(12, e.sweep)), 0.12, { wet: 0.9 });
          if (e.sweet) this.tune([12, 14, 17], 0.12, 0.05, 0.06);
          break;
        }
        this.tone(note(12) * 0.6, note(12) * 1.6, 0.09, 0.22, { type: 'triangle' });
        this.tune([12, 14], 0.2, 0.06, 0.05);
        break;
      case 'drop':
        if (e.d.kind === 'fish') this.hiss(1100, 0.8, 0.22, 0.24, { f1: 2400 });
        break;
      case 'surging':
        this.hiss(500, 0.4, 1.4, 0.5, { a: 0.9, f1: 1200, wet: 0.4 });
        break;
      case 'surge':
        this.hiss(1400, 0.4, 1.2, 0.6, { a: 0.02, f1: 400, wet: 0.5 });
        this.thud(0.35, 60);
        break;
      case 'meet':
        this.push(0.2, 1);
        this.voice(52, 70, 1.2, 0.5, { f: 320, g: 560 });
        break;
      case 'join':
        this.ding(0.14, t + 0.35);
        for (let i = 0; i < 22; i++) this.bar(note(3 + (i % 11)), 0.09, { t: t + 1.1 + i * 0.1 });
        this.voice(66, 96, 0.9, 0.35, { t: t + 0.2, f: 420, g: 800 });
        break;
      case 'shrug':
        this.voice(80, 50, 1.1, 0.45, { f: 380, g: 200 });
        break;
      case 'night':
        this.push(0.3, 2);
        [9, 7, 4, 2].forEach((n, i) => this.tone(note(n), note(n), 1.2, 0.09, { t: t + i * 0.2, type: 'triangle', wet: 0.9 }));
        break;
      case 'dawn':
        this.voice(60, 82, 0.8, 0.3);
        this.tune([2, 4, 7, 9], 0.16, 0.09);
        break;
      case 'up':
        this.tune([5, 9, 12, 14], 0.2, 0.06);
        this.hiss(4000, 0.7, 0.3, 0.1);
        break;
      case 'afford':
        [9, 12].forEach((n, i) => this.tone(note(n), note(n), 0.22, 0.08, { t: t + i * 0.08, type: 'triangle', wet: 0.5 }));
        break;
      case 'coin': {
        if (!this.gate('c', 0.028)) break;
        this.coinN = this.coinT + 0.35 > t ? this.coinN + 1 : 0;
        this.coinT = t;
        const f = note(15 + (this.coinN % 10));
        this.tone(f, f * 1.01, 0.06, 0.045, { wet: 0.3 });
        this.hiss(6500, 3, 0.02, 0.06);
        break;
      }
      case 'lit':
        // a whole street is lit: it hums, very softly
        if (this.gate('hum', 0.6)) for (const n of [2, 6, 9]) this.tone(note(n), note(n), 1.1, 0.035, { a: 0.25, type: 'triangle', wet: 0.5 });
        break;
      case 'plop':
        if (this.gate('pl', 0.04)) this.tone(420, 760, 0.07, 0.12);
        break;
    }
  }
  beat(size: number, walking: boolean, night: boolean) {
    if (!this.ac || this.ac.state !== 'running') return;
    if (this.next < this.now - 0.3) this.next = this.now;
    const L = 1.5 / 8,
      to = this.music;
    while (this.next < this.now + 0.12) {
      const t = this.next,
        s = this.n % 16,
        br = (this.n >> 4) % 4,
        v = night ? 0.45 : 1,
        b = [0, null, null, 4, null, null, 7, null][s % 8],
        low = [0, 9, 5, 7][br],
        up = Math.pow(2, [0, -3, 5, -5][br] / 12);
      if (b !== null && !night) {
        const f = (98 * Math.pow(2, (low + (b === 4 ? 0 : b)) / 12)) / (br ? 2 : 1);
        this.tone(f, f, 0.2, 0.34 * v, { t, to, type: 'triangle' });
      }
      if (s % 2 === 1 && size > 3 && !night) this.hiss(7200, 2, 0.03, 0.07, { t, to });
      if (size > 1 && [0, 3, 6, 10, 12].includes(s)) for (const c of [0, 2, 4]) this.tone(note(5 + c) * up, note(5 + c) * up, 0.16, 0.06 * v, { t, to, type: 'triangle' });
      if (size > 6 && s % 2 === 0) {
        const f = note([9, 7, 5, 7, 9, 11, 9, 7][(this.n >> 1) % 8] + (br === 2 ? 1 : 0));
        this.tone(f, f, 0.14, 0.09 * v, { t, to, wet: 0.3 });
      }
      if (size > 10 && walking && s % 8 === 4) this.hiss(1900, 0.8, 0.09, 0.2, { t, to });
      this.n++;
      this.next += L;
    }
  }
}
