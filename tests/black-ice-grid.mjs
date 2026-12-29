// Black Ice: the cutting, on random paths. What must go and what must stay is worked out here with point-in-polygon on
// the drawn path itself, not with the grid's own flood fill. Compile first: see the top of docs/black-ice.md.
import './black-ice-fresh.mjs';
import assert from 'node:assert/strict';
import { IceGrid, CELL, ICE, CUT, WATER, LAND, SLAB, MAX_SLAB, rasterLine, outlines, signedArea } from '../.checks/black-ice-grid.js';
let n = 0; const ok = (v, m) => { assert.ok(v, m); n++; };
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const W = 34, D = 24, lake = () => new IceGrid(W, D, (x, z) => ((x - 17) / 16) ** 4 + ((z - 12) / 11) ** 4 < 1);
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const toLine = (p, x, z, closed = true) => { let m = 1e9; for (let i = closed ? 0 : 1; i < p.length; i++) { const [ax, az] = p[(i + p.length - 1) % p.length], [bx, bz] = p[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return m; };
let sid = 0;
/** draw it the way the game does: about 10 cm at a time, resolving after every step, holes opening as they are made */
const draw = (g, p, closed = true) => {
  const got = [], s = ++sid; let dist = 0; const pts = closed ? [...p, p[0]] : p;
  for (let k = 1; k < pts.length; k++) {
    const [ax, az] = pts[k - 1], [bx, bz] = pts[k], L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(L / 0.1));
    for (let i = 0; i < m; i++) { dist += L / m; if (!g.cut(rasterLine(g.w, g.h, ax + ((bx - ax) * i) / m, az + ((bz - az) * i) / m, ax + ((bx - ax) * (i + 1)) / m, az + ((bz - az) * (i + 1)) / m), s, dist)) continue; const r = g.resolve(); got.push(...r.pieces); g.lost = (g.lost ?? 0) + r.crumbs.length; }
  }
  return got;
};
const count = (g, s) => { let k = 0; for (let c = 0; c < g.n; c++) if (g.st[c] === s) k++; return k; };
/** nothing left hanging: every piece of ice is the largest part of what it was, so a second look finds nothing new */
const settled = (g, m) => { const r = g.resolve(); ok(r.pieces.length === 0, m); };
const noOverlap = (g, got, m) => { const seen = new Set(); let all = 0; for (const p of got) { ok(Math.abs(p.area - p.cells.length * CELL * CELL) < 1e-6, `${m}: area`); for (const c of p.cells) { seen.add(c); all++; } } ok(seen.size === all, `${m}: no cell is in two slabs`); ok(all === count(g, SLAB) + count(g, WATER) - (g.lost ?? 0), `${m}: every cell that left is in a slab, or was a sliver`); };

// ---- a line that never closes takes nothing with it ----
for (let s = 1; s <= 40; s++) {
  const r = rng(s), g = lake(), a = g.area(); let x = 8 + r() * 18, z = 7 + r() * 10; const p = [[x, z]], h = r() * 6.28; for (let k = 0; k < 6; k++) { const t = h + (r() - 0.5) * 1.2; x += Math.cos(t) * 0.9; z += Math.sin(t) * 0.9; p.push([x, z]); }
  ok(draw(g, p, false).length === 0 && g.area() === a, `open path ${s} drops nothing`);
}
// ---- simple loops, axis-aligned, diagonal and wobbly: the inside goes, the outside stays ----
const blob = (r, cx, cz, rad, m = 24) => Array.from({ length: m }, (_, k) => { const a = (k / m) * Math.PI * 2, q = rad * (0.75 + 0.5 * r()); return [cx + Math.cos(a) * q, cz + Math.sin(a) * q]; });
const judge = (g, p, m, slack = 0.6) => { let bad = 0; for (let c = 0; c < g.n; c++) { const x = ((c % g.w) + 0.5) * CELL, z = (Math.floor(c / g.w) + 0.5) * CELL; if (g.was[c] !== ICE || toLine(p, x, z) < 0.3) continue; const gone = g.st[c] === SLAB || g.st[c] === WATER, should = inside(p, x, z); if (gone !== should && (should || toLine(p, x, z) > slack)) bad++; } ok(bad === 0, `${m}: ${bad} cells on the wrong side`); };
for (let s = 1; s <= 60; s++) {
  const r = rng(100 + s), g = lake(); g.was = g.st.slice(); const cx = 9 + r() * 16, cz = 8 + r() * 8, q = 1 + r() * 2.6, k = s % 3;
  const p = k === 0 ? [[cx - q, cz - q], [cx + q, cz - q], [cx + q, cz + q], [cx - q, cz + q]] : k === 1 ? [[cx, cz - q], [cx + q, cz], [cx, cz + q], [cx - q, cz]] : blob(r, cx, cz, q);
  const got = draw(g, p); ok(got.length >= 1, `loop ${s} drops`); judge(g, p, `loop ${s}`); noOverlap(g, got, `loop ${s}`); settled(g, `loop ${s} settles`);
}
// ---- figure eights, stars and scribbles ----
for (let s = 1; s <= 60; s++) {
  const r = rng(300 + s), g = lake(), a = g.area(), p = Array.from({ length: 5 + Math.floor(r() * 9) }, () => [11 + r() * 12, 7 + r() * 10]), got = draw(g, p);
  const lo = [1e9, 1e9], hi = [-1e9, -1e9]; for (const [x, z] of p) { lo[0] = Math.min(lo[0], x); lo[1] = Math.min(lo[1], z); hi[0] = Math.max(hi[0], x); hi[1] = Math.max(hi[1], z); }
  let odd = 0, far = 0; for (let c = 0; c < g.n; c++) { const x = ((c % g.w) + 0.5) * CELL, z = (Math.floor(c / g.w) + 0.5) * CELL, gone = g.st[c] === SLAB; if (inside(p, x, z) && toLine(p, x, z) > 0.4 && !gone) odd++; if ((x < lo[0] - 0.7 || x > hi[0] + 0.7 || z < lo[1] - 0.7 || z > hi[1] + 0.7) && gone) far++; }
  const total = got.reduce((q, b) => q + b.area, 0); if (Math.max(0, ...got.map((q) => q.area)) < MAX_SLAB * 0.6) ok(odd === 0, `scribble ${s}: ${odd} enclosed cells stayed`); ok(far === 0, `scribble ${s}: nothing outside it went`);
  noOverlap(g, got, `scribble ${s}`); settled(g, `scribble ${s} settles`); ok(total <= a, 'no more ice left than there was');
}
// ---- loops on loops: through old holes, across old lines, against the shore, twenty in a row on one lake ----
for (let s = 1; s <= 12; s++) {
  const r = rng(700 + s), g = lake(), got = []; const started = count(g, ICE);
  for (let k = 0; k < 20; k++) {
    const p = blob(r, 3 + r() * 28, 2.5 + r() * 19, 0.8 + r() * 2.8, 14), b = draw(g, p); got.push(...b); if (k % 2) for (const q of b) g.fill(q.cells, WATER);
    let odd = 0; for (let c = 0; c < g.n; c++) if (g.st[c] === ICE) { const x = ((c % g.w) + 0.5) * CELL, z = (Math.floor(c / g.w) + 0.5) * CELL; if (inside(p, x, z) && toLine(p, x, z) > 0.35) odd++; }
    ok(odd === 0, `lake ${s}, loop ${k}: ${odd} cells inside the loop stayed up`);
  }
  noOverlap(g, got, `lake ${s}`); settled(g, `lake ${s} settles`); ok(count(g, ICE) + count(g, CUT) + count(g, SLAB) + count(g, WATER) === started, `lake ${s}: every cell is ice, cut, slab or water`);
}
// ---- an arc from shore to shore, and from hole to hole, drops what it cuts off (the smaller side) ----
{ const g = lake(), got = draw(g, [[0.2, 9], [5, 9], [5, 15], [0.2, 15]], false); ok(got.length >= 1 && got[0].area > 15 && g.state(3, 12) === SLAB && g.state(17, 12) === ICE, 'shore to shore'); }
{ const g = lake(); draw(g, [[10, 10], [12, 10], [12, 14], [10, 14]]).forEach((p) => g.fill(p.cells, WATER)); draw(g, [[16, 10], [18, 10], [18, 14], [16, 14]]).forEach((p) => g.fill(p.cells, WATER)); const a = draw(g, [[12, 11], [16, 11]], false), b = draw(g, [[16, 13], [12, 13]], false); ok(a.length === 0 && b.length === 1 && Math.abs(b[0].area - 8) < 1.5, 'hole to hole: the bridge between two holes goes'); }
{ const g = lake(), got = draw(g, [[17, 0.2], [17, 23.8]], false); ok(got.length === 0, 'half the lake is too big to tip'); const r = draw(g, [[20, 8], [23, 8], [23, 11], [20, 11]]); ok(r.length === 1 && g.state(27, 12) === ICE, 'and a loop in that half still works'); }
// ---- the crack running ahead: the last metre and a half closes itself, and only when that frees something ----
for (let s = 1; s <= 40; s++) {
  const r = rng(900 + s), g = lake(), cx = 9 + r() * 16, cz = 8 + r() * 8, q = 1.4 + r() * 2, a0 = r() * 6.28, gap = 1.3 / q, m = 30, p = []; for (let k = 0; k <= m; k++) { const a = a0 + ((Math.PI * 2 - gap) * k) / m; p.push([cx + Math.cos(a) * q, cz + Math.sin(a) * q]); }
  const got = draw(g, p, false), end = p.at(-1), L = q * (Math.PI * 2 - gap); ok(got.length === 0, `gap ${s} is open`); const e = g.nearestEdge(end[0], end[1], 1.6, { stroke: sid, dist: L, skip: 3 }); ok(e, `gap ${s}: an edge in reach`);
  ok(g.tryJoin(end[0], end[1], e.x, e.z, sid, L, 0.6), `gap ${s} joins`); const f = g.resolve(); ok(f.pieces.length >= 1 && Math.abs(f.pieces[0].area - Math.PI * q * q) < 2.5 + q, `gap ${s}: the loop goes`);
}
{ const g = lake(); draw(g, [[10, 10], [14, 10]], false); const v = g.version, was = g.st.slice(); ok(!g.tryJoin(14, 10, 14, 11.2, 999, 4, 0.6) && g.version === v && was.every((b, c) => b === g.st[c]), 'a join that frees nothing leaves no mark'); }
// ---- the quick answer (are both ends of the crack joined already?) never disagrees with the slow one (relabel the lake) ----
{ let yes = 0, no = 0; for (let s = 1; s <= 90; s++) { const r = rng(2000 + s), g = lake(); for (let k = 0; k < 4; k++) draw(g, blob(r, 6 + r() * 22, 5 + r() * 14, 0.8 + r() * 2, 12), r() < 0.5).forEach((p) => r() < 0.6 && g.fill(p.cells, WATER)); if (s % 4 === 0) { const x = 6 + r() * 22; g.heal((c) => (c % g.w) * CELL > x); }
  // a loop left open, tried at its gap and at places where nothing should come of it
  const p = blob(r, 8 + r() * 18, 6 + r() * 12, 1.4 + r() * 1.6, 16); draw(g, p, false); const tries = [[p.at(-1), p[0]], [p[4], p[9]], [p[0], [p[0][0] + 2, p[0][1] - 1]], [p.at(-1), [3 + r() * 28, 3 + r() * 18]]];
  for (const [k, [a, b]] of tries.entries()) { const cells = rasterLine(g.w, g.h, a[0], a[1], b[0], b[1]); if (g.st[cells[0]] === ICE) continue; let end = -1, to = -1; for (let i = 7; i < cells.length && to < 0; i++) for (const d of [0, 1, -1, g.w, -g.w, g.w + 1, g.w - 1, -g.w + 1, -g.w - 1]) if (g.st[cells[i] + d] !== ICE) { end = i; to = cells[i] + d; break; } if (to < 0) continue; const run = [...cells.slice(0, end + 1), to], c = g.save(), slow = g.tryCells(run, 9999, 1, 0.6); g.load(c); if (slow) yes++; else no++; if (slow) ok(g.joined(run[0], run.at(-1)), `gate ${s}/${k}: the slow way frees a piece where the quick way says it cannot`); else n++; } }
  ok(yes > 60 && no > 60, `both answers came up (${yes} yes, ${no} no)`); }
// ---- what the polisher does: a rubbed-out line is ice again, and joins up ----
{ const g = lake(), a = g.area(); draw(g, [[10, 8], [16, 8], [16, 14], [10, 14]], false); const k = g.healed; ok(g.heal(() => true) > 100 && g.healed === k + 1 && count(g, CUT) === 0 && g.area() === a, 'a line rubbed out is ice again'); ok(draw(g, [[10, 14], [10, 8]], false).length === 0, 'and closing the old loop frees nothing'); }
// ---- a sliver beside a hole crumbles; it never becomes a piece, and it never ends the line ----
{ const g = lake(); draw(g, [[10, 8], [14, 8], [14, 12], [10, 12]]).forEach((p) => g.fill(p.cells, WATER)); const got = draw(g, [[14.3, 7.4], [14.3, 12.6], [13.6, 12.6]], false); ok(got.every((p) => p.area > 0.6), 'cutting along an old hole drops no slivers'); const more = draw(g, [[14.3, 12.6], [17, 12.6], [17, 7.4], [14.3, 7.4]], false); ok(got.length + more.length >= 1, 'and the loop beside it still closes'); }
// ---- walking routes only use steps that can be walked ----
{ let steps = 0; for (let s = 1; s <= 12; s++) { const r = rng(3000 + s), g = lake(); for (let k = 0; k < 9; k++) draw(g, blob(r, 5 + r() * 24, 4 + r() * 16, 1 + r() * 2, 12)).forEach((p) => g.fill(p.cells, WATER)); let x = 0, z = 0; do { x = 4 + r() * 26; z = 3 + r() * 18; } while (!g.can(x, z, 0.5)); const f = g.field(x, z, 0.5); for (let t = 0; t < 12; t++) { let a = 0, b = 0; do { a = 4 + r() * 26; b = 3 + r() * 18; } while (!g.can(a, b, 0.5)); if (g.heading(f, a, b, 0.5) === null) continue; let wt = 0, p = null; for (let k = 0; k < 1500 && Math.hypot(x - a, z - b) > 0.7; k++) { if (!p || --wt < 0 || Math.hypot(p.x - a, p.z - b) < 0.12) { p = g.onward(f, a, b, 0.5); wt = 24; } if (!p) break; const L = Math.hypot(p.x - a, p.z - b) || 1; a += ((p.x - a) / L) * Math.min(L, 0.07); b += ((p.z - b) / L) * Math.min(L, 0.07); } steps++; ok(Math.hypot(x - a, z - b) < 1.6, `route ${s}/${t} arrives (${Math.hypot(x - a, z - b).toFixed(1)} m short)`); } } ok(steps > 40, 'enough routes tried'); }
// ---- the outlines: closed, the right way round, and the slab's edge is the hole's edge ----
for (let s = 1; s <= 30; s++) {
  const r = rng(1200 + s), g = lake(), [q] = draw(g, blob(r, 17, 12, 1 + r() * 3)); const own = new Set(q.cells); const f = outlines((i, j) => +own.has(j * g.w + i), 0, 0, g.w - 1, g.h - 1), hole = outlines((i, j) => (i < 0 || j < 0 || i >= g.w || j >= g.h ? 1 : +(g.st[j * g.w + i] !== SLAB)), 0, 0, g.w - 1, g.h - 1);
  const A = Math.abs(f.reduce((t, l) => t + signedArea(l), 0)); ok(f.length === 1 && Math.abs(A - q.area) < 0.12 * q.area + 0.3, `outline ${s}: area ${A.toFixed(2)} of ${q.area.toFixed(2)}`);
  const near = f[0].every(([x, z]) => hole.some((l) => l.some(([a, b]) => Math.hypot(a - x, b - z) < 1e-3))); ok(near, `outline ${s}: the slab fits its hole`); ok(Math.sign(signedArea(f[0])) === Math.sign(-signedArea(hole.find((l) => l.some(([a, b]) => Math.hypot(a - f[0][0][0], b - f[0][0][1]) < 1e-3)))), `outline ${s}: opposite ways round`);
}
{ const g = lake(), t = process.hrtime.bigint(); for (let k = 0; k < 200; k++) { g.cut([g.at(17, 12) + k], 1, k); g.resolve(); } const ms = Number(process.hrtime.bigint() - t) / 2e8; ok(ms < 4, `resolving takes ${ms.toFixed(2)} ms`); console.log(`resolve: ${ms.toFixed(2)} ms`); }
console.log(`black-ice grid: ${n} checks passed`);
