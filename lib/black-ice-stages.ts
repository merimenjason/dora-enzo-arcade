// Black Ice: the six stages. Each is a lake outline, a setup and a script stepped every tick; the script owns the goal
// line, the ring that shows where to cut, and who says what. One new thing a stage: 1 a loop, 2 something heavy that
// chases you, 3 your own slab as a bridge that iron cannot use twice, 4 thieves who take no notice of you, so the piece
// must be there before they are, 5 a machine drawn by open lines, 6 the Baron, who runs straight at you.
// Nothing waits for the thing before it to finish sinking: the next one is already on its way.
import { CELL, CUT, FLOE, ICE, WATER } from './black-ice-grid.js';
import { clearRun, YACHT } from './black-ice-iron.js';
import { JUMPS, type BlackIce, type Slab, type Drill } from './black-ice-game.js';

export interface Dock { x: number; z: number; yaw: number; wx: number }
export interface Stage {
  name: string; sub: string; card: string[]; w: number; d: number; start: [number, number]; face?: number; par: number; drillPace?: number;
  lake: (x: number, z: number) => boolean; rim: (x: number, z: number) => number; setup: (g: BlackIce) => void; update: (g: BlackIce) => void;
  /** iron cut off from her waits on its own side instead of winding down */
  patient?: boolean; /** there is iron about in numbers: Enzo explains the tea */ waves?: boolean;
  /** ticks the polisher takes over the very first line: too short to get round it, so that she sees one go */ firstRub?: number;
  /** the last of a wave winds itself up and comes at a run */ hurry?: boolean;
  /** true while the yacht should wait before taking aim */
  hold?: (g: BlackIce) => boolean; floe?: (g: BlackIce, s: Slab, own: Set<number>) => boolean; dock?: (g: BlackIce, s: Slab) => Dock; docked?: (g: BlackIce, s: Slab) => void; enzo?: (g: BlackIce) => { x: number; z: number } | null;
}
/** a lake that fills its box but for a rim of about a metre: rounder for a small `p`, and with headlands of snow running out
 *  into it, each [x, z, r]. Smooth everywhere, so that the shore is a curve */
const lake = (w: number, d: number, ph: number, p = 3, heads: [number, number, number][] = []) => {
  /** metres out from the ice's edge, near enough: negative on the lake, for the scene to pile its snow by */
  const rim = (x: number, z: number) => {
    const u = (x - w / 2) / (w / 2 - 0.7), v = (z - d / 2) / (d / 2 - 0.7), a = Math.atan2(v, u); let r = ((Math.abs(u) ** p + Math.abs(v) ** p) ** (1 / p) - 0.955 - 0.028 * Math.sin(a * 3 + ph) - 0.017 * Math.sin(a * 7 + ph * 2)) * (d / 2);
    for (const [hx, hz, hr] of heads) { const q = hr - Math.hypot(x - hx, z - hz), k = Math.max(0, 1.6 - Math.abs(r - q)) / 1.6; r = Math.max(r, q) + k * k * 0.4; } return r;
  };
  return { rim, lake: (x: number, z: number) => rim(x, z) < 0 };
};
const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz);
const goal = (g: BlackIce, text: string, kind: BlackIce['goal']['kind'], at?: { x: number; z: number; r?: number }, done = 0, of = 0, unit = 'pups') => { const q = g.goal; q.text = text; q.unit = unit; q.kind = kind; q.x = at?.x ?? g.dora.x; q.z = at?.z ?? g.dora.z; q.r = at?.r ?? 0; q.done = done; q.of = of; };
const win = (g: BlackIce) => { if (g.over) return; if (g.dora.state === 'hop') return; g.over = 'win'; g.overT = 0; g.dora.state = 'cheer'; g.dora.t = 0; g.dora.cutting = false; g.ring = null; g.emit({ k: 'win' }); };
const aboard = (g: BlackIce) => g.pups.filter((p) => p.state === 'aboard').length;
/** pups still under the ice with nothing cut round them */
const below = (g: BlackIce) => g.pups.filter((p) => p.state === 'under' && !g.slabs.some((s) => s.pups.includes(p.id)));
/** whole ice with r metres of room, as near (x, z) as there is, and not on top of Dora */
const room = (g: BlackIce, x: number, z: number, r = 2.4, far = 5) => { for (let q = 0; q < 14; q += 0.5) for (let k = 0; k < (q ? 20 : 1); k++) { const a = (k / 20) * Math.PI * 2, u = x + Math.cos(a) * q, v = z + Math.sin(a) * q; if (g.grid.can(u, v, r) && g.grid.can(u, v, r * 0.5) && g.grid.state(u, v) === ICE && dist(u, v, g.dora.x, g.dora.z) > far) return { x: u, z: v }; } return { x, z }; };
/** firm ice beside the sturgeon for the yacht, as far from Dora and Enzo as there is */
const ashore = (g: BlackIce, x: number, z: number) => { let best = { x: x + 1.2, z: z + (z > 12 ? -5.2 : 5.2) }, bs = -1e9; for (let r = 4.6; r <= 9; r += 0.6) for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2, u = x + Math.sin(a) * r, v = z + Math.cos(a) * r, clear = Math.min(5, dist(u, v, g.dora.x, g.dora.z), dist(u, v, g.enzo.x, g.enzo.z) + 1), s = clear * 2 - r * 0.7 - Math.abs(Math.sin(a)) * 1.5; if (s > bs && g.grid.can(u, v, 1.3)) { bs = s; best = { x: u, z: v }; } } return best; };
const nearest = (g: BlackIce, of: Drill['kind'][]) => { let near: Drill | null = null; for (const q of g.drills) if (of.includes(q.kind) && q.state !== 'sunk' && q.state !== 'doomed' && q.state !== 'gone' && (!near || dist(q.x, q.z, g.dora.x, g.dora.z) < dist(near.x, near.z, g.dora.x, g.dora.z))) near = q; return near; };
/** the bearing, from the middle of the lake, of the shore behind (x, z) as seen from Dora: where a newcomer has furthest to come */
const across = (g: BlackIce) => Math.atan2(g.stage.d / 2 - g.dora.z, g.stage.w / 2 - g.dora.x);
const JOIN = (g: BlackIce) => (g.loose?.end ? 'Go on from the ring, SPACE held, to any edge' : 'Join it up: skate back to the ring, SPACE held');
const open = (g: BlackIce) => g.openTries > 0 && !!g.loose && !g.dora.cutting;

// ---- 1: Breathing holes ----
const holes: Stage = {
  name: 'Breathing holes', sub: 'Lake Baikal, February', w: 30, d: 21, start: [8, 13], face: 1.2, par: 0.72,
  card: ['The ice is a metre thick and clear as glass.', 'Eight baby seals are stuck underneath, and they need air.'],
  ...lake(30, 21, 0.6, 2.5, [[23.5, -0.6, 3.4]]),
  setup: (g) => { g.addPup(14.5, 9.8, 'still'); },
  update: (g) => {
    const left = below(g), p = left[0], of = 8, got = g.pups.length - left.length, d = g.dora; g.ring = null;
    if (g.beat === 0) { goal(g, 'Skate to the seal under the ice', 'pup', p, 0, of); if (p) g.ring = { x: p.x, z: p.z, r: 2.1 }; if (g.beatT === 50) g.say('enzo', 'Dora! There\'s a pup under there. It can\'t find a hole.'); if (!p || dist(d.x, d.z, p.x, p.z) < 4.2 || d.cutting) { g.next(); g.say('dora', 'Then I\'ll make it one.'); } }
    else if (g.beat === 1) { goal(g, open(g) ? JOIN(g) : 'Hold SPACE and skate all the way round it', 'pup', p, got, of); if (p) g.ring = { x: p.x, z: p.z, r: 2.1 }; else { g.next(); const at = room(g, 20.5, 12, 3); g.addPup(at.x, at.z, 'circle', 1.5); g.checkpoint(); g.passGiant(-7, 17, 38, 6, 330); } }
    else if (g.beat === 2) { if (g.beatT === 50) g.say('enzo', 'Did the lake just... move?'); if (g.beatT === 230 && p) g.say('enzo', 'Another pup! It\'s going round and round.'); goal(g, open(g) ? JOIN(g) : 'It won\'t sit still: cut a bigger loop', 'pup', p, got, of); if (!p) { g.next(); const at = room(g, d.x < 15 ? 23 : 8, 8, 2); g.addPup(at.x, at.z, 'follow'); g.checkpoint(); } }
    else if (g.beat === 3) { if (p && dist(p.x, p.z, d.x, d.z) < 3) g.once('tail', 'dora', 'That one\'s following me!'); goal(g, open(g) ? JOIN(g) : p && dist(p.x, p.z, d.x, d.z) > 6 ? 'Here comes another' : 'It swims after you: draw a wide loop and it will cut the corner', 'pup', p, got, of); if (!p) { g.next(); /* two close to the southern shore */ const side = d.x < 15 ? 1 : -1, by = (x: number) => { let z = 19.5; while (z > 12 && (g.stage.rim(x, z) > -1.7 || !g.grid.can(x, z, 0.5))) z -= 0.2; return { x, z }; }, at = by(15 + side * 2.5), on = by(15 + side * 5.7); g.addPup(at.x, at.z, 'still'); g.addPup(on.x, on.z, 'still'); g.checkpoint(); } }
    else if (g.beat === 4) { if (g.beatT === 60) g.say('enzo', 'Two by the shore! The snow is an edge too, so start there and end there.'); if (p && !d.cutting) g.ring = { x: p.x, z: p.z, r: 2 }; goal(g, open(g) ? JOIN(g) : left.length > 1 ? 'Cut from the snow, round them, and back to the snow' : 'And the other one', 'pup', p, got, of); if (!p) { g.next(); const at = room(g, d.x < 15 ? 22 : 8, d.z < 10 ? 13.5 : 7.5, 3, 6); for (let k = 0; k < 3; k++) { const q = g.addPup(at.x, at.z, 'circle', 1.7); q.t = Math.round((k * Math.PI * 2) / 3 / 0.011); q.x += Math.cos(q.t * 0.011) * 1.7; q.z += Math.sin(q.t * 0.011) * 1.7; } g.checkpoint(); } }
    else if (g.beat === 5) { if (g.beatT === 40) g.say('enzo', 'Three of them, playing tag! Can you get the lot?'); goal(g, open(g) ? JOIN(g) : left.length === 3 ? 'The last three: how big a loop dare you cut?' : 'Go back for the rest', 'pup', p, got, of); if (!p) { g.next(); g.say('enzo', 'That\'s all eight! Hop in, you lot. You smell of fish.'); } }
    else { goal(g, 'All eight are out', 'none', undefined, of, of); if (g.beatT > 110 && g.pups.every((q) => q.state !== 'under' && q.state !== 'pop')) win(g); }
  },
};

// ---- 2: the Baron's drills ----
const WAVES = [1, 2, 3, 4, 5];
const drills: Stage = {
  name: 'The Baron\'s drills', sub: 'Caviar season', w: 28, d: 19.5, start: [14, 11], par: 0.78, waves: true, hurry: true,
  card: ['Baron Barguzin wants the old sturgeon\'s eggs, and he sends clockwork to dig for them.', 'His drills chase whatever moves. They weigh a great deal.'],
  ...lake(28, 19.5, 2.1, 3.4, [[5.5, -0.4, 3.6], [27.5, 16.5, 3.4]]),
  setup: (g) => { g.goal.of = 15; },
  update: (g) => {
    const w = Math.floor(g.beat / 2), of = 15, down = WAVES.slice(0, w).reduce((a, b) => a + b, 0), live = g.alive(); if (w >= WAVES.length) { goal(g, 'That was the last of them', 'none', undefined, of, of, 'drills'); if (g.beatT > 80) win(g); return; }
    if (g.beat % 2 === 0) {
      goal(g, w ? 'More coming' : 'Something is ticking', 'none', undefined, down, of, 'drills'); if (g.beatT === 1) g.checkpoint();
      if (g.beatT === 20 && w === 0) g.say('baron', 'Dig, my darlings! Dig!'); if (g.beatT === 20 && w === 1) g.say('enzo', 'Two at once! Get them both on one piece!'); if (g.beatT === 20 && w === 2) g.say('enzo', 'Your lines stay, you know. Leave one open, lead them in, shut it!'); if (g.beatT === 20 && w === 3) g.say('baron', 'All of you! After that rabbit!'); if (g.beatT === 84 && w === 3) g.say('dora', 'CHINCHILLA!'); if (g.beatT === 20 && w === 4) g.say('baron', 'FIVE! From every side! Let us see you hop now!');
      const first = w === 2 ? 100 : w ? 24 : 40; if (g.beatT >= first && (g.beatT - first) % 22 === 0) { const k = (g.beatT - first) / 22; g.addIron(across(g) + (k - (WAVES[w] - 1) / 2) * (w === 4 ? 1.25 : 1.1)); if (k + 1 >= WAVES[w]) { g.next(); g.emit({ k: 'wave', n: w + 1, of: WAVES.length }); } }
    } else {
      const near = nearest(g, ['drill']), stuck = g.drills.some((q) => q.state === 'stuck'); goal(g, !near ? 'Down it goes!' : w === 0 ? (stuck ? 'It\'s stuck! Hold SPACE, cut round it' : 'Let it swing at you, dodge, then cut round it') : w === 2 ? 'Leave a loop open, lead them in, shut it' : 'Drop the drills through the ice', near ? 'drill' : 'none', near ?? undefined, down + WAVES[w] - live, of, 'drills');
      if (!live) g.next();
    }
  },
};

// ---- 3: the lead. The bridge is the slab she cuts; it takes her weight, and it takes the drills down ----
const LX = (z: number) => 17.5 + Math.sin(z * 0.45) * 0.7, LW = 2.4;
/** the open water at row z, from bank to bank */
const gapAt = (g: BlackIce, z: number) => { let a = LX(z), b = a; const wet = (x: number) => { const s = g.grid.state(x, z); return s === WATER || s === FLOE; }; while (a > 1 && wet(a)) a -= CELL; while (b < g.stage.w - 1 && wet(b)) b += CELL; return { a, b }; };
const inLead = (s: Slab) => s.phase === 'raft' && Math.abs(s.cx - LX(s.cz)) < 5 && s.area >= 3;
/** floating pieces that make a way over: the water on either side of them short enough to jump, and the row to jump along */
export function bridges(g: BlackIce) {
  const q = g.grid, out: { s: Slab; z: number; a: number; b: number }[] = []; for (const s of g.slabs) { if (!inLead(s)) continue; let best: { s: Slab; z: number; a: number; b: number } | null = null, bw = JUMPS + 0.01; for (let o = 0; o < 9; o++) { const z = s.cz + Math.ceil(o / 2) * 0.35 * (o % 2 ? 1 : -1); if (q.state(s.cx, z) !== FLOE) continue; let l = s.cx, r = s.cx; while (q.state(l, z) === FLOE) l -= CELL; while (q.state(r, z) === FLOE) r += CELL; let a = l, b = r; while (q.state(a, z) === WATER) a -= CELL; while (q.state(b, z) === WATER) b += CELL; if (a > LX(z) - 1 || b < LX(z) + 1 || !q.can(a - 0.45, z, 0.3) || !q.can(b + 0.45, z, 0.3)) continue; const w = Math.max(l - a, b - r); if (w < bw) { bw = w; best = { s, z, a, b }; } } if (best) out.push(best); } return out;
}
/** where the bank is now at z, on the west (-1) or east (1) side, and the best place on it to cut a floe: the least eaten away */
const bankAt = (g: BlackIce, side: number, z: number) => { let x = LX(z); for (let k = 0; k < 90 && g.grid.state(x, z) !== ICE; k++) x += side * CELL; return x; };
const bestBank = (g: BlackIce, side: number, near: number) => { let best = near, bs = 1e9; for (const o of [2.2, -2.2, 4.2, -4.2, 6.4, -6.4, 0]) { const z = near + o; if (z < 5 || z > 16.2) continue; const eaten = Math.max(...[-1.6, 0, 1.6].map((e) => Math.abs(bankAt(g, side, z + e) - LX(z + e)))), s = eaten * 2 + Math.abs(z - g.dora.z) * 0.15; if (s < bs) { bs = s; best = z; } } return best; };
const lead: Stage = {
  name: 'The open lead', sub: 'Where the ice parted', w: 38, d: 21, start: [7, 11], face: 1.57, par: 0.7, drillPace: 0.92, patient: true, waves: true,
  card: ['The ice has split, and there are pups on both sides.', 'Enzo can tow anything that floats, and what you cut loose floats.'],
  ...lake(38, 21, 4, 4.2, [[8, -0.9, 3.4], [37, 19.5, 4.2]]),
  setup: (g) => {
    const q = g.grid; for (let c = 0; c < q.n; c++) { const x = ((c % q.w) + 0.5) * CELL, z = (Math.floor(c / q.w) + 0.5) * CELL; if (q.st[c] === ICE && Math.abs(x - LX(z)) < LW) { q.st[c] = WATER; q.lead[c] = 1; } }
    g.addPup(27, 8.5, 'still'); g.addPup(29.5, 14, 'circle', 1.2);
  },
  enzo: (g) => (g.beat === 0 && g.grid.can(LX(7) - LW - 1.2, 7, 0.6) ? { x: LX(7) - LW - 1.2, z: 7 } : null),
  floe: (g, s, own) => {
    if (s.loads.length || s.pups.length || g.slabs.some((o) => o.fall === 'floe' && o.phase !== 'raft')) return false; const q = g.grid, want = !bridges(g).length && (g.beat === 0 || g.beat === 4 || g.beat === 3);
    // any water that is one with the lead will do, however she has eaten the bank away
    const wet = new Uint8Array(q.n), st: number[] = []; for (let c = 0; c < q.n; c++) if (q.lead[c] && q.st[c] === WATER) { wet[c] = 1; st.push(c); } while (st.length) { const c = st.pop()!; for (const k of [1, -1, q.w, -q.w]) if (!wet[c + k] && (q.st[c + k] === WATER || q.st[c + k] === FLOE)) { wet[c + k] = 1; st.push(c + k); } }
    let edge = 0; for (const c of own) for (const k of [1, -1, q.w, -q.w, 3, -3, 3 * q.w, -3 * q.w]) if (wet[c + k]) { edge++; break; }
    if (!edge) { if (want) g.once('inland', 'enzo', 'That one has ice all round it, so I can\'t get it out. One side has to be on the water!'); return false; } if (!want) return false; if (s.area < 4) { g.say('enzo', 'Bit small! Cut me one twice as big.'); return false; } g.say('enzo', 'That one will do! Hook on... got it!'); return true;
  },
  dock: (g, s) => {
    // where the lead is narrowest, and the second time straight in front of whoever is waiting for it
    const q = g.grid, crowd = g.drills.filter((o) => o.kind === 'drill' && o.state === 'chase'), at = g.beat === 4 && crowd.length ? crowd.reduce((a, o) => a + o.z, 0) / crowd.length : 10.5; let z = 10.5, bs = 1e9; for (let k = 4.5; k <= 16.5; k += 0.5) { if (g.slabs.some((o) => o !== s && o.phase === 'raft' && Math.abs(o.cx - LX(k)) < 5 && Math.abs(o.cz - k) < Math.sqrt(o.area) * 0.6 + s.L * 0.6)) continue; const u = [-0.8, 0, 0.8].map((e) => gapAt(g, k + e)), w = Math.max(...u.map((v) => v.b - v.a)) + Math.abs(k - at) * (g.beat === 4 ? 0.35 : 0.12) + Math.abs(k - s.cz) * 0.08; if (w < bs) { bs = w; z = k; } } const { a, b } = gapAt(g, z);
    let xx = 0, zz = 0, xz = 0; for (const c of s.cells) { const u = ((c % q.w) + 0.5) * CELL - s.cx, v = (Math.floor(c / q.w) + 0.5) * CELL - s.cz; xx += u * u; zz += v * v; xz += u * v; } return { x: g.beat === 4 ? b - Math.min(b - a, s.L) / 2 : (a + b) / 2, z, yaw: -0.5 * Math.atan2(2 * xz, xx - zz), wx: LX(s.cz) };
  },
  docked: (g) => { if (g.beat === 4) g.say('dora', 'Come over, kettles! It\'s lovely on this side!'); else g.once('bridge', 'enzo', 'One bridge! Loose ice holds you. It never holds iron.'); },
  // two bridges, each for something else: one to get over by and be chased back across, and one sent to iron that waits
  update: (g) => {
    const d = g.dora, left = below(g), p = left[0], of = 4, got = of - left.length - (g.beat < 2 ? 2 : 0), east = d.x > LX(d.z) + LW - 0.4, tow = g.slabs.some((s) => s.fall === 'floe' && s.phase !== 'raft'), way = bridges(g)[0], near = nearest(g, ['drill']), live = g.alive(); let bz = g.beatT < 2 ? 0 : g.memo; g.ring = null;
    const bank = (side: number, text: string, n = got, m = of, unit = 'pups') => { if (g.beatT % 20 === 0 || !bz) bz = g.memo = bestBank(g, side, g.beat === 4 && near ? near.z : 10.5); const bx = bankAt(g, side, bz), at = { x: bx + side * 1.4, z: bz }; if (tow) return goal(g, 'Enzo is towing it across', 'spot', { x: LX(at.z), z: at.z }, n, m, unit); goal(g, open(g) ? 'Run the line right up to the water: SPACE held' : text, 'spot', at, n, m, unit); g.ring = { x: bx + side * 0.1, z: at.z, r: 2.3 }; };
    if (g.beat === 0) { if (g.beatT === 40) g.say('enzo', 'Too wide to jump. Cut me a floe from the edge and I\'ll tow it over!'); if (east) { g.next(); g.checkpoint(); } else if (way) goal(g, 'Your bridge! Let go of SPACE, then skate at it: she jumps', 'spot', { x: way.s.cx, z: way.z }, got, of); else bank(-1, 'Cut a big piece at the water\'s edge for a bridge'); }
    else if (g.beat === 1) { if (!east && !way) bank(-1, 'Cut another bridge'); else goal(g, open(g) ? JOIN(g) : !east ? 'Over the bridge: the pups are on the far side' : left.length > 1 ? 'Free the two pups on this side' : 'And the other one', 'pup', p, got, of); if (!left.length) { g.next(); g.checkpoint(); g.addPup(9, 7.5, 'circle', 1.2); g.addPup(8.5, 14.5, 'still'); } }
    else if (g.beat === 2) { // chased back over it: the bridge does the rest
      if (g.beatT === 15) g.say('baron', 'My lake! My ice! My caviar! After her!'); if (g.beatT === 24 || g.beatT === 36 || g.beatT === 48) g.addIron((g.beatT - 36) / 60); if (g.beatT === 110) g.say('enzo', 'Back over the bridge! Let them come after you!'); const down = g.beatT < 60 ? 0 : Math.max(0, 3 - live), here = d.x > LX(d.z) - LW, cut = near && near.x > LX(near.z) !== east;
      if (g.beatT < 60 || !near) goal(g, g.beatT < 60 ? 'Something is ticking behind you' : 'Down they go!', near ? 'drill' : 'none', near ?? undefined, down, 3, 'drills'); else if (way) goal(g, here ? 'Back over your bridge, and let them follow' : 'They\'re coming over. Stand back!', here ? 'spot' : 'drill', here ? { x: way.s.cx, z: way.z } : near, down, 3, 'drills'); else goal(g, cut ? 'The rest can\'t get at you now' : 'Drop the drills through the ice', 'drill', near, down, 3, 'drills');
      if (g.beatT > 60 && (!live || (cut && !way && g.beatT > 200 && !g.slabs.some((s) => s.phase === 'fall')))) { g.next(); g.checkpoint(); }
    } else if (g.beat === 3) { // the last two, with a crowd gathering on the far bank
      if (g.beatT === 20) g.say('dora', east ? 'The other two are back over there.' : 'Now for the other two.'); if (!east && g.beatT > 90 && live < 4 && g.beatT % 20 === 0 && !way) { g.addIron(-0.78 + ((g.beatT / 20) % 3 - 1) * 0.1); if (live === 0) g.say('baron', 'MORE of them! Over there! No, there! Why do you not SWIM?'); }
      if (east && !way) bank(1, 'Cut a bridge to get back'); else goal(g, open(g) ? JOIN(g) : east ? 'Back over the bridge to the last pups' : left.length > 1 ? 'Free the last two pups' : 'Free the last pup', 'pup', p, got, of); if (!left.length) { g.next(); g.checkpoint(); g.memo = 0; }
    } else if (g.beat === 4) { // they can't swim. So she sends them something to stand on
      if (g.beatT % 15 === 5 && g.beatT < 70 && live < 4) g.addIron(-0.78 + (g.beatT / 15 - 2) * 0.1); if (g.beatT === 40) g.say('enzo', 'They can\'t swim, and they\'re not clever. Send THEM a bridge!'); const down = g.beatT < 70 ? 0 : Math.max(0, 4 - live);
      if (way || !near) goal(g, near ? 'It\'s there. Stand back and watch' : 'Down they go!', near ? 'drill' : 'none', near ?? undefined, down, 4, 'drills'); else if (near.x > LX(near.z) !== east) bank(east ? 1 : -1, 'Send them a bridge: cut a big piece at the water\'s edge', down, 4, 'drills'); else goal(g, 'Drop the drills through the ice', 'drill', near, down, 4, 'drills'); if (g.beatT > 80 && !live) g.next();
    } else { goal(g, 'Everyone is out', 'none', undefined, of, of); if (g.beatT > 80) win(g); }
  },
};

// ---- 4: the tea hut. Thieves take no notice of her: the piece has to be cut where they are going to walk ----
const HX = 17, HZ = 11.5;
/** bearings of the thieves (and drills) of each wave, and how long their trail lies on the ice before they come */
const RAIDS: { at: number[]; wait: number; gap: number; drills?: number[]; who?: 'baron' | 'enzo' | 'dora'; say?: string }[] = [
  { at: [Math.PI], wait: 350, gap: 0, who: 'enzo', say: 'See that trail? That\'s the way it\'ll come. Cut it a trapdoor!' },
  { at: [0.15, 0.15], wait: 330, gap: 70, who: 'enzo', say: 'Two of them, one behind the other. Same path!' },
  { at: [-2.5, 0.6], wait: 330, gap: 200, who: 'baron', say: 'Fetch my tea! From BOTH sides, you tin fools!' },
  { at: [Math.PI], wait: 400, gap: 0, drills: [0.5, -0.5], who: 'baron', say: 'Drills for the rabbit! And one for the tea!' },
  { at: [-0.5, 2.6, 0.9], wait: 340, gap: 160, who: 'enzo', say: 'Three trails! Which one first?' },
  { at: [2.9, 2.9], wait: 430, gap: 60, drills: [-1.2, 0.2, 1.2], who: 'baron', say: 'Keep her BUSY, you kettles!' },
  { at: [-2.8, 0.3, 2.3, -0.9], wait: 380, gap: 240, who: 'dora', say: 'Four. Fine. Nobody touches the samovar.' },
];
const hutStage: Stage = {
  name: 'Tea on the ice', sub: 'Enzo opens for business', w: 34, d: 23, start: [13, 14.5], par: 0.74, waves: true,
  card: ['Enzo has set up his samovar on the ice, and the Baron wants tea without paying.', 'His wind-up thieves take no notice of you. The hut is heavy too: never cut all the way round it.'],
  ...lake(34, 23, 1.3, 2.7, [[26, -0.6, 4.2], [0.8, 20.5, 4.6]]),
  setup: (g) => { g.addHut(HX, HZ, 4); },
  enzo: (g) => { const at = [[2, -1.6], [-2.2, -1.5], [2.2, 1.5], [-2.2, 1.6]].map(([a, b]) => ({ x: HX + a, z: HZ + b })), s = (p: { x: number; z: number }) => Math.min(4, dist(p.x, p.z, g.dora.x, g.dora.z)) + Math.min(2, ...g.trails.flatMap((t) => t.pts.map((q) => dist(p.x, p.z, q.x, q.z)))) - g.veil(p.x, p.z); return at.reduce((a, b) => (s(b) > s(a) + 0.4 ? b : a)); },
  update: (g) => {
    const w = Math.floor(g.beat / 2), of = RAIDS.reduce((a, r) => a + r.at.length, 0), before = RAIDS.slice(0, w).reduce((a, r) => a + r.at.length, 0), u = g.hut!; if (w >= RAIDS.length) { goal(g, u.glasses === u.of ? 'Not a drop spilt' : 'The hut is safe', 'none', undefined, of, of, 'thieves'); if (g.beatT === 20) g.say('baron', 'I did not even WANT tea!'); if (g.beatT > 90) win(g); return; }
    const r = RAIDS[w], coming = g.trails.filter((t) => t.t < t.at);
    if (g.beat % 2 === 0) { r.at.forEach((a, k) => g.addTrail(a, r.wait + k * r.gap)); g.next(); g.checkpoint(); goal(g, '', 'none', undefined, before, of, 'thieves'); return; }
    if (g.beatT === 25 && r.say) g.say(r.who!, r.say); if (r.drills) r.drills.forEach((a, k) => { if (g.beatT === 150 + k * 30) g.addIron(a); });
    // every trail has its trapdoor and nothing else is about: no need to wait for them
    if (coming.length && !g.alive() && g.beatT > 60 && coming.every((t) => g.slabs.some((s) => s.phase === 'raft' && s.area > 1.5 && t.pts.some((p) => g.raftAt(p.x, p.z) === s)))) for (const t of coming) t.t = Math.min(t.at - 1, t.t + 3);
    const thief = nearest(g, ['thief']), drill = nearest(g, ['drill']), live = g.alive(), left = coming.length + g.drills.filter((q) => q.kind === 'thief' && q.state !== 'sunk' && q.state !== 'doomed' && q.state !== 'gone').length, ready = coming[0] && g.slabs.some((s) => s.phase === 'raft' && s.area > 1.5 && coming[0].pts.some((p) => g.raftAt(p.x, p.z) === s)), at = coming[0]?.pts[Math.floor(coming[0].pts.length * 0.45)];
    goal(g, thief?.carry ? 'It has a glass! Sink it before it gets home' : thief ? (thief.state === 'grab' ? 'It\'s at the tea!' : 'It won\'t look at you. Drop it on its way to the hut') : coming.length ? (ready ? 'A loose piece on its path. Now let it come' : 'Cut a piece across the trail before it comes') : drill ? 'And the drills' : 'Down it goes!', thief ? 'drill' : at ? 'spot' : drill ? 'drill' : 'none', thief ?? at ?? drill ?? undefined, !left && drill ? (r.drills?.length ?? 1) - live : before + r.at.length - left, !left && drill ? r.drills?.length ?? 1 : of, !left && drill ? 'drills' : 'thieves');
    g.ring = w === 0 && at && !ready ? { x: at.x, z: at.z, r: 1.9 } : null; if (!left && !drill) g.next();
  },
};

// ---- 5: the polisher. It goes to open lines and rubs them out, and it is too big for a small piece ----
const smooth: Stage = {
  name: 'The great polisher', sub: 'His ice shall be smooth', w: 34, d: 23, start: [10, 15], par: 0.78, waves: true, firstRub: 84,
  card: ['The Baron cannot bear a scratch on his ice.', 'His polisher goes to your OLDEST open line, stands over it, and then the line is gone. It is enormous, and it needs an enormous hole.'],
  ...lake(34, 23, 3.1, 3.6, [[8.5, -1.2, 4.4], [33.2, 9, 3.2], [15, 24, 3]]),
  setup: (g) => { g.goal.of = 8; },
  update: (g) => {
    const of = 8, live = g.alive(), big = nearest(g, ['polish']), drill = nearest(g, ['drill']), w = Math.floor(g.beat / 2), size = [1, 2, 3, 2], down = [0, 1, 3, 6, 8][w]; g.ring = null; if (w > 3) { goal(g, 'Nothing left to polish', 'none', undefined, of, of, 'machines'); if (g.beatT > 80) win(g); return; }
    if (g.beat % 2 === 0) {
      goal(g, w ? 'More coming' : 'Something heavy is coming', 'none', undefined, down, of, 'machines'); if (g.beatT === 1) g.checkpoint(); if (g.beatT === 15) g.say('baron', w === 0 ? 'Who has been SCRATCHING my ice?' : w === 1 ? 'Polish! Drill! Together!' : w === 2 ? 'Faster! Shinier! You are all useless!' : 'Both polishers! I want to see my FACE in it!'); const a = across(g);
      if (g.beatT === 30) g.addIron(w === 0 ? 0 : a, 'polish'); if (w > 0 && g.beatT === 80 && w < 3) g.addIron(a + 1.2); if (w > 1 && g.beatT === 130) g.addIron(a - 1.2, w > 2 ? 'polish' : 'drill'); if (w === 3 && g.beatT === 60) g.say('enzo', 'Two of them! They both want your oldest line. One line, and they\'ll both be on it!'); if (g.beatT === [41, 81, 131, 131][w]) g.next();
    } else {
      const seen = g.stats.rubbed > 0; if (w === 0 && g.beatT === 130) g.say('enzo', 'It wants your lines, not you! Draw it one, and see.'); if (w === 0 && seen) g.once('slowly', 'baron', 'Too quick! AGAIN! And SLOWLY, till it SHINES!'); if (big && big.chew && big.busy > 200 && seen) g.once('chew', 'dora', 'Five seconds on every line. Plenty of time!');
      goal(g, big ? (big.state === 'stall' ? 'Not enough ice under it: cut a bigger piece' : big.chew ? (w === 0 && !seen ? 'It\'s rubbing your line out!' : 'It\'s busy! Cut a big loop right round it') : big.aim?.line ? (w === 3 ? 'Here they come, to your oldest line' : 'Here it comes, to your oldest line') : w === 0 ? (seen ? 'Leave it another line, and go round it while it\'s busy' : 'Draw a line and leave it: see what the polisher does') : 'Leave it a line, or an open trapdoor') : drill ? 'Drop the drills through the ice' : 'Down it goes!', big || drill ? 'drill' : 'none', big ?? drill ?? undefined, down + size[w] - live, of, 'machines');
      if (big && w === 0 && big.chew && seen) g.ring = { x: big.x, z: big.z, r: 2.7 }; if (!live) g.next();
    }
  },
};

// ---- 6: the Baron himself ----
/** where to stand so that something he cannot see lies on the line from the yacht: behind the best piece, as he sees it */
export function behind(g: BlackIce) {
  const y = g.yacht!, q = g.grid, blind = y.hp === 3, trap = (s: number) => s === FLOE || (blind && s === WATER); let best: { x: number; z: number } | null = null, bs = 1e9; for (let k = 0; k < 64; k++) { const a = (k / 64) * Math.PI * 2, ux = Math.sin(a), uz = Math.cos(a); let wet = 0, far = 0; for (let r = 3; r < 30; r += 0.4) { const x = y.x + ux * r, z = y.z + uz * r, s = q.state(x, z); if (!blind && s === WATER) { if (++far > 2 && !wet) break; } if (trap(s)) { if (trap(q.state(x + uz * 0.6, z - ux * 0.6)) && trap(q.state(x - uz * 0.6, z + ux * 0.6))) { wet++; far = r; } } else if (wet > 3 && r > far + 1.6 && q.can(x, z, 0.6)) { const c = dist(x, z, g.dora.x, g.dora.z); if (c < bs) { bs = c; best = { x, z }; } break; } } } return best;
}
/** is there something he will run into on the line he is on? */
export const covered = (g: BlackIce) => { const y = g.yacht!, L = dist(y.x, y.z, g.dora.x, g.dora.z), ux = Math.sin(y.face), uz = Math.cos(y.face); if (y.hp === 1) return false; /* once he can see holes only loose ice will do, until his mind is made up */ const sees = y.hp === 2 && !(y.state === 'charge' || (y.state === 'aim' && y.t >= YACHT.aim - YACHT.lock)); let wet = 0; for (let r = 3; r < L; r += 0.4) { const s = g.grid.state(y.x + ux * r, y.z + uz * r); if ((s === WATER && !sees) || s === FLOE) wet++; } return wet > 2; };
const afloat = (g: BlackIce) => g.slabs.some((s) => s.phase === 'raft' && s.area >= 7.5);
const yacht: Stage = {
  name: 'The Baron\'s ice-yacht', sub: 'Full sail', w: 36, d: 24, start: [18, 15], par: 0.8, waves: true,
  card: ['The Baron has come himself, under full sail.', 'An ice-yacht is very fast, and it cannot turn. He cannot see holes. Not yet.'],
  ...lake(36, 24, 5.2, 2.35, [[28.5, 0.2, 3]]),
  setup: (g) => { g.addYacht(18, 3.4); g.yacht!.t = -110; },
  // he makes his speech until the first hole is cut, or for a quarter of a minute
  hold: (g) => g.beat === 0 && g.beatT < 900 && g.closes === 0,
  update: (g) => {
    const y = g.yacht!, d = g.dora, down = 3 - y.hp, U = 'dips'; g.ring = null; if (g.beat === 0) { if (g.beatT === 20) g.say('baron', 'Out of my way, rabbit! I do not brake for anyone!'); if (g.beatT === 130 && !g.closes) g.say('enzo', 'He only goes straight, and he can\'t see holes! Cut one, quick!'); if (g.beatT === 420 && !g.closes) g.say('baron', 'I shall count to ten! One! Three! Seven!'); }
    if (g.beat < 10) {
      const up = y.state === 'haul' || y.state === 'turn' || y.state === 'aim' || y.state === 'charge', at = up && g.closes && y.hp > 1 ? behind(g) : null, on = y.state === 'aim' || y.state === 'charge', hid = on && covered(g);
      const text = y.state === 'stuck' ? (y.bank ? 'He\'s stuck in the bank! Cut him off: his track is half your loop' : 'He\'s stuck! Cut round the yacht, quick') : !up ? 'Down he goes' : y.hp === 1 ? (on ? 'Jump aside, and let him run into the bank' : 'His bow is a saw now. Let him cut your line for you') : hid ? 'He\'ll run right into it. Stay there!' : at ? (y.state === 'charge' ? 'Out of the way!' : y.hp === 2 ? 'Get the loose piece between you and the Baron' : 'Get the hole between you and the Baron') : y.hp === 2 ? (afloat(g) ? 'Get the loose piece between you and the Baron' : 'He goes round holes now. Cut a big piece and leave it floating') : g.closes ? 'Cut a piece between you and the Baron' : 'Cut a big piece out of the ice, then stand behind it';
      goal(g, text, y.state === 'stuck' ? 'yacht' : at && !hid ? 'spot' : 'none', y.state === 'stuck' ? y : at ?? undefined, down, 3, U);
      if (at && !hid && y.state !== 'charge') g.ring = { ...at, r: 0.8, stand: true };
      if (y.state === 'sunk' && y.hp > 0 && y.t > 60) {
        // he comes back where he has a clear run at her: it is up to her to spoil it
        const best = clearRun(g) ?? { x: 18, z: 4 };
        Object.assign(y, best, { state: 'turn', t: y.hp === 1 ? -100 : -60, y: 0, tilt: 0, face: Math.atan2(d.x - best.x, d.z - best.z), pair: 0, bank: false }); g.emit({ k: 'claw', x: y.x, z: y.z }); g.next(); g.checkpoint();
        if (y.hp === 2) g.say('baron', 'My hat is WET! A hole! I see them now, rabbit! I go ROUND them!'); else g.say('baron', 'Twice! Fetch me the SAW! Nothing stops me now!');
      }
      if (y.hp === 2 && g.beat === 1) { if (g.beatT === 150) g.say('enzo', 'He can\'t tell loose ice from firm. Leave him a piece floating!'); if (g.beatT === 240) g.addIron(2.6); } if (y.hp === 1 && g.beat === 2) { if (g.beatT === 130) g.say('enzo', 'He\'s sawing your ice for you! Let him hit the bank, then finish the loop!'); if (g.beatT === 300) g.addIron(Math.atan2(12 - d.z, 18 - d.x)); }
      if (y.hp === 0 && y.state === 'sunk' && y.t > 60) { g.beat = 10; g.beatT = 0; for (const q of g.drills) if (q.state !== 'sunk' && q.state !== 'gone') { q.state = 'sunk'; q.t = 0; q.tx = q.tz = 0; g.emit({ k: 'splash', x: q.x, z: q.z, size: 1, kind: 'drill' }); } }
    } else if (g.beat === 10) {
      goal(g, 'It has gone very quiet', 'none', undefined, 3, 3, 'dips'); if (g.beatT === 30) g.say('enzo', 'He\'s... not coming up.'); if (g.beatT === 90) { const a = Math.atan2(12 - d.z, 18 - d.x); const px = d.x + Math.cos(a) * 7.5, pz = Math.max(6.5, Math.min(17, d.z + Math.sin(a) * 5.5 - 1)); g.passGiant(px - 26, pz + 3, px, pz, 190, -5.5); }
      if (g.beatT > 170) { const o = g.giant; g.look = { x: (o.x1 + d.x) / 2, z: (o.z1 + d.z) / 2 }; } if (g.beatT === 150) g.say('dora', 'Something is. Something big.');
      if (g.beatT >= 90 && g.beatT < 280) g.giant.y = -5.5 + Math.max(0, (g.beatT - 200) / 80) * 3.2; if (g.beatT >= 280) { const o = g.giant; o.on = true; o.x = o.x1; o.z = o.z1; o.t = 0; o.T = 1e9; o.x0 = o.x1; o.z0 = o.z1; breach(g, o.x, o.z, 3.4); Object.assign(y, { x: o.x, z: o.z, y: 0, state: 'saved', t: 0, tilt: 0, face: 1.9, rest: ashore(g, o.x, o.z) }); g.next(); }
    } else if (g.beat === 11) {
      // up through the ice nose first with the Baron on its brow; a nod to Dora; he is set down on firm ice, and while he finds
      // his words it goes home, tail last
      goal(g, 'The old sturgeon', 'none', undefined, 3, 3, 'dips'); const o = g.giant, t = g.beatT, m = surface(t); o.y = m.y; o.pitch = m.pitch; g.look = { x: o.x1 * 0.6 + d.x * 0.4, z: o.z1 * 0.65 + d.z * 0.35 - 1.7 }; if (t === 1) o.face = Math.atan2(d.x - o.x, d.z - o.z) * 0.35 + (d.x > o.x ? 1.1 : -1.1); o.x = o.x1 - Math.sin(o.face) * m.back; o.z = o.z1 - Math.cos(o.face) * m.back; const k = Math.min(1, Math.max(0, (t - 120) / 60)), to = y.rest!, r = 2.9 * Math.cos(o.pitch), bx = o.x + Math.sin(o.face) * r, bz = o.z + Math.cos(o.face) * r; y.y = Math.max(0, (o.y + 2.9 * Math.sin(o.pitch) + 1.25) * (1 - k)) + Math.sin(k * Math.PI) * 1.6; y.x = bx + k * (to.x - bx); y.z = bz + k * (to.z - bz);
      if (t === 180) g.emit({ k: 'thud', x: y.x, z: y.z }); if (t === DIVE + 44) g.emit({ k: 'splash', x: o.x1, z: o.z1, size: 1.6, kind: 'drill' }); if (t === FLUKE || t === FLUKE + 84) g.emit({ k: 'splash', x: o.x1, z: o.z1, size: t === FLUKE ? 1.4 : 2.6, kind: 'drill' }); if (t === FLUKE + 130) o.on = false;
      if (t === 60) g.say('deep', 'Mmmmmmmmm.'); if (t === 140) g.say('baron', '...It carried me. I came for its eggs, and it carried me.'); if (t === 600) g.say('baron', 'I shall sell... pickles.'); if (t > 765) win(g);
    }
  },
};
const DIVE = 330, FLUKE = DIVE + 100;
/** how high the sturgeon's middle is, and how far its nose is up, t ticks after it broke the ice */
export function surface(t: number) {
  const ease = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); }, up = 1 - (1 - Math.min(1, t / 24)) ** 2, leap = Math.exp(-t / 34);
  let y = -5 + 4.1 * up + 1.5 * leap * up + Math.sin(t * 0.05) * 0.12, pitch = 0.2 * up + 0.42 * ease(0, 18) + 0.34 * leap * up - 0.3 * Math.sin(Math.PI * ease(215, 300)); // the nod
  // home: it lets itself down the way it came, tail first; a moment later its tail stands up out of the same hole, and waves
  if (t < FLUKE - 6) { const s = 19 * ease(DIVE, DIVE + 92) ** 1.3; pitch += 0.5 * ease(DIVE - 10, DIVE + 40); return { y: y - s * Math.sin(pitch), pitch, back: s * Math.cos(pitch) }; }
  const w = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - FLUKE + 6) / 96))); return { y: -15 + 10.6 * Math.max(0, w) ** 0.6, pitch: -1.5, back: 0 };
}
/** the ice bursts from below: a round hole, and whoever is on it is thrown clear. None of it is held against her */
function breach(g: BlackIce, x: number, z: number, r: number) {
  const q = g.grid, was = q.area(), out: number[] = []; for (let c = 0; c < q.n; c++) { const cx = ((c % q.w) + 0.5) * CELL, cz = (Math.floor(c / q.w) + 0.5) * CELL, a = Math.atan2(cz - z, cx - x); if ((q.st[c] === ICE || q.st[c] === CUT || q.st[c] === FLOE) && dist(cx * 0.8, cz, x * 0.8, z) < r + 0.32 * Math.sin(a * 3 + 1) + 0.2 * Math.sin(a * 5) + 0.13 * Math.sin(a * 11 + 2) + 0.08 * Math.sin(a * 19)) out.push(c); } const hit = new Set(out); for (const s of g.slabs) if (s.phase === 'raft' && s.cells.some((c) => hit.has(c))) g.sinkRaft(s); q.fill(out, WATER); g.gift += was - q.area(); g.resettle(); g.emit({ k: 'breach', x, z });
}
export const STAGES: Stage[] = [holes, drills, lead, hutStage, smooth, yacht];
/** the last real stage; the lab sits behind it */
export const LAST = STAGES.length - 1;

/** not in the game: a plain pond with weights standing about, for tuning the cut and the drop on their own (?lab) */
export const LAB: Stage = {
  name: 'Lab', sub: '', card: [], w: 34, d: 24, start: [10, 14], par: 0, ...lake(34, 24, 1), setup: (g) => { for (const [x, z] of [[14, 10], [19, 12], [20.4, 12.6], [24, 8], [8, 7], [26, 16], [15, 18], [16.3, 18.2]]) g.addSack(x, z); }, update: (g) => { goal(g, 'Cut anything', 'none'); },
};
STAGES.push(LAB);
