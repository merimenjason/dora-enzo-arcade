// Haw Par Afterhours: the route planner. Pure (no DOM, no game state): it moves a body with the real `step` from
// lib/haw-par-phys.ts through a room built the same way the game builds it, trying a fixed menu of player moves
// (walks, short and full jumps with the direction held or let go, the pounce, the vault, the crane's second jump,
// ladders and slithering) from every place a hero can stand. A route it returns is a list of those moves, each a list
// of per-tick key states the bot replays through the game's own key handler, so any route it finds is one a player
// can run with the same keys.
//
// The lantern ledges are modelled honestly: a hero standing still holds Up for a few ticks first (Dora raising her
// lantern), which lights 'L' ledges within the raised radius for 2.5 s; while moving, the light follows the hero at
// the normal radius. Only Dora carries the lantern, so the planner is told whether the lead lights the room.
import { T, COLS, ROWS, W, H, type Room } from './haw-par-types.js';
import { DT, HW, HH, LOW_H, blocked, bodyH, cloneBody, newBody, onFloor, sideStop, step, type Body, type Box, type Can, type Inp, type Space } from './haw-par-phys.js';

/** one tick of keys: bits l=1 r=2 u=4 d=8 jump=16 */
export const K = { l: 1, r: 2, u: 4, d: 8, j: 16 } as const;
/** a move: its keys, whether it ends on landing (a jump, a climb), and how many leading ticks are the lantern raise */
export interface Move { name: string; keys: number[]; land: boolean; skip: number }
export interface PlanCtx {
  room: Room;
  /** solid boxes: closed gates and frozen statues, as the game's space() has them */
  boxes: Box[];
  can: Can;
  /** does the lead light lantern ledges (Dora leading, with the lantern)? */
  lantern: boolean;
  /** extra rectangles to stay out of (a live statue's patrol, say) */
  avoid?: Box[];
  /** dizzy statues: solid to walk into from the side, not to stand on, as the game's stops() has them */
  stops?: Box[];
}
export interface PNode { key: string; b: Body; parent: number; move: Move | null; exit?: string; depth: number; frames: number }
export interface Explored { nodes: PNode[]; exits: Record<string, number>; goal: number }

export const LIT_T = 2.5, LIT_R = 200, LIT_UP = 330, RAISE = 6, LIT_TICKS = 149;
const isExit = (k: string) => k >= '1' && k <= '9';

/** the room as the game sees it (lib/haw-par-game.ts `space`), with lantern ledges lit where `lit` says */
export function roomSpace(room: Room, boxes: Box[], lit?: Float32Array | ((c: number, r: number) => boolean)): Space {
  const ch = (c: number, r: number) => (c < 0 || c >= COLS || r < 0 || r >= ROWS ? '.' : room.grid[r][c]);
  const ladder = (c: number, r: number) => {
    const k = ch(c, r);
    if (k === 'H') return true;
    if (isExit(k)) return ch(c, r === 0 ? 1 : r === ROWS - 1 ? ROWS - 2 : r) === 'H';
    return false;
  };
  return {
    solid: (c, r) => ch(c, r) === '#',
    oneway: (c, r) => { const k = ch(c, r); return k === '=' || (k === 'H' && !ladder(c, r - 1)) || (k === 'L' && !!lit && (typeof lit === 'function' ? lit(c, r) : lit[r * COLS + c] > 0)); },
    ladder,
    boxes,
  };
}
export function hazardAt(room: Room, b: Body) {
  const c0 = Math.floor((b.x - HW / 2 + 4) / T), c1 = Math.floor((b.x + HW / 2 - 4) / T), r = Math.floor((b.y - 4) / T);
  for (let c = c0; c <= c1; c++) { const k = r >= 0 && r < ROWS && c >= 0 && c < COLS ? room.grid[r][c] : '.'; if (k === '~' || (k === '^' && b.y > r * T + 28)) return true; }
  return false;
}
/** light the lantern ledges around a point (the game's lightStep) */
export function light(room: Room, lit: Float32Array, x: number, y: number, rad: number) {
  const cx = x, cy = y - 40;
  const c0 = Math.max(0, Math.floor((cx - rad) / T)), c1 = Math.min(COLS - 1, Math.floor((cx + rad) / T)), r0 = Math.max(0, Math.floor((cy - rad) / T)), r1 = Math.min(ROWS - 1, Math.floor((cy + rad) / T));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (room.grid[r][c] === 'L' && Math.hypot((c + 0.5) * T - cx, (r + 0.5) * T - cy) < rad) lit[r * COLS + c] = LIT_T;
}
const hasL = (room: Room) => room.grid.some((r) => r.includes('L'));
const Lcache = new Map<Room, [number, number][]>();
function Lcells(room: Room) {
  let v = Lcache.get(room);
  if (!v) { v = []; room.grid.forEach((row, r) => [...row].forEach((k, c) => { if (k === 'L') v!.push([c, r]); })); Lcache.set(room, v); }
  return v;
}

export const inp = (k: number, prev: number): Inp => ({ l: !!(k & 1), r: !!(k & 2), u: !!(k & 4), d: !!(k & 8), jump: !!(k & 16), jumpP: !!(k & 16) && !(prev & 16) });

export interface SimOut { b: Body; ok: boolean; why: string; exit?: string; frames: number }
/** run a move from a body: its keys, then hands off the keys until the hero stands (or hangs on a ladder) */
export function simulate(ctx: PlanCtx, b0: Body, keys: number[], opts: { maxSettle?: number; lit?: Float32Array; land?: boolean; skip?: number; visit?: (b: Body, rest: boolean) => void } = {}): SimOut {
  const { room } = ctx;
  // lantern light as the tick each ledge stays lit until (the game counts 2.5 s down per ledge; this is the same)
  const dark = ctx.lantern && hasL(room);
  const until = dark ? new Float64Array(COLS * ROWS) : undefined;
  let now = 0;
  const S = roomSpace(room, ctx.boxes, until ? (c, r) => until[r * COLS + c] >= now : undefined);
  const Ls = dark ? Lcells(room) : [];
  // tick t's light is there for the steps of ticks t + 1 to t + 149 (2.5 s, counted down before it is next set)
  const glow = (x: number, y: number, rad: number) => { for (const [c, r] of Ls) if (Math.abs((c + 0.5) * T - x) < rad && Math.hypot((c + 0.5) * T - x, (r + 0.5) * T - y + 40) < rad) until![r * COLS + c] = now + LIT_TICKS; };
  if (until) { glow(b0.x, b0.y, LIT_R); if (opts.lit) for (let j = 0; j < until.length; j++) if (opts.lit[j] > DT) until[j] = Math.max(until[j], Math.floor(opts.lit[j] / DT) - 1); }
  const b = cloneBody(b0);
  let prev = 0, i = 0, left = false;
  const settle = opts.maxSettle ?? 200;
  for (; i < keys.length + settle; i++) {
    const k = i < keys.length ? keys[i] : 0;
    now = i + 1;
    const wasClimb = b.climb, bx0 = b.x;
    step(b, inp(k, prev), S, ctx.can);
    if (ctx.stops && !b.climb) sideStop(b, bx0, ctx.stops);
    if (until) glow(b.x, b.y, (k & K.u) && !(k & (K.l | K.r)) && b.ground && !b.climb && !wasClimb ? LIT_UP : LIT_R);
    prev = k;
    opts.visit?.(b, false);
    if (hazardAt(room, b)) return { b, ok: false, why: 'hazard', frames: i + 1 };
    if (ctx.avoid) for (const a of ctx.avoid) if (b.x + HW / 2 > a.x && b.x - HW / 2 < a.x + a.w && b.y > a.y && b.y - bodyH(b) < a.y + a.h) return { b, ok: false, why: 'avoid', frames: i + 1 };
    if (b.x < 0 || b.x > W) {
      const c = b.x < 0 ? 0 : COLS - 1, r = Math.floor((b.y - 1) / T);
      for (const rr of [r, r - 1, r + 1, r - 2]) { const kk = rr >= 0 && rr < ROWS ? room.grid[rr][c] : '#'; if (isExit(kk) && room.exits[kk]) return { b, ok: true, why: 'exit', exit: kk, frames: i + 1 }; }
      return { b, ok: false, why: 'wall', frames: i + 1 };
    }
    if (b.y - bodyH(b) > H - 2) {
      const kk = room.grid[ROWS - 1][Math.floor(b.x / T)] ?? '#';
      if (isExit(kk) && room.exits[kk]) return { b, ok: true, why: 'exit', exit: kk, frames: i + 1 };
      return { b, ok: false, why: 'pit', frames: i + 1 };
    }
    if (b.y < T * 0.6 && (b.climb || b.vy < 0 || b.y - HH < 0) && b.y - HH <= 4) {
      const kk = room.grid[0][Math.floor(b.x / T)] ?? '#';
      if (isExit(kk) && room.exits[kk]) return { b, ok: true, why: 'exit', exit: kk, frames: i + 1 };
    }
    if (i >= (opts.skip ?? 0) && (!b.ground || b.climb !== b0.climb)) left = true;
    if (opts.land && left && i >= 1 && ((b.ground && !b.climb && onFloor(S, b.x, b.y, HW)) || (b0.climb && b.climb && b.vy === 0 && i >= keys.length - 1))) return { b, ok: true, why: 'rest', frames: i + 1 };
    if (i >= keys.length - 1 && i >= 1 && ((b.ground && b.vy >= 0 && onFloor(S, b.x, b.y, HW)) || (b.climb && b.vy === 0))) return { b, ok: true, why: 'rest', frames: i + 1 };
  }
  return { b, ok: false, why: 'unsettled', frames: i };
}

const rep = (k: number, n: number) => Array.from({ length: n }, () => k);
const seq = (n: number, f: (i: number) => number) => Array.from({ length: n }, (_, i) => f(i));
/** a jump: Space held `hold` ticks, the direction held from tick `from` to tick `to` */
const jumpKeys = (d: number, hold: number, from: number, to: number, n = 90) => seq(n, (i) => (i < hold ? K.j : 0) | (i >= from && i < to ? d : 0));
/** the menu of moves from a resting body */
const menuCache = new WeakMap<PlanCtx, Map<string, Move[]>>();
export function moves(ctx: PlanCtx, b: Body): Move[] {
  const S = roomSpace(ctx.room, ctx.boxes);
  const c = Math.floor(b.x / T), feetR = Math.floor((b.y - 1) / T), midR = Math.floor((b.y - HH / 2) / T);
  const onLadder = S.ladder(c, feetR) || S.ladder(c, midR), overLadder = S.ladder(c, Math.floor((b.y + 1) / T)) && !S.ladder(c, feetR);
  const raise = ctx.lantern && hasL(ctx.room) && b.ground && !onLadder;
  const sig = `${b.climb ? 1 : 0}${raise ? 1 : 0}${onLadder ? 1 : 0}${overLadder ? 1 : 0}`;
  let per = menuCache.get(ctx); if (!per) { per = new Map(); menuCache.set(ctx, per); }
  let v = per.get(sig); if (!v) { v = menu(ctx, b.climb, raise, onLadder, overLadder); per.set(sig, v); }
  return v;
}
function menu(ctx: PlanCtx, climb: boolean, raised: boolean, onLadder: boolean, overLadder: boolean): Move[] {
  const out: Move[] = [];
  const raise = raised ? rep(K.u, RAISE) : [];
  const m = (name: string, keys: number[], land = true, pre = true) => out.push({ name, keys: pre ? [...raise, ...keys] : keys, land, skip: pre ? raise.length : 0 });
  if (climb) {
    for (const n of [12, 30, 70]) { m(`climb up ${n}`, rep(K.u, n), true, false); m(`climb down ${n}`, rep(K.d, n), true, false); }
    m('climb up all', rep(K.u, 300), true, false); m('climb down all', rep(K.d, 300), true, false);
    for (const d of [K.l, K.r]) {
      const s = d === K.l ? 'L' : 'R';
      m(`ladder jump ${s}`, jumpKeys(d, 24, 0, 90), true, false);
      m(`ladder jump ${s} 10`, jumpKeys(d, 24, 0, 10), true, false);
      m(`ladder hop ${s}`, jumpKeys(d, 3, 0, 90), true, false);
    }
    return out;
  }
  for (const d of [K.l, K.r]) {
    const s = d === K.l ? 'L' : 'R';
    for (const n of [5, 12, 24, 48, 90]) m(`walk ${s} ${n}`, rep(d, n), false);
    // jumps: short (tap) or full (held), the direction held all the way, for a while, or only after rising
    for (const [hn, hold] of [['tap', 5], ['full', 34]] as const) {
      m(`jump ${s} ${hn}`, jumpKeys(d, hold, 0, 90));
      for (const n of [8, 16, 26]) m(`jump ${s} ${hn} for ${n}`, jumpKeys(d, hold, 0, n));
      for (const n of [10, 18, 28]) m(`jump ${s} ${hn} after ${n}`, jumpKeys(d, hold, n, 90));
    }
    if (ctx.can.pounce) {
      m(`pounce ${s}`, [d, d | K.d | K.j, ...rep(K.d, 3)]);
      for (const n of [10, 18]) m(`pounce ${s} cut ${n}`, [d, d | K.d | K.j, ...rep(0, n), (d === K.l ? K.r : K.l)]);
    }
    if (ctx.can.staff) {
      m(`vault ${s}`, [K.u | K.j | d, ...rep(d, 80)]);
      for (const n of [12, 24, 36]) m(`vault ${s} after ${n}`, [K.u | K.j, ...rep(0, n), ...rep(d, 70)]);
      for (const n of [10, 20]) m(`vault ${s} for ${n}`, [K.u | K.j | d, ...rep(d, n)]);
    }
    if (ctx.can.dj) {
      for (const n of [10, 18, 28]) {
        m(`double ${s} ${n}`, seq(90, (i) => d | (i < n || (i > n && i < n + 30) ? K.j : 0)));
        m(`double up then ${s} ${n}`, seq(90, (i) => (i > n ? d : 0) | (i < n || (i > n && i < n + 30) ? K.j : 0)));
        m(`double ${s} then up ${n}`, seq(90, (i) => (i < n ? d : 0) | (i < n || (i > n && i < n + 30) ? K.j : 0)));
      }
    }
    if (ctx.can.slither) m(`slither ${s} 40`, rep(d | K.d, 40), false);
  }
  for (const [hn, hold] of [['tap', 5], ['full', 34]] as const) m(`jump up ${hn}`, jumpKeys(0, hold, 0, 0));
  if (ctx.can.staff) m('vault up', [K.u | K.j]);
  if (ctx.can.dj) m('double up', seq(90, (i) => (i < 18 || (i > 18 && i < 48) ? K.j : 0)));
  if (onLadder) { m('ladder up', rep(K.u, 24), true, false); m('ladder up all', rep(K.u, 300), true, false); }
  if (overLadder) { m('ladder down', rep(K.d, 24), true, false); m('ladder down all', rep(K.d, 300), true, false); }
  return out;
}

/** where a body stands, to 16 px; a body overlapping a box (standing in a closed gate it arrived in) is kept apart */
export const nodeKey = (b: Body, boxes: Box[] = []) => (b.climb ? `c${Math.floor(b.x / T)}:${Math.round(b.y / 10)}` : `g${Math.round(b.x / 16)}:${Math.round(b.y)}:${b.low ? 1 : 0}:${b.face}`) + (boxes.some((a) => b.x + HW / 2 > a.x && b.x - HW / 2 < a.x + a.w && b.y > a.y && b.y - bodyH(b) < a.y + a.h) ? '!' : '');

/** every place reachable from `start` with the move menu (breadth first, fewest moves), stopping early at a goal */
export function explore(ctx: PlanCtx, start: Body, opts: { goal?: (b: Body, exit?: string) => boolean; touch?: (b: Body) => boolean; maxNodes?: number; visit?: (b: Body, rest: boolean) => void } = {}): Explored {
  const nodes: PNode[] = [{ key: nodeKey(start, ctx.boxes), b: cloneBody(start), parent: -1, move: null, depth: 0, frames: 0 }];
  const seen = new Set([nodes[0].key]);
  const exits: Record<string, number> = {};
  const max = opts.maxNodes ?? 6000;
  opts.visit?.(start, true);
  if (opts.goal?.(start)) return { nodes, exits, goal: 0 };
  for (let qi = 0; qi < nodes.length && nodes.length < max; qi++) {
    const n = nodes[qi];
    if (n.exit) continue;
    for (const mv of moves(ctx, n.b)) {
      let hit = false;
      const visit = opts.touch ? (b: Body, r: boolean) => { if (!hit && opts.touch!(b)) hit = true; opts.visit?.(b, r); } : opts.visit;
      const o = simulate(ctx, n.b, mv.keys, { land: mv.land, skip: mv.skip, visit });
      if (!o.ok) continue;
      const key = o.exit ? `x${o.exit}` : nodeKey(o.b, ctx.boxes);
      if (hit) { nodes.push({ key, b: o.b, parent: qi, move: { ...mv, keys: mv.keys.slice(0, o.frames) }, exit: o.exit, depth: n.depth + 1, frames: n.frames + o.frames }); return { nodes, exits, goal: nodes.length - 1 }; }
      if (seen.has(key)) continue;
      seen.add(key);
      const nn: PNode = { key, b: o.b, parent: qi, move: { ...mv, keys: mv.keys.slice(0, o.frames) }, exit: o.exit, depth: n.depth + 1, frames: n.frames + o.frames };
      nodes.push(nn);
      if (o.exit) exits[o.exit] = nodes.length - 1; else opts.visit?.(o.b, true);
      if (opts.goal?.(o.b, o.exit)) return { nodes, exits, goal: nodes.length - 1 };
    }
  }
  return { nodes, exits, goal: -1 };
}
/** the moves from the start to node i */
export function route(ex: Explored, i: number): Move[] {
  const out: Move[] = [];
  for (let n = ex.nodes[i]; n && n.move; n = ex.nodes[n.parent]) out.push(n.move);
  return out.reverse();
}
/** the key timeline of a route, with `gap` hands-off ticks between moves (a player's pause to look) */
export function timeline(ms: Move[], gap = 0): number[] { const out: number[] = []; for (const m of ms) { out.push(...m.keys, ...rep(0, gap)); } return out; }

/** a resting body at a tile spot (column x, standing in row y: feet on the top of row y + 1) */
export const standAt = (x: number, y: number, face: 1 | -1 = 1): Body => { const b = newBody((x + 0.5) * T, (y + 1) * T, face); b.ground = true; return b; };
/** a body standing just inside an exit, as the game's enterVia places the heroes */
export function entryBody(room: Room, exitKey: string): Body {
  const cells: [number, number][] = [];
  room.grid.forEach((row, r) => [...row].forEach((v, c) => { if (v === exitKey) cells.push([c, r]); }));
  if (!cells.length) throw new Error(`room ${room.id} has no exit ${exitKey}`);
  const [c0, r0] = cells[0], last = cells[cells.length - 1];
  const S = roomSpace(room, []);
  if (c0 === 0 || c0 === COLS - 1) {
    const left = c0 === 0, rb = Math.max(...cells.map((c) => c[1]));
    const b = newBody(left ? T * 0.75 : W - T * 0.75, (rb + 1) * T, left ? 1 : -1); b.ground = true;
    b.low = blocked(S, b.x, b.y, HW, HH) && !blocked(S, b.x, b.y, HW, LOW_H); // in through a crack
    return b;
  }
  const cx = (c0 + last[0] + 1) / 2 * T;
  if (r0 === 0) {
    const lad = S.ladder(c0, 1);
    const b = newBody(cx, lad ? T * 1.9 : HH + 6, 1); b.climb = lad; return b;
  }
  const b = newBody(cx, H - 6, 1); b.climb = true; return b;
}

/** the whole standing graph of a room from several starts at once: every node with the nodes its moves lead to.
 *  `visit` sees every tick of every move that works (keepsakes are picked up in mid-air) and every resting body,
 *  with the node the move started from. */
export interface RoomGraph { nodes: { b: Body; exit?: string; succ: number[] }[]; starts: number[] }
export function roomGraph(ctx: PlanCtx, starts: Body[], visit?: (b: Body, rest: boolean, node: number) => void): RoomGraph {
  const nodes: RoomGraph['nodes'] = [];
  const index = new Map<string, number>();
  const add = (key: string, b: Body, exit?: string) => {
    let i = index.get(key);
    if (i === undefined) { i = nodes.length; index.set(key, i); nodes.push({ b, exit, succ: [] }); if (!exit) visit?.(b, true, i); }
    return i;
  };
  const st = starts.map((b) => add(nodeKey(b, ctx.boxes), cloneBody(b)));
  for (let qi = 0; qi < nodes.length && nodes.length < 20000; qi++) {
    const n = nodes[qi];
    if (n.exit) continue;
    const v = visit ? (b: Body, r: boolean) => visit(b, r, qi) : undefined;
    for (const mv of moves(ctx, n.b)) {
      const o = simulate(ctx, n.b, mv.keys, { land: mv.land, skip: mv.skip, visit: v });
      if (!o.ok) continue;
      const j = add(o.exit ? `x${o.exit}` : nodeKey(o.b, ctx.boxes), o.b, o.exit);
      if (!n.succ.includes(j)) n.succ.push(j);
    }
  }
  return { nodes, starts: st };
}
/** the nodes reachable from node i */
export function reachable(g: RoomGraph, i: number): Set<number> {
  const seen = new Set([i]), q = [i];
  while (q.length) { const n = q.pop()!; for (const j of g.nodes[n].succ) if (!seen.has(j)) { seen.add(j); q.push(j); } }
  return seen;
}
