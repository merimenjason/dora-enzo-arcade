// Definitely Not Sheep: whoever tries something gets an answer, everywhere. Every deed of every beast, at every thing that stands about and
// at random spots, in all places: something happens that can be seen, or one word says why not. node tests/sheep-answer.mjs [--n=60] [--place=6]
import assert from 'node:assert/strict';
import { NONE, create, step } from '../.checks/sheep-game.js';
import { PLACES, TEN } from '../.checks/sheep-places.js';
import { noLand, inRock, inGap, inBarn } from '../.checks/sheep-field.js';
import { shown, speak, voice } from '../.checks/sheep-words.js';

const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d),
  N = arg('n', 40),
  one = arg('place', 0);
let s = 11;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const SEEN = ['hook', 'clang', 'bump', 'yelp', 'flee', 'shy', 'break', 'toy', 'pluck', 'wreck', 'net', 'skid', 'crush', 'laugh', 'echo', 'huh', 'touch', 'slam', 'gust', 'gale', 'faint', 'wake', 'camp', 'topple', 'brolly', 'plop', 'chute', 'grow', 'join'],
  tally = {};
assert.equal(TEN.length, 10);
for (const t of TEN) assert.ok(t && t.length > 4, 'every place has a name');
for (const q of PLACES.slice(1)) assert.equal(q.name, TEN[q.id - 1], 'one name for one place');
for (let id = one || 1; id < (one ? one + 1 : PLACES.length); id++) {
  const f0 = PLACES[id].field(),
    things = [...f0.doors, f0.gate, ...f0.rocks, ...f0.gaps, ...f0.blocks, ...(PLACES[id].siege?.engines ?? []), ...(PLACES[id].hooks?.(f0) ?? []), ...(PLACES[id].lake?.nets ?? []), ...PLACES[id].packs(f0)];
  let done = 0;
  for (let k = 0; k < N * 4; k++) {
    const g = create(1 + (k % 4), { place: PLACES[id], start: Math.max(120, PLACES[id].from ?? 120), kinds: 3 }),
      t = things[k % things.length],
      near = k % 5 ? 10 + 22 * rnd() : 0,
      w = rnd() * 6.283,
      x = near ? t.x + Math.cos(w) * near : (rnd() * 2 - 1) * (g.f.hx - 12),
      z = near ? t.z + Math.sin(w) * near : (rnd() * 2 - 1) * (g.f.hz - 12);
    if (Math.abs(x) > g.f.hx - 8 || Math.abs(z) > g.f.hz - 8 || noLand(g.f, x, z) || inRock(g.f, x, z) || inGap(g.f, x, z) || inBarn(g.f, x, z, 3)) continue;
    const v = voice(),
      kind = k % 3,
      still = k % 7 === 3,
      { a, p } = g;
    Object.assign(p, { x, z });
    Object.assign(g.dora, { x, z });
    g.ax = x;
    g.az = z;
    g.safe = { x, z };
    for (let i = 0, m = 0; i < a.n; i++)
      if (a.mine[i]) {
        const d = 0.8 * Math.sqrt(++m);
        a.x[i] = x + Math.cos(m * 2.4) * d;
        a.z[i] = z + Math.sin(m * 2.4) * d;
      }
    const q = Math.round((near ? Math.atan2(t.z - z, t.x - x) : w) / (Math.PI / 4)) * (Math.PI / 4),
      go = still ? NONE : { ...NONE, x: Math.sign(Math.round(Math.cos(q) * 2)), z: Math.sign(Math.round(Math.sin(q) * 2)) };
    for (let i = 0; i < 80; i++) {
      g.ev = [];
      step(g, { ...NONE, hold: true, pick: i ? -1 : kind });
      speak(g, v, { ...NONE, hold: true }, 1 / 60);
    }
    if (!g.b.on || g.b.deed) continue;
    const had = [];
    let word = '',
      did = '';
    for (let i = 0; i < 420 && !(did && had.length); i++) {
      g.ev = [];
      const inp = { ...go, hold: true, deed: i === 6, pick: -1 };
      if (i < 5) Object.assign(inp, { x: 0, z: 0 });
      step(g, inp);
      speak(g, v, inp, 1 / 60);
      for (const e of g.ev) {
        if (['charge', 'strike', 'flap', 'baa'].includes(e.type) || (e.type === 'huh' && e.what === 'room')) did ||= e.type;
        if (did && SEEN.includes(e.type)) had.push(e.type === 'huh' ? e.what : e.type);
      }
      if (did && i > 8) word = shown(g, v).word?.text ?? word;
    }
    assert.ok(did, `place ${id}, ${['bull', 'snake', 'crane'][kind]} at ${x.toFixed(0)},${z.toFixed(0)}: X does nothing at all`);
    assert.ok(had.length || (word && !/^ba/i.test(word)), `place ${id}, ${did} as ${['bull', 'snake', 'crane'][kind]} at ${x.toFixed(0)},${z.toFixed(0)}: no answer`);
    done++;
    tally[had[0] ?? 'word'] = 1 + (tally[had[0] ?? 'word'] ?? 0);
  }
  console.log(`place ${id}: ${done} deeds, all answered`);
}
console.log('whoever tries something gets an answer', JSON.stringify(tally));
