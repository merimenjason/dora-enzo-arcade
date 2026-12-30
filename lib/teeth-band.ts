// The Road Has Teeth: the band. Boxes, blocks, wooden bars, plucked strings, and one low bowed voice for each serpent. Every sound is
// worked out once, as a short recording, and then played at the pitch that is wanted. It runs on any audio clock, so that the checks
// can write a tune to a file and look at it.
type AC = BaseAudioContext;
const PI2 = Math.PI * 2;
export type Hit = 'bar' | 'pluck' | 'block' | 'box' | 'sand' | 'clap' | 'ruler' | 'crack';
/** the pitch each recording was made at */
const BASE: Partial<Record<Hit, number>> = { bar: 262, pluck: 131, block: 620, ruler: 110 };

interface Tune {
  /** steps in a bar, steps in a minute */ steps: number;
  pace: number;
  /** the note everything is counted from */ root: number;
  scale: number[];
  /** what the bass and the bow do in each bar, in steps of the scale */ bars: number[];
  bass: string;
  box: string;
  block: string;
  sand: string;
  /** broken chords on the bars, in steps above the bar's own note; . is a rest */ bar: string;
  /** the tune itself, one string for each bar */ tune: string[];
  bow: { oct: number; slide: number; dark: number; breath: number };
}
// digits are steps of the scale, letters go on from there: a is ten
const TUNES: Tune[] = [
  // Tatters: an old jig, six in a bar, a little lame
  {
    steps: 12,
    pace: 560,
    root: 146.83,
    scale: [0, 2, 3, 5, 7, 9, 10],
    bars: [0, 0, 6, 4, 0, 3, 6, 0],
    bass: '0.....4..0..',
    box: 'x.....x..x..',
    block: '..x..x..x..x',
    sand: 'x.xx.xx.xx.x',
    bar: '0.24.2.4270.',
    tune: ['4.4543..2.0.', '2.2320..4...', '6.6765..4.2.', '4..3..2..1..', '7.7876..5.4.', '5.5654..3.2.', '4.4321..2.1.', '0.....0.4.7.'],
    bow: { oct: 0.5, slide: 0.08, dark: 900, breath: 0.35 },
  },
  // Low Water: slow, wet and wide, the weight always a little late
  {
    steps: 16,
    pace: 500,
    root: 110,
    scale: [0, 2, 3, 5, 7, 8, 10],
    bars: [0, 0, 5, 5, 3, 3, 4, 4],
    bass: '0..0......0..4..',
    box: 'x.........x.....',
    block: '....x.......x..x',
    sand: '..x...x...x...xx',
    bar: '0..2..4..7..4..2',
    tune: [
      '..7...6...4.....',
      '4...2...0.......',
      '..7...9...7.....',
      '5...4...2.......',
      '..5...7...9.....',
      '9...7...5.......',
      '..4...6...8.....',
      '8.7.6.4.........',
    ],
    bow: { oct: 0.5, slide: 0.35, dark: 520, breath: 0.2 },
  },
  // Corkscrew: seven to the bar, so that it is never where you expect it
  {
    steps: 14,
    pace: 640,
    root: 164.81,
    scale: [0, 1, 4, 5, 7, 8, 10],
    bars: [0, 1, 0, 6, 0, 1, 3, 1],
    bass: '0...0...4.0.4.',
    box: 'x...x...x.....',
    block: '..x...x...x.x.',
    sand: 'xxx.xxx.xxx.x.',
    bar: '02470247.42.42',
    tune: [
      '7.8.9.8.7.5.4.',
      '5.4.5.7.8.7.5.',
      '4.5.4.2.1.2.4.',
      '3...2...1.0.1.',
      '7.8.9.b.9.8.7.',
      '8.9.8.7.5.7.8.',
      '7.5.4.5.4.2.1.',
      '1.2.1.0.......',
    ],
    bow: { oct: 0.5, slide: 0.55, dark: 1300, breath: 0.1 },
  },
  // The Grandmother: four heavy feet, and nobody else in the room talks
  {
    steps: 16,
    pace: 580,
    root: 98,
    scale: [0, 2, 3, 5, 7, 8, 11],
    bars: [0, 0, 5, 4, 0, 3, 5, 4],
    bass: '0.0...0.0.0.4.2.',
    box: 'x...x...x...x.x.',
    block: '..x...x..x..x...',
    sand: 'x.x.x.x.x.x.x.xx',
    bar: '0.4.7.4.0.4.7.9.',
    tune: [
      '7.....7.8.7.4...',
      '7.....7.9.8.7...',
      '9.....9.a.9.7...',
      '8...6...4...6...',
      'b.....b.a.9.8...',
      'a.....9.8.7.5...',
      '9.8.7.5.7.5.4...',
      '6...4...2...1...',
    ],
    bow: { oct: 0.5, slide: 0.15, dark: 640, breath: 0.25 },
  },
];
export const stepLen = (i: number, heat: number, chase = false) => 60 / (TUNES[i].pace * (1 + heat * 0.1 + (chase ? 0.1 : 0)));

const val = (c: string) => (c === '.' || !c ? -1 : c <= '9' ? +c : c.charCodeAt(0) - 87);
export interface Now {
  serpent: number;
  /** 0 to 1: how fast, and how near the front */ heat: number;
  first: boolean;
  chase: boolean;
  /** the drums only play while there is a race */ full: boolean;
}

let room: { noise: Float32Array; air: Float32Array[] } | null = null;
/** plain noise, and the echo of the valley */
export function hall() {
  if (room) return room;
  const noise = new Float32Array(96000).map(() => Math.random() * 2 - 1),
    air = [0, 1].map(() => new Float32Array(105600).map((_, i) => noise[(Math.random() * 96000) | 0] * (1 - i / 105600) ** 3));
  return (room = { noise, air });
}

let made: { box: Record<Hit, AudioBuffer>; bows: AudioBuffer[] } | null = null;
/** all the recordings, made once, while the serpent is still waking up */
export function recordings() {
  if (made) return made;
  const sr = 44100,
    box = {} as Record<Hit, AudioBuffer>,
    bows: AudioBuffer[] = [],
    R = (() => {
      let s = 12345;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })(),
    make = (secs: number, f: (d: Float32Array) => void) => {
      const b = new AudioBuffer({ length: Math.ceil(secs * sr), sampleRate: sr }),
        d = b.getChannelData(0);
      f(d);
      let m = 1e-6;
      for (const x of d) m = Math.max(m, Math.abs(x));
      for (let i = 0; i < d.length; i++) d[i] = (d[i] / m) * Math.min(1, (d.length - i) / (0.01 * sr));
      return b;
    },
    /** something struck: how it rings, part by part */
    rung = (secs: number, parts: [f: number, v: number, d: number][], click: number, soft = 0.0008) =>
      make(secs, (d) => {
        let lp = 0;
        for (let i = 0; i < d.length; i++) {
          const t = i / sr;
          let x = 0;
          for (const [f, v, k] of parts) x += v * Math.sin(PI2 * f * t) * Math.exp(-t / k);
          lp += (R() * 2 - 1 - lp) * 0.35;
          d[i] = x * Math.min(1, t / soft) + lp * click * Math.exp(-t / 0.004);
        }
      });
  box.bar = rung(
    0.9,
    [
      [262, 1, 0.24],
      [262 * 3.93, 0.32, 0.055],
      [262 * 9.4, 0.13, 0.016],
      [131, 0.16, 0.1],
    ],
    0.5,
  );
  box.block = rung(
    0.2,
    [
      [620, 1, 0.032],
      [1490, 0.6, 0.018],
      [2870, 0.25, 0.008],
    ],
    0.7,
    0.0004,
  );
  box.box = make(0.45, (d) => {
    let ph = 0,
      lp = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      ph += (PI2 * (58 + 74 * Math.exp(-t / 0.022))) / sr;
      lp += (R() * 2 - 1 - lp) * 0.12;
      d[i] = Math.sin(ph) * Math.exp(-t / 0.11) + Math.sin(PI2 * 187 * t) * 0.32 * Math.exp(-t / 0.05) + lp * 1.3 * Math.exp(-t / 0.012);
    }
  });
  box.sand = make(0.16, (d) => {
    let a = 0,
      b = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr,
        x = R() * 2 - 1;
      a += (x - a) * 0.5;
      b += (a - b) * 0.12;
      d[i] = (a - b) * Math.min(1, t / 0.012) * Math.exp(-t / 0.035);
    }
  });
  box.clap = make(0.3, (d) => {
    let a = 0,
      b = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr,
        x = R() * 2 - 1;
      a += (x - a) * 0.3;
      b += (a - b) * 0.08;
      const e = Math.exp(-t / 0.004) + Math.exp(-Math.abs(t - 0.011) / 0.004) + (t > 0.021 ? Math.exp(-(t - 0.021) / 0.05) : 0);
      d[i] = (a - b) * e + Math.sin(PI2 * 410 * t) * 0.2 * Math.exp(-t / 0.03);
    }
  });
  box.pluck = make(1.5, (d) => {
    // a gut string: a burst of noise going round and round a loop that is one wave long, losing its edge each time
    const n = Math.round(sr / 131),
      loop = new Float32Array(n);
    let lp = 0;
    for (let i = 0; i < n; i++) loop[i] = lp += (R() * 2 - 1 - lp) * 0.55;
    for (let i = 0; i < n; i++) loop[i] -= loop[(i + ((n * 0.21) | 0)) % n] * 0.5;
    let k = 0;
    for (let i = 0; i < d.length; i++) {
      const j = (k + 1) % n;
      d[i] = loop[k];
      loop[k] = (loop[k] * 0.56 + loop[j] * 0.44) * 0.9965;
      k = j;
    }
    // the box it is strung on
    let y1 = 0,
      y2 = 0;
    const w = (PI2 * 210) / sr,
      r = 0.992;
    for (let i = 0; i < d.length; i++) {
      const y = d[i] + 2 * r * Math.cos(w) * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
      d[i] += y * 0.022;
    }
  });
  box.ruler = make(0.9, (d) => {
    // a ruler held over the edge of a table, let go, and drawn in
    let ph = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr;
      ph += (PI2 * (70 + 260 * t * t * 1.6 + 60 * t)) / sr;
      const s = Math.sin(ph);
      d[i] = (Math.tanh(s * 3.2) * 0.55 + Math.max(0, s) ** 6 * (R() * 2 - 1) * 0.5) * Math.exp(-t / 0.26);
    }
  });
  box.crack = make(0.5, (d) => {
    let a = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr,
        near = Math.sin(t * 900 + Math.sin(t * 130) * 9) > 0.93 ? 1 : 0.12;
      a += (R() * 2 - 1 - a) * 0.42;
      d[i] = a * near * Math.exp(-t / 0.09) + Math.sin(PI2 * 240 * t) * 0.4 * Math.exp(-t / 0.02);
    }
  });
  // the four voices: a bow on a thick string, in a wooden body of its own shape. A second that goes round without a seam
  const BODY = [
    [230, 460, 900],
    [105, 210, 420],
    [310, 720, 1500],
    [85, 250, 610],
  ];
  for (let k = 0; k < 4; k++) {
    const f = 82,
      n = sr;
    const b = new AudioBuffer({ length: n, sampleRate: sr }),
      d = b.getChannelData(0),
      { dark, breath } = TUNES[k].bow;
    for (let h = 1; h < 26; h++) {
      const q = f * h;
      let v = 1 / h;
      v *= 1 / (1 + (q / dark) ** 2);
      for (const F of BODY[k]) v *= 1 + 2.2 * Math.exp(-(((q - F) / (F * 0.16)) ** 2));
      const p = R() * PI2,
        sway = R() * PI2;
      for (let i = 0; i < n; i++) {
        const t = i / sr;
        d[i] += v * (1 + 0.16 * Math.sin(PI2 * t * (1 + (h % 3)) + sway)) * Math.sin(PI2 * q * t + p + 0.05 * h * Math.sin(PI2 * 5 * t));
      }
    }
    let lp = 0,
      m = 1e-6;
    for (let i = 0; i < n; i++) {
      lp += (R() * 2 - 1 - lp) * 0.16;
      d[i] += lp * breath * (0.6 + 0.4 * Math.sin(PI2 * f * (i / sr)));
      m = Math.max(m, Math.abs(d[i]));
    }
    for (let i = 0; i < n; i++) d[i] /= m;
    bows.push(b);
  }
  return (made = { box, bows });
}

export class Band {
  private B: Record<Hit, AudioBuffer>;
  private bows: AudioBuffer[];
  private bow: { s: AudioBufferSourceNode; g: GainNode; who: number } | null = null;
  private beat = 0;
  constructor(
    private ac: AC,
    private to: AudioNode,
    private wet: AudioNode,
  ) {
    const q = recordings();
    this.B = q.box;
    this.bows = q.bows;
  }
  /** play one recording. f: the pitch it should have */
  hit(k: Hit, t: number, v: number, f?: number, wet = 0, to: AudioNode = this.to) {
    const s = this.ac.createBufferSource(),
      g = this.ac.createGain();
    s.buffer = this.B[k];
    s.playbackRate.value = f && BASE[k] ? f / BASE[k] : (f ?? 1);
    g.gain.value = v;
    s.connect(g);
    g.connect(to);
    if (wet) {
      const w = this.ac.createGain();
      w.gain.value = wet;
      g.connect(w);
      w.connect(this.wet);
    }
    s.start(t);
  }
  freq(i: number, n: number, oct = 1) {
    const { root, scale } = TUNES[i],
      o = Math.floor(n / 7);
    return root * oct * 2 ** (o + scale[((n % 7) + 7) % 7] / 12);
  }
  /** the serpent's own voice moves to another note */
  sing(who: number, n: number, v: number, t: number, oct = TUNES[who].bow.oct) {
    if (this.bow?.who !== who) {
      this.quiet(t, 0.4);
      const s = this.ac.createBufferSource(),
        g = this.ac.createGain();
      s.buffer = this.bows[who];
      s.loop = true;
      s.playbackRate.value = this.freq(who, n, oct) / 82;
      g.gain.value = 0;
      s.connect(g);
      g.connect(this.to);
      const w = this.ac.createGain();
      w.gain.value = 0.35;
      g.connect(w);
      w.connect(this.wet);
      s.start(t);
      this.bow = { s, g, who };
    }
    this.bow!.s.playbackRate.setTargetAtTime(this.freq(who, n, oct) / 82, t, 0.02 + TUNES[who].bow.slide * 0.25);
    // the bow is turned: a dip, and it speaks again
    this.bow!.g.gain.setTargetAtTime(v * 0.45, t, 0.02);
    this.bow!.g.gain.setTargetAtTime(v, t + 0.07, 0.09);
  }
  quiet(t: number, secs = 0.3) {
    const b = this.bow;
    if (!b) return;
    b.g.gain.setTargetAtTime(0, t, secs / 3);
    b.s.stop(t + secs * 2.5);
    this.bow = null;
  }
  /** one step of the tune at time t; gives back how long it lasts */
  step(t: number, o: Now) {
    const T = TUNES[o.serpent],
      s = this.beat % T.steps,
      b = Math.floor(this.beat / T.steps) % T.bars.length,
      r = T.bars[b],
      i = o.serpent,
      h = o.heat,
      late = s % 2 ? 0.006 : 0,
      at = t + late,
      acc = s === 0 ? 1 : s % (T.steps === 12 ? 3 : 4) === 0 ? 0.82 : 0.62;
    if (s === 0) this.sing(i, r, (0.17 + 0.12 * h) * [1, 0.95, 1, 0.62][i], t);
    const lo = val(T.bass[s]);
    if (lo >= 0) this.hit('pluck', at, (o.full ? 0.46 : 0.34) * acc * (i === 3 ? 0.8 : 1), this.freq(i, r + lo, i === 3 ? 1 : 0.5), 0.05);
    if (o.full) {
      if (T.box[s] === 'x') this.hit('box', at, 0.5 * acc);
      if (T.block[s] === 'x') this.hit('block', at, 0.3 + 0.14 * h, s % 3 ? 640 : 860, 0.12);
      if (T.sand[s] === 'x' && (h > 0.12 || s % 2 === 0)) this.hit('sand', at, 0.34 * acc + 0.1 * h, 1.15);
      if (h > 0.6 && s === T.steps / 2) this.hit('clap', at, 0.42, 1, 0.2);
      if (o.chase && s % 4 === 0) this.hit('box', at, 0.5, 0.8);
    }
    const c = val(T.bar[s]);
    if (c >= 0 && (h > 0.2 || !o.full) && (o.full || s % 4 === 0))
      this.hit('bar', at, (o.full ? 0.24 + 0.12 * h : 0.22) * (0.7 + 0.3 * acc), this.freq(i, r + c, i === 1 || i === 3 ? 2 : 1), 0.2);
    // the tune comes in when you get going, and doubles at the octave when you lead
    const n = val(T.tune[b][s]);
    if (n >= 0 && o.full && h > 0.34) this.hit('pluck', at, 0.42 + 0.2 * h, this.freq(i, n, 2), 0.28);
    if (n >= 0 && o.full && h > 0.62 && o.first) this.hit('bar', at, 0.24, this.freq(i, n, i === 1 || i === 3 ? 4 : 2), 0.35);
    this.beat++;
    return stepLen(i, h, o.chase);
  }
  restart() {
    this.beat = 0;
  }
}

/** for the checks: a tune written out as numbers. Heat climbs from 0 to 1 over the length of it */
export async function rehearse(serpent: number, secs = 40, chase = false) {
  const ac = new OfflineAudioContext(1, secs * 44100, 44100),
    out = ac.createGain(),
    wet = ac.createGain();
  out.gain.value = 0.62 * 0.6;
  out.connect(ac.destination);
  wet.gain.value = 0;
  wet.connect(out);
  const band = new Band(ac, out, wet);
  for (let t = 0.05; t < secs - 1;) {
    const heat = t / secs;
    t += band.step(t, { serpent, heat, first: heat > 0.7, chase: chase && heat > 0.8, full: t > 3 });
  }
  return (await ac.startRendering()).getChannelData(0);
}
