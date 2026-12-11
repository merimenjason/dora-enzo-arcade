// Haw Par Afterhours bot: plays from New game to Ah Ma through the game's own keys (`g.key`) and ticks (`g.tick`), with
// assist on as a player starts, no teleports and no flags set by hand. It moves with routes from the planner
// (lib/haw-par-plan.ts), replayed key by key with a player's pause before each move (12 to 18 ticks) and slightly
// loose timing (a walk a tick long or short, a knock a tick or two early or late), and checks where it lands after
// every move: anything that knocked it off course (a statue, a seal, a missed ledge) means looking again from where
// it is. It knocks statues that come at it, solves the mark puzzles the way the hints say (wait on the mark, Dora
// knocks the statue as it arrives, Tab, Enzo paints it, climb it), reads the mural doors as Enzo, and climbs to each
// judge's bench to knock him three times.
//   node tests/haw-par-bot.mjs           the whole route, with every keepsake (backtracking for the late ones)
//   node tests/haw-par-bot.mjs --quick   the main route, keepsakes only where they are on the way
// Prints each room's time, the total in-game time, hearts lost, knock-outs and keepsakes; fails loudly (room, state,
// what it was doing) when it gets stuck.
import { createHawPar, T, ST_SIZE } from '../.checks/haw-par-game.js';
import { ROOMS, KEEPSAKES } from '../.checks/haw-par-world.js';
import { explore, route, K } from '../.checks/haw-par-plan.js';
import { HW } from '../.checks/haw-par-phys.js';

const QUICK = process.argv.includes('--quick');
const VERBOSE = process.argv.includes('--verbose');
const SEED = Number(process.argv.find((a) => a.startsWith('--seed='))?.slice(7) ?? 3);
const wall0 = performance.now();
let s = SEED >>> 0 || 1;
const rand = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rand() * (b - a + 1));

const g = createHawPar({ seed: SEED });
const G = g.G;
const stats = { hurt: 0, kos: 0, replans: 0, moves: 0, dialogTicks: 0, rooms: [] };
let task = 'starting';
const log = (...a) => { if (VERBOSE) console.log(`[${G.room.id} ${G.P.time.toFixed(1)}s]`, ...a); };

class Stuck extends Error {}
function stuck(why) {
  const L = G.heroes[G.lead].b;
  throw new Stuck(`STUCK in ${G.room.id} (${G.room.name}) doing "${task}": ${why}\n  lead ${G.lead} at (${L.x.toFixed(0)}, ${L.y.toFixed(0)}) tile (${Math.floor(L.x / T)}, ${Math.floor(L.y / T) - 1}) ground ${L.ground} climb ${L.climb} low ${L.low}` +
    `\n  mode ${G.mode} hearts ${G.hearts} abil ${G.P.abil.join(',')} flags ${Object.keys(G.P.flags).filter((f) => !f.startsWith('tip:') && !f.startsWith('door:')).join(',')}` +
    `\n  statues ${G.st.map((t) => `${t.id}:${t.st}@${Math.floor(t.x / T)},${Math.floor(t.y / T) - 1}`).join(' ')}  gates ${JSON.stringify(G.open)}  time ${G.P.time.toFixed(0)}s`);
}

/* ---------- keys and ticks ---------- */
const CODES = [[K.l, 'ArrowLeft'], [K.r, 'ArrowRight'], [K.u, 'ArrowUp'], [K.d, 'ArrowDown'], [K.j, 'Space']];
let held = 0;
function setKeys(m) { for (const [bit, code] of CODES) if ((m & bit) !== (held & bit)) g.key(code, !!(m & bit)); held = m; }
let lastHearts = 0, roomIn = { id: '', t: 0 }, frames = 0;
function tap(code) { g.key(code, true); step(); g.key(code, false); }
/** one tick, and whatever the game asks of a player in between (dialogs, a knock-out, a new room) */
function step(m = 0) {
  setKeys(m);
  g.tick(); frames++; g.events.length = 0;
  if (frames > 60 * 60 * 200) stuck('ran out of time');
  if (G.hearts < lastHearts && G.mode !== 'ko') { stats.hurt += lastHearts - G.hearts; log(`HURT -${lastHearts - G.hearts} near ${G.st.filter((q) => Math.abs(q.x - lead().b.x) < 120).map((q) => q.kind + ':' + q.st).join(',') || 'no statue'}`); }
  lastHearts = G.hearts;
  if (G.room.id !== roomIn.id) { if (roomIn.id) stats.rooms.push({ id: roomIn.id, t: G.P.time - roomIn.t }); roomIn = { id: G.room.id, t: G.P.time }; }
  if (G.mode === 'dialog' || G.mode === 'ko') { setKeys(0); handleModes(); return false; }
  if (G.mode === 'ending') return false;
  return true;
}
function handleModes() {
  while (G.mode === 'dialog' || G.mode === 'ko') {
    if (G.mode === 'dialog') {
      const n = G.dialog.lines[G.dialog.i].text.length;
      const wait = Math.min(150, 20 + Math.round(n / 3));
      for (let i = 0; i < wait; i++) { g.tick(); stats.dialogTicks++; }
      g.advance();
    } else {
      stats.hurt += lastHearts; stats.kos++;
      for (let i = 0; i < 90; i++) g.tick();
      log('KO; reviving');
      g.revive(); lastHearts = G.hearts;
      throw new KO();
    }
  }
}
class KO extends Error {}
const wait = (n, m = 0) => { for (let i = 0; i < n; i++) if (!step(m)) return false; return true; };
const lead = () => G.heroes[G.lead];
const ents = (t) => G.room.ents.filter((e) => e.t === t);

/* ---------- moving with the planner ---------- */
function ctxNow() { return { room: G.room, boxes: g.space().boxes, stops: g.stops(), can: g.can(), lantern: G.lead === 'dora' && g.has('lantern') }; }
function plan(goal, touch) {
  const ex = explore(ctxNow(), { ...lead().b }, { goal, touch, maxNodes: 9000 });
  return ex.goal >= 0 ? { moves: route(ex, ex.goal), ex } : null;
}
/** walk a route to a goal, looking again after anything unexpected; false if the planner finds no way */
function go(goal, touch, what = 'moving', opts = {}) {
  task = what;
  const room0 = G.room.id;
  for (let tries = 0; tries < 40; tries++) {
    if (G.room.id !== room0 || G.mode === 'ending') return true;
    if (goal(lead().b) || (touch && touch(lead().b))) return true;
    for (let i = 0; i < 60 && !lead().b.ground && !lead().b.climb; i++) step();
    if (G.room.id !== room0) return true;
    const p = plan(goal, touch);
    if (!p) { log(`no plan for ${what} from ${lead().b.x.toFixed(0)},${lead().b.y.toFixed(0)} ground ${lead().b.ground}`); return false; }
    const room = G.room.id;
    let off = false;
    const nodes = []; for (let n = p.ex.goal; n > 0; n = p.ex.nodes[n].parent) nodes.unshift(p.ex.nodes[n]);
    let prev = lead().b;
    for (const n of nodes) {
      // a player's look before each move that starts from a standstill (a run carried into a jump is one motion)
      if (Math.abs(prev.vx) < 30 && !prev.climb || prev.climb && n === nodes[0]) { if (!wait(ri(12, 18))) { off = true; break; } }
      prev = n.b;
      if (!opts.noThreats && threats()) { off = true; break; }
      const par = p.ex.nodes[n.parent].b, cur = lead().b;
      if (VERBOSE && (Math.abs(par.x - cur.x) > 6 || Math.abs(par.vx - cur.vx) > 20)) log(`start differs: plan ${par.x.toFixed(0)} vx ${par.vx.toFixed(0)} now ${cur.x.toFixed(0)} vx ${cur.vx.toFixed(0)} before ${n.move.name}`);
      let keys = n.move.keys;
      if (!n.move.land && keys.length > 3 && rand() < 0.5) keys = rand() < 0.5 ? keys.slice(0, -1) : [...keys, keys[keys.length - 1]];
      stats.moves++;
      let done = true;
      for (const k of keys) { if (!step(k)) { done = false; break; } if (!opts.noThreats && seeThreat(140)) { setKeys(0); done = false; break; } if (touch && touch(lead().b)) { setKeys(0); return true; } if (G.room.id !== room) break; }
      setKeys(0);
      if (!done) { off = true; break; }
      if (n.exit) { for (let i = 0; i < 30 && G.room.id === room; i++) if (!step()) break; if (G.room.id !== room) return true; off = true; break; }
      if (G.room.id !== room) return true;
      // settle, then see if we are where the plan said
      for (let i = 0; i < 8 && !lead().b.ground && !lead().b.climb; i++) step();
      const b = lead().b;
      if (Math.abs(b.x - n.b.x) > 10 || Math.abs(b.y - n.b.y) > 3 || b.climb !== n.b.climb) { off = true; if (VERBOSE) log(`  from ${p.ex.nodes[n.parent].b.x.toFixed(0)} keys ${keys.length} planned frames ${n.frames - p.ex.nodes[n.parent].frames} anim ${lead().anim} act ${lead().act}`); stats.replans++; log('off course after', n.move.name, `want ${n.b.x.toFixed(0)},${n.b.y.toFixed(0)} at ${b.x.toFixed(0)},${b.y.toFixed(0)}`); break; }
      if (touch && touch(b)) return true;
    }
    if (!off && (goal(lead().b) || G.room.id !== room)) return true;
  }
  stuck(`kept getting knocked off the route (${what})`);
}

/* ---------- statues ---------- */
const dangerous = (t) => t.st === 'walk' || t.st === 'charge';
/** a lively statue close by on our level, coming our way or in our way */
function seeThreat(r) {
  if (G.lead !== 'dora') return null;
  const b = lead().b;
  if (!b.ground || b.climb) return null;
  return G.st.find((t) => dangerous(t) && Math.abs(t.y - b.y) < 50 && Math.abs(t.x - b.x) < r && (Math.sign(b.x - t.x) === t.face || Math.sign(t.x - b.x) === Math.sign(b.vx) || Math.abs(t.x - b.x) < 80)) ?? null;
}
/** knock a statue that is coming at us. Returns true if it did anything. */
function threats() {
  const t = seeThreat(170);
  if (!t) return false;
  log(`threat ${t.id} ${t.st} at ${t.x.toFixed(0)}`);
  knock(t);
  return true;
}
/** Dora faces a statue and knocks it as it comes into reach (a guess at where it will be when the swing lands) */
function knock(t, onMark) {
  task = `knocking ${t.id}`;
  const z = ST_SIZE[t.kind];
  for (let i = 0; i < 600; i++) {
    const b = lead().b, dir = Math.sign(t.x - b.x) || 1;
    if (b.face !== dir || b.low && Math.abs(t.x - b.x) > 70) { step(dir > 0 ? K.r : K.l); continue; }
    if (!dangerous(t)) { if (t.st === 'sleep') { step(); continue; } return t.st === 'stun'; }
    const lead8 = t.x + t.vx * (8 + ri(-2, 2)) / 60, dx = Math.abs(lead8 - b.x) - z.w / 2;
    const okMark = !onMark || (lead8 > onMark.x0 + 4 && lead8 < onMark.x1 - 4);
    if (dx < 44 && dx > 8 && okMark && (onMark ? Math.abs(t.vx) < 0.1 || Math.sign(t.vx) === -dir : true)) {
      tap('KeyX'); wait(12);
      if (t.st === 'stun') return true;
      log(`knock missed ${t.id} at x ${b.x.toFixed(0)} dx ${dx.toFixed(0)} ty ${t.y.toFixed(0)} by ${b.y.toFixed(0)} low ${b.low} act ${lead().act}`);
      continue;
    }
    if (!onMark && Math.abs(t.x - b.x) > 260) return false;
    if (dx < 6 && !okMark) { // too close and not on the mark: knock anyway and step away
      tap('KeyX'); wait(12); return t.st === 'stun';
    }
    if (!step()) return false;
  }
  return false;
}
/** Tab to Enzo, step up to the stunned statue and paint it */
function paint(t) {
  task = `painting ${t.id}`;
  if (G.lead !== 'enzo') { wait(ri(6, 10)); tap('Tab'); wait(4); }
  const z = ST_SIZE[t.kind];
  for (let i = 0; i < 120 && t.st === 'stun'; i++) {
    const b = lead().b, dir = Math.sign(t.x - b.x) || 1, dx = Math.abs(t.x - b.x) - z.w / 2;
    // paint turns him to the dizzy statue in reach, so near enough is enough (a dizzy statue is solid to walk into)
    if (dx > 50) { step(dir > 0 ? K.r : K.l); continue; }
    tap('KeyX'); wait(14);
  }
  return t.st === 'frozen';
}
function toDora() { if (G.lead !== 'dora') { wait(ri(6, 10)); tap('Tab'); wait(4); } }

/** freeze a statue on a mark: stand at the far end of the mark, let the statue come, knock, swap, paint */
function solveMark(m) {
  const x0 = m.x * T, x1 = (m.x + m.w) * T, fy = (m.y + 1) * T;
  for (let attempt = 0; attempt < 8; attempt++) {
    task = `mark ${m.id}`;
    if (G.st.some((t) => t.st === 'frozen' && t.x >= x0 && t.x <= x1 && Math.abs(t.y - fy) < 4)) return true;
    toDora();
    const t = G.st.find((t) => Math.abs(t.y - fy) < 4 && t.l <= x1 && t.r >= x0 && t.st !== 'frozen') ?? G.st.find((t) => Math.abs(t.y - fy) < 4 && t.l <= x1 && t.r >= x0);
    const S = G.boss && !G.boss.done ? G.boss.cfg.summon : null;
    if (!t && !S) stuck(`no statue for mark ${m.id}`);
    if (t && t.st === 'stun' && !(t.x >= x0 && t.x <= x1)) { for (let i = 0; i < 900 && t.st === 'stun'; i++) step(); continue; }
    if (t && t.st === 'frozen') { // frozen in the wrong place: knock it awake
      if (!go((b) => b.ground && Math.abs(b.y - t.y) < 2 && Math.abs(b.x - t.x) < 90 && Math.abs(b.x - t.x) > 40, null, `reaching frozen ${t.id}`)) stuck(`cannot reach frozen ${t.id}`);
      knock(t); continue;
    }
    // the statue comes from its side of the mark: stand inside the mark at the other end
    const side = (t ? t.x : (S.x + 0.5) * T) < (x0 + x1) / 2 ? 1 : -1;
    const px = side > 0 ? x1 - HW / 2 - 4 : x0 + HW / 2 + 4;
    const ok = go((b) => b.ground && !b.climb && Math.abs(b.y - fy) < 1 && Math.abs(b.x - px) < 12, null, `standing at mark ${m.id}`);
    if (!ok) return false;
    // wait facing it (or for the judge to send one); knock as it comes over the mark
    let tt = t;
    for (let i = 0; i < 900 && !tt; i++) { step(side > 0 ? 0 : 0); tt = G.st.find((q) => Math.abs(q.y - fy) < 4 && q.l <= x1 && q.r >= x0 && dangerous(q)); }
    if (!tt) continue;
    const okK = knock(tt, { x0, x1 });
    if (!okK) continue;
    const hw = ST_SIZE[tt.kind].w / 2;
    if (!(tt.x + hw >= x0 && tt.x - hw <= x1)) { log('stunned off the mark; waiting for it to wake'); for (let i = 0; i < 900 && tt.st === 'stun'; i++) step(); continue; }
    if (paint(tt)) { toDora(); return true; }
  }
  stuck(`could not freeze a statue on mark ${m.id}`);
}
/** try to reach a goal; if there is no way, make steps: freeze statues on the marks we can reach */
function reach(goal, what, touch, opts) {
  for (let i = 0; i < 6; i++) {
    if (go(goal, touch, what, opts)) return true;
    const marks = ents('mark').filter((m) => !G.st.some((t) => t.st === 'frozen' && t.x >= m.x * T && t.x <= (m.x + m.w) * T));
    let did = false;
    for (const m of marks) {
      const fy = (m.y + 1) * T;
      const can = plan((b) => b.ground && Math.abs(b.y - fy) < 1 && b.x > m.x * T && b.x < (m.x + m.w) * T);
      if (can && (G.st.some((t) => Math.abs(t.y - fy) < 4 && t.l <= (m.x + m.w) * T && t.r >= m.x * T) || G.boss?.cfg.summon && !G.boss.done)) { if (solveMark(m)) { did = true; break; } }
    }
    if (!did) stuck(`no way to ${what}, and no mark to make a step on`);
  }
  stuck(`no way to ${what}`);
}

/* ---------- objectives ---------- */
const near = (b, x, y, rx, ry) => Math.abs((x + 0.5) * T - b.x) < rx && Math.abs((y + 1) * T - b.y) < ry;
function exitRoom(k) {
  const from = G.room.id, to = G.room.exits[k][0]; log(`exit ${k} from ${from} to ${to}`);
  reach((b, e) => e === k, `exit ${k} to ${to}`);
  for (let i = 0; i < 60 && G.room.id === from; i++) step();
  if (G.room.id !== to) stuck(`expected to be in ${to}`);
}
function useDoor(id) {
  const d = ents('door').find((e) => e.id === id), from = G.room.id;
  toDora();
  reach((b) => b.ground && near(b, d.x, d.y, T * 0.6, T * 0.5), `door ${id}`);
  wait(ri(6, 10)); tap('Tab'); wait(4);
  go((b) => b.ground && near(b, d.x, d.y, T * 0.6, T * 0.5), null, `Enzo to door ${id}`, { noThreats: true });
  wait(ri(8, 14)); tap('ArrowUp'); wait(10);
  if (G.room.id === from) stuck(`door ${id} did not open`);
  toDora();
}
function getAbility(a) {
  const e = ents('abil').find((x) => x.a === a);
  toDora();
  reach((b) => b.ground && Math.abs((e.x + 0.5) * T - b.x) < 70 && Math.abs((e.y + 1) * T - b.y) < 40, `ability ${a}`);
  for (let i = 0; i < 5 && !g.has(a); i++) { wait(ri(8, 14)); tap('KeyX'); wait(20); }
  if (!g.has(a)) stuck(`knocking the ${a} statue did nothing`);
}
function getKeep(n) {
  const k = ents('keep').find((x) => x.n === n);
  if (!k || G.P.keep.includes(n)) return;
  toDora();
  reach((b) => near(b, k.x, k.y, T * 0.6, T * 1.1) && b.ground, `keepsake ${n}`, (b) => near(b, k.x, k.y, T * 0.65, T * 1.15));
  for (let i = 0; i < 30 && !G.P.keep.includes(n); i++) step();
  if (!G.P.keep.includes(n)) stuck(`keepsake ${n} not picked up`);
}
function shrine() {
  const sh = ents('shrine')[0];
  reach((b) => b.ground && near(b, sh.x, sh.y, T * 0.6, T * 0.5), `shrine ${sh.id}`);
}
function boss() {
  const B = G.boss;
  toDora();
  while (!B.done) {
    task = `judge ${B.cfg.id} (${B.hp} left)`;
    const [x, y, w, hh] = B.cfg.perches[B.perch].strike;
    const inRect = (b) => b.ground && b.x > x * T + 8 && b.x < (x + w) * T - 8 && b.y > y * T && b.y <= (y + hh) * T + 1;
    if (inRect(lead().b)) {
      if (B.anim === 'hit') { step(); continue; }
      wait(ri(4, 8));
      if (!inRect(lead().b)) continue;
      const hp = B.hp; tap('KeyX'); wait(14);
      if (B.hp < hp) log(`judge hit, ${B.hp} left`);
      continue;
    }
    reach(inRect, `the judge's bench`);
  }
  while (G.mode !== 'play') step();
}
function ahma() {
  const a = ents('soul').find((e) => e.v === 99);
  reach((b) => near(b, a.x, a.y, T * 2, T * 1.4), 'Ah Ma', (b) => near(b, a.x, a.y, T * 2.1, T * 1.45));
  for (let i = 0; i < 120 && G.mode !== 'ending'; i++) { g.tick(); if (G.mode === 'dialog') handleModes(); }
}

/* ---------- the route ---------- */
// each step: the room it is done in, then what to do there
const MAIN = [
  ['p1', 'x1'], ['p2', 'x2'], ['p3', 'x2'], ['p4', 'shrine', 'x2'], ['p5', 'x2'],
  ['c1a', 'x2'], ['c1b', 'shrine', 'x2'], ['c2a', 'x2'], ['c2b', 'shrine', 'x2'], ['b1', 'boss', 'x2'],
  ['c3a', 'abil:lantern', 'x2'], ['c3b', 'keep:3', 'x2'], ['c3c', 'shrine', 'x2'], ['c4a', 'x2'], ['b2', 'boss', 'x2'],
  ['c4b', 'shrine', 'door:dc4b'], ['m1', 'x1'], ['m2', 'shrine', 'abil:crane', 'x2'], ['m3', 'keep:4', 'x2'], ['m4', 'x2'], ['m5', 'keep:5', 'shrine', 'x1'], ['m4', 'door:dm4'],
  ['c5a', 'shrine', 'abil:pounce', 'x1'], ['c5b', 'x2'], ['c6a', 'shrine', 'x2'], ['b3', 'boss', 'x2'], ['c6b', 'shrine', 'x2'],
  ['c7a', 'abil:staff', 'x2'], ['c7b', 'keep:7', 'x2'], ['c8a', 'shrine', 'keep:8', 'x2'], ['b4', 'boss', 'x2'], ['c8b', 'shrine', 'x2'],
  ['c9a', 'shrine', 'abil:slither', 'x2'], ['c9b', 'keep:9', 'x2'], ['c9c', 'shrine', 'x2'], ['c10a', 'boss', 'x2'], ['c10b', 'ahma'],
];
// the late keepsakes, after the slither: up through the crane's door to the mural, out to the park, and back
const DETOUR = [
  ['c9a', 'x1'], ['c8b', 'door:dc8b'], ['m5', 'x1'], ['m4', 'x1'], ['m3', 'x1'], ['m2', 'door:dm2'],
  ['p4', 'x1'], ['p3', 'keep:0', 'x2'], ['p4', 'x2'], ['p5', 'x2'], ['c1a', 'x2'], ['c1b', 'keep:1', 'x2'], ['c2a', 'x2'], ['c2b', 'keep:2', 'x1'],
  ['c2a', 'x1'], ['c1b', 'x1'], ['c1a', 'x1'], ['p5', 'x1'], ['p4', 'door:dp4'], ['m2', 'x2'], ['m3', 'x2'], ['m4', 'door:dm4'],
  ['c5a', 'x1'], ['c5b', 'keep:6', 'x2'], ['c6a', 'x2'], ['b3', 'x2'], ['c6b', 'x2'], ['c7a', 'x2'], ['c7b', 'x2'], ['c8a', 'x2'], ['b4', 'x2'], ['c8b', 'x2'],
];
const ROUTE = QUICK ? MAIN : [...MAIN.slice(0, MAIN.findIndex((r) => r[0] === 'c9a') + 1).map((r, i, a) => (i === a.length - 1 ? ['c9a', 'shrine', 'abil:slither'] : r)), ...DETOUR, ['c9a', 'x2'], ...MAIN.slice(MAIN.findIndex((r) => r[0] === 'c9a') + 1)];

function doStep([room, ...todo]) {
  if (G.room.id !== room) stuck(`expected to be in ${room} for ${todo.join(', ')}`);
  for (const t of todo) {
    log('do', t);
    if (t === 'shrine') shrine();
    else if (t === 'boss') boss();
    else if (t === 'ahma') ahma();
    else if (t.startsWith('x')) exitRoom(t.slice(1));
    else if (t.startsWith('door:')) useDoor(t.slice(5));
    else if (t.startsWith('abil:')) getAbility(t.slice(5));
    else if (t.startsWith('keep:')) getKeep(+t.slice(5));
  }
}

let out = 0;
try {
  g.newGame();
  if (!G.P.assist) stuck('assist should be on for a new player'); lastHearts = G.hearts;
  handleModes();
  let i = 0;
  while (i < ROUTE.length) {
    try { doStep(ROUTE[i]); i++; }
    catch (e) {
      if (!(e instanceof KO)) throw e;
      // back at the last shrine: carry on from the last step in that room
      const r = G.room.id;
      let j = i; while (j >= 0 && ROUTE[j][0] !== r) j--;
      if (j < 0) stuck(`knocked out, revived in ${r}, which is not on the route`);
      i = j;
    }
  }
  if (!(G.mode === 'ending' && G.P.done)) stuck('route done but no ending');
} catch (e) {
  if (e instanceof Stuck) { console.error(e.message); out = 1; } else throw e;
}
stats.rooms.push({ id: G.room.id, t: G.P.time - roomIn.t });
const byRoom = {};
for (const r of stats.rooms) byRoom[r.id] = (byRoom[r.id] ?? 0) + r.t;
console.log('room times (s): ' + Object.entries(byRoom).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' · '));
const mins = G.P.time / 60, dialog = stats.dialogTicks / 60 / 60;
console.log(`haw-par bot${QUICK ? ' (quick)' : ''}: ${out ? 'FAILED' : 'reached Ah Ma, ending shown'} — in-game ${mins.toFixed(1)} min (+${dialog.toFixed(1)} min of dialog), hearts lost ${stats.hurt}, KOs ${stats.kos}, keepsakes ${G.P.keep.length}/${KEEPSAKES.length}, moves ${stats.moves}, replans ${stats.replans}, wall ${((performance.now() - wall0) / 1000).toFixed(1)} s`);
if (!out) console.log(`first-timer estimate: ${Math.round(mins * 3.5 + dialog)}–${Math.round(mins * 5.5 + dialog)} min (bot time × 3.5–5.5 for finding the way, retries and reading)`);
void ROOMS;
process.exit(out);
