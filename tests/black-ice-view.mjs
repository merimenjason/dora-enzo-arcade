// Black Ice: the camera. A casual bot that knows only what is in the picture (and, of machines outside it, the direction
// that the arrows at the edge give) must finish every stage, and nothing may reach Dora that was not seen coming.
import './black-ice-fresh.mjs';
import assert from 'node:assert/strict';
import { BlackIce, TPS } from '../.checks/black-ice-game.js';
import { LAST } from '../.checks/black-ice-stages.js';
import { Bot } from '../.checks/black-ice-bot.js';
import { CAM, View } from '../.checks/black-ice-view.js';
const arg = (k, v) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? v), N = arg('n', 8), ASPECT = arg('aspect', 1280 / 690); let bad = 0, checks = 0;
const ok = (v, m) => { checks++; if (!v) { bad++; console.log('  NOT OK:', m); } };
{ // the arithmetic of the picture: the middle is the middle, further back shows more, and Dora is always well inside
  const v = new View(ASPECT); v.x = 10; v.z = 10; const m = v.at(10, 10); ok(Math.abs(m.x) < 1e-9 && Math.abs(m.y) < 1e-9, 'it looks at its focus'); const a = v.at(14, 7); v.wide = 1.3; const b = v.at(14, 7); ok(Math.abs(b.x) < Math.abs(a.x) && Math.abs(b.y) < Math.abs(a.y), 'further back shows more'); ok(v.at(10, 5).y > 0, 'north is up'); }
for (let s = 0; s <= LAST; s++) {
  let ring = null, pts = 0, off = 0, win = 0, ko = 0, T = 0, path = 0, zooms = 0, wide = 0, n = 0, px = 0, edge = 0, short = []; const winds = { in: 0, out: 0 }, hits = { in: 0, out: 0 }, runs = { in: 0, out: 0 };
  for (let seed = 1; seed <= N; seed++) {
    const g = new BlackIce({ stage: s, seed }), v = new View(ASPECT), b = new Bot(0, seed, v), first = new Map(); v.step(g, 1 / TPS); const was = new Map(); let yw = '';
    while (g.over !== 'win' && g.stats.ticks < 480 * TPS) {
      const ev = g.step(b.step(g)); v.step(g, 1 / TPS); n++; wide += v.wide; const p = v.at(g.dora.x, g.dora.z, 0.6); if (Math.abs(p.x) > 0.8 || Math.abs(p.y) > 0.8) edge++;
      { const u = v.at(g.dora.x, g.dora.z, 0), w = v.at(g.dora.x, g.dora.z, 1); px += ((w.y - u.y) / 2) * 690; }
      if (b.plan !== ring && b.cutting) { ring = b.plan; if (ring.length > 8) for (const q of ring) { pts++; if (!v.sees(q.x, q.z, 0, 1)) off++; } } // as her blade goes down: is all of the loop she means to cut in the picture?
      for (const k of g.drills) { const near = Math.hypot(k.x - g.dora.x, k.z - g.dora.z), on = v.sees(k.x, k.z, 0.5, 1); if (on && !first.has(k.id)) first.set(k.id, g.t ?? n); if (!on) first.delete(k.id); if (k.state === 'wind' && was.get(k.id) !== 'wind') winds[on ? 'in' : 'out']++; if (near < 2.7 && (k.state === 'chase' || k.state === 'wind') && !k.told) { k.told = true; short.push(on ? (n - (k.n0 ?? n)) / TPS : -1); } if (near > 4) k.told = false; if (on && !k.on) k.n0 = n; k.on = on; was.set(k.id, k.state); }
      if (ev.some((e) => e.k === 'hurt')) { const near = [...g.drills].filter((k) => k.state !== 'sunk').sort((a, c) => Math.hypot(a.x - g.dora.x, a.z - g.dora.z) - Math.hypot(c.x - g.dora.x, c.z - g.dora.z))[0] ?? g.yacht; hits[!near || v.sees(near.x, near.z, 0.5, 1.05) ? 'in' : 'out']++; }
      if (g.yacht) { if (g.yacht.state === 'charge' && yw !== 'charge') runs[v.sees(g.yacht.x, g.yacht.z, 0.5, 1) ? 'in' : 'out']++; yw = g.yacht.state; }
      if (g.over === 'ko' && g.overT > 60) { g.retry(); v.reset(); }
    }
    win += g.over === 'win'; ko += g.stats.retries; T += n / TPS; path += v.path; zooms += v.zooms;
  }
  const min = n / TPS / 60; short.sort((a, b) => a - b);
  console.log(`stage ${s + 1}: ${win}/${N} clear, ${ko} knock-outs, ${(n / TPS / N).toFixed(0)} s | ${(px / n).toFixed(0)} px a metre, ${((wide / n) * CAM.dist).toFixed(1)} m back | ${(path / min).toFixed(0)} m and ${(zooms / min).toFixed(1)} zooms a minute | she is near the rim ${((edge / n) * 100).toFixed(1)}% | of the loops planned ${(100 - (off / Math.max(1, pts)) * 100).toFixed(1)}% in the picture | wind-ups seen ${winds.in}, unseen ${winds.out}; hits seen ${hits.in}, unseen ${hits.out}; the Baron's runs seen ${runs.in}, by arrow ${runs.out} | in the picture before it is on her: least ${short[0]?.toFixed(1) ?? '-'} s, one in twenty under ${short[Math.floor(short.length / 20)]?.toFixed(1) ?? '-'} s`);
  ok(win === N, `stage ${s + 1} is cleared by a bot that knows only the picture`); ok(winds.out === 0, `stage ${s + 1}: every wind-up is in the picture`); ok(runs.out <= 0.1 * (runs.in + runs.out), `stage ${s + 1}: the Baron is in the picture when he runs (${runs.out} not)`); ok(hits.out === 0, `stage ${s + 1}: nothing hits her from outside the picture`); ok(off / Math.max(1, pts) < 0.04, `stage ${s + 1}: a loop can be seen before it is cut`); ok(edge / n < 0.01, `stage ${s + 1}: she is well inside the picture`);
}
assert.equal(bad, 0, 'the camera hides something'); console.log(`black-ice view: ${checks} checks passed`);
