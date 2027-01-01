// Definitely Not Sheep: 1 pressed at every tenth of a second of a flight over every shut roof, from eight directions, with and without the
// longer wings: within 3 s the beast has fallen. And flights from everywhere to all sides, arrow held: none leaves the map, hangs in the air
// or stays up for ever (the wind once blew along a moat, and out of the world). node tests/sheep-plunge.mjs [--short]
import assert from 'node:assert/strict';
import { CRANE, BULL } from '../.checks/sheep-beast.js';
import { create, step, NONE } from '../.checks/sheep-game.js';
import { inBarn, inRock, noLand } from '../.checks/sheep-field.js';
import { PLACES, ROW } from '../.checks/sheep-places.js';
import { gearOf } from '../.checks/sheep-save.js';

const SHORT = process.argv.includes('--short'),
  { cos, sin, round, hypot, abs, max, PI } = Math;
let n = 0,
  fell = 0,
  tooLong = 0,
  out = 0;
const bad = [];
/** up she goes, `far` before the roof, and flies over it; 1 is pressed after t seconds */
function one(id, x, z, a, t, wings, count, keep) {
  const g = create(1, { place: PLACES[id], start: count, kinds: 3, gear: gearOf({ got: wings ? ['wings'] : [], hat: 0 }) }),
    dir = { x: round(cos(a)), z: round(sin(a)) };
  for (const k of g.packs) for (const w of k.w) w.st = 'gone';
  const l = hypot(dir.x, dir.z),
    x0 = x - (dir.x / l) * 30,
    z0 = z - (dir.z / l) * 30;
  Object.assign(g.p, { x: x0, z: z0 });
  Object.assign(g.dora, { x: x0, z: z0 });
  g.ax = x0;
  g.az = z0;
  for (let i = 0, m = 0; i < g.a.n; i++)
    if (g.a.mine[i]) {
      const d = 0.8 * Math.sqrt(++m);
      g.a.x[i] = x0 + cos(m * 2.4) * d;
      g.a.z[i] = z0 + sin(m * 2.4) * d;
    }
  for (let i = 0; i < 400 && !(g.b.on && g.b.t > g.b.T + 0.1); i++) step(g, { ...NONE, hold: true, pick: i ? -1 : CRANE });
  if (!g.b.on || hypot(g.p.x - x0, g.p.z - z0) > 12) return;
  n++;
  const at = `place ${id}, roof ${x} ${z}, from ${round((a * 180) / PI)}, ${t.toFixed(1)} s, ${count}${wings ? ', longer wings' : ''}${keep ? ', arrow held' : ''}`;
  let since = -1,
    done = false;
  for (let i = 0; i < 60 * (t + 9) && !done; i++) {
    const press = i === round(t * 60) + 1;
    if (press) since = 0;
    step(g, { ...NONE, ...(since < 0 || keep ? dir : {}), hold: true, deed: i === 0, pick: press ? BULL : -1 });
    const o = max(abs(g.p.x) - g.f.hx, abs(g.p.z) - g.f.hz);
    if (o > 17) {
      out++;
      bad.push(`${at}: ${o.toFixed(0)} outside after ${(since / 60).toFixed(1)}`);
      return;
    }
    if (since < 0) continue;
    since++;
    // it has come down, as whatever: then it obeys
    if (!g.b.alt) done = true;
  }
  if (g.ev.some((e) => e.type === 'slam') || g.b.kind === BULL) fell++;
  if (since > 180) {
    tooLong++;
    bad.push(`${at}: ${(since / 60).toFixed(1)} s in the air, over ${g.b.over}`);
  }
}
for (const id of [5, 9]) {
  const f = PLACES[id].field();
  for (const [i, b] of f.barns.entries()) {
    if (!b.roof) continue;
    // (every tenth of a second, all eight ways, both wings; how many they are and whether the arrow is held goes by turns)
    for (const wings of [false, true])
      for (let k = SHORT ? (i + wings) % 2 : 0; k < 8; k += SHORT ? 2 : 1)
        for (let j = SHORT ? (k + i) % 5 : 0; j < 24; j += SHORT ? 3 : 1) one(id, b.x, b.z, (k * PI) / 4, j / 10, wings, !SHORT && (j + k) % 4 > 1 ? 2165 : ROW[id], (j + i) % 2 === 0);
  }
}
// ---- from everywhere, to all sides ----
let any = 0,
  longest = 0,
  deaf = 0;
for (const [id, count] of SHORT ? [[9, 2165], [6, 1000]] : [[1, 300], [2, 400], [3, 600], [4, 700], [5, 1000], [6, 1000], [7, 1200], [8, 1500], [9, 1500], [9, 2165], [10, 2000]])
  for (const wings of SHORT ? [false] : [false, true]) {
    const g = create(1, { place: PLACES[id], start: count, kinds: 3, gear: gearOf({ got: wings ? ['wings'] : [], hat: 0 }) }),
      f = g.f,
      gap = SHORT ? 32 : 24;
    for (const k of g.packs) for (const w of k.w) w.st = 'gone';
    for (let i = 0; i < 300; i++) step(g, { ...NONE, hold: true, pick: i ? -1 : CRANE });
    for (let x = 8 - f.hx; x < f.hx - 6; x += gap)
      for (let z = 8 - f.hz; z < f.hz - 6; z += gap)
        for (let k = 0; k < 8; k++) {
          if (noLand(f, x, z) || inRock(f, x, z) || inBarn(f, x, z, 6)) continue;
          const a = (k * PI) / 4;
          // (one beast, set down again and again)
          Object.assign(g.p, { x, z, vx: 0, vz: 0, yaw: a });
          Object.assign(g.safe, { x, z });
          Object.assign(g.b, { alt: 0, altv: 0, deed: 0, cool: 0, gust: 0, over: -1 });
          g.drop = 0;
          let t = 0,
            o = 0,
            up = false,
            still = 0,
            hung = 0,
            blown = 0,
            wind = 0;
          for (; t < 1200; t++) {
            g.ev = [];
            step(g, { ...NONE, x: round(cos(a)), z: round(sin(a)), hold: true, deed: t === 0, pick: CRANE });
            if (g.b.alt > 0) up = true;
            if (up ? !g.b.alt || !g.b.on : t > 30) break;
            o = max(o, abs(g.p.x) - f.hx, abs(g.p.z) - f.hz);
            still = hypot(g.p.vx, g.p.vz) < 2 && t > 30 ? still + 1 : 0;
            hung = max(hung, still);
            // (as long as the wind has it no key counts)
            blown = g.b.gust > 0 ? blown + 1 : 0;
            wind = max(wind, blown);
          }
          if (!up) continue;
          any++;
          longest = max(longest, t / 60);
          deaf = max(deaf, wind / 60);
          // (from island to island right across the widest place is 14 s, and steered all the way)
          if (o > 17 || hung > 75 || wind > 240 || t > 900) bad.push(`place ${id}, ${count}${wings ? ', longer wings' : ''}, from ${x} ${z} to ${k * 45}: ${o.toFixed(0)} outside, hung ${(hung / 60).toFixed(1)} s, in the wind ${(wind / 60).toFixed(1)} s, ${(t / 60).toFixed(1)} s in all`);
        }
  }
console.log(`${any} more from everywhere, the longest ${longest.toFixed(1)} s, at most ${deaf.toFixed(1)} s of it in the wind`);
console.log(`${n} flights, ${fell} ended as a bull, ${tooLong} too long in the air, ${out} outside`);
console.log(bad.slice(0, 20).join('\n'));
assert.equal(bad.length, 0);
