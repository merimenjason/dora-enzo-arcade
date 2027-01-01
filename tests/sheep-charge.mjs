// Definitely Not Sheep: every charge has an answer. 500 of them at every shut door of the road, from all angles and offsets: something
// breaks, something shudders and says why, or the bull skids past. node tests/sheep-charge.mjs [--n=500] [--place=7]
import assert from 'node:assert/strict';
import { NONE, create, step } from '../.checks/sheep-game.js';
import { PLACES } from '../.checks/sheep-places.js';
import { clear } from '../.checks/sheep-way.js';
import { shown, speak, voice } from '../.checks/sheep-words.js';

const N = Number(process.argv.find((a) => a.startsWith('--n='))?.slice(4) ?? 500);
let s = 7;
const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646,
  ANSWER = ['break', 'clang', 'skid', 'crush', 'yelp', 'flee', 'topple', 'camp', 'plop'],
  tally = {};
for (let id = Number(process.argv.find((a) => a.startsWith('--place='))?.slice(8) ?? 1), one = process.argv.some((a) => a.startsWith('--place=')); id < 10 /* the last has no door */; id += one ? 99 : 1) {
  const f0 = PLACES[id].field(),
    L = [...f0.doors.map((o, i) => ({ ...o, i })), { ...f0.gate, yaw: Math.atan2(f0.gate.uz, f0.gate.ux), w: 6, i: -1 }];
  for (const o of L) {
    let beside = 0,
      done = 0;
    for (let k = 0; k < N; k++) {
      const g = create(1 + (k % 5), { place: PLACES[id], start: Math.max(120, (PLACES[id].from ?? 120) + Math.floor(rnd() * 200)) });
      for (const q of g.packs) for (const w of q.w) w.st = 'gone';
      const v = voice(),
        side = rnd() < 0.5 && o.i >= 0 ? -1 : 1,
        off = (rnd() - 0.5) * 2 * (o.w + 9),
        far = 12 + rnd() * 16,
        out = o.i < 0 ? -1 : side,
        x = o.x + Math.cos(o.yaw) * far * out - Math.sin(o.yaw) * off,
        z = o.z + Math.sin(o.yaw) * far * out + Math.cos(o.yaw) * off;
      if (Math.abs(x) > g.f.hx - 6 || Math.abs(z) > g.f.hz - 6 || !clear(g.f, x, z, o.x + Math.cos(o.yaw) * 4 * out, o.z + Math.sin(o.yaw) * 4 * out)) continue;
      const { a, p } = g;
      Object.assign(p, { x, z });
      Object.assign(g.dora, { x, z });
      g.ax = x;
      g.az = z;
      for (let i = 0, m = 0; i < a.n; i++)
        if (a.mine[i]) {
          const d = 0.8 * Math.sqrt(++m);
          a.x[i] = x + Math.cos(m * 2.4) * d;
          a.z[i] = z + Math.sin(m * 2.4) * d;
        }
      // eight directions are all that arrows have: the one that comes nearest to the door
      const w = Math.round(Math.atan2(o.z - z, o.x - x) / (Math.PI / 4)) * (Math.PI / 4),
        go = { ...NONE, x: Math.sign(Math.round(Math.cos(w) * 2)), z: Math.sign(Math.round(Math.sin(w) * 2)), hold: true };
      for (let i = 0; i < 66; i++) step(g, { ...NONE, hold: true });
      g.ev = [];
      const had = [];
      let word = '';
      for (let i = 0; i < 110; i++) {
        g.ev = [];
        const inp = { ...go, deed: i === 6 };
        step(g, inp);
        speak(g, v, inp, 1 / 60);
        for (const e of g.ev) if (ANSWER.includes(e.type)) had.push(e.type);
        const t = shown(g, v).word?.text;
        if (t && t !== `${id}  ${PLACES[id].name}`) word = t;
      }
      assert.ok(had.length, `place ${id}, door ${o.i}, from ${x.toFixed(0)},${z.toFixed(0)}: the bull charges and nothing happens`);
      if (had[0] === 'clang') assert.ok(word, `place ${id}, door ${o.i}, from ${x.toFixed(0)},${z.toFixed(0)}: thrown back without a word`);
      done++;
      tally[had[0]] = 1 + (tally[had[0]] ?? 0);
      if (o.i >= 0 && Math.abs(off) > o.w && had.includes('break')) beside++;
    }
    console.log(`place ${id}, ${o.i < 0 ? 'the gate' : `door ${o.i}`} (${o.how}): ${done} charges, all answered, ${beside} from beside it broke it`);
  }
}
console.log('every charge has an answer', JSON.stringify(tally));
