// Players for Chope!, shared by the stage search (scripts/chope-levels.mjs) and the tests. They read the compiled engine.
// recipe: what both first-round testers did. Pick the emptiest table that ticks the list, take the special seat first, then its
//         neighbours; if the table is spoilt, pick again. It looks at where the next ghost stands, but never pushes or wastes.
// reader: reads the numbered tags. It wants a group of seats that the coming strangers, as tagged, leave alone; `depth` 2 also
//         tries one more packet in its head. Both are people-sized: no search to the end.
import { breezy, canDrop, check, choose, forecast, fanAt, hopeless, groupA, groupB, isPacket, resolve, rng, seatsOf, start, turnsOf } from '../.checks/chope-game.js';
const groupsCache = new WeakMap();
/** every set of touching seats the family could fill, with a second pair where the colleagues need one */
export function groups(l) {
  let out = groupsCache.get(l); if (out) return out;
  const seats = seatsOf(l), grow = (k) => { const seen = new Set(), res = []; const go = (set) => { const key = set.slice().sort((a, b) => a - b).join(); if (seen.has(key)) return; seen.add(key); if (set.length === k) { res.push(key.split(',').map(Number)); return; } for (const s of set) for (const n of seats[s].near) if (!set.includes(n)) go([...set, n]); }; for (const s of seats) go([s.id]); return res; };
  const bag = l.needs.includes('bag') ? 1 : 0, A = grow(groupA(l).length + bag), B = groupB(l).length ? grow(2) : [[]]; out = [];
  for (const a of A) for (const b of B) if (!b.some((x) => a.includes(x))) out.push([...a, ...b]);
  groupsCache.set(l, out); return out;
}
/** the groups still possible here that would tick the list, judged `ahead` packets from now */
export function goals(l, st, ahead = null) {
  const left = turnsOf(l) - st.turn, out = [], need = l.wobbly.length || l.needs.some((n) => !['together', 'pair', 'bag'].includes(n));
  for (const g of groups(l)) {
    let m = 0, bad = false; for (const i of g) { const c = st.occ[i]; if (c === 0) m++; else if (!isPacket(c)) { bad = true; break; } } if (bad || m > left) continue;
    let c = null; if (need) { const occ = st.occ.map((v) => (isPacket(v) ? 0 : v)); for (const i of g) occ[i] = 1; c = check(l, { turn: st.turn + (ahead === null ? 0 : m), occ }); if (!c.all) continue; }
    out.push({ g, m, c });
  }
  return out;
}
export function recipe(l, rnd, from = start(l)) {
  const seats = seatsOf(l), line = []; let st = from;
  for (;;) {
    const free = st.occ.map((_, i) => i).filter((i) => canDrop(l, st, i)); if (!free.length) return { won: false, stars: 0, line };
    const gs = goals(l, st), ghosts = forecast(l, st, null).later.slice(0, l.per).map((a) => a.seat); let best = null, b = -1e9;
    for (const x of gs) { const t = seats[x.g[0]].table, v = (x.g.length - x.m) * 100 + seats.filter((s) => s.table === t && st.occ[s.id] === 0).length * 4 - x.g.filter((i) => st.occ[i] === 0 && ghosts.includes(i)).length * 3 + rnd() * 3; if (v > b) { b = v; best = x; } }
    let seat;
    if (!best) seat = free[Math.floor(rnd() * free.length)];
    else { const miss = best.g.filter((i) => st.occ[i] === 0), sp = best.c ? best.c.seats.filter((q) => q.role === 'ama' && l.needs.includes('fan')).map((q) => q.seat) : [], first = miss.filter((i) => sp.includes(i)), next = miss.filter((i) => seats[i].near.some((n) => isPacket(st.occ[n]))), pool = first.length ? first : next.length ? next : miss; seat = pool[Math.floor(rnd() * pool.length)]; }
    const r = resolve(l, st, seat); line.push(seat); st = r.state; if (r.over) return { won: r.over === 'won', stars: r.stars, line };
  }
}
/** every way of simply filling a group that ticks the list: all groups, the special seat first (or every order), nothing wasted */
export function direct(l, anyOrder = false) {
  const wins = [], st0 = start(l);
  for (const { g, c } of goals(l, st0)) {
    const sp = !anyOrder && c && l.needs.includes('fan') ? c.seats.find((q) => q.role === 'ama')?.seat : undefined;
    const go = (st, rest, line) => { for (const i of rest) { if (!line.length && sp !== undefined && i !== sp) continue; if (!canDrop(l, st, i)) continue; const r = resolve(l, st, i, true); if (r.over === 'won') wins.push([...line, i]); else if (!r.over) go(r.state, rest.filter((x) => x !== i), [...line, i]); } };
    go(st0, g, []);
  }
  return wins;
}
const value = (l, r) => {
  if (r.over === 'won') return 1000 + r.stars; if (r.over) return -1000;
  const st = r.state, left = turnsOf(l) - st.turn, later = forecast(l, st, null).later.map((a) => a.seat); let best = -100;
  for (const { g, m } of goals(l, st, 1)) { const soon = later.slice(0, Math.max(0, m - 1) * l.per), hits = g.filter((i) => st.occ[i] === 0 && soon.includes(i)).length, v = (hits ? 0 : 60) - hits * 12 - m * 9; if (v > best) best = v; }
  return best + left * 0;
};
export function reader(l, rnd, { depth = 1, noise = 0 } = {}, from = start(l)) {
  let st = from; const line = [];
  for (;;) {
    const free = st.occ.map((_, i) => i).filter((i) => canDrop(l, st, i)); if (!free.length) return { won: false, stars: 0, line };
    let opts = free.map((i) => { const r = resolve(l, st, i); return { i, r, v: value(l, r) + rnd() * 4 }; }).sort((a, b) => b.v - a.v);
    if (depth > 1) opts = opts.map((o) => { if (o.r.over) return o; let v = o.v; for (let j = 0; j < o.r.state.occ.length; j++) if (canDrop(l, o.r.state, j)) v = Math.max(v, value(l, resolve(l, o.r.state, j)) - 2); return { ...o, v }; }).sort((a, b) => b.v - a.v);
    const o = rnd() < noise ? opts[Math.floor(rnd() * Math.min(6, opts.length))] : opts[0];
    line.push(o.i); st = o.r.state; if (o.r.over) return { won: o.r.over === 'won', stars: o.r.stars, line };
  }
}
/** the same stage with one rule switched off: what a player who ignores that rule thinks they are playing. null if it has no off switch. */
export function without(l, rule) {
  const swap = (k) => ({ ...l, early: l.early.map(([q, s]) => [q === k ? 'otter' : q, s]), queue: l.queue.map((q) => (q.k === k ? { ...q, k: 'otter' } : q)) });
  if (rule === 'lizard' || rule === 'pangolin' || rule === 'myna' || rule === 'rooster') return swap(rule);
  if (['fan', 'dry', 'face', 'bag', 'quiet'].includes(rule)) return { ...l, needs: l.needs.filter((n) => n !== rule) };
  if (rule === 'robot') return { ...l, tables: l.tables.map((t) => ({ ...t, robot: false })) };
  if (rule === 'wobbly') return { ...l, wobbly: [] };
  if (rule === 'fanmove') return { ...l, fan: [l.fan[0]] };
  if (rule === 'pair') return { ...l, group: groupA(l), needs: l.needs.filter((n) => n !== 'pair') };
  if (rule === 'doors') return { ...l, queue: l.queue.map((q) => ({ ...q, d: 0 })) };
  if (rule === 'rush') return { ...l, per: 1, queue: l.queue.filter((_, i) => i % l.per === 0) };
  return null;
}
/** up to `max` winning lines of at most `len` packets (seeded order, capped work) */
export function lines(l, len, rnd, max = 60, cap = 60000) {
  const out = []; let n = 0;
  const A = groupA(l).length;
  const go = (st, line) => { const left = len - line.length; let have = 0; for (const c of st.occ) if (isPacket(c)) have++; if (have + left < l.group.length) return; const free = st.occ.map((_, i) => i).filter((i) => canDrop(l, st, i)); for (let k = free.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)); [free[k], free[j]] = [free[j], free[k]]; } for (const i of free) { if (out.length >= max || ++n > cap) return; const r = resolve(l, st, i, true); if (r.over === 'won') out.push([...line, i]); else if (!r.over && left > 1) go(r.state, [...line, i]); } };
  void A; go(start(l), []); return out;
}
export const replay = (l, line) => { let st = start(l); for (const i of line) { if (!canDrop(l, st, i)) return false; const r = resolve(l, st, i, true); if (r.over) return r.over === 'won'; st = r.state; } return false; };
/** the first packets from which the stage can still be won */
export function firstMoves(l, solveFn, stars = 1) { const st = start(l), out = []; for (let i = 0; i < st.occ.length; i++) if (canDrop(l, st, i)) { const r = resolve(l, st, i, true); if (r.over === 'won' ? r.stars >= stars : !r.over && solveFn(l, r.state, stars, 60000).line) out.push(i); } return out; }
/** the coming strangers (as places in this turn's order) who sit somewhere else because of a packet on `seat` */
export function moved(l, st, seat) {
  const sit = (occ) => { const at = []; for (let i = st.turn * l.per; i < Math.min(l.queue.length, (st.turn + 1) * l.per); i++) { const s = choose(l, occ, l.queue[i], st.turn); if (s >= 0) occ[s] = 10; at.push(s); } return at; };
  const a = sit(st.occ.slice()), b = st.occ.slice(); b[seat] = 1; const c = sit(b); return a.flatMap((s, i) => (s !== c[i] ? [i] : []));
}
/** Does a winning line use the stage's new rule? `step` answers for one packet, `end` for the finished lunch.
 *  three: a stranger loses the stool to a packet. lizard, pangolin, myna: that stranger does (an auntie only counts when she had someone to sit across from). rooster: a packet goes on a stool a
 *  rooster got up from. robot: it takes a packet away, or someone sits at its table. wobbly: the kid sits on one. fanmove: Ah Ma's
 *  stool is not in the first breeze. rush: one packet moves the second stranger of a pair. */
export const USE = {
  three: { step: (l, st, i) => moved(l, st, i).length > 0 },
  lizard: { step: (l, st, i) => moved(l, st, i).some((k) => l.queue[st.turn * l.per + k].k === 'lizard') },
  pangolin: { step: (l, st, i) => moved(l, st, i).some((k) => { const q = l.queue[st.turn * l.per + k], s = choose(l, st.occ, q, st.turn); return q.k === 'pangolin' && s >= 0 && st.occ[seatsOf(l)[s].opp] >= 10; }) },
  myna: { step: (l, st, i) => moved(l, st, i).some((k) => l.queue[st.turn * l.per + k].k === 'myna') },
  rooster: { step: (l, st, i, r, gone) => gone.has(i) },
  robot: { step: (l, st, i, r) => r.cleared.length > 0, end: (l, r) => check(l, r.state).seats.some((q) => seatsOf(l)[q.seat].robot) },
  wobbly: { end: (l, r) => check(l, r.state).seats.some((q) => seatsOf(l)[q.seat].wobbly) },
  fanmove: { end: (l, r) => { const a = check(l, r.state).seats.find((q) => q.role === 'ama'); return !!a && !breezy(l, seatsOf(l)[a.seat], 0); } },
  rush: { step: (l, st, i) => moved(l, st, i).includes(1) },
};
/** a winning line that never uses the rule, or null when there is none (every line, however long) */
export function unused(l, rule, cap = 60000) {
  const u = USE[rule]; if (!u) return { line: null, capped: false }; const dead = new Set(); let n = 0, capped = false;
  const go = (st, gone) => {
    if (capped || ++n > cap) { capped = true; return null; } if (hopeless(l, st, 0)) return null; const key = st.turn + ':' + String.fromCharCode(...st.occ.map((c) => c + 40)) + [...gone].sort().join(); if (dead.has(key)) return null; const next = [];
    for (let i = 0; i < st.occ.length; i++) { if (!canDrop(l, st, i)) continue; const r = resolve(l, st, i, true); if (u.step?.(l, st, i, r, gone)) continue; if (r.over === 'won') { if (!u.end?.(l, r)) return [i]; } else if (!r.over) next.push([i, r]); }
    for (const [i, r] of next) { const x = go(r.state, r.left.length ? new Set([...gone, ...r.left]) : gone); if (x) return [i, ...x]; } if (!capped) dead.add(key); return null; };
  const line = go(start(l), new Set()); return { line, capped };
}
/** every winning line of exactly `len` packets (no shorter one exists), up to `max` */
export function allLines(l, len, max = 400, cap = 80000) {
  const out = [], dead = new Set(), spare = turnsOf(l) - len; let n = 0;
  const go = (st, line) => { if (out.length >= max || ++n > cap || hopeless(l, st, spare)) return false; const key = st.turn + ':' + String.fromCharCode(...st.occ.map((c) => c + 40)); if (dead.has(key)) return false; let any = false; for (let i = 0; i < st.occ.length; i++) { if (!canDrop(l, st, i)) continue; const r = resolve(l, st, i, true); if (r.over === 'won') { out.push([...line, i]); any = true; } else if (!r.over && line.length + 1 < len && go(r.state, [...line, i])) any = true; } if (!any && n <= cap && out.length < max) dead.add(key); return any; };
  go(start(l), []); return out;
}
/** What kind of win a line is, for a person:
 *  steal: take the ghost's stool first and fill beside it; fill: nobody is pushed; late: a push, but not with the first packet;
 *  shove: a packet that is not for us pushes someone; wait: a packet that is not for us and pushes nobody (bait, or killing time);
 *  reuse: a seat of ours was a rooster's. */
export function shape(l, line) {
  let st = start(l); const push = [], gone = new Set(); let reuse = false, end = null; for (const i of line) { push.push(moved(l, st, i).length > 0); if (gone.has(i)) reuse = true; end = resolve(l, st, i); for (const q of end.left) gone.add(q); st = end.state; }
  const ours = new Set(end.check.seats.map((q) => q.seat)), bag = l.needs.includes('bag') ? line.length - ours.size <= 1 : false, spent = line.map((i) => !ours.has(i));
  if (spent.some((x, i) => x && push[i]) && !bag) return 'shove'; if (spent.some(Boolean) && !bag) return reuse ? 'reuse' : 'wait'; if (reuse) return 'reuse'; return push[0] ? 'steal' : push.some(Boolean) ? 'late' : 'fill';
}
export const shapes = (l) => { const m = {}; let won = []; for (let k = l.group.length; !won.length && k <= l.par; k++) won = allLines(l, k); for (const x of won) { const s = shape(l, x); m[s] = (m[s] ?? 0) + 1; } return m; };
/** stages that may be won by the plain "take the ghost's stool and fill beside it"; never two in a row */
export const STEAL_OK = [0, 2, 4, 6, 8, 10, 12, 14];
/** how each ghost-reading player's wins fared: [wins, wins with three stars] */
export function greedyStars(l) { let w = 0, three = 0; for (let k = 0; k < 20; k++) for (const depth of [1, 2]) { const x = reader(l, rng(k + 400 * depth), { depth, noise: 0.05 }); w += x.won; three += x.won && x.stars === 3; } return [w, three]; }
export const atTreat = (l, line) => { let st = start(l), r = null; for (const i of line) { r = resolve(l, st, i); st = r.state; } return r.stars >= 3; };
void fanAt;
