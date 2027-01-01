// Definitely Not Sheep: flight is honest. What one sees is what stops one, and letting go drops them where they are. Everything here is
// asked of the places of things, never of the words. Each rule counts its own faults. CHECKS=<folder> asks another state of the rules.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const dir = pathToFileURL(resolve(process.env.CHECKS || '.checks')).href,
  F = await import(`${dir}/sheep-field.js`),
  { CHUTE, HERD, NONE, create, landing, step } = await import(`${dir}/sheep-game.js`),
  { noLand } = F;
// (--short: fewer sizes of flock and fewer directions, and every kind of flight)
const SHORT = process.argv.includes('--short');
const { hypot, cos, sin, PI, max, abs, atan2 } = Math;
const D8 = [
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1],
];
const meadow = () => create(5, { start: 120 });
/** as high as it is drawn */
const drawn = (f, x, z) => {
  if (F.top) return F.top(f, x, z);
  if (hypot(x - f.rock.x, z - f.rock.z) < f.rock.r) return 23;
  return F.inBarn(f, x, z, 1) ? 13.6 : 0;
};
/** a bird of n sheep that has stood up there, looking along d */
const stand = (x, z, d, n = 300) => {
  const g = create(5, { start: n }),
    y = atan2(d[1], d[0]);
  g.packs = [];
  g.kind = 2;
  Object.assign(g.p, { x, z, yaw: y, vx: 0, vz: 0 });
  Object.assign(g.dora, { x, z });
  g.safe = { x, z };
  g.ax = x;
  g.az = z;
  let j = 0;
  for (let i = 0; i < g.a.n; i++)
    if (g.a.mine[i]) {
      const r = 0.55 * Math.sqrt(++j);
      g.a.x[i] = x + cos(j * 2.4) * r;
      g.a.z[i] = z + sin(j * 2.4) * r;
    }
  for (let i = 0; i < 70; i++) step(g, { ...NONE, hold: true });
  g.p.yaw = y;
  return g;
};
let bad = 0;
const rules = {},
  first = {};
const fault = (name, no, say) => {
  rules[name] ??= [0, 0];
  rules[name][1]++;
  if (!no) return;
  rules[name][0]++;
  first[name] ??= say;
};
const tell = (title, more = '') => {
  console.log(`${title} ${more}`);
  for (const [k, [n, all]] of Object.entries(rules)) {
    console.log(`  ${n ? 'NOT' : 'ok '} ${k}: ${n} of ${all}${n ? `, first: ${first[k]}` : ''}`);
    if (n) bad++;
    delete rules[k];
  }
};
const at = (g) => `${g.p.x.toFixed(0)}, ${g.p.z.toFixed(0)}, ${g.b.alt.toFixed(1)} high`;

// ---- the bird that is in the thorns can leave ----
{
  let long = 0;
  for (const n of SHORT ? [120, 600] : [120, 300, 600])
    for (const [ox, oz] of [
      [-1, 1],
      [8, 0],
      [-7, -6],
    ])
      for (const d of D8) {
        const h = meadow().f.rock.hollow,
          g = stand(h.x + ox, h.z + oz, d, n),
          say = `${n} from ${ox},${oz} to ${d}`;
        let down = 0,
          still = 0,
          shy = 0,
          ring = 0,
          air = 0;
        for (let i = 0; i < 480 && !down; i++) {
          g.ev = [];
          const x = g.p.x,
            z = g.p.z,
            y = g.b.alt;
          step(g, { ...NONE, x: d[0], z: d[1], hold: true, deed: i === 0 });
          if (g.ev.some((e) => e.type === 'touch')) down = i;
          if (g.b.alt > 3) {
            air++;
            if (landing(g)) ring++;
            if (!g.stop && hypot(g.p.x - x, g.p.z - z, g.b.alt - y) < 0.05) still++;
          }
          if (g.ev.some((e) => e.type === 'shy' || e.type === 'clang')) shy ||= i;
        }
        fault('nothing throws it back', shy, `${say} at ${at(g)}`);
        fault('it comes down within 8 s', !down, `${say}, still at ${at(g)}`);
        fault('it is out then', F.inRock(g.f, g.p.x, g.p.z) !== 0, `${say}: ${at(g)}`);
        fault('it never stands still in the air', still > 30, `${say}: ${still} ticks`);
        fault('the ring is there', ring < air * 0.9, `${say}: ${ring} of ${air} ticks`);
        long = max(long, down);
      }
  tell('out of the thorns as a bird', `(the longest ${(long / 60).toFixed(1)} s)`);
}
// ---- letting go in the air ----
{
  let c = 0,
    far = 0,
    slow = 0;
  for (const n of SHORT ? [300] : [120, 500])
    for (const [where, x, z, dirs] of [
      ['the island', -44, 52, D8],
      ['the brink', -44, 16, D8],
      ['the meadow', 20, 0, D8],
      ['the barn', -48, -4, D8],
      ['the rock', 46, -14, D8],
      ['the rock from the north', 84, -74, D8],
      ['the thorns', 90, -41, D8],
      ['the fence', 100, 62, D8],
    ])
      for (const d of dirs)
        for (const when of [12, 18, 24, 40, 60, 85, 110]) {
          const g = stand(x, z, d, n);
          for (let i = 0; i < when; i++) step(g, { ...NONE, x: d[0], z: d[1], hold: true, deed: i === 0 });
          if (g.b.alt < 0.6) continue;
          const p0 = { x: g.p.x, z: g.p.z },
            v = hypot(g.p.vx, g.p.vz),
            u = v > 1 ? { x: g.p.vx / v, z: g.p.vz / v } : { x: cos(g.p.yaw), z: sin(g.p.yaw) },
            low = g.b.alt < 2.5,
            o = landing(g),
            firm = !noLand(g.f, p0.x, p0.z),
            say = `${n} at ${where} to ${d} after ${when} ticks, ${at(g)}`;
          g.ev = [];
          step(g, { ...NONE, x: d[0], z: d[1] });
          let air = 0,
            t = 0;
          for (let i = 0; i < g.a.n; i++) if (g.a.mine[i] && g.a.st[i] === CHUTE) air++;
          if (!low || !firm) fault('each has a parachute', air < n * 0.95, `${say}: ${air}`);
          let jump = 0;
          for (; t < 300 && (g.drop > 0 || !t); t++) {
            const X = g.p.x,
              Z = g.p.z;
            step(g, NONE);
            jump = max(jump, hypot(g.p.x - X, g.p.z - Z));
          }
          for (let i = 0; i < 20; i++) step(g, NONE);
          const on = (g.p.x - p0.x) * u.x + (g.p.z - p0.z) * u.z,
            off = hypot(g.p.x - p0.x, g.p.z - p0.z),
            // the ring that was on the ground when she let go
            ring = o && hypot(g.p.x - o.x, g.p.z - o.z) < 4;
          fault('never back towards the start', on < -3 && !ring, `${say}: ${(-on).toFixed(0)} m back`);
          if (firm) fault('over firm ground: down where they are', off > 8, `${say}: ${off.toFixed(0)} m away`);
          fault('down on firm ground', noLand(g.f, g.p.x, g.p.z), `${say}: ${at(g)}`);
          fault('nobody is torn from one place to another', jump > 1, `${say}: ${jump.toFixed(1)} m in one tick`);
          for (let i = 0; i < 50; i++) step(g, NONE);
          let gone = 0;
          for (let i = 0; i < g.a.n; i++) if (g.a.mine[i] && g.a.st[i] === HERD && hypot(g.a.x[i] - g.p.x, g.a.z[i] - g.p.z) > g.R + 12) gone++;
          fault('all of them come down beside her', gone > n * 0.03 || g.count < n * 0.97, `${say}: ${gone} elsewhere, ${g.count} with her`);
          far = max(far, off);
          slow = max(slow, t);
          c++;
        }
  tell('letting go in the air', `(${c} times, the furthest drift ${far.toFixed(0)} m, the longest ${(slow / 60).toFixed(1)} s)`);
}
// ---- whatever stops a bird is drawn higher than the bird ----
{
  let c = 0;
  for (const n of SHORT ? [120, 1200] : [120, 300, 600, 1200])
    for (let k = 0; k < 24; k += SHORT ? 2 : 1) {
      const q = (k * PI) / 12,
        d = [cos(q), sin(q)];
      for (const [x, z] of [
        [-40, 0],
        [30, -10],
        [-76, 14],
        [60, 40],
      ]) {
        const g = stand(x, z, d, n);
        let w = 0;
        for (let i = 0; i < 420 && !w; i++) {
          g.ev = [];
          const X = g.p.x,
            Z = g.p.z,
            y = g.b.alt;
          step(g, { ...NONE, x: d[0], z: d[1], hold: true, deed: i === 0 });
          const went = (g.p.x - X) * d[0] + (g.p.z - Z) * d[1];
          if (g.b.alt > 0.6 && y > 0.6 && !g.stop && !g.b.gust && went < 0.12) {
            let h = 0;
            for (let r = 0; r < 12; r++) h = max(h, drawn(g.f, X + d[0] * r, Z + d[1] * r));
            fault('stopped only by what is higher', h < y, `${n} from ${x},${z}: ${at(g)}, drawn ${h.toFixed(1)}`);
          }
          if (g.b.alt > 1 && abs(g.p.x) < F.HX && drawn(g.f, g.p.x, g.p.z) > 0) fault('never inside anything', drawn(g.f, g.p.x, g.p.z) > g.b.alt + 0.6, `${n} from ${x},${z}: ${at(g)}, drawn ${drawn(g.f, g.p.x, g.p.z).toFixed(1)}`);
          if (g.ev.some((e) => e.type === 'touch')) w = 1;
        }
        fault('every flight ends on the ground', !w, `${n} from ${x},${z} to ${((q * 180) / PI).toFixed(0)}: ${at(g)}`);
        c++;
      }
    }
  tell('across the meadow in every direction', `(${c} flights)`);
}
console.log(bad ? `${bad} rules broken` : 'flight is honest');
process.exitCode = bad ? 1 : 0;
