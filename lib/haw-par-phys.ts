// Haw Par Afterhours: movement. Direct controls: a hero runs at one speed the moment a key is down and stops the
// moment it is up, with no acceleration, drift or slide. Jumps are fixed arcs (let go of Space early for a short hop).
// The abilities are fixed arcs too: the tiger's pounce (Down + Space) is a long low leap, the Monkey King's staff
// (Up + Space) a tall vault, the crane a second jump in the air, and the White Snake's slither a crawl low enough for
// a one-tile crack (walk into one and you slither; hold Down to slither anywhere).
//
// `step` is pure: it moves one body one tick against a room's tiles and boxes. The game, the tests and the bots' route
// planner all call it, so a route the planner finds is a route a player can run. Positions are the middle of the feet.
import { T, COLS, ROWS } from './haw-par-types.js';

export const DT = 1 / 60;
export const HW = 28, HH = 60, LOW_H = 26;
export const PH = {
  run: 280, low: 150, climb: 240, g: 2300, jump: 860, jumpCut: 470, maxFall: 1150,
  pounceVx: 560, pounceVy: 560, vault: 1150, dj: 780, coyote: 0.16, buffer: 0.16,
};

export interface Box { x: number; y: number; w: number; h: number }
export interface Body {
  x: number; y: number; vx: number; vy: number; face: 1 | -1;
  ground: boolean; climb: boolean; low: boolean;
  coyote: number; buf: number; air: number;
  /** the arc in progress: '' a jump or a fall, or one of the abilities */
  mode: '' | 'pounce' | 'vault' | 'double';
  /** knockback after a hurt: input is ignored until it runs out */
  kb: number;
}
export interface Inp { l: boolean; r: boolean; u: boolean; d: boolean; jump: boolean; jumpP: boolean }
export interface Can { pounce: boolean; staff: boolean; slither: boolean; dj: boolean }
export interface Space {
  solid(c: number, r: number): boolean;
  oneway(c: number, r: number): boolean;
  ladder(c: number, r: number): boolean;
  boxes: Box[];
}
export interface StepOut { landed: boolean; fallV: number; jumped: '' | 'jump' | 'pounce' | 'vault' | 'double'; wall: number; climbedOff: boolean; ceil: boolean }

export const newBody = (x: number, y: number, face: 1 | -1 = 1): Body => ({ x, y, vx: 0, vy: 0, face, ground: false, climb: false, low: false, coyote: 0, buf: 0, air: 0, mode: '', kb: 0 });
export const cloneBody = (b: Body): Body => ({ ...b });
export const bodyH = (b: Body) => (b.low ? LOW_H : HH);

const E = 0.001;
/** every solid rectangle (tiles and boxes) touching the given area */
function solids(S: Space, x0: number, y0: number, x1: number, y1: number, oneway: boolean, out: Box[]) {
  out.length = 0;
  const c0 = Math.floor(x0 / T), c1 = Math.floor((x1 - E) / T), r0 = Math.floor(y0 / T), r1 = Math.floor((y1 - E) / T);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (S.solid(c, r)) out.push({ x: c * T, y: r * T, w: T, h: T });
    else if (oneway && S.oneway(c, r)) out.push({ x: c * T, y: r * T, w: T, h: 0 });
  }
  for (const b of S.boxes) if (b.x < x1 && b.x + b.w > x0 && b.y < y1 && b.y + b.h > y0) out.push(b);
  return out;
}
const tmp: Box[] = [];

/** does a box of this size at (x, feet y) overlap anything solid? */
export function blocked(S: Space, x: number, y: number, w: number, h: number) {
  const hw = w / 2;
  return solids(S, x - hw + E, y - h + E, x + hw - E, y - E, false, tmp).length > 0;
}

/** move a w-by-h box by its velocity: across first, then up or down. One-way tops stop it only while falling onto them. */
export function moveBox(b: { x: number; y: number; vx: number; vy: number }, w: number, h: number, S: Space, dt: number, oneway = true) {
  const hw = w / 2; let wall = 0, landed = false, ceil = false;
  if (b.vx) {
    const nx = b.x + b.vx * dt, top = b.y - h + E, bot = b.y - E;
    if (b.vx > 0) {
      let right = nx + hw; const r0 = b.x + hw;
      for (const s of solids(S, r0 - E, top, right, bot, false, tmp)) if (s.x >= r0 - 0.5 && s.x < right) { right = s.x; wall = 1; }
      b.x = right - hw;
    } else {
      let left = nx - hw; const l0 = b.x - hw;
      for (const s of solids(S, left, top, l0 + E, bot, false, tmp)) if (s.x + s.w <= l0 + 0.5 && s.x + s.w > left) { left = s.x + s.w; wall = -1; }
      b.x = left + hw;
    }
    if (wall) b.vx = 0;
  }
  if (b.vy) {
    const ny = b.y + b.vy * dt, l = b.x - hw + E, r = b.x + hw - E;
    if (b.vy > 0) {
      let bot = ny; const b0 = b.y;
      for (const s of solids(S, l, b0 - E, r, bot + E, oneway, tmp)) if (s.y >= b0 - 0.5 && s.y <= bot) { bot = s.y; landed = true; }
      b.y = bot;
    } else {
      let top = ny - h; const t0 = b.y - h;
      for (const s of solids(S, l, top, r, t0 + E, false, tmp)) if (s.y + s.h <= t0 + 0.5 && s.y + s.h > top) { top = s.y + s.h; ceil = true; }
      b.y = top + h;
    }
    if (landed || ceil) b.vy = 0;
  }
  return { wall, landed, ceil };
}

/** is there floor right under these feet? (used for standing still: gravity is applied every tick and snapped back) */
export function onFloor(S: Space, x: number, y: number, w: number) {
  const hw = w / 2;
  return solids(S, x - hw + E, y - 0.5, x + hw - E, y + 1.5, true, tmp).some((s) => Math.abs(s.y - y) < 1.6);
}

const colOf = (x: number) => Math.floor(x / T), rowOf = (y: number) => Math.floor(y / T);
/** how far from a ladder's middle Up or Down still takes it: the ladder's own tile and about half a tile either side */
export const GRAB = T * 1.05;
/** the column of the ladder Up ('u') or Down ('d', from the floor at its top) would take from here, or -1 */
export function ladderGrab(S: Space, b: Body, k: 'u' | 'd') {
  const c0 = colOf(b.x), midR = rowOf(b.y - HH / 2), feetR = rowOf(b.y - 1);
  const cols = [c0, c0 - 1, c0 + 1].sort((p, q) => Math.abs(b.x - (p + 0.5) * T) - Math.abs(b.x - (q + 0.5) * T));
  for (const c of cols) {
    if (Math.abs(b.x - (c + 0.5) * T) > GRAB) continue;
    if (k === 'u' ? S.ladder(c, feetR) || S.ladder(c, midR) : b.ground && S.ladder(c, rowOf(b.y + 1)) && !S.ladder(c, feetR)) {
      // never through a wall: the ladder's column has to be open at her height
      if (c !== c0 && blocked(S, (c + 0.5) * T, b.y + (k === 'd' ? 2 : 0), HW, HH)) continue;
      return c;
    }
  }
  return -1;
}

/** one tick of a hero's movement */
export function step(b: Body, inp: Inp, S: Space, can: Can, dt = DT): StepOut {
  const out: StepOut = { landed: false, fallV: 0, jumped: '', wall: 0, climbedOff: false, ceil: false };
  const dir = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  b.buf = inp.jumpP ? PH.buffer : Math.max(0, b.buf - dt);
  b.coyote = b.ground ? PH.coyote : Math.max(0, b.coyote - dt);

  /* ladders: Up or Down within about half a tile of one takes it */
  if (!b.climb && b.kb <= 0 && !inp.jumpP) {
    const lc = inp.u ? ladderGrab(S, b, 'u') : inp.d ? ladderGrab(S, b, 'd') : -1;
    if (lc >= 0) { b.climb = true; if (inp.d && !inp.u) b.y += 2; b.x = lc * T + T / 2; b.vx = 0; b.vy = 0; b.low = false; b.mode = ''; b.air = 0; }
  }
  if (b.climb) {
    const c = colOf(b.x);
    if (inp.jumpP) {
      b.climb = false; b.vy = -PH.jump * 0.72; b.mode = ''; out.jumped = 'jump'; b.buf = 0;
      if (dir) b.face = dir as 1 | -1;
    } else {
      // Left or Right on the rungs steps off onto any floor beside the ladder: a floor line within half a tile she steps
      // straight onto, one up to two tiles below she lets go and drops to
      if (dir && !inp.u && !inp.d) {
        const top = Math.round(b.y / T) * T, nx = b.x + dir * 6;
        if (onFloor(S, b.x + dir * HW, top, HW) && !blocked(S, nx, top, HW, HH)) { b.x = nx; b.y = top; b.climb = false; b.ground = true; b.vy = 0; b.face = dir as 1 | -1; out.climbedOff = true; return out; }
        for (let fy = top + T; fy <= b.y + 2 * T; fy += T) {
          if (blocked(S, b.x + dir * HW, fy - 1, HW, 1)) break;
          if (onFloor(S, b.x + dir * HW, fy, HW) && !blocked(S, nx, b.y, HW, HH)) { b.x = nx; b.climb = false; b.ground = false; b.vy = 0; b.face = dir as 1 | -1; return out; }
        }
      }
      b.vx = 0; b.vy = ((inp.d ? 1 : 0) - (inp.u ? 1 : 0)) * PH.climb;
      const r = moveBox(b, HW, HH, S, dt, false);
      const fr = rowOf(b.y - 0.01);
      if (b.vy < 0 && !S.ladder(c, fr) && S.ladder(c, fr + 1)) { b.y = (fr + 1) * T; b.climb = false; b.ground = true; b.vy = 0; out.climbedOff = true; return out; }
      if (inp.d && (r.landed || onFloor(S, b.x, b.y, HW)) && !S.ladder(c, rowOf(b.y + 1))) { b.climb = false; b.ground = true; return out; }
      if (!S.ladder(c, rowOf(b.y - 1)) && !S.ladder(c, rowOf(b.y - HH / 2))) { b.climb = false; }
      b.ground = false; return out;
    }
  }

  /* slither: walking into a crack that only a low body fits, or holding Down */
  if (can.slither && b.ground && b.kb <= 0) {
    if (!b.low && dir && blocked(S, b.x + dir * 6, b.y, HW, HH) && !blocked(S, b.x + dir * 6, b.y, HW, LOW_H)) b.low = true;
    if (!b.low && inp.d && !(inp.jumpP && can.pounce)) b.low = true;
  }
  if (b.low && !inp.d && !blocked(S, b.x, b.y, HW, HH) && !(dir && blocked(S, b.x + dir * 6, b.y, HW, HH) && !blocked(S, b.x + dir * 6, b.y, HW, LOW_H))) b.low = false;
  if (b.low && !can.slither && !blocked(S, b.x, b.y, HW, HH)) b.low = false;

  /* jumps */
  if (b.kb <= 0 && b.buf > 0 && (b.ground || b.coyote > 0)) {
    const room = !blocked(S, b.x, b.y - 4, HW, HH);
    if (room || !b.low) {
      if (inp.d && can.pounce) { b.low = false; b.vy = -PH.pounceVy; b.mode = 'pounce'; b.vx = b.face * PH.pounceVx; out.jumped = 'pounce'; }
      else if (inp.u && can.staff) { b.low = false; b.vy = -PH.vault; b.mode = 'vault'; out.jumped = 'vault'; }
      else if (!b.low || room) { b.low = false; b.vy = -PH.jump; b.mode = ''; out.jumped = 'jump'; }
      if (out.jumped) { b.buf = 0; b.coyote = 0; b.ground = false; }
    }
  } else if (b.kb <= 0 && inp.jumpP && !b.ground && b.coyote <= 0 && can.dj && b.air < 1) {
    b.vy = -PH.dj; b.air = 1; b.mode = 'double'; out.jumped = 'double'; b.buf = 0; b.low = false;
  }
  if (!inp.jump && (b.mode === '' || b.mode === 'double') && b.vy < -PH.jumpCut && !out.jumped) b.vy = -PH.jumpCut;

  /* across: one speed, no momentum (knockback and the pounce are fixed arcs) */
  if (b.kb > 0) b.kb -= dt;
  else if (b.mode === 'pounce' && !b.ground) {
    if (dir === -b.face) { b.mode = ''; b.vx = dir * PH.run; b.face = dir as 1 | -1; } else b.vx = b.face * PH.pounceVx;
  } else {
    b.vx = dir * (b.low ? PH.low : PH.run);
    if (dir) b.face = dir as 1 | -1;
  }

  /* down: gravity every tick, so standing still is a landing every tick */
  const vy0 = b.vy;
  b.vy = Math.min(PH.maxFall, b.vy + PH.g * dt);
  const r = moveBox(b, HW, bodyH(b), S, dt, true);
  out.wall = r.wall; out.ceil = r.ceil;
  if (r.wall && b.mode === 'pounce') b.mode = '';
  const was = b.ground;
  b.ground = r.landed;
  if (r.landed) { out.landed = !was; out.fallV = Math.max(vy0, 0); b.mode = ''; b.air = 0; }
  return out;
}

/** boxes a hero cannot walk into from the side but is not stood on either (a dizzy statue): coming from beside one, she
 * stops at its edge; already inside one (it slid onto her) she walks out freely */
export function sideStop(b: Body, x0: number, stops: Box[]) {
  for (const s of stops) {
    if (!(b.y > s.y + 6 && b.y - bodyH(b) < s.y + s.h - 2)) continue;
    if (x0 + HW / 2 <= s.x + 0.5 && b.x + HW / 2 > s.x) b.x = s.x - HW / 2;
    else if (x0 - HW / 2 >= s.x + s.w - 0.5 && b.x - HW / 2 < s.x + s.w) b.x = s.x + s.w + HW / 2;
  }
}

/** push a body that ended up inside something (a statue frozen on top of it) up onto it, if there is room */
export function unstick(b: Body, S: Space) {
  if (!blocked(S, b.x, b.y, HW, bodyH(b))) return true;
  for (let up = 4; up <= 120; up += 4) if (!blocked(S, b.x, b.y - up, HW, bodyH(b))) { b.y -= up; b.vy = 0; return true; }
  return false;
}

export const inBounds = (c: number, r: number) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
