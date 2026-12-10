// The Ship: a breadth-first planner over the engine's own physics step. The map tests use it to prove every room
// can be crossed in both states, and the bot uses it to find button presses. No DOM.
import {
  BH, HANG, JUMP_V, LINE_RANGE, cellAt, colOf, newBody, phys, pickRing, rowOf,
  type Body, type Grid, type Inp, type Ring, type Veh,
} from './the-ship-game.js';
import { H, W, type Side } from './the-ship-world.js';

export interface Act { dx: number; jp: boolean; jh: boolean; u: boolean; d: boolean }
export const FRAMES = 8;
export const ACTS: Act[] = [];
for (const dx of [-1, 0, 1]) {
  ACTS.push({ dx, jp: false, jh: false, u: false, d: false });
  ACTS.push({ dx, jp: true, jh: true, u: false, d: false });
  ACTS.push({ dx, jp: false, jh: true, u: false, d: false });
  ACTS.push({ dx, jp: true, jh: false, u: false, d: false });
  ACTS.push({ dx, jp: false, jh: false, u: true, d: false });
  ACTS.push({ dx, jp: false, jh: false, u: false, d: true });
}
ACTS.push({ dx: 0, jp: true, jh: true, u: false, d: true });
export const inpOf = (a: Act, f: number): Inp => ({ l: a.dx < 0, r: a.dx > 0, u: a.u, d: a.d, jump: a.jh || (a.jp && f === 0), jumpP: a.jp && f === 0 });

export type Step =
  | { k: 'act'; a: number }
  | { k: 'veh'; id: string; leave: 'step' | 'jump'; dir: number }
  | { k: 'ring'; id: string; dir: number }
  | { k: 'drop' } | { k: 'jumpoff' };

export interface World {
  grid: Grid; vehs: Veh[]; rings: Ring[];
  swim: boolean; trolley: boolean; gondola: boolean; line: boolean;
  open: Record<Side, boolean>;           // which screen edges lead somewhere
  vehEnd: (v: Veh, end: 0 | 1) => { x: number; y: number };
}
interface Node { b: Body; hang: Ring | null; parent: number; step: Step | null; out: Side | '' }

const keyOf = (b: Body, hang: Ring | null) =>
  hang ? `h${hang.id}` : `${Math.round(b.x / 6)},${Math.round(b.y / 6)},${b.mode[0]},${b.ground ? 1 : 0},${Math.round(b.vy / 150)}`;

/** simulate one action from a body; returns the body, or null if it died, fell or drowned. `out` says which edge it left by. */
export function simulate(w: World, b0: Body, a: Act): { b: Body; out: Side | '' } | null {
  const b = { ...b0 };
  for (let f = 0; f < FRAMES; f++) {
    const ev = phys(b, inpOf(a, f), w.grid, w.swim);
    if (ev === 'deep') return null;
    const hz = cellAt(w.grid, colOf(b.x), rowOf(b.y - 6)) === '^' || (b.ground && [cellAt(w.grid, colOf(b.x - 11), rowOf(b.y + 1)), cellAt(w.grid, colOf(b.x + 11), rowOf(b.y + 1))].includes('^'));
    if (hz) return null;
    let out: Side | '' = '';
    if (b.x < 0) out = 'L'; else if (b.x > W) out = 'R'; else if (b.y < BH / 2 && (b.mode === 'ladder' || b.vy < 0)) out = 'U'; else if (b.y - BH > H) out = 'D';
    if (out) {
      if (w.open[out]) return { b, out };
      if (out === 'L') b.x = 14; else if (out === 'R') b.x = W - 14; else if (out === 'U') { b.y = BH / 2; if (b.vy < 0) b.vy = 0; } else return null;
    }
  }
  return { b, out: '' };
}

export interface PlanResult { ok: boolean; steps: Step[]; nodes: number; seen: Body[] }

/** search from a body until `goal` holds (or everything reachable is seen when goal is null) */
export function plan(w: World, start: Body, goal: ((b: Body, out: Side | '', hang: Ring | null) => boolean) | null, max = 120000, startHang: Ring | null = null): PlanResult {
  const nodes: Node[] = [{ b: { ...start }, hang: startHang, parent: -1, step: null, out: '' }];
  const seen = new Set<string>([keyOf(start, startHang)]);
  const push = (b: Body, hang: Ring | null, parent: number, step: Step, out: Side | '') => {
    const k = out ? `out${out}${Math.round(b.x / 40)},${Math.round(b.y / 40)}` : keyOf(b, hang);
    if (seen.has(k)) return -1;
    seen.add(k); nodes.push({ b, hang, parent, step, out }); return nodes.length - 1;
  };
  const done = (i: number): PlanResult => {
    const steps: Step[] = [];
    for (let k = i; k > 0; k = nodes[k].parent) steps.unshift(nodes[k].step!);
    return { ok: true, steps, nodes: nodes.length, seen: nodes.map((n) => n.b) };
  };
  if (goal && goal(start, '', startHang)) return done(0);
  for (let q = 0; q < nodes.length && nodes.length < max; q++) {
    const n = nodes[q];
    if (n.out) continue;
    const kids: number[] = [];
    if (n.hang) {
      const r = n.hang;
      const drop = { ...newBody(r.x, r.y + HANG) }; kids.push(push(drop, null, q, { k: 'drop' }, ''));
      const jump = { ...newBody(r.x, r.y + HANG), vy: -JUMP_V * 0.8 }; kids.push(push(jump, null, q, { k: 'jumpoff' }, ''));
      for (const dir of [-1, 1]) { const nx = pickRing(w.rings, n.b, dir, r); if (nx) kids.push(push(newBody(nx.x, nx.y + HANG), nx, q, { k: 'ring', id: nx.id, dir }, '')); }
    } else {
      for (let a = 0; a < ACTS.length; a++) {
        const r = simulate(w, n.b, ACTS[a]);
        if (r) kids.push(push(r.b, null, q, { k: 'act', a }, r.out));
      }
      const b = n.b;
      if (w.line && b.mode === 'norm') for (const dir of [-1, 1]) {
        const ring = pickRing(w.rings, { ...b, face: dir }, dir, null);
        if (ring && Math.hypot(ring.x - b.x, ring.y - (b.y - BH / 2)) <= LINE_RANGE) kids.push(push(newBody(ring.x, ring.y + HANG), ring, q, { k: 'ring', id: ring.id, dir }, ''));
      }
      if (b.ground && b.mode === 'norm') for (const v of w.vehs) {
        if (!(v.kind === 'trolley' ? w.trolley : w.gondola)) continue;
        for (const end of [0, 1] as const) {
          const p = w.vehEnd(v, end);
          if (Math.abs(p.x - b.x) < 52 && Math.abs(p.y - b.y) < 64) {
            const o = w.vehEnd(v, end ? 0 : 1);
            for (const dir of [-1, 1]) { const s = newBody(o.x, o.y); s.face = dir; kids.push(push(s, null, q, { k: 'veh', id: v.id, leave: 'step', dir }, '')); }
            const j = newBody(o.x, o.y); j.vy = -JUMP_V * (v.kind === 'trolley' ? 0.85 : 0.6);
            kids.push(push(j, null, q, { k: 'veh', id: v.id, leave: 'jump', dir: 0 }, ''));
          }
        }
      }
    }
    if (goal) for (const k of kids) if (k >= 0 && goal(nodes[k].b, nodes[k].out, nodes[k].hang)) return done(k);
  }
  return { ok: false, steps: [], nodes: nodes.length, seen: nodes.map((n) => n.b) };
}
