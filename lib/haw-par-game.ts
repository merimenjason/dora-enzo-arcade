// Haw Par Afterhours: the rules. Haw Par Villa after closing: the painted statues wake, and Dora and Enzo go down
// through the Ten Courts of Hell to bring back their Ah Ma before she drinks Meng Po's tea of forgetting.
//
// One hero is yours and the other follows along your path; Tab swaps. Dora knocks a waking statue's cracked paint
// loose (it stands stunned for a few seconds); Enzo dabs fresh paint on a stunned statue and it freezes where it
// stands, kneeling with a flat tablet held up: a new step. A frozen statue on a painted floor mark opens what the mark
// is wired to. Dora's knock wakes a frozen statue again, so a statue frozen in the wrong place can always be redone,
// and statues are back where they started each time you come into a room.
//
// Deterministic (a seeded generator; 60 ticks a second) and no DOM: the scene is lib/haw-par-scene.ts, the page
// app/haw-par/page.tsx, the rooms lib/haw-par-world.ts, movement lib/haw-par-phys.ts.
import { T, COLS, ROWS, W, H, ABILITIES, type Ability, type Area, type BossCfg, type Ent, type Hid, type Line, type Room, type StatueKind } from './haw-par-types.js';
import { DT, HW, HH, LOW_H, PH, blocked, bodyH, moveBox, newBody, onFloor, step, unstick, type Body, type Box, type Can, type Inp, type Space } from './haw-par-phys.js';
import { ROOMS, START_ROOM, KEEPSAKES, FINALE } from './haw-par-world.js';

export { T, COLS, ROWS, W, H, DT };
export const SAVE_KEY = 'haw-par-v1';
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/* ---------- the save ---------- */
export interface Save {
  v: 1; started: boolean; done: boolean;
  shrine: { room: string; id: string };
  abil: Ability[]; flags: Record<string, boolean>; keep: number[]; visited: string[]; seen: string[];
  time: number; kos: number; assist: boolean; sound: boolean;
}
export const freshSave = (): Save => ({ v: 1, started: false, done: false, shrine: { room: START_ROOM, id: 's0' }, abil: [], flags: {}, keep: [], visited: [], seen: [], time: 0, kos: 0, assist: true, sound: true });
export function parseSave(raw: string | null | undefined): Save {
  const f = freshSave();
  if (!raw) return f;
  try {
    const o = JSON.parse(raw);
    if (!o || o.v !== 1) return f;
    const s: Save = { ...f, ...o };
    if (!ROOMS[s.shrine?.room]) s.shrine = f.shrine;
    s.abil = Array.isArray(o.abil) ? o.abil.filter((a: string) => (ABILITIES as string[]).includes(a)) : [];
    s.keep = Array.isArray(o.keep) ? o.keep.filter((n: number) => Number.isInteger(n) && n >= 0 && n < KEEPSAKES.length) : [];
    s.visited = Array.isArray(o.visited) ? o.visited.filter((r: string) => ROOMS[r]) : [];
    s.seen = Array.isArray(o.seen) ? o.seen : [];
    s.flags = o.flags && typeof o.flags === 'object' ? o.flags : {};
    return s;
  } catch { return f; }
}

/* ---------- the things in a room ---------- */
export type StState = 'sleep' | 'walk' | 'charge' | 'rest' | 'stun' | 'frozen';
export interface Statue { id: string; kind: StatueKind; x: number; y: number; vx: number; vy: number; face: 1 | -1; st: StState; t: number; l: number; r: number; hop: number; ground: boolean; boss: boolean; shake: number; hitT: number; kx: number; calm: number; sp: number; tm: number }
export const ST_SIZE: Record<StatueKind, { w: number; h: number; fw: number; fh: number; speed: number }> = {
  guard: { w: 44, h: 104, fw: 64, fh: 72, speed: 46 },
  ox: { w: 50, h: 108, fw: 64, fh: 72, speed: 50 },
  horse: { w: 46, h: 112, fw: 64, fh: 72, speed: 54 },
  mguard: { w: 42, h: 100, fw: 64, fh: 72, speed: 48 },
  mtiger: { w: 96, h: 64, fw: 96, fh: 52, speed: 62 },
};
export const frozenBox = (s: Statue): Box => { const z = ST_SIZE[s.kind]; return { x: s.x - z.fw / 2, y: s.y - z.fh, w: z.fw, h: z.fh }; };
export interface Shot { k: 'seal' | 'drop' | 'roll' | 'sweep'; x: number; y: number; vx: number; vy: number; w: number; h: number; t: number; mx: number; my: number; warn: number; live: boolean }
export interface Boss { cfg: BossCfg; hp: number; perch: number; t: number; ai: number; anim: 'idle' | 'atk' | 'hit' | 'relent'; animT: number; on: boolean; done: boolean }
export type Anim = 'idle' | 'run' | 'start' | 'skid' | 'turn' | 'rise' | 'apex' | 'fall' | 'land' | 'climb' | 'climboff' | 'knock' | 'paint' | 'lantern' | 'read' | 'pounce' | 'coil' | 'vault' | 'slither' | 'double' | 'hurt' | 'ko' | 'revive' | 'crouch' | 'cheer';
/** g false: a point in the air (a jump or a fall), which the partner passes through but never stops on */
export interface Trail { x: number; y: number; a: Anim; f: 1 | -1; g?: boolean }
export interface Hero { id: Hid; b: Body; anim: Anim; animT: number; act: '' | 'knock' | 'paint' | 'read'; actT: number; hit: boolean; inv: number; runT: number; still: number; moving: boolean; prevFace?: 1 | -1; af?: 1 | -1; tgt?: string }
export interface Cap { text: string; t: number; who: Hid | 'gate' }
export interface Dialog { lines: Line[]; i: number; kind: 'talk' | 'ability' | 'boss' | 'ending' | 'keep'; ability?: Ability; then?: 'outro' | 'ending' | 'finale' }
export type Ev = { t: 'sfx'; n: Sfx } | { t: 'save' } | { t: 'room'; id: string } | { t: 'ending' };
export type Sfx = 'jump' | 'land' | 'knock' | 'whiff' | 'paint' | 'freeze' | 'hurt' | 'pit' | 'shrine' | 'gate' | 'ability' | 'keep' | 'door' | 'swap' | 'pounce' | 'vault' | 'double' | 'judge' | 'seal' | 'step' | 'ko' | 'wake';

export interface Game {
  P: Save; mode: 'title' | 'play' | 'dialog' | 'ko' | 'ending';
  paused: boolean; t: number;
  room: Room; st: Statue[]; open: Record<string, boolean>; boss: Boss | null; shots: Shot[]; lit: Float32Array;
  heroes: Record<Hid, Hero>; lead: Hid; trail: Trail[];
  hearts: number; cap: Cap | null; toast: { text: string; t: number } | null; dialog: Dialog | null;
  entry: { x: number; y: number }; safe: { x: number; y: number }; lanternUp: boolean; koT: number;
  fade: number; swapT: number; touching: Record<string, boolean>;
  /** seconds the statues hold still: just after a room is entered and a dialog closes */
  calm: number;
  /** the flare of a shrine just lit */
  flare: { x: number; y: number; t: number } | null;
}

const ROOM_IDS = Object.keys(ROOMS);
export const KEYS = { l: ['ArrowLeft', 'KeyA'], r: ['ArrowRight', 'KeyD'], u: ['ArrowUp', 'KeyW'], d: ['ArrowDown', 'KeyS'], jump: ['Space', 'KeyK'], act: ['KeyX', 'KeyJ'], swap: ['Tab', 'KeyQ'] };
export const GAMEKEYS = Object.values(KEYS).flat();

export function createHawPar(opts: { seed?: number; save?: Save } = {}) {
  const R = rng(opts.seed ?? 1);
  void R;
  const P = opts.save ?? freshSave();
  const events: Ev[] = [];
  const held = { l: false, r: false, u: false, d: false, jump: false, act: false };
  const pressed = { jump: false, act: false, swap: false, up: false };
  const sfx = (n: Sfx) => events.push({ t: 'sfx', n });

  const G: Game = {
    P, mode: 'title', paused: false, t: 0,
    room: ROOMS[START_ROOM], st: [], open: {}, boss: null, shots: [], lit: new Float32Array(COLS * ROWS),
    heroes: { dora: mkHero('dora'), enzo: mkHero('enzo') }, lead: 'dora', trail: [],
    hearts: 5, cap: null, toast: null, dialog: null, entry: { x: 0, y: 0 }, safe: { x: 0, y: 0 }, lanternUp: false, koT: 0, fade: 0, swapT: 0, touching: {}, calm: 0, flare: null,
  };
  function mkHero(id: Hid): Hero { return { id, b: newBody(0, 0), anim: 'idle', animT: 0, act: '', actT: 0, hit: false, inv: 0, runT: 0, still: 0, moving: false }; }

  const has = (a: Ability) => P.abil.includes(a);
  const flag = (f: string) => !!P.flags[f];
  const maxHearts = () => (P.assist ? 8 : 5);
  const lead = () => G.heroes[G.lead];
  const other = (): Hero => G.heroes[G.lead === 'dora' ? 'enzo' : 'dora'];
  const ents = <K extends Ent['t']>(t: K) => G.room.ents.filter((e) => e.t === t) as Extract<Ent, { t: K }>[];
  const save = () => events.push({ t: 'save' });
  const caption = (text: string, who: Cap['who'] = G.lead, t = 2.6) => { G.cap = { text, t, who }; };
  const toast = (text: string, t = 3) => { G.toast = { text, t }; };

  /* ---------- the room as space to move in ---------- */
  const ch = (c: number, r: number) => (c < 0 || c >= COLS || r < 0 || r >= ROWS ? '.' : G.room.grid[r][c]);
  const isExit = (k: string) => k >= '1' && k <= '9';
  function ladderAt(c: number, r: number) {
    const k = ch(c, r);
    if (k === 'H') return true;
    if (isExit(k)) return ch(c, r === 0 ? 1 : r === ROWS - 1 ? ROWS - 2 : r) === 'H';
    return false;
  }
  function gateBoxes(): Box[] {
    const out: Box[] = [];
    for (const g of ents('gate')) if (!G.open[g.id]) out.push({ x: g.x * T + 6, y: g.y * T, w: T - 12, h: g.h * T });
    return out;
  }
  function space(skip?: Statue): Space {
    const boxes = gateBoxes();
    for (const s of G.st) if (s.st === 'frozen' && s !== skip) boxes.push(frozenBox(s));
    return {
      solid: (c, r) => ch(c, r) === '#',
      oneway: (c, r) => { const k = ch(c, r); return k === '=' || (k === 'H' && !ladderAt(c, r - 1)) || (k === 'L' && G.lit[r * COLS + c] > 0); },
      ladder: ladderAt,
      boxes,
    };
  }
  const can = (): Can => ({ pounce: has('pounce'), staff: has('staff'), slither: has('slither'), dj: has('crane') && (!!G.room.mural || flag('craneFree')) });

  /* ---------- rooms ---------- */
  function gateOpen(g: Extract<Ent, { t: 'gate' }>) {
    const n = g.need;
    if ('mark' in n) return flag('mark:' + n.mark);
    if ('flag' in n) return flag(n.flag);
    return has(n.abil);
  }
  function loadRoom(id: string) {
    const room = ROOMS[id]; G.room = room;
    G.st = ents('statue').map((e) => {
      const z = ST_SIZE[e.kind];
      return { id: e.id, kind: e.kind, x: (e.x + 0.5) * T, y: (e.y + 1) * T, vx: 0, vy: 0, face: e.face ?? -1, st: e.frozen ? 'frozen' : e.sleep ? 'sleep' : 'walk', t: 0, l: e.l * T + z.w / 2, r: (e.r + 1) * T - z.w / 2, hop: 1.2, ground: true, boss: false, shake: 0, hitT: 0, kx: 0, calm: 0, sp: e.sp ?? 1, tm: 1 } as Statue;
    });
    G.open = {}; for (const g of ents('gate')) G.open[g.id] = gateOpen(g);
    G.shots = []; G.lit.fill(0); G.touching = {};
    G.boss = room.boss ? { cfg: room.boss, hp: room.boss.hp, perch: 0, t: 2, ai: 0, anim: flag(room.boss.flag) ? 'relent' : 'idle', animT: 0, on: false, done: flag(room.boss.flag) } : null;
    if (!P.visited.includes(id)) P.visited.push(id);
    events.push({ t: 'room', id });
  }
  function placeHeroes(x: number, y: number, face: 1 | -1, climb = false) {
    for (const h of Object.values(G.heroes)) { h.b = newBody(x, y, face); h.act = ''; h.anim = climb ? 'climb' : 'idle'; h.b.climb = climb && h.id === G.lead; }
    const f = other(); f.b.x = clamp(x - face * 52, 30, W - 30);
    G.trail = [{ x: f.b.x, y, a: 'idle', f: face }, { x, y, a: 'idle', f: face }];
    G.entry = { x, y }; G.safe = { x, y };
  }
  function cellsOf(room: Room, k: string) { const out: [number, number][] = []; room.grid.forEach((row, r) => [...row].forEach((v, c) => { if (v === k) out.push([c, r]); })); return out; }
  function enterVia(roomId: string, exitKey: string) {
    loadRoom(roomId);
    const cells = cellsOf(G.room, exitKey);
    if (!cells.length) throw new Error(`room ${roomId} has no exit ${exitKey}`);
    const [c0, r0] = cells[0], last = cells[cells.length - 1];
    if (c0 === 0 || c0 === COLS - 1) {
      const left = c0 === 0, rb = Math.max(...cells.map((c) => c[1]));
      placeHeroes(left ? T * 0.75 : W - T * 0.75, (rb + 1) * T, left ? 1 : -1);
    } else if (r0 === 0) {
      const cx = (cells[0][0] + last[0] + 1) / 2 * T, lad = ladderAt(cells[0][0], 1);
      placeHeroes(cx, lad ? T * 0.5 + HH : HH + 6, lead().b.face, lad);
      if (lad) {
        // a few rungs down, clear of the hearts and the goal at the top of the screen, the partner on the rungs above
        let r = 1; while (r < 6 && ladderAt(cells[0][0], r + 1)) r++;
        const lb = lead().b, fb = other().b; lb.y = T * (r + 0.9); fb.x = lb.x; fb.y = lb.y - HH - 12;
        other().anim = 'climb';
        G.trail = [{ x: fb.x, y: fb.y, a: 'climb', f: lb.face }, { x: lb.x, y: lb.y, a: 'climb', f: lb.face }];
        G.entry = G.safe = { x: lb.x, y: lb.y };
      }
    } else {
      const cx = (cells[0][0] + last[0] + 1) / 2 * T;
      placeHeroes(cx, H - 6, lead().b.face, true);
    }
    // coming in through a crack: still slithering
    const lb = lead().b;
    if (!lb.climb && blocked(space(), lb.x, lb.y, HW, HH) && !blocked(space(), lb.x, lb.y, HW, LOW_H)) { lb.low = true; lead().anim = 'slither'; for (const t of G.trail) t.a = 'slither'; }
    afterEnter();
  }
  function afterEnter() {
    const room = G.room;
    if (room.intro && !P.seen.includes(room.id)) { P.seen.push(room.id); talk(room.intro, 'talk'); }
    else if (G.boss && !G.boss.done && !G.boss.on) startBoss();
    G.fade = 0.25; G.calm = Math.max(G.calm, 1.2); G.flare = null;
  }
  function startBoss() {
    const B = G.boss!; if (B.on || B.done) return;
    if (!P.seen.includes('boss:' + B.cfg.id)) { P.seen.push('boss:' + B.cfg.id); B.on = true; talk(B.cfg.intro, 'boss'); } else B.on = true;
  }
  function talk(lines: Line[], kind: Dialog['kind'], extra: Partial<Dialog> = {}) { G.dialog = { lines, i: 0, kind, ...extra }; G.mode = 'dialog'; releaseAll(); }

  /* ---------- starting and continuing ---------- */
  function newGame() {
    const keepSettings = { assist: P.assist, sound: P.sound };
    Object.assign(P, freshSave(), keepSettings, { started: true });
    G.lead = 'dora'; G.hearts = maxHearts(); G.mode = 'play'; G.t = 0;
    spawnAtShrine(false);
    talk(INTRO, 'talk');
    save();
  }
  function continueGame() {
    if (!P.started) return newGame();
    G.lead = 'dora'; G.hearts = maxHearts(); G.mode = 'play';
    spawnAtShrine(true);
  }
  function spawnAtShrine(revive: boolean) {
    const { room, id } = P.shrine;
    loadRoom(room);
    const s = ents('shrine').find((e) => e.id === id) ?? ents('shrine')[0];
    placeHeroes((s.x + 0.5) * T + 30, (s.y + 1) * T, 1);
    if (revive) { lead().anim = 'revive'; lead().animT = 0; lead().act = ''; lead().inv = 2; }
    G.touching['shrine:' + s.id] = true;
    afterEnter();
  }

  /* ---------- input ---------- */
  function key(code: string, down: boolean) {
    for (const [k, codes] of Object.entries(KEYS)) if (codes.includes(code)) {
      if (k === 'swap') { if (down) pressed.swap = true; continue; }
      const kk = k as keyof typeof held;
      if (down && !held[kk]) { if (kk === 'jump') pressed.jump = true; if (kk === 'act') pressed.act = true; if (kk === 'u') pressed.up = true; }
      held[kk] = down;
    }
  }
  function releaseAll() { for (const k of Object.keys(held) as (keyof typeof held)[]) held[k] = false; pressed.jump = pressed.act = pressed.up = false; }

  /** the dialog: next line, or close */
  function advance() {
    const D = G.dialog; if (!D) return;
    if (D.i < D.lines.length - 1) { D.i++; return; }
    G.dialog = null; G.mode = 'play'; G.calm = Math.max(G.calm, 1);
    releaseAll(); pressed.jump = pressed.act = pressed.up = false;
    if (D.then === 'ending') { G.mode = 'ending'; P.done = true; save(); events.push({ t: 'ending' }); return; }
    if (D.then === 'finale') { finale(); return; }
    if (G.boss && !G.boss.done && !G.boss.on) startBoss();
  }

  /* ---------- the heroes ---------- */
  function hurt(from: number) {
    const h = lead();
    if (h.inv > 0 || G.mode !== 'play') return;
    G.hearts--; h.inv = 2; h.anim = 'hurt'; h.animT = 0; if (h.hit || h.act !== 'knock') h.act = '';
    const d: 1 | -1 = from > h.b.x ? -1 : 1;
    h.b.climb = false; h.b.low = false; h.b.mode = ''; h.b.kb = 0.22; h.b.vx = d * 200; h.b.vy = -380; h.b.ground = false;
    sfx('hurt');
    if (G.hearts <= 0) knockOut();
  }
  function knockOut() { G.hearts = 0; G.mode = 'ko'; G.koT = 0; releaseAll(); lead().anim = 'ko'; lead().animT = 0; P.kos++; sfx('ko'); }
  function pit() {
    const h = lead();
    // one blow costs one heart: a fall straight after a hit (knocked into the gap) is not charged again
    if (h.inv <= 0) G.hearts--;
    sfx('pit');
    if (G.hearts <= 0) { h.b.x = G.safe.x; h.b.y = G.safe.y; h.b.vx = h.b.vy = 0; knockOut(); return; }
    const p = P.assist ? G.safe : G.entry;
    h.b = newBody(p.x, p.y, h.b.face); h.inv = 1.5; h.anim = 'hurt'; h.animT = 0;
    h.b.kb = 0.4; // a moment to stand before the keys move her again, so a held arrow does not walk her straight back in
    G.calm = Math.max(G.calm, 0.8);
    G.trail = [{ x: p.x, y: p.y, a: 'idle', f: h.b.face }];
    caption(P.assist ? 'Ouch! Back to the last ledge.' : 'Ouch! Back to the doorway.', G.lead, 1.8);
  }
  function revive() {
    if (G.mode !== 'ko') return;
    G.hearts = maxHearts(); G.mode = 'play';
    spawnAtShrine(true);
  }
  function swap() {
    if (G.swapT > 0 || G.mode !== 'play') return;
    const a = lead(), b = other();
    if (a.b.climb && !b.b.climb) { /* swapping off a ladder: the partner takes the ladder spot */ }
    G.lead = b.id; G.swapT = 0.25;
    const nb = newBody(b.b.x, b.b.y, b.b.face); nb.climb = ladderAt(Math.floor(nb.x / T), Math.floor((nb.y - 1) / T)) && !onFloor(space(), nb.x, nb.y, HW);
    if (nb.climb) nb.x = Math.floor(nb.x / T) * T + T / 2;
    b.b = nb;
    // the partner only ever rests where the lead has stood, but caught mid-air it could be beside a ledge the lead never reached:
    // then the two trade places on the ground instead, so a swap is never a free climb
    const S = space();
    if (!nb.climb && !onFloor(S, nb.x, nb.y, HW)) { nb.x = a.b.x; nb.y = a.b.y; nb.climb = a.b.climb; nb.vy = 0; }
    if (!unstick(b.b, S)) { b.b.x = a.b.x; b.b.y = a.b.y; }
    // mercy carries over: swapping does not reset the blink after a hit
    b.inv = Math.max(b.inv, a.inv, 0.6);
    b.act = ''; b.anim = nb.climb ? 'climb' : 'idle';
    const held = (x: Body) => x.climb || onFloor(S, x.x, x.y, HW);
    G.trail = [{ x: a.b.x, y: a.b.y, a: a.anim, f: a.b.face, g: held(a.b) }, { x: b.b.x, y: b.b.y, a: b.anim, f: b.b.face, g: held(b.b) }];
    sfx('swap');
    caption(b.id === 'dora' ? 'Dora: X knocks paint loose' : 'Enzo: X paints a stunned statue still', b.id, 1.6);
  }

  /** which statue is just in front of a hero, within reach */
  function inFront(h: Hero, reach: number, ok: (s: Statue) => boolean) {
    const b = h.b, x0 = b.face > 0 ? b.x - 6 : b.x - reach, x1 = b.face > 0 ? b.x + reach : b.x + 6;
    let best: Statue | null = null, bd = 1e9;
    for (const s of G.st) {
      if (!ok(s)) continue;
      const z = ST_SIZE[s.kind], hw = (s.st === 'frozen' ? z.fw : z.w) / 2, top = s.y - (s.st === 'frozen' ? z.fh : z.h);
      if (s.x + hw < x0 || s.x - hw > x1 || top > b.y || s.y < b.y - HH - 10) continue;
      const d = Math.abs(s.x - b.x); if (d < bd) { bd = d; best = s; }
    }
    return best;
  }
  function doAct() {
    const h = lead();
    if (h.act || h.b.climb || h.b.low || G.mode !== 'play') return;
    h.act = h.id === 'dora' ? 'knock' : 'paint'; h.actT = 0; h.hit = false; h.af = undefined;
    // she turns to the statue in reach that the action is for, so it never goes the wrong way
    const best = target(h, h.act === 'knock' ? KNOCK_REACH : PAINT_REACH, h.act);
    h.tgt = best?.id;
    if (best && Math.abs(best.x - h.b.x) > 2) { h.b.face = best.x > h.b.x ? 1 : -1; h.af = h.b.face; }
  }
  /** the statue an action is for: for a knock a lively one first, then a dizzy one, then a painted step; for paint a
   * dizzy one first. Nearest wins within the same kind of target */
  function target(h: Hero, reach: number, act: 'knock' | 'paint', only?: string) {
    const rank = (s: Statue) => act === 'knock' ? (s.st === 'frozen' ? 2 : s.st === 'stun' ? 1 : 0) : (s.st === 'stun' ? 0 : s.st === 'frozen' ? 2 : 1);
    let best: Statue | null = null, bk = 1e9;
    for (const s of G.st) {
      if (only && s.id !== only) continue;
      const z = ST_SIZE[s.kind], hw = (s.st === 'frozen' ? z.fw : z.w) / 2, top = s.y - (s.st === 'frozen' ? z.fh : z.h);
      const d = Math.abs(s.x - h.b.x) - hw;
      if (d > reach || top > h.b.y || s.y < h.b.y - HH - 10) continue;
      const k = rank(s) * 1e4 + d;
      if (k < bk) { bk = k; best = s; }
    }
    return best;
  }
  function actHit(h: Hero) {
    if (h.act === 'knock') {
      // the judge first: Dora standing on his bench
      const B = G.boss;
      if (B && B.on && !B.done && B.anim !== 'hit') {
        const [x, y, w, hh] = B.cfg.perches[B.perch].strike;
        if (h.b.x > x * T && h.b.x < (x + w) * T && h.b.y > y * T && h.b.y <= (y + hh) * T + 1) { judgeHit(); return; }
      }
      const ab = ents('abil').find((e) => !has(e.a) && Math.abs((e.x + 0.5) * T - h.b.x) < 90 && Math.abs((e.y + 1) * T - h.b.y) < 60);
      if (ab) { learn(ab.a); return; }
      const s = (h.tgt && target(h, KNOCK_REACH + 30, 'knock', h.tgt)) || inFront(h, KNOCK_REACH, () => true);
      if (!s) { sfx('whiff'); return; }
      const was = s.st;
      // a knock always (re)stuns for the full time: a dizzy statue knocked again never wakes from it
      s.st = 'stun'; s.t = s.tm = P.assist ? 7 : 5; s.vx = 0; s.shake = 0.25; s.hitT = 0.3;
      // a statue already dizzy slides about two tiles along the floor when knocked again (so it can be knocked onto a mark)
      if (was === 'stun' && s.ground && !s.boss) s.kx = h.b.face * 330;
      sfx('knock');
      if (was === 'frozen') { caption('Its paint cracks and it wakes up again.', 'dora', 2); unfreezeMark(s); }
      else if (!flag('tip:knocked')) { P.flags['tip:knocked'] = true; caption(has('lantern') || flag('boss1') || G.room.area !== 'park' ? 'Stunned! Tab to Enzo, then X to paint it still.' : 'Stunned! It will wake again soon, so slip past.', 'dora', 3); }
    } else if (h.act === 'paint') {
      const s = (h.tgt && target(h, PAINT_REACH + 30, 'paint', h.tgt)) || inFront(h, PAINT_REACH, () => true);
      if (!s) { sfx('whiff'); return; }
      if (s.st === 'stun' && s.ground) {
        s.st = 'frozen'; s.vx = 0; sfx('freeze');
        // painted with any part of it on a mark, it settles on the mark's middle, where the room was built for it to stand
        const hw = ST_SIZE[s.kind].w / 2;
        const m = ents('mark').find((m) => s.x + hw >= m.x * T && s.x - hw <= (m.x + m.w) * T && Math.abs(s.y - (m.y + 1) * T) < 4);
        if (m) s.x = (m.x + m.w / 2) * T;
        const fb = frozenBox(s);
        for (const hh of Object.values(G.heroes)) if (hh.b.x + HW / 2 > fb.x && hh.b.x - HW / 2 < fb.x + fb.w && hh.b.y > fb.y && hh.b.y - bodyH(hh.b) < fb.y + fb.h && hh.id === G.lead) unstick(hh.b, space());
        checkMarks();
        if (!flag('tip:froze')) { P.flags['tip:froze'] = true; caption('Painted still. Now it is a step you can stand on.', 'enzo', 3); }
        if (!m && ents('mark').some((mm) => !flag('mark:' + mm.id))) caption('Painted, but not on the gold mark. Knock it free, slide it ONTO the mark first, then paint.', 'enzo', 3.6);
      } else if (s.st === 'frozen') caption('Already painted still. Dora can knock it awake again.', 'enzo', 2.2);
      else caption('Too lively to paint! Dora must knock its paint loose first. (Tab)', 'enzo', 2.6);
    }
  }
  function learn(a: Ability) {
    if (has(a)) return;
    P.abil.push(a); sfx('ability'); save();
    // a gate in this room that waited for this ability opens now, not on the next visit
    for (const g of ents('gate')) if (!G.open[g.id] && gateOpen(g)) { G.open[g.id] = true; sfx('gate'); }
    talk(ABILITY_TEXT[a], 'ability', { ability: a });
  }
  function checkMarks() {
    for (const m of ents('mark')) {
      if (flag('mark:' + m.id)) continue;
      const x0 = m.x * T, x1 = (m.x + m.w) * T, fy = (m.y + 1) * T;
      if (G.st.some((s) => s.st === 'frozen' && s.x >= x0 && s.x <= x1 && Math.abs(s.y - fy) < 4)) {
        P.flags['mark:' + m.id] = true;
        for (const g of ents('gate')) if (!G.open[g.id] && gateOpen(g)) { G.open[g.id] = true; sfx('gate'); caption('Click! Something opened.', G.lead, 2.4); }
        save();
      }
    }
  }
  function unfreezeMark(s: Statue) { void s; /* a mark, once satisfied, stays done: the gate it opened stays open */ }

  const KNOCK_REACH = 104, PAINT_REACH = 104;

  /* ---------- the judges ---------- */
  function judgeHit() {
    const B = G.boss!; B.hp--; B.anim = 'hit'; B.animT = 0; G.shots = []; sfx('judge');
    if (B.hp <= 0) {
      B.done = true; B.on = false; B.anim = 'relent'; P.flags[B.cfg.flag] = true;
      if (B.cfg.id === 'b4') P.flags.craneFree = true; // the crane flies out of the mural after them
      for (const s of G.st) if (s.boss && s.st !== 'frozen') { s.st = 'stun'; s.t = 999; }
      for (const g of ents('gate')) if (!G.open[g.id] && gateOpen(g)) G.open[g.id] = true;
      save();
      talk(B.cfg.outro, 'boss', { then: B.cfg.id === 'b5' ? 'finale' : undefined });
      return;
    }
    caption(B.hp === 1 ? 'One more knock!' : 'Again! Knock him twice more.', 'dora', 2.4);
    if (B.cfg.onHit === 'wake') for (const s of G.st) if (s.st === 'frozen') { s.st = 'stun'; s.t = 1.2; }
    if (B.cfg.onHit === 'move') B.perch = (B.perch + 1) % B.cfg.perches.length;
  }
  function finale() {
    // after the last judge: Ah Ma at Meng Po's stall (the next room plays it out when you walk in)
    toast('The queue moves on toward Meng Po\'s tea stall. Hurry right!', 4);
  }
  function judgeStep(dt: number) {
    const B = G.boss; if (!B) return;
    B.animT += dt;
    if (B.anim === 'atk' && B.animT > 0.5) B.anim = 'idle';
    if (B.anim === 'hit' && B.animT > 1.2) B.anim = 'idle';
    if (!B.on || B.done) return;
    const phase = clamp(B.cfg.hp - B.hp, 0, 2);
    B.t -= dt;
    if (B.t > 0 || B.anim === 'hit') return;
    B.t = B.cfg.every[phase] * (P.assist ? 1.4 : 1);
    const k = B.cfg.attacks[B.ai % B.cfg.attacks.length]; B.ai++;
    B.anim = 'atk'; B.animT = 0;
    const p = B.cfg.perches[B.perch], jx = (p.x + 0.5) * T, jy = (p.y + 1) * T - 110, hb = lead().b;
    const floorY = (r: number, x: number) => { const c = Math.floor(x / T); for (let rr = Math.max(0, r); rr < ROWS; rr++) { const k2 = ch(c, rr); if (k2 === '#' || k2 === '=') return rr * T; } return H; };
    if (k === 'seal') {
      const tx = clamp(hb.x, 40, W - 40), ty = floorY(Math.floor((hb.y - 1) / T), tx), tt = 1.1, g = 1400;
      G.shots.push({ k, x: jx, y: jy, vx: (tx - jx) / tt, vy: (ty - jy - 0.5 * g * tt * tt) / tt, w: 34, h: 34, t: 0, mx: tx, my: ty, warn: tt, live: true });
      sfx('seal');
    } else if (k === 'drop') {
      const tx = clamp(hb.x, 40, W - 40), ty = floorY(Math.floor((hb.y - 1) / T), tx);
      G.shots.push({ k, x: tx, y: -40, vx: 0, vy: 0, w: 40, h: 46, t: 0, mx: tx, my: ty, warn: 0.85, live: true });
    } else if (k === 'roll') {
      const y = B.cfg.floor * T;
      G.shots.push({ k, x: jx - 60, y, vx: -250, vy: 0, w: 38, h: 38, t: 0, mx: 0, my: 0, warn: 0, live: true });
    } else if (k === 'sweep') {
      const y = B.cfg.floor * T;
      G.shots.push({ k, x: W + 40, y, vx: -360, vy: 0, w: 96, h: 30, t: 0, mx: 0, my: 0, warn: 0, live: true });
    } else if (k === 'summon' && B.cfg.summon) {
      const S = B.cfg.summon, z = ST_SIZE[S.kind];
      if (G.st.filter((s) => s.boss && s.st !== 'frozen').length < S.max && G.st.filter((s) => s.boss).length < S.max + 3) {
        G.st.push({ id: 'boss' + B.ai, kind: S.kind, x: (S.x + 0.5) * T, y: (S.y + 1) * T, vx: 0, vy: 0, face: -1, st: 'walk', t: 0, l: S.l * T + z.w / 2, r: (S.r + 1) * T - z.w / 2, hop: 1, ground: true, boss: true, shake: 0.3, hitT: 0, kx: 0, calm: 0, sp: 1, tm: 1 });
        sfx('wake');
      }
    }
  }
  function shotsStep(dt: number) {
    const hb = lead().b;
    for (const s of G.shots) {
      s.t += dt;
      if (s.k === 'seal') { s.x += s.vx * dt; s.vy += 1400 * dt; s.y += s.vy * dt; if (s.vy > 0 && s.y >= s.my) s.live = false; }
      else if (s.k === 'drop') { if (s.t > s.warn) { s.y += 1000 * dt; if (s.y >= s.my) s.live = false; } }
      else { s.x += s.vx * dt; if (s.x < -60) s.live = false; if (s.k === 'roll') { const c = Math.floor((s.x - s.w / 2) / T); if (ch(c, Math.floor((s.y - 10) / T)) === '#') s.live = false; } }
      if (!s.live) continue;
      if (s.k === 'drop' && s.t < s.warn) continue;
      const top = s.k === 'roll' || s.k === 'sweep' ? s.y - s.h : s.y - s.h / 2, bot = s.k === 'roll' || s.k === 'sweep' ? s.y : s.y + s.h / 2;
      if (Math.abs(s.x - hb.x) < s.w / 2 + HW / 2 - 4 && hb.y > top + 4 && hb.y - bodyH(hb) < bot - 4) hurt(s.x);
    }
    G.shots = G.shots.filter((s) => s.live);
  }

  /* ---------- statues ---------- */
  const CHARGE_WIND = 0.6;
  /** a charge that ends (a wall, the end of his walk, running past her, or a blow landed) leaves him dazed and open */
  function daze(s: Statue) {
    s.st = 'stun'; s.t = s.tm = P.assist ? 4 : 3; s.vx = 0; s.kx = 0; s.shake = 0.4; s.face = (s.face * -1) as 1 | -1;
    if (!flag('tip:dazed')) { P.flags['tip:dazed'] = true; caption('He is dazed! Knock him now (X): a dizzy statue slides.', 'dora', 3.2); }
  }
  function statuesStep(dt: number) {
    const hb = lead().b;
    for (const s of G.st) {
      const z = ST_SIZE[s.kind];
      s.shake = Math.max(0, s.shake - dt); s.hitT = Math.max(0, s.hitT - dt); s.calm = Math.max(0, s.calm - dt);
      if (s.st === 'frozen') continue;
      // just after a room is entered or a dialog closes, the statues hold still
      if (G.calm > 0 && s.st !== 'stun') continue;
      if (s.st === 'sleep') {
        if (Math.abs(hb.x - s.x) < 5 * T && Math.abs(hb.y - s.y) < 3 * T) { s.st = 'walk'; s.shake = 0.4; s.face = hb.x < s.x ? -1 : 1; sfx('wake'); }
        continue;
      }
      if (s.st === 'stun') {
        s.t -= dt; s.vx = s.kx; s.kx *= Math.pow(0.02, dt); if (Math.abs(s.kx) < 8) s.kx = 0;
        // waking with a hero right there: it turns away from her and does not hurt until they are apart
        if (s.t <= 0) { s.st = 'walk'; s.shake = 0.3; s.kx = 0; if (Math.abs(hb.x - s.x) < 2 * T) { s.face = hb.x < s.x ? 1 : -1; s.calm = 1.2; } }
      }
      else if (s.st === 'rest') { s.t -= dt; s.vx = 0; if (s.t <= 0) s.st = 'walk'; }
      else {
        const see = Math.abs(hb.y - s.y) < 40 && Math.sign(hb.x - s.x) === s.face && Math.abs(hb.x - s.x) < 7 * T;
        if (s.kind === 'ox' || s.kind === 'mtiger') {
          if (s.st === 'walk' && see && s.ground) { s.st = 'charge'; s.t = 0; s.shake = CHARGE_WIND; }
        }
        if (s.st === 'charge') s.t += dt;
        // a charger stamps and lowers his head first (the tell), then runs straight
        const sp = s.st === 'charge' ? (s.t < CHARGE_WIND ? 0 : s.kind === 'ox' ? 290 : 320) : z.speed * s.sp;
        s.vx = s.face * sp;
        // run past her by a few steps and he skids to a stop, dazed
        if (s.st === 'charge' && s.t >= CHARGE_WIND && (s.x - hb.x) * s.face > 2.5 * T) { daze(s); continue; }
        if (s.kind === 'horse' && s.ground) { s.hop -= dt; if (s.hop <= 0) { s.hop = 1.5; s.vy = -560; s.ground = false; } }
      }
      const S = space(s);
      const prevX = s.x;
      s.vy = Math.min(PH.maxFall, s.vy + PH.g * dt);
      const r = moveBox(s, z.w, z.h, S, dt, true);
      s.ground = r.landed;
      const atEdge = s.ground && s.vx !== 0 && !onFloor(S, s.x + s.face * (z.w / 2 + 4), s.y, 4);
      const out = s.x < s.l || s.x > s.r;
      // a knocked statue slides no further than an edge, a wall or the end of its walk
      if (s.st === 'stun' && s.vx !== 0) { const edge = s.ground && !onFloor(S, s.x + Math.sign(s.vx) * (z.w / 2 + 4), s.y, 4); if (edge && !r.wall) s.x = prevX; if (r.wall || edge || out) { s.kx = 0; s.x = clamp(s.x, s.l, s.r); } }
      // a slide that reaches a floor mark not yet done stops on its middle
      if (s.st === 'stun' && s.kx !== 0) for (const m of ents('mark')) {
        if (flag('mark:' + m.id) || Math.abs(s.y - (m.y + 1) * T) > 4) continue;
        const x0 = m.x * T, x1 = (m.x + m.w) * T, mid = (x0 + x1) / 2;
        if ((s.x >= x0 && s.x <= x1) || (prevX - mid) * (s.x - mid) < 0) { s.x = mid; s.kx = 0; s.vx = 0; }
      }
      if (s.st === 'walk' || s.st === 'charge') {
        if (r.wall || atEdge || out || (s.st !== 'charge' && Math.abs(s.x - prevX) < 0.01 && s.vx !== 0 && s.ground)) {
          s.x = clamp(s.x, s.l, s.r);
          if (atEdge && !r.wall) s.x = prevX;
          s.face = (s.face * -1) as 1 | -1;
          if (s.st === 'charge') daze(s);
        }
      }
      if (s.y > H + 200) { s.st = 'frozen'; s.y = H + 400; }
      // touching a waking statue hurts
      if ((s.st === 'walk' || s.st === 'charge') && G.mode === 'play' && s.calm <= 0) {
        const top = s.y - z.h + 16;
        if (Math.abs(s.x - hb.x) < z.w / 2 + HW / 2 - 16 && hb.y > top && hb.y - bodyH(hb) < s.y - 4) {
          const was = G.hearts; hurt(s.x);
          // after it lands a blow, a charger reels dazed and a walker stops, then turns away, so one touch is one heart
          if (G.hearts < was) {
            if (s.st === 'charge') daze(s);
            else { s.st = 'rest'; s.t = 0.9; s.vx = 0; s.face = hb.x < s.x ? 1 : -1; s.calm = 2.2; }
          }
        }
      }
    }
  }

  /* ---------- the tick ---------- */
  function tick() {
    G.t += DT;
    if (G.toast) { G.toast.t -= DT; if (G.toast.t <= 0) G.toast = null; }
    if (G.fade > 0) G.fade -= DT;
    if (G.mode === 'ko') {
      G.koT += DT; lead().animT += DT;
      pressed.jump = pressed.act = pressed.swap = pressed.up = false; return;
    }
    if (G.mode !== 'play' || G.paused) { pressed.jump = pressed.act = pressed.swap = pressed.up = false; return; }
    P.time += DT;
    G.swapT = Math.max(0, G.swapT - DT); G.calm = Math.max(0, G.calm - DT);
    if (G.flare) { G.flare.t -= DT; if (G.flare.t <= 0) G.flare = null; }
    if (G.cap) { G.cap.t -= DT; if (G.cap.t <= 0) G.cap = null; }
    if (pressed.swap) swap();
    const h = lead(), f = other();
    const S = space();
    // Up: doors, then the lantern
    G.lanternUp = false;
    if (pressed.up && !h.b.climb) tryDoor();
    if (G.mode !== 'play') return;
    if (pressed.act) doAct();
    const busy = h.act === 'paint' || h.act === 'read' || h.anim === 'revive' && h.animT < 0.7;
    const inp: Inp = busy
      ? { l: false, r: false, u: false, d: false, jump: held.jump, jumpP: false }
      : { l: held.l, r: held.r, u: held.u, d: held.d, jump: held.jump, jumpP: pressed.jump };
    pressed.jump = pressed.act = pressed.swap = pressed.up = false;
    const wasClimb = h.b.climb, x0 = h.b.x, wasGround = h.b.ground;
    const o = step(h.b, inp, S, can());
    if (h.act === 'knock' && h.af) h.b.face = h.af;
    if (o.jumped) sfx(o.jumped === 'jump' ? 'jump' : o.jumped);
    if (o.landed && o.fallV > 500) sfx('land');
    if (o.wall) gateBump(o.wall);
    if (h.id === 'dora' && has('lantern') && held.u && !h.b.climb && !wasClimb && h.b.ground && !h.act && !held.l && !held.r) G.lanternUp = true;
    // the action in progress
    if (h.act) {
      h.actT += DT;
      const hitAt = h.act === 'knock' ? 0.08 : h.act === 'paint' ? 0.15 : 9;
      if (!h.hit && h.actT >= hitAt) { h.hit = true; actHit(h); }
      const len = h.act === 'knock' ? 0.34 : h.act === 'paint' ? 0.36 : 0.5;
      if (h.actT >= len) h.act = '';
    }
    if (G.mode !== 'play') return;
    h.inv = Math.max(0, h.inv - DT); f.inv = Math.max(0, f.inv - DT);
    animate(h, o, wasGround, Math.abs(h.b.x - x0));
    // safe ledge: standing on painted cement (not on a statue or a lantern ledge)
    if (h.b.ground && !h.b.climb && h.b.kb <= 0) {
      const r = Math.floor((h.b.y + 1) / T), cA = Math.floor((h.b.x - HW / 2 + 2) / T), cB = Math.floor((h.b.x + HW / 2 - 2) / T);
      const st = (c: number) => { const k = ch(c, r); return k === '#' || k === '=' || k === 'H'; };
      // a tile of floor either side, so a return after a fall is not on the lip of the same gap
      if (st(cA - 1) && st(cA) && st(cB) && st(cB + 1) && Math.abs(h.b.y - r * T) < 1 && !hazardAt(h.b)) G.safe = { x: h.b.x, y: h.b.y };
    }
    // the trail the partner walks
    const last = G.trail[G.trail.length - 1];
    if (!last || Math.hypot(last.x - h.b.x, last.y - h.b.y) >= 2 || last.a !== h.anim || last.g !== (h.b.ground || h.b.climb)) { G.trail.push({ x: h.b.x, y: h.b.y, a: h.anim, f: h.b.face, g: h.b.ground || h.b.climb }); if (G.trail.length > 600) G.trail.splice(0, 100); }
    follow(f);
    // lantern light
    lightStep();
    statuesStep(DT);
    judgeStep(DT);
    shotsStep(DT);
    if (G.mode !== 'play') return;
    if (hazardAt(h.b)) { pit(); return; }
    touchStep();
    // leaving the room
    const b = h.b;
    if (b.x < 0 || b.x > W) { if (!exitAt(b.x < 0 ? 0 : COLS - 1, Math.floor((b.y - 1) / T))) b.x = clamp(b.x, HW / 2, W - HW / 2); }
    else if (b.y - bodyH(b) > H - 2) { if (!exitAt(Math.floor(b.x / T), ROWS - 1)) pit(); }
    else if (b.y < T * 0.6 && (b.climb || b.vy < 0 || b.y - HH < 0)) exitAt(Math.floor(b.x / T), 0, true);
    if (G.boss && !G.boss.on && !G.boss.done && !G.dialog) startBoss();
  }
  function hazardAt(b: Body) {
    const c0 = Math.floor((b.x - HW / 2 + 4) / T), c1 = Math.floor((b.x + HW / 2 - 4) / T), r = Math.floor((b.y - 4) / T);
    for (let c = c0; c <= c1; c++) { const k = ch(c, r); if (k === '^' || k === '~') return true; }
    return false;
  }
  function exitAt(c: number, r: number, soft = false) {
    let k = ch(c, r);
    if (!isExit(k) && (c === 0 || c === COLS - 1)) for (const rr of [r - 1, r + 1, r - 2]) if (isExit(ch(c, rr))) { k = ch(c, rr); break; }
    if (!isExit(k)) return false;
    if (soft && r === 0 && lead().b.y - HH > 4) return false;
    const to = G.room.exits[k];
    if (!to) return false;
    enterVia(to[0], to[1]);
    return true;
  }
  function gateBump(dir: number) {
    const b = lead().b;
    for (const g of ents('gate')) {
      if (G.open[g.id]) continue;
      const gx = dir > 0 ? g.x * T + 6 : (g.x + 1) * T - 6;
      if (Math.abs(b.x + dir * HW / 2 - gx) < 3 && b.y > g.y * T && b.y - HH < (g.y + g.h) * T) caption(g.msg, 'gate', 2.8);
    }
    // a crack too narrow for a standing hero, before the White Snake
    if (!has('slither') && b.ground && blocked(space(), b.x + dir * 6, b.y, HW, HH) && !blocked(space(), b.x + dir * 6, b.y, HW, 26)) caption('A crack too low to walk through. Someone who could slither would fit.', G.lead, 2.6);
  }
  function tryDoor() {
    const b = lead().b;
    for (const d of ents('door')) {
      if (Math.abs((d.x + 0.5) * T - b.x) > T * 0.9 || Math.abs((d.y + 1) * T - b.y) > T) continue;
      if (d.inside && !flag('door:' + d.id)) { caption(shutText(), G.lead, 3.4); return; }
      if (G.lead !== 'enzo') { caption('Only Enzo can read the mural. Press Tab to swap to him, then Up.', 'dora', 3); return; }
      P.flags['door:' + d.id] = true; P.flags['door:' + d.to[1]] = true;
      sfx('door');
      loadRoom(d.to[0]);
      const t = ents('door').find((e) => e.id === d.to[1])!;
      placeHeroes((t.x + 0.5) * T, (t.y + 1) * T, 1);
      lead().anim = 'read'; lead().animT = 0;
      afterEnter();
      return;
    }
    const sh = ents('shrine').find((s) => Math.abs((s.x + 0.5) * T - b.x) < T && Math.abs((s.y + 1) * T - b.y) < T);
    if (sh) { useShrine(sh, true); return; }
  }
  const shutText = () => (G.room.mural ? 'This door is painted shut from inside. Another door in the mural leads out.' : 'This part of the mural is painted shut from this side. The way in is further on, down in the Courts.');
  function useShrine(s: Extract<Ent, { t: 'shrine' }>, force: boolean) {
    const fresh = P.shrine.room !== G.room.id || P.shrine.id !== s.id;
    if (!fresh && !force && G.hearts >= maxHearts()) return;
    P.shrine = { room: G.room.id, id: s.id }; G.hearts = maxHearts(); save(); sfx('shrine');
    G.flare = { x: (s.x + 0.5) * T, y: (s.y + 1) * T, t: 1.4 };
    if (fresh) toast('Shrine lit: saved. You wake here if knocked flat.', 2.4);
    else toast('Saved, hearts full.', 1.2);
  }
  function touchStep() {
    const b = lead().b, near = (x: number, y: number, rx: number, ry: number) => Math.abs((x + 0.5) * T - b.x) < rx && Math.abs((y + 1) * T - b.y) < ry;
    const now: Record<string, boolean> = {};
    for (const s of ents('shrine')) if (near(s.x, s.y, T * 1.2, T * 2.5)) { now['shrine:' + s.id] = true; if (!G.touching['shrine:' + s.id]) useShrine(s, false); }
    for (const k of ents('keep')) if (!P.keep.includes(k.n) && near(k.x, k.y, T * 0.7, T * 1.2)) {
      P.keep.push(k.n); sfx('keep'); save();
      const it = KEEPSAKES[k.n];
      talk([{ who: G.lead, text: `${it.name}! ${it.text}` }], 'keep');
      toast(`Ah Ma's keepsakes: ${P.keep.length} of ${KEEPSAKES.length}`);
    }
    for (const s of ents('soul')) if (s.v === 99 && flag('b5') && !P.done && near(s.x, s.y, T * 2.2, T * 1.5)) {
      P.flags.finale = true; save();
      talk(FINALE, 'ending', { then: 'ending' });
      return;
    }
    for (const s of ents('soul')) if (s.v !== 99 && near(s.x, s.y, T * 1.6, T * 1.5)) { now['soul:' + s.id] = true; if (!G.touching['soul:' + s.id]) G.cap = { text: `A soul in the queue: “${s.line}”`, t: 3.6, who: G.lead }; }
    // hints: one cue where the eye already is (above the hero), only while standing in the spot
    for (const hn of ents('hint')) {
      if (b.x < hn.x * T || b.x > (hn.x + hn.w) * T || b.y < hn.y * T || b.y > (hn.y + hn.h) * T + 1) continue;
      if (hn.need && !has(hn.need)) continue;
      if (hn.lack && has(hn.lack)) continue;
      if (hn.flag && !flag(hn.flag)) continue;
      if (hn.noflag && flag(hn.noflag)) continue;
      if (!G.cap || G.cap.t < 0.3 || G.cap.text === hn.text) G.cap = { text: hn.text, t: 0.35, who: G.lead };
    }
    G.touching = now;
    // a door you stand at says what Up does
    for (const d of ents('door')) if (near(d.x, d.y, T * 0.9, T) && (!G.cap || G.cap.t < 0.3)) {
      const shut = d.inside && !flag('door:' + d.id);
      G.cap = { text: shut ? shutText() : G.lead === 'enzo' ? 'Up: Enzo reads the mural and steps in' : 'A way into the mural. Tab to Enzo, then Up.', t: 0.35, who: G.lead };
    }
  }
  function lightStep() {
    for (let i = 0; i < G.lit.length; i++) if (G.lit[i] > 0) G.lit[i] = Math.max(0, G.lit[i] - DT);
    if (!has('lantern')) return;
    const d = G.heroes.dora.b, rad = lanternRadius();
    const cx = d.x, cy = d.y - 40, c0 = Math.max(0, Math.floor((cx - rad) / T)), c1 = Math.min(COLS - 1, Math.floor((cx + rad) / T)), r0 = Math.max(0, Math.floor((cy - rad) / T)), r1 = Math.min(ROWS - 1, Math.floor((cy + rad) / T));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (G.room.grid[r][c] === 'L' && Math.hypot((c + 0.5) * T - cx, (r + 0.5) * T - cy) < rad) G.lit[r * COLS + c] = 2.5;
  }
  const lanternRadius = () => (G.lanternUp ? 330 : 200);

  /* the partner walks the lead's trail a little way behind, never faster than a quick trot, and never into her:
     a trail point counts only if he would stand clear of her there (beside her on the ground, below or above her on a
     ladder); with none, he waits where he is, or if she has come back onto him, steps back off */
  function follow(f: Hero) {
    const L = lead().b;
    const gap = P.assist && (lead().act || G.st.some((s) => s.st === 'stun')) ? 46 : 64;
    const clear = (x: number, y: number) => Math.abs(x - L.x) >= HW + 10 || (L.climb && Math.abs(y - L.y) >= HH + 4);
    let i = G.trail.length - 1, dist = 0, found = -1;
    while (i > 0) {
      const a = G.trail[i], p = G.trail[i - 1]; dist += Math.hypot(a.x - p.x, a.y - p.y); i--;
      if (dist >= gap && clear(G.trail[i].x, G.trail[i].y)) { found = i; break; }
    }
    let tp: Trail;
    // reaching that point would mean walking through her (she has turned back towards him): back away instead
    if (found >= 0) {
      const p = G.trail[found], sf = Math.sign(f.b.x - L.x);
      if (sf && Math.sign(p.x - L.x) !== sf && Math.abs(f.b.y - L.y) < HH && Math.abs(p.y - L.y) < HH) found = -1;
    }
    // never stop in the air: an air point is only a waypoint. Look on to a clear point on the ground beyond it
    // (where she landed), else back to where she took off, and wait there out of her way
    // a standable spot just beside her on her own floor, on the given side
    const beside = (side: number): Trail | null => {
      const x = clamp(L.x + side * (HW + 14), HW, W - HW);
      return onFloor(space(), x, L.y, HW) && !blocked(space(), x, L.y, HW, HH) ? { x, y: L.y, a: 'run', f: f.b.face } : null;
    };
    let near: Trail | null = null;
    if (found >= 0 && G.trail[found].g === false) {
      const leadStill = L.ground && !L.climb && Math.abs(L.vx) < 1;
      let j = -1;
      for (let k = found + 1; k < G.trail.length; k++) { const q = G.trail[k]; if (q.g !== false && clear(q.x, q.y)) { j = k; break; } }
      if (j < 0 && leadStill) {
        // she dropped straight down and stopped: come down beside her rather than wait up on the ledge
        const side = Math.sign(G.trail[found].x - L.x) || -L.face;
        near = beside(side) ?? beside(-side);
        if (!near) for (let k = found - 1; k >= 0; k--) if (G.trail[k].g !== false) { j = k; break; }
      } else if (j < 0) j = found; // still moving: keep tracing her arc so he follows her jump
      found = j;
    }
    if (near) tp = near;
    else if (found >= 0) tp = G.trail[found];
    else {
      // nowhere clear on her trail: hold still, or if she has come back onto him, step off beside her
      tp = { x: f.b.x, y: f.b.y, a: 'idle', f: f.b.face };
      if (Math.abs(f.b.x - L.x) < HW + 14 && L.ground && !L.climb && Math.abs(f.b.y - L.y) < 4) {
        // back away on the side he is already on, so he never walks through her
        const mine = (Math.sign(f.b.x - L.x) || -L.face) as 1 | -1;
        for (const side of [mine, -mine]) { const x = clamp(L.x + side * (HW + 14), HW, W - HW); if (onFloor(space(), x, L.y, HW) && !blocked(space(), x, L.y, HW, HH)) { tp = { x, y: L.y, a: 'run', f: f.b.face }; break; } }
      }
      // never left hanging in the air (a swap mid-jump): come down beside her once she stands, or to where she last stood
      else if (!f.b.climb && !onFloor(space(), f.b.x, f.b.y, HW)) {
        const side = Math.sign(f.b.x - L.x) || -L.face;
        const spot = L.ground && !L.climb ? beside(side) ?? beside(-side) : null;
        if (spot) tp = spot;
        else for (let k = G.trail.length - 1; k >= 0; k--) if (G.trail[k].g !== false && clear(G.trail[k].x, G.trail[k].y)) { tp = G.trail[k]; break; }
      }
    }
    const dx = tp.x - f.b.x, dy = tp.y - f.b.y, dd = Math.hypot(dx, dy), mx = 520 * DT;
    const k = dd > mx ? mx / dd : 1;
    f.b.x += dx * k; f.b.y += dy * k;
    const moving = dd > 0.6;
    if (Math.abs(dx) > 0.5) f.b.face = dx > 0 ? 1 : -1; else if (!moving) f.b.face = tp.f;
    f.moving = moving;
    const a = tp.a;
    const nextAnim: Anim = a === 'climb' || a === 'climboff' ? 'climb' : !moving ? (a === 'slither' ? 'slither' : 'idle') : ['rise', 'apex', 'fall', 'double', 'pounce', 'vault', 'slither'].includes(a) ? a : 'run';
    if (nextAnim !== f.anim) { f.anim = nextAnim; f.animT = 0; } else f.animT += DT;
    f.b.climb = nextAnim === 'climb'; f.b.low = nextAnim === 'slither';
  }

  /* the lead's pose from what the body just did */
  function animate(h: Hero, o: ReturnType<typeof step>, wasGround: boolean, moved: number) {
    const b = h.b, set = (a: Anim) => { if (h.anim !== a) { h.anim = a; h.animT = 0; } };
    h.animT += DT;
    if (h.anim === 'hurt' && h.animT < 0.35) return;
    if (h.anim === 'revive' && h.animT < 0.9) return;
    if (h.act === 'knock' || h.act === 'paint') return set(h.act);
    if (o.climbedOff) return set('climboff');
    if (h.anim === 'climboff' && h.animT < 0.18) return;
    if (b.climb) { if (h.anim !== 'climb') set('climb'); else if (b.vy === 0) h.animT -= DT; return; }
    if (b.low) { set('slither'); if (!moved) h.animT -= DT; return; }
    if (!b.ground) {
      if (b.mode === 'pounce') return set('pounce');
      if (b.mode === 'vault') return set(b.vy < -200 ? 'vault' : 'apex');
      if (b.mode === 'double' && b.vy < 0) return set('double');
      return set(b.vy < -260 ? 'rise' : b.vy < 220 ? 'apex' : 'fall');
    }
    if (o.landed && o.fallV > 420) return set('land');
    if (h.anim === 'land' && h.animT < 0.13) return;
    if (moved > 0.5) {
      if (h.anim === 'turn' && h.animT < 0.09) return;
      if ((h.anim === 'run' || h.anim === 'start') && Math.sign(b.vx) !== 0 && h.runT > 0.2 && h.prevFace !== undefined && h.prevFace !== b.face) { h.prevFace = b.face; return set('turn'); }
      h.prevFace = b.face;
      h.runT += DT;
      return set(h.runT < 0.1 ? 'start' : 'run');
    }
    if (h.runT > 0.3 && (h.anim === 'run' || h.anim === 'start')) { h.runT = 0; return set('skid'); }
    h.runT = 0;
    if (h.anim === 'skid' && h.animT < 0.14) return;
    if (G.lanternUp && h.id === 'dora') return set('lantern');
    if (held.d && !has('slither')) return set('crouch');
    if (h.anim === 'cheer' && h.animT < 1) return;
    set('idle');
    void wasGround;
  }

  /** the step the page calls: real seconds in, fixed ticks out */
  let acc = 0;
  function advanceTime(dt: number) { acc += Math.min(dt, 0.1); while (acc >= DT) { acc -= DT; tick(); } }

  function goal(): string {
    const f = flag, a = has;
    if (G.mode === 'ending' || P.done) return 'Ah Ma is coming home.';
    if (f('b5')) return 'Hurry right to Meng Po\'s tea stall and reach Ah Ma!';
    if (a('slither')) return 'Down through the wet courts to the Wheel of Reincarnation (Court 10).';
    if (f('b4')) return 'Down to the Ninth Court. Wake the White Snake lady.';
    if (a('staff')) return 'Climb to the Judge of the Eighth Court.';
    if (f('b3')) return 'Down to the Seventh Court. Wake the Monkey King.';
    if (a('pounce')) return 'Leap the gaps to the Judge of the Sixth Court.';
    if (a('crane')) return G.room.mural ? 'Find the mural door out to the Fifth Court.' : 'Wake the tiger statue in the Fifth Court.';
    if (f('b2')) return G.room.mural ? 'Wake the painted crane somewhere in the mural.' : 'Enzo can read the mural: step into it (Tab to Enzo, Up).';
    if (a('lantern')) return 'Light the way to the Judge of the Fourth Court.';
    if (f('b1')) return 'Down to the Third Court. Wake the Lantern Boy.';
    if (G.room.area === 'park') return 'Follow Ah Ma: the gate to the Ten Courts is at the far right of the park.';
    if (G.room.id === 'c1a' && !f('mark:c1a')) return 'Make a step: knock the statue onto the gold mark, then paint it.';
    if (G.room.id === 'c1b' && !f('mark:c1b')) return 'Open the gate: freeze Ox-Head on the gold mark.';
    return 'Find the Judge of the Second Court.';
  }

  function snapshot() {
    const hs = (h: Hero) => ({ id: h.id, x: Math.round(h.b.x), y: Math.round(h.b.y), anim: h.anim, face: h.b.face, ground: h.b.ground, climb: h.b.climb, low: h.b.low, act: h.act });
    return {
      mode: G.mode, paused: G.paused, room: G.room.id, roomName: G.room.name, area: G.room.area, lead: G.lead, hearts: G.hearts, maxHearts: maxHearts(),
      dora: hs(G.heroes.dora), enzo: hs(G.heroes.enzo), abil: [...P.abil], flags: { ...P.flags }, keep: [...P.keep], visited: P.visited.length,
      statues: G.st.map((s) => ({ id: s.id, kind: s.kind, st: s.st, x: Math.round(s.x), y: Math.round(s.y) })),
      open: { ...G.open }, boss: G.boss ? { id: G.boss.cfg.id, hp: G.boss.hp, on: G.boss.on, done: G.boss.done, perch: G.boss.perch } : null,
      cap: G.cap?.text ?? '', toast: G.toast?.text ?? '', dialog: G.dialog ? { kind: G.dialog.kind, who: G.dialog.lines[G.dialog.i].who, text: G.dialog.lines[G.dialog.i].text, i: G.dialog.i, n: G.dialog.lines.length } : null,
      goal: goal(), shots: G.shots.length, lanternUp: G.lanternUp, time: Math.round(P.time), kos: P.kos, done: P.done,
    };
  }

  return {
    G, P, events, held, key, releaseAll, tick, advanceTime, newGame, continueGame, advance, revive, swap, snapshot, goal, space, can, ladderAt,
    lanternRadius, enterVia, loadRoom, placeHeroes, learn, has, flag, maxHearts, ROOM_IDS,
    setPaused(p: boolean) { G.paused = p; if (p) releaseAll(); },
    setAssist(on: boolean) { P.assist = on; G.hearts = Math.min(G.hearts, maxHearts()); if (on) G.hearts = Math.max(G.hearts, 1); save(); },
    toTitle() { G.mode = 'title'; G.dialog = null; G.paused = false; releaseAll(); },
  };
}
export type HawPar = ReturnType<typeof createHawPar>;

/* ---------- words ---------- */
export const INTRO: Line[] = [
  { who: 'enzo', text: 'The park\'s closed, Dora. Why are the floodlights still on?' },
  { who: 'dora', text: 'Look, Enzo, on the steps. That\'s Ah Ma! She\'s gone all pale and see-through...' },
  { who: 'enzo', text: 'She\'s heading for the Ten Courts. If she drinks Meng Po\'s tea at the bottom, she\'ll forget everything. Even us.' },
  { who: 'dora', text: 'Then we go down after her. And the statues are waking up. Right: I\'ll knock them, you mind the paint.' },
];
export const ABILITY_TEXT: Record<Ability, Line[]> = {
  lantern: [
    { who: 'statue', name: 'Lantern Boy', text: 'You woke me! Here, hold your lantern to mine. The dark down here hides ledges that only lantern light can find.' },
    { who: 'dora', text: 'My lantern\'s lit! The dark ledges show up when I\'m near them, and hold Up (standing still) to raise it and light further.' },
  ],
  pounce: [
    { who: 'statue', name: 'Tiger', text: 'Rrrr. Small, but brave. Crouch like me and spring: Down + Space, and leap far.' },
    { who: 'dora', text: 'The tiger\'s pounce! Down + Space for a long low leap. A painted paw print shows where to take off.' },
  ],
  staff: [
    { who: 'statue', name: 'Monkey King', text: 'Ha! Borrow my staff, little ones. Plant it and up you go: Up + Space.' },
    { who: 'enzo', text: 'The Monkey King\'s staff! Up + Space vaults twice as high as a jump. Look for the painted staff sockets.' },
  ],
  slither: [
    { who: 'statue', name: 'White Snake', text: 'Cracks are doors, if you are low enough. Walk into a crack and slither, as I do.' },
    { who: 'enzo', text: 'The White Snake\'s slither! Just walk into a low crack and we squeeze through. Hold Down to slither anywhere.' },
  ],
  crane: [
    { who: 'statue', name: 'Crane', text: 'In the painting, the air holds you up a second time. Jump, then jump again.' },
    { who: 'dora', text: 'A second jump in mid-air: Space again while jumping. Only inside the mural, for now.' },
  ],
};
