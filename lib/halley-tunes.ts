// Halley's Backhand: nine tunes, one for each place, for pots, bowls and a low drum. 32 steps of a sixteenth each. Numbers are
// steps of the place's own scale, up from its root; a dot is a rest. More of it plays the hotter the comet gets.
export interface Tune {
  /** beats a minute with a cold comet */ bpm: number;
  /** semitones from C */ root: number;
  scale: number[];
  /** bowls */ lead: (number | null)[];
  /** big pots */ bass: (number | null)[];
  /** the crowd's feet: x a stamp, o a lighter one */ feet: string;
  /** small pots, once it is warm */ taps: string;
  /** how long a bowl rings */ ring: number;
  /** the lead goes from one side to the other */ sides?: boolean;
}
const line = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .map((v) => (v === '.' ? null : Number(v)));
const PENTA = [0, 2, 4, 7, 9],
  MINOR = [0, 3, 5, 7, 10],
  DORIAN = [0, 2, 3, 5, 7, 9, 10],
  LYDIAN = [0, 2, 4, 6, 7, 9, 11],
  PHRYG = [0, 1, 4, 5, 7, 8, 10],
  MIXO = [0, 2, 4, 5, 7, 9, 10],
  MAJOR = [0, 2, 4, 5, 7, 9, 11],
  HIRA = [0, 2, 3, 7, 8];

export const TUNES: Tune[] = [
  // a hopping one, for a toad
  {
    bpm: 106,
    root: 0,
    scale: PENTA,
    lead: line(
      '5 . . 7 . . 6 . 5 . 4 . . . . . 5 . . 7 . . 8 . 9 . 7 . . . . .',
    ),
    bass: line('0 . . . 0 . 2 . 3 . . . 2 . . .'),
    feet: 'x...o...x.o.o...',
    taps: '..x...x...x..xx.',
    ring: 0.7,
  },
  // thin and high, stepping over water
  {
    bpm: 98,
    root: 2,
    scale: DORIAN,
    lead: line(
      '7 . . . 9 . . 11 . . 10 . . . . . 9 . . . 7 . . 8 . . 6 . . . . .',
    ),
    bass: line('0 . . . . . 4 . . . 3 . . . . .'),
    feet: 'x.....o...x.....',
    taps: 'x..x..x...x..x..',
    ring: 1.1,
  },
  // stamping
  {
    bpm: 92,
    root: -3,
    scale: MINOR,
    lead: line(
      '5 . 5 . . . 6 . 5 . . . 3 . . . 5 . 5 . . . 7 . 6 . 5 . 3 . . .',
    ),
    bass: line('0 . 0 . . . 0 . 1 . 1 . . . 0 .'),
    feet: 'x.x...x.x.x...xo',
    taps: '....x.......x...',
    ring: 0.5,
  },
  // two voices, one each side
  {
    bpm: 112,
    root: 5,
    scale: LYDIAN,
    lead: line(
      '7 . 9 . 7 . . . 4 . 6 . 4 . . . 8 . 10 . 8 . . . 5 . 7 . 4 . . .',
    ),
    bass: line('0 . . . 4 . . . 1 . . . 4 . . .'),
    feet: 'x...x...x...x.o.',
    taps: 'x.x...x.x.x...x.',
    ring: 0.6,
    sides: true,
  },
  // under the covered sun: little, and low
  {
    bpm: 84,
    root: -2,
    scale: PHRYG,
    lead: line(
      '7 . . . . . 8 . . . 7 . . . . . 5 . . . . . 6 . . . 4 . . . . .',
    ),
    bass: line('0 . . . . . . . 1 . . . . . . .'),
    feet: 'x.........o.....',
    taps: '......x.......x.',
    ring: 2,
  },
  // a march he has walked to for a hundred years
  {
    bpm: 96,
    root: 3,
    scale: MAJOR,
    lead: line(
      '7 . . 7 8 . 9 . 11 . . . 9 . . . 8 . . 8 9 . 8 . 7 . . . 4 . . .',
    ),
    bass: line('0 . . . 3 . . . 4 . . . 0 . 4 .'),
    feet: 'x...o...x...o.o.',
    taps: '..x.x...x.x.x...',
    ring: 0.9,
  },
  // waves
  {
    bpm: 100,
    root: 0,
    scale: MIXO,
    lead: line(
      '4 . 6 . 7 . 9 . 11 . 9 . 7 . 6 . 3 . 5 . 7 . 8 . 10 . 8 . 7 . 5 .',
    ),
    bass: line('0 . . . . . 4 . 6 . . . . . 3 .'),
    feet: 'x.....o.x.....o.',
    taps: '....x.....x.....',
    ring: 1.3,
  },
  // the feast
  {
    bpm: 122,
    root: 2,
    scale: PENTA,
    lead: line(
      '5 . 7 5 . 7 8 . 9 . 8 7 . 5 . . 5 . 7 5 . 7 8 . 10 . 9 8 . 7 . .',
    ),
    bass: line('0 . 0 . 3 . 0 . 2 . 2 . 3 . 4 .'),
    feet: 'x..ox.o.x..ox.oo',
    taps: 'x.xxx.x.x.xxx.x.',
    ring: 0.45,
  },
  // hers: bowls from very far off
  {
    bpm: 108,
    root: -4,
    scale: HIRA,
    lead: line(
      '10 . . 9 . . 7 . . . 8 . . . 7 . 5 . . 7 . . 8 . . . 9 . 12 . . .',
    ),
    bass: line('0 . . . . . 0 . 3 . . . . . 2 .'),
    feet: 'x...o.x...x.o...',
    taps: '..x..x..x..x..x.',
    ring: 1.8,
  },
];
export const pitch = (t: Tune, step: number, base: number) => {
  const n = t.scale.length,
    o = Math.floor(step / n);
  return base * 2 ** ((t.root + t.scale[((step % n) + n) % n]) / 12 + o);
};
