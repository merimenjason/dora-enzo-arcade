// A Nice Quiet Hill: day 8. She looks over from the next valley. The houses with lights draw a picture on his head, and she tells
// what she sees in it. It is the player's own picture: whatever it is, it has a name.
import { KINDS, OWN, PLOTS, has, type Lane } from './hill-town.js';

const at = (q: number, r: number) => PLOTS.findIndex((p) => p.q === q && p.r === r);
/** pictures row by row from the nape to the brow, as she sees them: # is a light */
const DRAWN: [string, string[]][] = [
  ['A heart', ['#.#', '####', '##.##', '.##.', '.#.']],
  ['A crown', ['#.#', '####', '.....', '####', '...']],
  ['A flower', ['.#.', '.##.', '##.##', '.##.', '.#.']],
  ['A star', ['#.#', '.##.', '##.##', '.##.', '#.#']],
  ['A ring', ['###', '#..#', '#...#', '#..#', '###']],
  ['A smile', ['#.#', '#..#', '.....', '#..#', '###']],
  ['A fish', ['..#', '##.#', '##.##', '##.#', '..#']],
  ['A tree', ['.#.', '.##.', '.#.#.', '####', '.#.']],
  ['A boat', ['.#.', '.##.', '.#.#.', '####', '###']],
  ['A butterfly', ['#.#', '#..#', '##.##', '#..#', '#.#']],
  ['A cat', ['#.#', '#..#', '##.##', '####', '###']],
  ['A moon', ['##.', '##..', '##...', '##..', '##.']],
  ['A mushroom', ['###', '####', '.#.#.', '.##.', '.#.']],
  ['A bird', ['...', '#..#', '##.##', '.##.', '...']],
];
const FORMS = DRAWN.map(([name, rows]) => ({
  name,
  on: new Set(rows.flatMap((s, n) => [...s].flatMap((c, k) => (c === '#' ? [at(k - Math.min(2, n), n - 2)] : [])).filter((i) => i > 0))),
}));
export const PICTURES = FORMS.map((f) => ({ name: f.name, on: [...f.on] }));
/** the same plot on the other side of the parting */
const TWIN = PLOTS.map((p, i) => (i < OWN ? at(-p.q - p.r, p.r) : i));

export interface Figure {
  /** the lights that hang together, the most of them */ on: number[];
  /** the lines between neighbours */ lines: [number, number][];
  name: string;
  /** 0 to 1: how much it looks like that */ like: number;
  /** all the places of the picture it is taken for */ form: number[];
  /** 0 to 1: how alike the two sides are */ even: number;
  /** folk it brings */ folk: number;
}
/** she does not say more than one can see: a crown, almost a crown, perhaps a crown */
export const spoken = (f: Pick<Figure, 'name' | 'like'>) => (f.like >= 0.55 || !f.like ? f.name : `${f.like >= 0.42 ? 'Almost' : 'Perhaps'} ${f.name.toLowerCase()}`);
export const shines = (t: readonly number[], l: Lane[], i: number) => i > 0 && i < OWN && t[i] >= 0 && (!!KINDS[t[i]].lit || has(l, i, 'lit'));
export const FOLK = 5;
export function figure(t: readonly number[], l: Lane[], seen: readonly string[] = []): Figure {
  const on = PLOTS.flatMap((_, i) => (shines(t, l, i) ? [i] : [])),
    left = new Set(on);
  let best: number[] = [];
  while (left.size) {
    const [a] = left,
      part = [a];
    left.delete(a);
    // the bell in the middle shines too: whatever stands round it hangs together
    for (let n = 0; n < part.length; n++)
      for (const j of PLOTS[part[n]].zone === 'crown' ? [...PLOTS[part[n]].near, ...PLOTS[0].near] : PLOTS[part[n]].near)
        if (left.delete(j)) part.push(j);
    if (part.length > best.length) best = part;
  }
  const s = new Set(best),
    even = best.length ? best.filter((i) => s.has(TWIN[i])).length / best.length : 0;
  let name = '',
    form: number[] = [],
    b = -1;
  for (const f of FORMS) {
    const both = best.filter((i) => f.on.has(i)).length,
      v = both / (best.length + f.on.size - both);
    if (v > b) {
      b = v;
      name = f.name;
      form = [...f.on];
    }
  }
  if (best.length < 3) {
    name = 'A few lights';
    form = [];
    b = 0;
  }
  const again = seen.includes(name);
  return {
    on: best,
    lines: best.flatMap((i) => [...PLOTS[i].near.filter((j) => j > i && s.has(j)), ...(PLOTS[i].zone === 'crown' ? [0] : [])].map((j) => [i, j] as [number, number])),
    name,
    like: b,
    form,
    even,
    folk: Math.round(FOLK * best.length * (0.6 + 0.6 * even) * (again ? 0.3 : 1)),
  };
}
