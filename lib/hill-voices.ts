// A Nice Quiet Hill: the voices. Small files without words, one for each moment. The made voices of hill-sound stay under them as a
// quiet body, and speak alone where a file is missing or switched off here.
import type { Ev, Game } from './hill-state.js';
import { IN } from './hill-sneeze.js';

/** every voice by its name, and how loud it is. 0 switches it off: then hill-sound speaks as it did before there were files */
export const VOICES = {
  'hill-wake': 0.9,
  'hill-rise': 1,
  'hill-giggle': 0.7,
  'hill-inhale': 0.8,
  'hill-choo': 1,
  'hill-itch': 0.7,
  'hill-bliss': 0.8,
  'hill-grump': 0.8,
  'hill-yawn': 0.75,
  'hill-happy': 0.8,
  'bramble-grunt': 0.7,
  'bramble-ow': 0.8,
  'bramble-hum': 0.7,
  'kettle-grunt': 0.7,
  'kettle-ow': 0.8,
  'kettle-hum': 0.7,
  'gran-hm': 0.9,
  'gran-oh': 1,
  'dora-hup': 0.35,
  'dora-yay': 0.6,
  'enzo-whee': 0.4,
  'enzo-oops': 0.5,
};
export type Voice = keyof typeof VOICES;
interface Say {
  name: Voice;
  /** so many seconds from now */ late?: number;
  /** 1: here; towards 0: far off, quieter and darker */ near?: number;
  /** whoever speaks now is cut short */ first?: boolean;
  /** it has to be over after so many seconds: the start is left out */ ends?: number;
  /** the music steps back */ dip?: boolean;
  /** seconds until it may be heard again */ again?: number;
}
const small = (n: string) => n.startsWith('dora') || n.startsWith('enzo');
/** what is said to which moment: a giant and one of the small ones may speak together */
export function said(e: Ev, g?: Game): Say[] {
  const day = g?.day ?? 0,
    foe = day < 5 ? 'bramble' : 'kettle';
  switch (e.type) {
    case 'eyes':
      return [{ name: 'hill-wake', late: 0.3, first: true }];
    case 'rise':
      return [{ name: 'hill-rise', late: 0.1, first: true, dip: true }];
    case 'tickle':
      return e.n === 1 && Math.random() < 0.45 ? [{ name: 'hill-giggle' }] : [];
    case 'inhale':
      return [{ name: 'hill-inhale', first: true, ends: IN }];
    case 'choo':
      return [{ name: 'hill-choo', first: true }];
    case 'itch':
      return [{ name: 'hill-itch' }];
    case 'bliss':
      return [{ name: 'hill-bliss', first: true }];
    case 'grump':
      return [{ name: 'hill-grump', first: true }];
    case 'slam':
    case 'crash':
      return [{ name: 'hill-grump', late: 0.25, first: true }, { name: 'enzo-oops', late: 0.15 }];
    case 'dawn':
      // from the eighth day on somebody hums behind the mountains, a little nearer every day
      return day >= 8 ? [{ name: 'gran-hm', late: 0.8, near: day === 8 ? 0.12 : day === 9 ? 0.3 : 0.45, dip: true }] : [{ name: 'hill-yawn', late: 0.2 }];
    case 'look':
      return [{ name: 'gran-hm', near: 0.3, dip: true, first: true }];
    case 'filled':
      return [{ name: 'hill-happy', near: 0.6, again: 45 }];
    case 'night':
      return e.won ? [{ name: 'hill-happy', late: 0.2 }, { name: 'dora-yay', late: 0.7 }] : [];
    case 'throw':
      return [{ name: `${foe}-grunt` as Voice, near: 0.6 }];
    case 'header':
      return [{ name: `${foe}-ow` as Voice, late: 0.35, near: 0.6, first: true }];
    case 'join':
      return g && [2, 4, 6, 7].includes(day) ? [{ name: `${foe}-hum` as Voice, late: 0.6, near: 0.75 }] : [];
    case 'ring':
      return [{ name: 'dora-hup' }];
    case 'enzo':
      return e.s !== undefined && Math.random() < 0.3 ? [{ name: 'enzo-whee', again: 20 }] : [];
    case 'gran':
      switch (e.s) {
        case 'answer':
          return [{ name: 'gran-hm', late: 0.6, near: 0.5, first: true, dip: true }];
        case 'rise':
          return [{ name: 'gran-hm', late: 1, near: 0.8, first: true, dip: true }];
        case 'see':
          return [{ name: 'gran-oh', first: true, dip: true }];
        case 'rest':
          return [{ name: 'gran-hm', late: 0.8, near: 0.9, dip: true }];
      }
  }
  return [];
}
export class Voices {
  private buf: Partial<Record<Voice, AudioBuffer>> = {};
  private last: Record<string, number> = {};
  /** the giant who speaks, until when */
  private now: { g: GainNode; q: AudioBufferSourceNode; to: number } | null = null;
  constructor(
    private ac: AudioContext,
    private out: AudioNode,
    private room: AudioNode,
  ) {
    for (const n of Object.keys(VOICES) as Voice[])
      if (VOICES[n])
        void fetch(`/hill/voice/${n}.mp3`)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(n))))
          .then((b) => ac.decodeAudioData(b))
          .then((b) => (this.buf[n] = b))
          .catch(() => {});
  }
  /** true: it is heard */
  say(s: Say) {
    const b = this.buf[s.name],
      ac = this.ac,
      at = ac.currentTime + (s.late ?? 0),
      giant = !small(s.name),
      near = s.near ?? 1;
    if (!b || !VOICES[s.name] || (this.last[s.name] ?? -99) + (s.again ?? 8) > ac.currentTime) return false;
    if (giant && this.now && this.now.to > at) {
      if (!s.first) return false;
      this.now.g.gain.cancelScheduledValues(ac.currentTime);
      this.now.g.gain.setTargetAtTime(0, Math.max(ac.currentTime, at - 0.12), 0.04);
      this.now.q.stop(at + 0.2);
    }
    this.last[s.name] = ac.currentTime;
    const q = ac.createBufferSource(),
      g = ac.createGain(),
      lp = ac.createBiquadFilter(),
      wet = ac.createGain(),
      rate = 0.94 + Math.random() * 0.12,
      long = b.duration / rate,
      from = s.ends ? Math.max(0, long - s.ends) : 0,
      v = VOICES[s.name] * (0.3 + near * 0.7),
      /** what is far off starts softly; what has lost its start must not click */ soft = from ? 0.12 : 0.015;
    q.buffer = b;
    q.playbackRate.value = rate;
    lp.type = 'lowpass';
    lp.frequency.value = giant ? 700 + near * near * 11000 : 14000;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + soft);
    wet.gain.value = giant ? 1.1 - near * 0.5 : 0.2;
    q.connect(lp);
    lp.connect(g);
    g.connect(this.out);
    g.connect(wet);
    wet.connect(this.room);
    // the end meets the sneeze also where the file is shorter than the breath
    const start = s.ends ? at + Math.max(0, s.ends - long) : at;
    q.start(start, from * rate);
    if (giant) this.now = { g, q, to: start + long - from };
    return true;
  }
}
