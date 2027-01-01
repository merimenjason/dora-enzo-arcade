// Definitely Not Sheep: sound, all of it made in code. A few single voices are computed once; the choirs are mixed out of them.
// Few sheep are high and thin, many are low and wide, the biggest say it like a mountain. In play only finished buffers sound.
import type { Ev, Game } from './sheep-game.js';
import { APART, FLIES, HOME, HUSH, SITS } from './sheep-high.js';
import { VOICES, gapOf, hero, share, type VoiceName } from './sheep-voices.js';
const { sin, cos, exp, max, min, PI, sqrt, floor, round, abs, tanh, pow } = Math;
const RATE = 24000;

let seed = 7;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
/** a throat: a buzz through three resonances. f = pitch over time, F = the three vowels' heights at the start and at the end */
export function voice(
  secs: number,
  f: (u: number) => number,
  from: number[],
  to: number[],
  o: { trem: number; deep: number; breath: number; attack?: number; hum?: number },
): Float32Array {
  const n = floor(secs * RATE),
    out = new Float32Array(n),
    s = [0, 0, 0, 0, 0, 0],
    a = o.attack ?? 0.03,
    wob = rnd() * 6;
  let ph = rnd(),
    last = 0,
    hi = 0;
  for (let i = 0; i < n; i++) {
    const t = i / RATE,
      u = i / n,
      // the bleat: pitch and loudness shake together
      w = sin(2 * PI * o.trem * t + wob),
      hz = f(u) * (1 + 0.035 * w * min(1, t * 9)) * (1 + 0.006 * (rnd() - 0.5));
    ph += hz / RATE;
    if (ph >= 1) ph -= 1;
    // the lips open slowly and slap shut: that slap is what makes it bleat and not hum
    const p = ph < 0.6 ? (ph / 0.6) ** 2 * (3 - (2 * ph) / 0.6) : ph < 0.68 ? 1 - (ph - 0.6) / 0.08 : 0,
      d = p - last,
      src = d * 3.2 + (rnd() - 0.5) * o.breath * (0.3 + p);
    last = p;
    // "m" at the start: the mouth is shut
    const open = o.hum ? min(1, max(0, (t - o.hum) / 0.05)) : 1;
    let y = p * 0.12 * (1 - open * 0.6);
    for (let k = 0; k < 3; k++) {
      const F = min(RATE * 0.42, from[k] + (to[k] - from[k]) * min(1, u * 1.6)),
        q = 2 * sin((PI * F) / RATE),
        b = [0.16, 0.13, 0.12][k];
      s[k * 2] += q * s[k * 2 + 1];
      const h = src - s[k * 2] - b * s[k * 2 + 1];
      s[k * 2 + 1] += q * h;
      y += s[k * 2 + 1] * [0.55, 0.42, 0.24][k] * (k ? open : 0.25 + 0.75 * open);
    }
    hi += (y - hi) * 0.8;
    const env = min(1, t / a) * min(1, ((1 - u) * secs) / 0.13) * (1 - 0.25 * u);
    out[i] = tanh(hi * 1.3) * env * (1 - o.deep * (0.5 + 0.5 * w) * min(1, t * 10));
  }
  // no standing pressure
  let dc = 0;
  for (let i = 0; i < n; i++) {
    dc += (out[i] - dc) * 0.012;
    out[i] -= dc;
  }
  return level(out, 0.85);
}
function level(a: Float32Array, to: number) {
  let m = 1e-6;
  for (const v of a) m = max(m, abs(v));
  for (let i = 0; i < a.length; i++) a[i] *= to / m;
  return a;
}
/** many throats: each a little late, a little off, some left and some right */
export function choir(v: Float32Array[], n: number, lo: number, hi: number, late: number, secs: number): Float32Array[] {
  const L = floor(secs * RATE),
    out = [new Float32Array(L), new Float32Array(L)];
  for (let k = 0; k < n; k++) {
    const s = v[k % v.length],
      r = lo * (hi / lo) ** rnd(),
      at = floor(rnd() ** 1.6 * late * RATE),
      pan = rnd(),
      g = 0.6 + 0.4 * rnd(),
      gl = cos((pan * PI) / 2) * g,
      gr = sin((pan * PI) / 2) * g;
    for (let i = 0; i < L - at; i++) {
      const p = i * r,
        j = floor(p);
      if (j + 1 >= s.length) break;
      const x = s[j] + (s[j + 1] - s[j]) * (p - j);
      out[0][at + i] += x * gl;
      out[1][at + i] += x * gr;
    }
  }
  let m = 1e-6;
  for (const c of out) for (const x of c) m = max(m, abs(x));
  for (const c of out) for (let i = 0; i < L; i++) c[i] = tanh((c[i] / m) * 1.7) * 0.8 * min(1, (L - i) / (0.12 * RATE));
  return out;
}
const make = (secs: number, f: (t: number, i: number) => number) => {
  const a = new Float32Array(floor(secs * RATE));
  for (let i = 0; i < a.length; i++) a[i] = f(i / RATE, i);
  return level(a, 0.85);
};
/** noise through a falling low pass */
const gust = (secs: number, c0: number, c1: number, env: (u: number) => number) => {
  let y = 0,
    z = 0;
  return make(secs, (t) => {
    const u = t / secs,
      k = 1 - exp((-2 * PI * c0 * (c1 / c0) ** u) / RATE);
    y += (rnd() * 2 - 1 - y) * k;
    z += (y - z) * k;
    return z * env(u);
  });
};
type Bank = Record<string, Float32Array[]>;
/** everything that has to be computed, one piece after the other */
export function* bank(): Generator<void, Bank> {
  seed = 7;
  const b: Bank = {},
    V: Float32Array[] = [];
  for (let i = 0; i < 8; i++) {
    const f0 = 250 * 1.075 ** i,
      up = 0.03 + 0.08 * rnd(),
      m = 0.94 + 0.12 * rnd();
    V.push(
      voice(
        0.5 + 0.22 * rnd(),
        (u) => f0 * (0.9 + up * sin(min(1, u * 5) * PI * 0.5) + 0.06 * sin(u * PI) - 0.13 * u * u),
        [420 * m, 1500 * m, 2700 * m],
        [760 * m, 1750 * m, 2900 * m],
        { trem: 7.5 + 2.5 * rnd(), deep: 0.55, breath: 0.1, attack: 0.02, hum: 0.05 },
      ),
    );
    b['v' + i] = [V[i]];
    yield;
  }
  b.few = choir(V, 7, 1.05, 1.5, 0.1, 0.8);
  yield;
  b.mid = choir(V, 26, 0.72, 1.3, 0.14, 1.05);
  yield;
  b.many = choir(V, 60, 0.42, 1.05, 0.2, 1.5);
  yield;
  // the deep one: the same bleat from a throat as big as a barn
  const roar = [0, 1].map((k) =>
    voice(1.7, (u) => (62 + k * 5) * (0.85 + 0.3 * sin(min(1, u * 3.4) * PI * 0.5) - 0.32 * u * u), [240, 620, 1500], [430, 860, 1900], {
      trem: 6.4 + k * 0.7,
      deep: 0.5,
      breath: 0.22,
      attack: 0.05,
      hum: 0.08,
    }),
  );
  yield;
  b.roar = choir(roar, 5, 0.78, 1.18, 0.05, 1.9);
  yield;
  b.pop = [
    make(0.09, (t) => sin(2 * PI * (330 * t + 60 * (1 - exp(-t * 70)))) * exp(-t * 46) * min(1, t * 900) + (rnd() - 0.5) * 0.3 * exp(-t * 300)),
  ];
  b.thud = [
    make(0.55, (t) => sin(2 * PI * (44 * t + 1.9 * (1 - exp(-t * 26)))) * exp(-t * 8.5) + (rnd() - 0.5) * 0.7 * exp(-t * 45)),
  ];
  // the lake: ice that sings before it gives, water that comes up, and somebody very large who is glad
  b.creak = [make(0.7, (t) => sin(2 * PI * (900 * exp(-t * 5) * t + 190 * t)) * exp(-t * 6) * 0.7 + (rnd() - 0.5) * exp(-t * 60) * 0.9)];
  b.splash = [make(1.3, (t) => (rnd() * 2 - 1) * (exp(-t * 3.4) * min(1, t * 30)) * (0.55 + 0.45 * sin(t * 31 + 3 * sin(t * 17))) * 0.8 + sin(2 * PI * (70 * t + 2 * (1 - exp(-t * 20)))) * exp(-t * 7))];
  b.song = [make(2.1, (t) => (sin(2 * PI * (118 * t + 7 * sin(t * 2.6))) + 0.4 * sin(2 * PI * (236 * t + 14 * sin(t * 2.6))) + 0.18 * sin(2 * PI * (354 * t + 21 * sin(t * 2.6)))) * min(1, t * 5) * min(1, (2.1 - t) * 1.6) * (0.8 + 0.2 * sin(t * 34)) * 0.6)];
  yield;
  // a big soft body settles: a rubbery up and down
  b.boing = [make(0.5, (t) => sin(2 * PI * (118 * t + 3.2 * sin(t * 19) * exp(-t * 5))) * exp(-t * 7) * min(1, t * 90))];
  yield;
  b.whoosh = [gust(0.55, 420, 2600, (u) => sin(u * PI) ** 1.5)];
  b.fall = [gust(0.75, 2600, 260, (u) => (1 - u) ** 1.4 * min(1, u * 14))];
  b.beat = [gust(0.62, 900, 120, (u) => sin(min(1, u * 3.2) * PI * 0.5) * (1 - u) ** 1.8)];
  yield;
  b.crash = [
    make(1.5, (t) => (rnd() * 2 - 1) * exp(-t * 4.2) * (rnd() < 0.35 + 0.6 * exp(-t * 8) ? 1 : 0.12) + sin(2 * PI * (52 * t + 2.4 * (1 - exp(-t * 18)))) * exp(-t * 4) * 1.3),
  ];
  b.clang = [
    make(0.8, (t) => {
      let y = (rnd() - 0.5) * exp(-t * 60) * 1.5 + sin(2 * PI * 70 * t) * exp(-t * 14) * 1.5;
      [187, 263, 411, 702, 1130].forEach((f, i) => (y += sin(2 * PI * f * t) * exp(-t * (7 + i * 5)) * 0.5));
      return y;
    }),
  ];
  b.wood = [make(0.18, (t) => sin(2 * PI * 210 * t) * exp(-t * 34) + sin(2 * PI * 486 * t) * exp(-t * 60) * 0.6 + (rnd() - 0.5) * exp(-t * 130))];
  yield;
  b.bell = [
    make(3.2, (t) => {
      let y = 0;
      [
        [1, 1, 1.1],
        [2.01, 0.7, 1.7],
        [2.41, 0.5, 2.2],
        [3.02, 0.42, 3],
        [4.18, 0.3, 4.4],
        [5.43, 0.2, 7],
      ].forEach(([m, a, d]) => (y += sin(2 * PI * 392 * m * t) * a * exp(-t * d)));
      return y * min(1, t * 400);
    }),
  ];
  yield;
  // Enzo's alphorn: two notes that slide into each other, wood and breath
  b.horn = [
    make(1.1, (t) => {
      const f = 116.5 * (1 + 0.5 * min(1, max(0, (t - 0.16) / 0.07))),
        w = 2 * PI * f * t * 1,
        e = min(1, t / 0.05) * min(1, (1.1 - t) / 0.4);
      return (sin(w) + 0.62 * sin(2 * w + 0.4) + 0.5 * sin(3 * w) + 0.26 * sin(4 * w + 1) + 0.14 * sin(5 * w) + (rnd() - 0.5) * 0.07) * e;
    }),
  ];
  b.whistle = [make(0.42, (t) => sin(2 * PI * (1700 * t + 260 * (t < 0.2 ? t * 2 : 0.4 - (t - 0.2) * 1.2) * t * 2)) * min(1, t * 60) * min(1, (0.42 - t) * 12))];
  yield;
  b.ha = [
    voice(0.17, (u) => 175 * (1.12 - 0.3 * u), [650, 1150, 2400], [600, 1080, 2300], { trem: 3, deep: 0, breath: 0.6, attack: 0.03 }),
  ];
  b.yelp = [voice(0.3, (u) => 620 * (1 + 0.5 * sin(u * PI) - 0.35 * u), [700, 1600, 2800], [500, 1300, 2600], { trem: 14, deep: 0.1, breath: 0.12 })];
  b.growl = [voice(0.7, () => 66, [300, 900, 1900], [340, 1000, 2000], { trem: 23, deep: 0.55, breath: 0.2, attack: 0.09 })];
  b.woof = [voice(0.24, (u) => 640 * (1.25 - 0.55 * u), [520, 1200, 2700], [400, 900, 2500], { trem: 3, deep: 0, breath: 0.3, attack: 0.02 })];
  b.snap = [make(0.12, (t) => (rnd() - 0.5) * exp(-t * 70) + sin(2 * PI * 900 * t) * exp(-t * 90) * 0.5)];
  yield;
  // hooves: two seconds that go round. Many small feet; the big beast's steps are thuds of their own
  const hoof = make(0.07, (t) => sin(2 * PI * (120 * t + 0.7 * (1 - exp(-t * 90)))) * exp(-t * 62) + (rnd() - 0.5) * 0.35 * exp(-t * 160)),
    N = 2 * RATE;
  for (const [name, count] of [
    ['trot', 26],
    ['run', 190],
  ] as const) {
    const o = [new Float32Array(N), new Float32Array(N)];
    for (let k = 0; k < count; k++) {
      const at = floor(((k + 0.6 * rnd()) / count) * N),
        r = 0.7 + rnd() * 0.9,
        p = rnd(),
        g = 0.4 + 0.6 * rnd();
      for (let i = 0; i * r < hoof.length - 1; i++) {
        const y = hoof[floor(i * r)] * g;
        o[0][(at + i) % N] += y * (1 - p * 0.8);
        o[1][(at + i) % N] += y * (0.2 + p * 0.8);
      }
    }
    b[name] = o.map((x) => level(x, 0.7));
    yield;
  }
  return b;
}
export class SheepSound {
  private c: AudioContext | null = null;
  private out!: GainNode;
  private b: Record<string, AudioBuffer> = {};
  private on_ = true;
  private ready = false;
  private loops: { g: GainNode; r: AudioBufferSourceNode }[] = [];
  private step = 0;
  private n = 0;
  private dead = false;
  /** what sounded last, for the tests */ log: string[] = [];
  setOn(v: boolean) {
    this.on_ = v;
    if (this.c) this.out.gain.setTargetAtTime(v ? 0.8 : 0, this.c.currentTime, 0.02);
  }
  start() {
    this.open();
    if (this.c?.state === 'suspended') void this.c.resume();
    void this.fetch();
  }
  /** the recorded voices: asked for after the first key, one after the other, and nobody waits for them */
  private asked = false;
  private real: Partial<Record<VoiceName, AudioBuffer>> = {};
  private last: Partial<Record<VoiceName, number>> = {};
  private heroT = 0;
  private async fetch() {
    if (this.asked || !this.c) return;
    this.asked = true;
    for (const k of Object.keys(VOICES) as VoiceName[]) {
      if (!VOICES[k]) continue;
      try {
        const q = await fetch(`/sheep/voice/${k}.mp3`);
        if (!q.ok || !this.c || this.dead) continue;
        this.real[k] = await this.c.decodeAudioData(await q.arrayBuffer());
      } catch {
        // then what is made in code has to do
      }
    }
  }
  /** one of the recorded ones; how loud what is made in code is to be beside it: a third, or as ever if there is none */
  private say(k: VoiceName, gain = 1, rate = 1, at = 0, pan = 0, low = 0): number {
    const b = this.real[k],
      c = this.c;
    if (!b || !c || !this.ready || gain < 0.02 || c.currentTime < this.hush) return 1;
    const t = c.currentTime + at;
    if (t - (this.last[k] ?? -99) < gapOf(k) || (hero(k) && t < this.heroT)) return 1;
    this.last[k] = t;
    if (hero(k)) this.heroT = t + b.duration / rate;
    this.b[k] = b;
    this.play(k, VOICES[k] * gain, rate, at, pan, low);
    this.log.push(k);
    return 0.33;
  }
  /** until then nothing sounds at all: the quiet before and after one small voice */
  private hush = 0;
  /** only that one, with nothing before it, beside it or after it */
  alone(k: VoiceName, before: number, after: number, made = '') {
    const c = this.c;
    if (!c || !this.ready) return;
    const b = this.real[k] ?? this.b[made];
    this.hush = c.currentTime + before + (b?.duration ?? 1) + after;
    if (!b) return;
    const s = c.createBufferSource(),
      g = c.createGain();
    s.buffer = b;
    g.gain.value = VOICES[k];
    s.connect(g).connect(this.out);
    s.start(c.currentTime + before);
    this.log.push(k);
  }
  /** made while the meadow loads and asleep until the first key: the first key costs nothing */
  private open() {
    if (this.c) {
      return;
    }
    if (typeof AudioContext === 'undefined') return;
    const c = (this.c = new AudioContext()),
      k = c.createDynamicsCompressor();
    k.threshold.value = -16;
    k.ratio.value = 5;
    k.attack.value = 0.003;
    k.release.value = 0.16;
    this.out = c.createGain();
    this.out.gain.value = this.on_ ? 0.8 : 0;
    this.out.connect(k).connect(c.destination);
    this.turn(c);
  }
  /** the voices are worked out while the meadow loads, so that the first key costs nothing */
  async prepare() {
    if (typeof AudioBuffer === 'undefined') return;
    const it = bank();
    for (;;) {
      const r = it.next();
      if (this.dead) return;
      if (r.done) {
        for (const [k, a] of Object.entries(r.value)) {
          const b = new AudioBuffer({ numberOfChannels: a.length, length: a[0].length, sampleRate: RATE });
          a.forEach((x, i) => b.getChannelData(i).set(x));
          this.b[k] = b;
        }
        break;
      }
      await new Promise((f) => setTimeout(f, 4));
    }
    this.open();
    if (this.c) this.turn(this.c);
  }
  private turn(c: AudioContext) {
    if (this.ready || !this.b.run) return;
    for (const k of ['trot', 'run']) {
      const s = c.createBufferSource(),
        g = c.createGain();
      s.buffer = this.b[k];
      s.loop = true;
      g.gain.value = 0;
      s.connect(g).connect(this.out);
      s.start();
      this.loops.push({ g, r: s });
    }
    this.ready = true;
  }
  stop() {
    this.dead = true;
    void this.c?.close();
    this.c = null;
  }
  private play(k: string, gain: number, rate = 1, at = 0, pan = 0, low = 0) {
    const c = this.c;
    if (!c || !this.ready || this.n > 70 || gain < 0.004 || c.currentTime < this.hush) return;
    const s = c.createBufferSource(),
      g = c.createGain(),
      t = c.currentTime + at;
    s.buffer = this.b[k];
    s.playbackRate.value = rate;
    g.gain.value = gain;
    let e: AudioNode = s;
    if (low) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = low;
      e = e.connect(f);
    }
    e = e.connect(g);
    if (pan) {
      const p = c.createStereoPanner();
      p.pan.value = max(-1, min(1, pan));
      e = e.connect(p);
    }
    e.connect(this.out);
    this.n++;
    s.onended = () => {
      this.n--;
      g.disconnect();
    };
    s.start(t);
  }
  private one(gain: number, rate = 1, at = 0, pan = 0) {
    const k = `baa-${1 + floor(Math.random() * 8)}` as VoiceName,
      m = this.say(k, gain * 1.3, 0.9 + 0.22 * Math.random(), at, pan);
    this.play('v' + floor(Math.random() * 8), gain * m, rate * (0.94 + 0.12 * Math.random()), at, pan);
  }
  /** all of them say it together: the more, the lower */
  private all(n: number, gain: number, rate = 1, at = 0) {
    // 0 at 24, 1 at 1,200
    let m = 1;
    if (gain > 0.3) for (const [k, v] of share(n)) m = min(m, this.say(k, v * min(1.1, gain * 1.1), min(1.25, 0.8 + rate * 0.2), at));
    const u = max(0, min(1, Math.log(n / 24) / Math.log(50))),
      hump = (m: number, w: number) => max(0, 1 - abs(u - m) / w);
    this.play('few', m * gain * hump(0, 0.5), rate * (1.12 - 0.3 * u), at);
    this.play('mid', m * gain * hump(0.45, 0.45), rate * (1.12 - 0.35 * u), at);
    this.play('many', m * gain * min(1, hump(1, 0.62) * 1.3), rate * (1.15 - 0.3 * u), at);
    this.play('roar', gain * max(0, u - 0.3) * 1.5, rate * (1.55 - 0.65 * u), at);
  }
  on(e: Ev, g: Game) {
    if (!this.c || !this.ready) return;
    this.log.push(e.type);
    if (this.log.length > 60) this.log.shift();
    const r = Math.random,
      s = 'n' in e ? min(2.4, sqrt(e.n / 220)) : 1,
      pan = 'x' in e ? (e.x - g.p.x) / 45 : 0,
      far = 'x' in e ? 1 / (1 + ((e.x - g.p.x) ** 2 + (e.z - g.p.z) ** 2) / 900) : 1;
    switch (e.type) {
      case 'form':
      case 'swap': {
        // up, up, up: one plop for each layer, higher and higher, the last just before it stands
        const T = g.b.T * 0.97,
          m = 9 + round(min(9, s * 4)),
          deep = 1.15 - 0.22 * s;
        for (let i = 0; i < m; i++) {
          const u = i / (m - 1);
          this.play('pop', 0.12 + 0.16 * u, deep * pow(2, u * 1.6) * (0.98 + 0.04 * r()), T * (0.06 + 0.88 * u ** 0.85), (r() - 0.5) * 0.7);
        }
        this.play('whoosh', 0.22 + 0.1 * s, 0.6 / T, 0);
        for (let i = 0; i < 2 + s; i++) this.one(0.13, 1.25 + 0.4 * r(), T * r() * 0.6, r() - 0.5);
        break;
      }
      case 'stand':
        this.play('thud', 0.55 + 0.22 * s, 1.35 - 0.28 * s);
        this.play('boing', 0.3 + 0.06 * s, 1.5 - 0.35 * s, 0.02);
        this.all(e.n, 0.34 + 0.06 * s, 1.12, 0.05);
        break;
      case 'pour': {
        this.play('fall', 0.26 + 0.12 * s, 1.25 - 0.22 * s);
        const m = 6 + round(5 * s);
        for (let i = 0; i < m; i++) this.play('pop', 0.16 * r() + 0.05, (1.9 - (i / m) * 1.1) * (1.1 - 0.15 * s), 0.05 + (i / m) * (0.3 + 0.2 * s) + 0.03 * r(), (r() - 0.5) * 1.4);
        for (let i = 0; i < 2 + 2 * s; i++) this.one(0.14, 1.15 + 0.5 * r(), 0.06 + 0.4 * r(), (r() - 0.5) * 1.4);
        break;
      }
      case 'baa':
        // Enzo blows, and all of them say it with him
        if (e.big) this.say('enzo-breath');
        this.play('horn', 0.34 + 0.1 * s, 1.12 - 0.14 * s);
        this.all(e.n, 1, 1);
        if (e.big) this.play('thud', 0.7, 0.55, 0.03);
        break;
      case 'echo': {
        // the mountains say it back, twice; then a cow far off, or birds that had been asleep
        this.all(g.count, 0.2, 0.94, 0.95);
        this.all(g.count, 0.09, 0.88, 1.9);
        if (this.cow++ % 2) for (let i = 0; i < 6; i++) this.play('peep', 0.12, 1.7 + 0.8 * r(), 1.1 + i * 0.13, (r() - 0.5) * 1.4);
        else this.play('horn', 0.12, 0.5, 2.7, 0.6, 700);
        break;
      }
      case 'huh':
        if (e.what === 'lever') {
          this.play('clack', 0.5 * far, 0.7, 0, pan);
          this.play('yelp', 0.24, 0.8, 1.5, pan);
        } else if (e.what === 'shiver') for (let i = 0; i < 5; i++) this.play('clack', 0.14 * far, 1.8 + 0.3 * r(), i * 0.07, pan);
        else if (e.what === 'deep') {
          this.say('fish-hum', 1, 0.95, 0.5, 0.2);
          this.play('horn', 0.7, 0.34, 0.5, 0.2, 500);
          this.play('horn', 0.5, 0.42, 1.2, 0.2, 500);
        } else if (e.what === 'room') this.play('horn', 0.2, 0.6, 0.1, 0, 500);
        else if (e.what === 'beside') this.play('pop', 0.3, 0.5, 0.2, pan);
        else this.play('snap', 0.25, 1.4, 0, pan);
        break;
      case 'thousand':
        this.all(e.n, 0.6, 1.12);
        this.all(e.n, 0.4, 1.3, 0.35);
        for (let i = 0; i < 8; i++) this.play('pop', 0.22, 0.8 * pow(2, i * 0.17), 0.2 + i * 0.07);
        break;
      case 'skid':
        this.play('whoosh', 0.4, 0.9);
        this.play('fall', 0.24, 1.3, 0.05);
        if (e.i) this.one(0.4, 0.7, 0.42);
        break;
      case 'crush':
        this.play('wood', 0.7, 0.8);
        this.play('wood', 0.6, 1.1, 0.07);
        this.play('crash', 0.4, 1.4);
        break;
      case 'charge':
        this.play('beat', 0.5 + 0.1 * s, 1.3 - 0.2 * s);
        if (r() < 0.4) this.say('dora-go');
        this.all(e.n, 0.62, 0.82, 0.04);
        this.play('thud', 0.6, 0.9, 0.1);
        break;
      case 'strike':
        this.play('whoosh', 0.6, 2.1 - 0.3 * s);
        this.play('growl', 0.3, 2.6, 0, 0, 5000);
        this.play('snap', 0.5, 1.1, 0.16);
        break;
      case 'flap':
        this.play('beat', 0.9, 1.05 - 0.14 * s);
        if (r() < 0.5) this.say(this.flown ? 'enzo-whee' : 'dora-whoa', 0.9, 1, 0.25);
        this.flown = true;
        this.play('thud', 0.45, 0.8);
        this.all(e.n, 0.4, 1.3, 0.05);
        break;
      case 'chute':
        this.play('fall', 0.4, 0.7);
        this.say('dora-whoa', 0.9, 1, 0.1);
        for (let i = 0; i < 9; i++) this.play('pop', 0.2, 0.7 + 0.5 * r(), 0.32 + 0.06 * i, (r() - 0.5) * 1.6);
        this.all(e.n, 0.4, 1.5, 0.05);
        break;
      case 'peep':
        this.one(0.4, 1.7);
        break;
      case 'whistle':
        this.play('whistle', 0.12, 1);
        break;
      case 'munch':
        this.play('snap', 0.12 * far, 1.5 + 0.7 * r(), 0, pan);
        this.play('pop', 0.12 * far, 1.6 + 0.3 * r(), 0.03, pan);
        break;
      case 'wake':
        this.play('ha', 0.3 * far * this.say(r() < 0.5 ? 'wolf-huh' : 'wolf-huh-2', far, 1, 0, pan), 1.7, 0, pan);
        break;
      case 'faint':
        this.play('yelp', 0.34 * far * this.say('wolf-yelp', far, 1, 0, pan), 1.4, 0, pan);
        this.play('thud', 0.5 * far, 1.1, 0.3, pan);
        break;
      case 'grab':
        this.one(0.35 * far, 1.8, 0.06, pan);
        break;
      case 'gate':
        [1, 1.5, 2].forEach((k, i) => this.play('bell', 0.35, k, i * 0.12));
        break;
      case 'touch':
        this.play('thud', 0.6 + 0.12 * s, 1.1 - 0.15 * s);
        this.play('boing', 0.22, 1.2 - 0.2 * s, 0.02);
        break;
      case 'latch':
        this.play('wood', 0.5, 1.5);
        this.play('wood', 0.35, 1.9, 0.11);
        break;
      case 'toy': {
        const k = g.toys[e.i].kind;
        if (k === 'pan') {
          this.play('clang', 0.45, 1.9);
          this.play('clang', 0.25, 2.3, 0.32);
          this.play('clang', 0.14, 2.6, 0.55);
        } else if (k === 'fire') this.play('snap', 0.5, 0.6);
        else {
          this.play('boing', 0.25, 0.9);
          this.play('pop', 0.3, 0.6, 0.06);
        }
        break;
      }
      case 'hook':
        this.play('snap', 0.6, 1.3);
        this.play('boing', 0.3, 0.7, 0.05);
        break;
      case 'pluck':
        this.play('pop', 0.4, 0.8 * pow(2, e.i / 12));
        this.one(0.3, 1 + 0.06 * e.i, 0.03, (r() - 0.5) * 0.8);
        break;
      case 'unbolt':
        this.play('clang', 0.5, 1.5);
        this.play('wood', 0.7, 0.8, 0.12);
        this.play('wood', 0.5, 1.2, 0.24);
        break;
      case 'wool':
        for (let i = 0; i < 3; i++) this.play('pop', 0.16, 1.2 * pow(2, i * 0.33), 0.05 + i * 0.07);
        this.play('bell', 0.12, 2, 1.45);
        break;
      case 'penned':
        this.play('wood', 0.5 * far, 0.9, 0, pan);
        this.play('wood', 0.4 * far, 0.7, 0.14, pan);
        this.one(0.3 * far, 1.4, 0.2, pan);
        break;
      case 'doze':
        this.play('peep', 0.4, 0.6);
        break;
      case 'camp':
        this.play('crash', 1, 0.7);
        this.play('horn', 0.6, 0.7);
        this.play('thud', 1, 0.5);
        this.play('crash', 0.7, 0.95, 0.3);
        break;
      case 'heave':
        this.play('horn', 0.4, 0.8);
        this.play('wood', 0.7, 0.42, 0.16);
        this.play('thud', 0.6, 0.5, 0.16);
        break;
      case 'spill':
        this.one(0.5, 0.6, 0.6);
        this.play('thud', 0.5, 0.7, 0.45);
        break;
      case 'brolly':
        this.play('peep', 0.7, 1.5);
        break;
      case 'clang':
        this.play('clang', 0.8, 1.05 - 0.1 * s);
        if (r() < 0.35) this.say('enzo-oh', 0.9, 1, 0.5);
        this.one(0.3, 1.5, 0.1);
        break;
      case 'break':
        this.play('crash', 1, 0.85);
        this.play('thud', 1, 0.6);
        this.play('wood', 0.6, 0.7, 0.12);
        this.play('wood', 0.5, 0.9, 0.24);
        if (r() < 0.5) this.say('enzo-huh', 0.9, 1, 0.9);
        break;
      case 'bump':
        this.play('wood', min(0.6, 0.12 + e.v * 0.013) * far, 0.75 + 0.5 * r(), 0, pan);
        break;
      case 'join':
        if (r() < 6 / max(6, g.ev.length)) this.one(0.16 * far, 1.2 + 0.3 * r(), 0, pan);
        break;
      case 'leap':
        if (r() < 0.2) this.play('boing', 0.13 * far, 1.6 + 0.5 * r(), 0, pan);
        break;
      case 'grow':
        for (let i = 0; i < 6; i++) this.play('pop', 0.2, 0.8 * pow(2, i * 0.2), i * 0.05);
        this.all(e.n, 0.4, 1.2, 0.2);
        break;
      case 'gale':
        this.play('whoosh', 1, 0.32);
        this.say('enzo-oh', 1, 1, 0.3);
        this.play('fall', 0.5, 1.2, 0.1);
        this.all(g.count, 0.5, 1.7, 0.12);
        break;
      case 'plunge':
        // one long whistle down
        this.play('fall', 0.8, 1.1);
        this.say('dora-whoa');
        this.one(0.5, 0.6, 0.1);
        break;
      case 'slam':
        this.play('thud', 1, 0.42);
        this.play('crash', 0.6, 0.7);
        this.all(g.count, 0.5, 0.85, 0.25);
        break;
      case 'gust':
        this.play('whoosh', 0.8, 0.45);
        this.play('fall', 0.4, 1.4, 0.1);
        this.all(g.count, 0.4, 1.6, 0.15);
        break;
      case 'leave':
        this.all(g.count, 0.7, 1.05);
        [1, 1.25, 1.5].forEach((k, i) => this.play('bell', 0.25, k, 0.2 + i * 0.5));
        break;
      case 'tower':
        this.play('growl', 0.7, 0.5, 0, 0, 900);
        for (let i = 0; i < 5; i++) this.play('ha', 0.2, 0.8, 0.5 + i * 0.16);
        break;
      case 'enlist':
        for (let i = 0; i < 6; i++) this.one(0.2, 1.1 + 0.4 * r(), 0.08 * i, pan);
        this.play('horn', 0.24, 1.5, 0.3);
        break;
      case 'wave':
        // their drum, far off, and they are very pleased with themselves
        for (let i = 0; i < 5; i++) this.play('thud', 0.6, 0.62, i * 0.34);
        for (let i = 0; i < 3; i++) this.play('ha', 0.22, 0.8 + 0.3 * r(), 0.5 + 0.22 * i, r() - 0.5);
        // (their own sheep says it as well as it can)
        if (g.siege?.E.some((o) => o.wave === e.i && o.kind === 3)) this.say('wolf-baa', 1, 0.92, 2.2, 0.4);
        break;
      case 'thump':
        this.play('thud', 0.5 * far, 0.8, 0, pan);
        this.play('wood', 0.4 * far, 0.7, 0.03, pan);
        break;
      case 'lob':
        this.play('whoosh', 0.4 * far, 0.8, 0, pan);
        this.play('wood', 0.4 * far, 1.2, 0, pan);
        break;
      case 'splat':
        this.play('pop', 0.6 * far, 0.5, 0, pan);
        this.play('thud', 0.6 * far, 1.1, 0, pan);
        break;
      case 'wreck':
        this.play('crash', e.i === 3 ? 1 : 0.7, e.i === 3 ? 0.75 : 1);
        this.play('thud', 0.8, 0.7);
        for (let i = 0; i < 3; i++) this.play('wood', 0.5, 0.6 + 0.3 * r(), 0.1 + 0.12 * i, pan);
        for (let i = 0; i < 4; i++) this.play('yelp', 0.24, 0.8 + 0.6 * r(), 0.07 * i, pan);
        break;
      case 'thanks':
        for (let i = 0; i < 8; i++) this.one(0.18, 1.2 + 0.4 * r(), 0.09 * i, pan);
        for (let i = 0; i < 3; i++) this.play('bell', 0.12, 1.5 + 0.25 * i, i * 0.14, pan);
        break;
      case 'merge':
        this.play('horn', 0.3, 1.3);
        break;
      case 'crackle':
        this.play('creak', 0.25 + 0.4 * e.v, 1.3 - 0.45 * e.v, 0, pan);
        if (e.v > 0.5) this.play('snap', 0.4, 0.6, 0.05, pan);
        break;
      case 'knock':
        for (let i = 0; i < 3; i++) this.play('thud', 0.55, 1.5, i * 0.2);
        this.play('song', 0.16, 0.8, 0.75);
        break;
      case 'plop':
        this.play('crash', e.n ? 0.55 : 0.3, 1.5);
        this.play('splash', e.n ? 0.9 : 0.5, e.n ? 0.9 : 1.2, 0.04);
        this.play('song', 0.2, 1.2, 0.5);
        break;
      case 'cube':
        this.play('clang', 0.12, 1.9 + 0.4 * r(), 0.08 * r(), pan);
        this.play('yelp', 0.2, 1 + 0.4 * r(), 0.1 * r(), pan);
        break;
      case 'net':
        for (let i = 0; i < 4; i++) this.play('snap', 0.5, 0.7 + 0.2 * i, 0.06 * i, pan);
        this.play('wood', 0.5, 0.8, 0.1, pan);
        if (!e.left) this.play('song', 0.4, 1.35, 0.7);
        break;
      case 'eyes':
        this.play('splash', 0.3, 1.5, 0, 0.4);
        this.play('song', 0.22, 1, 0.3, 0.4);
        this.say('fish-hum', 0.6, 1, 0.3, 0.4);
        break;
      case 'rise':
        this.play('splash', 0.9, 0.75, 0, 0.4);
        {
          const m = this.say('fish-coo', 1, 1, 0.4, 0.3);
          this.play('song', 0.5 * m, 0.9, 0.25, 0.3);
          this.play('song', 0.4 * m, 1.35, 1.5, 0.3);
        }
        break;
      case 'bridge':
        this.play('splash', 0.7, 0.9);
        this.play('thud', 0.8, 0.7, 0.05);
        for (let i = 0; i < 3; i++) this.play('bell', 0.12, 1.2 + 0.3 * i, 0.3 + i * 0.13);
        break;
      case 'topple':
        this.play('wood', 0.6, 0.6);
        this.play('crash', 0.35, 1.2, 0.1);
        for (let i = 0; i < 7; i++) this.play('yelp', 0.24, 0.8 + 0.6 * r(), 0.06 * i, (r() - 0.5) * 1.4);
        break;
      case 'lose':
        this.one(0.3 * far, 1.6, 0, pan);
        break;
      case 'land':
        if (r() < 0.35) this.play('pop', 0.1 * far, 0.6 + 0.3 * r(), 0, pan);
        break;
      case 'fall':
        this.play('whoosh', 0.4, 0.8);
        break;
      case 'shy':
        if (e.why === 'x') {
          this.one(0.3, 1.5);
          break;
        }
        this.one(0.3, 0.85);
        this.one(0.2, 1.3, 0.12, 0.4);
        break;
      case 'bell': {
        // three bells: a chord that is whole with the last one
        const k = [1, 1.25, 1.5][2 - e.left] ?? 1;
        this.play('bell', 0.55, k);
        this.play('bell', 0.18, k * 2, 0.09);
        this.all(g.count, 0.4, 1.2, 0.35);
        break;
      }
      case 'done':
        [1, 1.25, 1.5, 2].forEach((k, i) => this.play('bell', 0.4, k, 0.5 + i * 0.16));
        this.all(g.count, 0.8, 1, 1.2);
        // the village rings everything it has
        if (g.siege) for (let i = 0; i < 9; i++) this.play('bell', 0.16, [1, 1.25, 1.5, 2, 1.5][i % 5] * 1.5, 1.4 + i * 0.27, (r() - 0.5) * 1.4);
        break;
      case 'birds':
        for (let i = 0; i < 9; i++) this.play('peep', 0.4, 1.1 + 0.9 * r(), i * 0.09, (r() - 0.5) * 1.6);
        this.play('beat', 0.35, 1.7);
        break;
      case 'rumble':
        for (let i = 0; i < 9; i++) this.play('thud', 0.24 + 0.05 * i, 0.4 + 0.02 * i, i * 0.3, (r() - 0.5) * 0.8);
        this.play('whoosh', 0.5, 0.16, 0.2, 0, 300);
        break;
      case 'white':
      case 'great': {
        const m = e.type === 'great' ? 1.6 : 1;
        this.play('whoosh', 0.8 * m, 0.13 / m, 0.2, 0, 900);
        this.play('crash', 0.5, 0.35, 0.6, 0, 500);
        for (let i = 0; i < 12 * m; i++) this.play('thud', 0.4 + 0.03 * i, 0.42 + 0.02 * r(), i * 0.24, (r() - 0.5) * 0.9);
        break;
      }
      case 'over':
        this.play('whoosh', 1, 0.42);
        this.play('crash', 0.55, 0.5, 0, 0, 1400);
        for (let i = 0; i < 4; i++) this.one(0.24, 0.8, 0.9 + 0.2 * i, r() - 0.5);
        break;
      case 'split':
        this.play('crash', 1, 0.4);
        this.play('thud', 1, 0.36);
        this.play('whoosh', 1, 0.2, 0.4);
        this.play('horn', 0.6, 0.5, 0.05);
        this.say('enzo-huh', 1, 1, 3.2);
        break;
      case 'rolled':
        this.play('whoosh', 0.8, 0.5, 0, pan);
        for (let i = 0; i < 6; i++) this.play('thud', 0.35, 0.9 + 0.3 * r(), i * 0.2, pan);
        if (e.n > 1) this.all(e.n, 0.5, 1.4, 0.1);
        break;
      case 'landed':
        this.play('thud', 0.6, 0.8, 0, pan);
        this.play('fall', 0.4, 1.4, 0, pan);
        this.say('dora-brr', 1, 1, 0.35);
        break;
      case 'solo':
        this.play('horn', 0.4, 0.9);
        this.play('horn', 0.3, 0.9, 0.8);
        this.say('dora-hup');
        break;
      case 'lamb':
        this.play('v7', 0.4 * this.say(r() < 0.5 ? 'baa-2' : 'baa-4', 0.8, min(1.12, 0.95 + 0.02 * e.n)), 1.5);
        this.play('pop', 0.3, 0.9 * pow(2, min(12, e.n) / 12));
        break;
      case 'home':
        for (let i = 0; i < min(8, e.n); i++) this.play('pop', 0.24, 0.8 * pow(2, i * 0.17), i * 0.06);
        break;
      case 'tear':
        this.play('crash', 0.9, 0.55);
        this.play('creak', 0.9, 0.4);
        this.play('thud', 1, 0.45, 0.1);
        break;
      case 'pull':
        this.play('clang', 0.5, 1.4);
        this.play('wood', 0.7, 0.8, 0.2);
        break;
      case 'sledge':
        this.play('whoosh', 0.6, 0.8);
        for (let i = 0; i < 5; i++) this.one(0.24, 1.3, 0.12 * i, pan);
        break;
      case 'ski':
        for (let i = 0; i < 3; i++) this.play('whoosh', 0.4, 1.3, 0.5 * i, pan);
        this.play('yelp', 0.3 * this.say('wolf-huh-2', 1, 1.1, 0.5, pan), 1.2, 0.4, pan);
        break;
      case 'skifall':
        this.play('thud', 0.6, 1, 0, pan);
        this.play('wood', 0.6, 1.4, 0.05, pan);
        this.play('clang', 0.2, 2, 0.25, pan);
        break;
      case 'snowman':
        this.play('splash', 0.4, 1.6, 0, pan);
        this.play('pop', 0.6, 0.5, 0, pan);
        break;
      case 'inside':
        if (e.i === 1) break;
        this.play('wood', 0.6, 0.6, 0, pan);
        if (e.i === 3) {
          // a wall of cheese
          for (let i = 0; i < 9; i++) this.play('thud', 0.4, 1.2 + 0.6 * r(), 0.05 * i, pan);
          this.play('splash', 0.4, 0.7, 0, pan);
        }
        break;
      case 'down':
        this.play('wood', 0.9, 0.4, 0, pan);
        this.play('thud', 1, 0.55, 0, pan);
        this.play('clang', 0.4, 0.7, 0.03, pan);
        break;
      case 'lift':
        this.play('creak', 0.8, 0.5, 0, pan);
        for (let i = 0; i < 6; i++) this.play('wood', 0.3, 1.3, i * 0.07, pan);
        break;
      case 'plate':
        this.play('thud', 0.7, 0.8, 0, pan);
        for (let i = 0; i < 7; i++) this.play('clang', 0.14, 1.7, 0.1 + i * 0.07, pan);
        break;
      case 'boing':
        for (let i = 0; i < 3; i++) this.play('boing', 0.9 - 0.25 * i, 0.7 + 0.12 * i, i * 0.2);
        this.say('enzo-huh', 1, 1, 0.5);
        break;
      case 'inrow':
        this.play('bell', 0.24, 1.5);
        this.play('whoosh', 0.6, 0.7);
        break;
      case 'breath':
        [1, 1.25, 1.5, 2, 2.5].forEach((k, i) => this.play('bell', 0.34, k, i * 0.09));
        this.all(g.count, 0.7, 1.1, 0.3);
        this.say('enzo-whee', 1, 1, 0.4);
        break;
      case 'cards':
        // each knocks over the next, and the last one is the largest
        [0.35, 0.95, 1.25, 1.7, 2.2, 2.45, 2.95].forEach((q, i) => {
          this.play('crash', 0.6 + 0.06 * i, 0.9 - 0.06 * i, q + 0.75, (i < 3 ? -1 : i < 6 ? 1 : 0) * 0.5);
          this.play('thud', 0.8, 0.7 - 0.05 * i, q + 0.8);
          this.play('creak', 0.5, 0.5, q);
        });
        this.play('crash', 1, 0.4, 4.1);
        this.play('thud', 1, 0.34, 4.1);
        this.say('wolf-eek', 0.8, 1, 1);
        this.say('enzo-oh', 0.9, 1, 4.9);
        break;
      case 'manners':
        // a key, turned twice, and a hinge
        this.play('snap', 0.5, 1.6);
        this.play('snap', 0.5, 1.4, 0.22);
        this.play('creak', 0.5, 0.8, 0.45);
        this.play('bell', 0.2, 2, 0.9);
        break;
      case 'eye':
        this.play('horn', 0.5, 0.25, 0.2, 0, 260);
        this.play('growl', 0.35, 0.45, 1.2, 0, 700);
        break;
      case 'howl':
        this.play('horn', 0.8, 0.42, 0, 0, 900);
        this.play('growl', 0.8, 0.4, 0.05, 0, 900);
        this.play('horn', 0.5, 0.56, 0.5, 0, 700);
        this.say('enzo-oh', 0.9, 1, 1.2);
        break;
      case 'windup':
        this.play('growl', 0.6, 0.55, 0, 0, 1400);
        this.play('whoosh', 0.5, 0.3, 0.2);
        for (let i = 0; i < 5; i++) this.play('thud', 0.24 + 0.08 * i, 0.7, i * 0.38);
        break;
      case 'stomp':
        this.play('thud', 1, 0.3);
        this.play('crash', 0.8, 0.55);
        break;
      case 'fast':
        this.play('boing', 0.7, 0.4, 0.2);
        this.play('growl', 0.3, 1.2, 0.5);
        this.say('dora-hup', 1, 1, 0.5);
        break;
      case 'loose':
        this.play('pop', 0.8, 0.3);
        break;
      case 'bonk':
        this.play('boing', 0.8, 0.6);
        this.play('thud', 0.8, 0.6);
        this.all(g.count, 0.5, 1.5, 0.05);
        break;
      case 'puff':
        this.play('whoosh', 0.7, 0.3);
        this.play('fall', 1, 0.45, 0.8);
        this.all(g.count, 0.5, 1.6, 0.95);
        break;
      case 'mock':
      case 'becomes':
        for (let i = 0; i < 16; i++) this.play('pop', 0.2, (e.type === 'mock' ? 0.5 : 0.35) * pow(2, i * 0.09), i * (e.type === 'mock' ? 0.035 : 0.13), (r() - 0.5) * 0.8);
        this.play('whoosh', 0.6, 0.4);
        break;
      case 'torn':
        this.play('crash', 0.7, 0.8);
        this.play('fall', 0.5, 0.8, 0.05);
        // (that was no growl)
        for (let i = 0; i < 3; i++) this.say('mouse-eek', 0.7, 0.9 + 0.15 * i, 0.5 + 0.21 * i, (r() - 0.5) * 0.8);
        break;
      case 'apart':
        this.play('fall', 0.9, 0.4);
        for (let i = 0; i < 40; i++) this.play('pop', 0.2 * (1 - i / 50), 1.6 - 0.02 * i, 0.1 + i * 0.045, (r() - 0.5) * 1.6);
        this.play('whoosh', 0.5, 0.2, 0.3, 0, 600);
        break;
      case 'woof':
        // the whole game has been going towards this one word
        this.alone('mouse-woof', 0.35, 1.7, 'woof');
        break;
      case 'duck':
        this.play('horn', 0.34, 1);
        for (let i = 0; i < 8; i++) this.say('mouse-eek', 0.7, 0.9 + 0.3 * r(), 0.25 + 0.05 * i, (r() - 0.5) * 1.6);
        break;
      case 'softly':
        this.play('horn', 0.16, 0.75, 0.2, 0, 700);
        this.play('horn', 0.14, 0.89, 1.15, 0, 700);
        this.play('horn', 0.14, 1.12, 2.1, 0, 800);
        break;
      case 'called':
        this.play('horn', 0.4, 0.75);
        for (let i = 0; i < 7; i++) this.say('mouse-yay', 0.5, 0.85 + 0.35 * r(), 0.15 + 0.2 * i, (r() - 0.5) * 1.6);
        break;
      case 'yay':
        for (let i = 0; i < 3; i++) this.say('mouse-yay', min(1, 0.3 + e.n / 3000), 0.85 + 0.35 * r(), 0.18 * i, (r() - 0.5) * 1.5);
        break;
      case 'everybody':
        this.all(g.count, 0.7, 1.1);
        for (let i = 0; i < 10; i++) this.say('mouse-yay', 0.7, 0.8 + 0.045 * i, 0.07 * i, (r() - 0.5) * 1.6);
        break;
      case 'friend':
        for (let i = 0; i < 34; i++) this.play('pop', 0.2, 0.45 * pow(2, i * 0.06), 0.1 + i * 0.08, (r() - 0.5) * 0.9);
        this.all(e.n, 0.6, 1.1, 0.4);
        for (let i = 0; i < 6; i++) this.say('mouse-yay', 0.6, 0.85 + 0.06 * i, 0.5 + 0.3 * i, (r() - 0.5) * 1.4);
        this.play('horn', 0.4, 0.75, 3);
        this.all(e.n, 1, 0.95, 3.1);
        break;
      case 'away':
        this.play('beat', 1, 0.5);
        this.say('enzo-whee', 1, 1, 0.9);
        for (let i = 0; i < 4; i++) this.play('beat', 0.8, 0.5, 0.6 + i * 1.2);
        [1, 1.25, 1.5, 2].forEach((k, i) => this.play('bell', 0.2, k, 1 + i * 0.24));
        break;
      case 'cloud': {
        this.play('whoosh', 0.4, 0.35, 0, 0, 1200);
        this.play('beat', 0.6, 0.55, 1);
        // each place says something as they pass over it
        if (e.i === 7) {
          this.say('fish-coo', 1, 1, 1.4);
          this.play('song', 0.3, 0.9, 1.4);
        } else if (e.i === 6) for (let i = 0; i < 14; i++) this.play('bell', 0.13, [1, 1.25, 1.5, 2, 1.5][i % 5] * 1.5, 1 + i * 0.25, (r() - 0.5) * 1.4);
        else if (e.i === 4) for (let i = 0; i < 3; i++) this.play('growl', 0.1, 0.8, 1 + i * 0.9);
        else if (e.i === 9) this.play('creak', 0.4, 0.7, 2);
        else if (e.i === 2 || e.i === 5) this.say('wolf-huh', 0.8, 1, 1.6);
        else for (let i = 0; i < 4; i++) this.one(0.2, 1.1, 1 + 0.3 * i, (r() - 0.5) * 1.4);
        for (let i = 0; i < 3; i++) this.say('mouse-yay', 0.4, 0.85 + 0.3 * r(), 2.2 + 0.2 * i, (r() - 0.5) * 1.2);
        [1, 1.5, 1.25].forEach((k, i) => this.play('bell', 0.12, k * [1, 1.12, 1.26, 1.33][e.i % 4], 0.6 + i * 0.3));
        break;
      }
      case 'home10':
        this.play('thud', 1, 0.35);
        [1, 1.25, 1.5, 2, 2.5, 3].forEach((k, i) => this.play('bell', 0.34, k, 0.5 + i * 0.17));
        this.all(g.count, 0.9, 1, 0.9);
        for (let i = 0; i < 10; i++) this.say('mouse-yay', 0.7, 0.8 + 0.045 * i, 1.2 + 0.07 * i, (r() - 0.5) * 1.6);
        break;
      case 'dread':
        this.play('v0', 0.5 * this.say('wolf-baa', 1, 0.94), 0.6);
        this.play('ha', 0.16, 0.8, 1.6);
        break;
      case 'laugh':
        {
          const m = this.say('wolf-laugh', far, 0.95 + 0.1 * r(), 0, pan);
          for (let i = 0; i < 4; i++) this.play('ha', 0.34 * far * m, (1.15 - 0.07 * i) * (0.92 + 0.16 * r()), i * 0.17 + r() * 0.03, pan);
        }
        break;
      case 'flee':
      case 'yelp':
        this.play('yelp', 0.3 * far * this.say(e.type === 'flee' ? 'wolf-eek' : 'wolf-yelp', far, 0.92 + 0.2 * r(), 0, pan), 0.9 + 0.3 * r(), 0, pan);
        break;
      case 'bite':
        this.play('snap', 0.5 * far, 0.9, 0, pan);
        this.play('growl', 0.3 * far, 1.2, 0, pan);
        break;
    }
  }
  private flown = false;
  private cow = 0;
  /** seconds until the next breath of wind */ private wind = 0;
  /** seconds until the next of those asleep is heard */ private snore = 0;
  /** feet, and now and then one of them says something */
  tick(g: Game, dt: number, quiet: boolean) {
    const c = this.c;
    if (!c || !this.ready) return;
    const v = quiet ? 0 : Math.hypot(g.p.vx, g.p.vz) / 17.5,
      n = g.count,
      b = g.b,
      ground = b.alt > 1 ? 0 : 1,
      many = min(1, n / 420),
      set = (i: number, x: number, r: number) => {
        this.loops[i].g.gain.setTargetAtTime(x, c.currentTime, 0.05);
        this.loops[i].r.playbackRate.setTargetAtTime(r, c.currentTime, 0.1);
      },
      soft = b.on ? 0.4 : 1;
    set(0, min(1, v) * (1 - many) * 0.5 * soft * ground, 0.8 + 0.5 * v);
    set(1, min(1, v) * (0.12 + 0.55 * many) * soft * ground, 1.12 - 0.35 * many + 0.12 * v);
    if (quiet) return;
    const h = g.high,
      calm = h && h.stage >= APART && h.stage < HOME;
    if (h && calm && (this.wind -= dt) < 0) {
      // nothing but the wind; and up there the beat of the wings
      const up = h.stage === FLIES;
      this.wind = up ? 1.6 : 1.5;
      this.play('whoosh', up ? 0.24 : 0.2, up ? 0.3 : 0.17, 0, (Math.random() - 0.5) * 0.6, up ? 900 : 480);
      if (up) this.play('beat', 0.34, 0.5);
      if (h.stage === APART || h.stage === HUSH || h.stage === SITS) for (let i = 0; i < 3; i++) this.play('pop', 0.03, 2.2 + Math.random(), i * 0.06, (Math.random() - 0.5) * 1.4);
    }
    if ((this.snore -= dt) < 0) {
      this.snore = 2.3;
      const L = g.packs.filter((k) => k.nap === 'camp').flatMap((k) => k.w.filter((w) => w.st === 'here' && w.sleep >= 1 && Math.hypot(w.x - g.p.x, w.z - g.p.z) < 55)),
        w = L[floor(Math.random() * L.length)];
      if (w) {
        // (two or three of them out of step: this one may overlap itself)
        this.last['wolf-snore'] = -99;
        this.say('wolf-snore', 1 / (1 + Math.hypot(w.x - g.p.x, w.z - g.p.z) / 22), 0.9 + 0.2 * w.seed, 0, (w.x - g.p.x) / 45);
      }
    }
    // the beast's own steps, two for each round of its legs
    if (b.on && b.kind !== 1 && b.t > b.T && ground) {
      const k = floor(b.P.ph / PI);
      if (k !== this.step && v > 0.15) this.play('thud', min(0.5, 0.12 + 0.13 * b.q!.s), 1.5 - 0.3 * min(2.6, b.q!.s));
      this.step = k;
    }
    if (!(h && h.stage >= APART && h.stage <= SITS) && Math.random() < dt * (0.35 + min(1.4, n / 500))) this.one(0.09 + 0.07 * Math.random(), 0.85 + 0.6 * Math.random(), 0, (Math.random() - 0.5) * 1.4);
  }
}
