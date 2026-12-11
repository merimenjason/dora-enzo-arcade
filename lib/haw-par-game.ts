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
import { DT, HW, HH, LOW_H, PH, blocked, bodyH, cloneBody, ladderGrab, moveBox, newBody, onFloor, sideStop, step, unstick, type Body, type Box, type Can, type Inp, type Space } from './haw-par-phys.js';
import { ROOMS, START_ROOM, KEEPSAKES, FINALE, roomFor } from './haw-par-world.js';

export { T, COLS, ROWS, W, H, DT };
export const SAVE_KEY = 'haw-par-v1';
/** how far Dora's knock reaches past a statue's edge; paint reaches half again as far, so Enzo need not walk right up */
export const KNOCK_REACH = 104, PAINT_REACH = 156;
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
export interface Statue { id: string; kind: StatueKind; x: number; y: number; vx: number; vy: number; face: 1 | -1; st: StState; t: number; l: number; r: number; hop: number; ground: boolean; boss: boolean; shake: number; hitT: number; kx: number; calm: number; sp: number; tm: number;
  /** a walker's wind-up before it lunges (seconds left), then the lunge itself: it can only hurt while lunging */
  wu?: number; lg?: number;
  /** dizzy and resting on a gold mark not yet done: the mark holds it (no waking) until it is painted */
  hold?: boolean;
  /** the middle of a mark a sliding statue is being pulled onto */
  pull?: number }
export const ST_SIZE: Record<StatueKind, { w: number; h: number; fw: number; fh: number; speed: number }> = {
  guard: { w: 44, h: 104, fw: 64, fh: 72, speed: 46 },
  ox: { w: 50, h: 108, fw: 64, fh: 72, speed: 50 },
  horse: { w: 46, h: 112, fw: 64, fh: 72, speed: 54 },
  mguard: { w: 42, h: 100, fw: 64, fh: 72, speed: 48 },
  mtiger: { w: 96, h: 64, fw: 96, fh: 52, speed: 62 },
};
export const frozenBox = (s: Statue): Box => { const z = ST_SIZE[s.kind]; return { x: s.x - z.fw / 2, y: s.y - z.fh, w: z.fw, h: z.fh }; };
export interface Shot { who?: string; k: 'seal' | 'drop' | 'roll' | 'sweep'; x: number; y: number; vx: number; vy: number; w: number; h: number; t: number; mx: number; my: number; warn: number; live: boolean }
export interface Boss { cfg: BossCfg; hp: number; perch: number; t: number; ai: number; anim: 'idle' | 'atk' | 'hit' | 'relent'; animT: number; on: boolean; done: boolean }
export type Anim = 'idle' | 'run' | 'start' | 'skid' | 'turn' | 'rise' | 'apex' | 'fall' | 'land' | 'climb' | 'climboff' | 'knock' | 'paint' | 'lantern' | 'read' | 'pounce' | 'coil' | 'vault' | 'slither' | 'double' | 'hurt' | 'ko' | 'revive' | 'crouch' | 'cheer';
/** g false: a point in the air (a jump or a fall), which the partner passes through but never stops on */
export interface Trail { x: number; y: number; a: Anim; f: 1 | -1; g?: boolean }
export interface Hero { id: Hid; b: Body; anim: Anim; animT: number; act: '' | 'knock' | 'paint' | 'read'; actT: number; hit: boolean; inv: number; runT: number; still: number; moving: boolean; prevFace?: 1 | -1; af?: 1 | -1; tgt?: string }
export interface Cap { text: string; t: number; who: Hid | 'gate'; /** a flavour line (a soul in the queue): any rule or hint takes its place */ flav?: boolean }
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
  /** a statue is in Dora's knock reach: the side it is on (-1, 1), else 0. The scene draws her reach then */
  reach: number;
  /** how far along the trail the partner has walked (an index into `trail`) */
  fi: number;
  /** the knock just swung: where, which way, time left to show it, and whether it landed */
  swing: { x: number; y: number; f: 1 | -1; t: number; hit: boolean } | null;
  /** one X pressed while the last knock or paint was still swinging: it runs as soon as that one ends */
  actBuf: number;
  /** where a dizzy statue in Dora's reach would slide if she knocked it now (drawn as a dashed arc) */
  push: { x0: number; x1: number; y: number } | null;
  /** a ledge she is standing on, not yet long enough to count as the last safe ledge */
  safeC: { k: string; x: number; y: number; t: number } | null;
  /** how long she has been walking into a painted step from its own floor (she steps up onto it) */
  stepT: number;
}
/** a statue that can hurt now (awake and walking, charging or catching its breath), as opposed to asleep, dizzy or painted */
export const lively = (s: Statue) => s.st === 'walk' || s.st === 'charge' || s.st === 'rest';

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
    hearts: 5, cap: null, toast: null, dialog: null, entry: { x: 0, y: 0 }, safe: { x: 0, y: 0 }, lanternUp: false, koT: 0, fade: 0, swapT: 0, touching: {}, calm: 0, flare: null, reach: 0, fi: 0, swing: null, actBuf: 0, push: null, safeC: null, stepT: 0,
  };
  function mkHero(id: Hid): Hero { return { id, b: newBody(0, 0), anim: 'idle', animT: 0, act: '', actT: 0, hit: false, inv: 0, runT: 0, still: 0, moving: false }; }

  const has = (a: Ability) => P.abil.includes(a);
  const flag = (f: string) => !!P.flags[f];
  const maxHearts = () => (P.assist ? 8 : 5);
  const lead = () => G.heroes[G.lead];
  const other = (): Hero => G.heroes[G.lead === 'dora' ? 'enzo' : 'dora'];
  const ents = <K extends Ent['t']>(t: K) => G.room.ents.filter((e) => e.t === t) as Extract<Ent, { t: K }>[];
  const save = () => events.push({ t: 'save' });
  // a tip never tells you to swap to the hero you already lead
  const forLead = (text: string) => (G.lead === 'enzo' ? text.replace(/Tab to Enzo, then X/g, 'X') : text.replace(/Tab to Dora, then X/g, 'X'));
  const caption = (text: string, who: Cap['who'] = G.lead, t = 2.6) => { G.cap = { text: forLead(text), t, who }; };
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
  /** dizzy statues: solid to walk into from the side, not to stand on (lib/haw-par-phys.ts sideStop) */
  const stops = (): Box[] => G.st.filter((s) => s.st === 'stun').map((s) => { const z = ST_SIZE[s.kind]; return { x: s.x - z.w / 2, y: s.y - z.h, w: z.w, h: z.h }; });
  const can = (): Can => ({ pounce: has('pounce'), staff: has('staff'), slither: has('slither'), dj: has('crane') && (!!G.room.mural || flag('craneFree')) });

  /* ---------- rooms ---------- */
  function gateOpen(g: Extract<Ent, { t: 'gate' }>) {
    const n = g.need;
    if ('mark' in n) return flag('mark:' + n.mark);
    if ('flag' in n) return flag(n.flag);
    return has(n.abil);
  }
  function loadRoom(id: string) {
    const room = roomFor(id, P.flags); G.room = room;
    G.st = ents('statue').map((e) => {
      const z = ST_SIZE[e.kind];
      return { id: e.id, kind: e.kind, x: (e.x + 0.5) * T, y: (e.y + 1) * T, vx: 0, vy: 0, face: e.face ?? -1, st: e.frozen ? 'frozen' : e.sleep ? 'sleep' : 'walk', t: 0, l: e.l * T + z.w / 2, r: (e.r + 1) * T - z.w / 2, hop: 1.2, ground: true, boss: false, shake: 0, hitT: 0, kx: 0, calm: e.kind === 'ox' || e.kind === 'mtiger' ? 2.4 : 0, sp: e.sp ?? 1, tm: 1 } as Statue;
    });
    G.open = {}; for (const g of ents('gate')) G.open[g.id] = gateOpen(g);
    G.shots = []; G.lit.fill(0); G.touching = {}; G.swing = null; G.actBuf = 0; G.push = null; G.safeC = null; G.stepT = 0;
    if (G.cap?.flav) G.cap = null;
    G.boss = room.boss ? { cfg: room.boss, hp: room.boss.hp, perch: 0, t: 2, ai: 0, anim: flag(room.boss.flag) ? 'relent' : 'idle', animT: 0, on: false, done: flag(room.boss.flag) } : null;
    if (!P.visited.includes(id)) P.visited.push(id);
    events.push({ t: 'room', id });
  }
  function placeHeroes(x: number, y: number, face: 1 | -1, climb = false) {
    for (const h of Object.values(G.heroes)) { h.b = newBody(x, y, face); h.act = ''; h.anim = climb ? 'climb' : 'idle'; h.b.climb = climb && h.id === G.lead; }
    partnerBehind(x, y, face, climb);
    G.entry = { x, y }; G.safe = { x, y };
  }
  /** the partner a step behind her (or ahead, if behind is a wall or a drop), on screen and on the floor, never on top of her */
  function partnerBehind(x: number, y: number, face: 1 | -1, climb = false) {
    const f = other(), S = space();
    f.b = newBody(x, y, face); f.act = ''; f.anim = climb ? 'climb' : 'idle';
    let fx = x;
    if (!climb) for (const cx of [x - face * 52, x + face * 52, x - face * 40, x + face * 40]) {
      if (cx < HW || cx > W - HW) continue;
      if (!blocked(S, cx, y, HW, LOW_H) && (climb || (onFloor(S, cx, y, HW) && walkable(cx, x, y, LOW_H)))) { fx = cx; break; }
    }
    f.b.x = fx;
    setTrail(line({ x: fx, y }, { x, y }, climb ? 'climb' : 'idle'));
  }
  function cellsOf(room: Room, k: string) { const out: [number, number][] = []; room.grid.forEach((row, r) => [...row].forEach((v, c) => { if (v === k) out.push([c, r]); })); return out; }
  function enterVia(roomId: string, exitKey: string) {
    loadRoom(roomId);
    const cells = cellsOf(G.room, exitKey);
    if (!cells.length) throw new Error(`room ${roomId} has no exit ${exitKey}`);
    const [c0, r0] = cells[0], last = cells[cells.length - 1];
    if (c0 === 0 || c0 === COLS - 1) {
      const left = c0 === 0, rb = Math.max(...cells.map((c) => c[1]));
      // nearly two tiles in, so the partner fits in sight behind her; nearer the door if a gate stands there
      let x = left ? T * 1.9 : W - T * 1.9; const y = (rb + 1) * T;
      while (blocked(space(), x, y, HW, LOW_H) && (left ? x > T * 0.75 : x < W - T * 0.75)) x += left ? -4 : 4;
      // (a judge's door still shut behind her: just inside it)
      if (blocked(space(), x, y, HW, LOW_H)) { x = left ? T * 1.9 : W - T * 1.9; while (blocked(space(), x, y, HW, LOW_H) && x > 0 && x < W) x += left ? 4 : -4; }
      placeHeroes(x, y, left ? 1 : -1);
    } else if (r0 === 0) {
      const cx = (cells[0][0] + last[0] + 1) / 2 * T, lad = ladderAt(cells[0][0], 1);
      placeHeroes(cx, lad ? T * 0.5 + HH : HH + 6, lead().b.face, lad);
      if (lad) {
        // a few rungs down, clear of the hearts and the goal at the top of the screen, the partner on the rungs above
        let r = 1; while (r < 6 && ladderAt(cells[0][0], r + 1)) r++;
        const lb = lead().b, fb = other().b; lb.y = T * (r + 0.9); fb.x = lb.x; fb.y = Math.max(lb.y - HH - 12, HH + 4);
        other().anim = 'climb'; fb.climb = true;
        setTrail(line(fb, lb, 'climb'));
        G.entry = G.safe = { x: lb.x, y: lb.y };
      }
    } else {
      const cx = (cells[0][0] + last[0] + 1) / 2 * T;
      placeHeroes(cx, H - 6, lead().b.face, true);
      // up from below: she a body above the bottom edge, the partner on the rungs under her, both in sight
      const lb = lead().b, fb = other().b; lb.y = H - 6 - HH - 12; fb.x = lb.x; fb.y = H - 6; fb.climb = true; other().anim = 'climb';
      setTrail(line(fb, lb, 'climb'));
      G.entry = { x: lb.x, y: lb.y }; G.safe = { x: lb.x, y: lb.y };
    }
    // coming in through a crack: still slithering
    const lb = lead().b;
    if (!lb.climb && blocked(space(), lb.x, lb.y, HW, HH) && !blocked(space(), lb.x, lb.y, HW, LOW_H)) { lb.low = true; lead().anim = 'slither'; for (const t of G.trail) t.a = 'slither'; other().b.low = true; other().anim = 'slither'; }
    afterEnter();
  }
  function afterEnter() {
    const room = G.room;
    if (room.intro && !P.seen.includes(room.id)) { P.seen.push(room.id); talk(room.intro, 'talk'); }
    else if (G.boss && !G.boss.done && !G.boss.on) startBoss();
    G.fade = 0.25; G.calm = Math.max(G.calm, 1.2); G.flare = null;
    if (!G.dialog) showRule();
  }
  /** the room's rule in a few words, every time it is entered while its marks are still to do */
  function showRule() {
    const r = G.room.rule;
    const marks = ents('mark');
    if (r && (!marks.length || marks.some((m) => !flag('mark:' + m.id)))) caption(r, G.lead, 6);
  }
  function startBoss() {
    const B = G.boss!; if (B.on || B.done) return;
    if (!P.seen.includes('boss:' + B.cfg.id)) { P.seen.push('boss:' + B.cfg.id); B.on = true; talk(B.cfg.intro, 'boss'); } else { B.on = true; showHow(); }
  }
  /** how this judge is beaten, the moment his fight starts */
  function showHow() { const B = G.boss; if (B && B.on && !B.done && B.cfg.how) caption(B.cfg.how, 'dora', 8); }
  function talk(lines: Line[], kind: Dialog['kind'], extra: Partial<Dialog> = {}) { G.dialog = { lines, i: 0, kind, ...extra }; G.mode = 'dialog'; G.actBuf = 0; releaseAll(); if (kind === 'talk' || kind === 'boss') offLadder(); }
  /** a talk never leaves her hanging on the rungs: she climbs on down (or up) to the floor first, the partner beside her */
  function offLadder() {
    const h = lead(); if (!h.b.climb) return;
    const S = space();
    for (const k of ['d', 'u'] as const) {
      const b = cloneBody(h.b);
      for (let i = 0; i < 600 && b.climb; i++) step(b, { l: false, r: false, u: k === 'u', d: k === 'd', jump: false, jumpP: false }, S, can());
      if (b.climb || !b.ground || b.y > H || b.y < HH) continue;
      h.b = b; h.anim = 'idle'; h.animT = 0;
      partnerBehind(b.x, b.y, b.face);
      G.safe = { x: b.x, y: b.y };
      return;
    }
  }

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
    else if (D.kind === 'boss' && G.boss && G.boss.on && !G.boss.done) showHow();
    else if (D.kind === 'talk') showRule();
  }

  /* ---------- the heroes ---------- */
  function hurt(from: number) {
    const h = lead();
    if (h.inv > 0 || G.mode !== 'play') return;
    G.hearts--; h.inv = 2; G.actBuf = 0; h.anim = 'hurt'; h.animT = 0; if (h.hit || h.act !== 'knock') h.act = '';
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
    G.calm = Math.max(G.calm, 1.5); // and the statues hold still for a moment: no hit straight after a fall
    // a lantern ledge she comes back to is lit under her feet
    { const r = Math.round(p.y / T); for (let c = 0; c < COLS; c++) if (ch(c, r) === 'L' && Math.abs((c + 0.5) * T - p.x) < 3 * T) G.lit[r * COLS + c] = 3; }
    partnerBehind(p.x, p.y, h.b.face);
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
    // the new partner walks back the way the two came, not straight through the air to the new lead
    const back = G.trail.slice(G.fi).reverse();
    if (a.b.climb && !b.b.climb) { /* swapping off a ladder: the partner takes the ladder spot */ }
    G.lead = b.id; G.swapT = 0.25; G.actBuf = 0;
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
    const traded = nb.x === a.b.x && nb.y === a.b.y;
    setTrail([{ x: a.b.x, y: a.b.y, a: a.anim, f: a.b.face, g: held(a.b) }, ...(traded ? [] : back), { x: b.b.x, y: b.b.y, a: b.anim, f: b.b.face, g: held(b.b) }]);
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
    // pressed again mid-swing: kept, and swung the moment this one ends
    if ((h.act === 'knock' || h.act === 'paint') && G.mode === 'play') { G.actBuf = 0.4; return; }
    if (h.act || h.b.climb || h.b.low || G.mode !== 'play') return;
    h.act = h.id === 'dora' ? 'knock' : 'paint'; h.actT = 0; h.hit = false; h.af = undefined;
    // she turns to the statue in reach that the action is for, so it never goes the wrong way
    const best = target(h, h.act === 'knock' ? KNOCK_REACH : PAINT_REACH, h.act);
    h.tgt = best?.id;
    const ab = h.act === 'knock' && !best && ents('abil').find((e) => !has(e.a) && Math.abs((e.x + 0.5) * T - h.b.x) < 90 && Math.abs((e.y + 1) * T - h.b.y) < 60);
    if (ab && Math.abs((ab.x + 0.5) * T - h.b.x) > 2) { h.b.face = (ab.x + 0.5) * T > h.b.x ? 1 : -1; h.af = h.b.face; }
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
      G.swing = { x: h.b.x, y: h.b.y - 40, f: h.b.face, t: 0.25, hit: !!s };
      if (!s) { sfx('whiff'); return; }
      const was = s.st;
      // a knock always (re)stuns for the full time: a dizzy statue knocked again never wakes from it
      s.st = 'stun'; s.t = s.tm = P.assist ? 7 : 5; s.vx = 0; s.shake = 0.25; s.hitT = 0.3; s.wu = s.lg = 0; s.pull = undefined;
      // a statue already dizzy slides about two tiles along the floor when knocked again (so it can be knocked onto a mark)
      if (was === 'stun' && s.ground) s.kx = h.b.face * SLIDE;
      sfx('knock');
      if (was === 'frozen' && s.boss && G.boss?.done) { s.st = 'frozen'; s.shake = 0.25; return; } // a beaten judge's guards stay steps
      if (was === 'frozen') { caption('Its paint cracks and it wakes up again.', 'dora', 2); unfreezeMark(s); }
      else if (!flag('tip:knocked')) { P.flags['tip:knocked'] = true; caption(has('lantern') || flag('boss1') || G.room.area !== 'park' ? 'Stunned! Tab to Enzo, then X to paint it still.' : 'Stunned! Hop over it (Space) before it wakes.', 'dora', 3); }
    } else if (h.act === 'paint') {
      const s = (h.tgt && target(h, PAINT_REACH + 30, 'paint', h.tgt)) || target(h, PAINT_REACH + 40, 'paint') || inFront(h, PAINT_REACH, () => true);
      if (!s) { sfx('whiff'); return; }
      if (s.st === 'stun' && s.ground) {
        s.st = 'frozen'; s.vx = 0; sfx('freeze');
        if (G.cap && G.cap.text.startsWith('Enzo: X paints')) G.cap = null;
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
      else caption('That one is wide awake. Dizzy stars mean Enzo can paint it: Dora knocks it dizzy first. (Tab)', 'enzo', 2.8);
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


  /* ---------- the judges ---------- */
  function judgeHit() {
    const B = G.boss!; B.hp--; B.anim = 'hit'; B.animT = 0; G.shots = []; sfx('judge');
    if (B.hp <= 0) {
      B.done = true; B.on = false; B.anim = 'relent'; P.flags[B.cfg.flag] = true;
      if (B.cfg.id === 'b4') P.flags.craneFree = true; // the crane flies out of the mural after them
      // his guards go back to their plinths: only the painted ones stay, as steps that never wake
      G.st = G.st.filter((s) => !s.boss || s.st === 'frozen');
      for (const g of ents('gate')) if (!G.open[g.id] && gateOpen(g)) G.open[g.id] = true;
      // his court keeps a way up from now on (a ladder), and nothing in it can hurt any more
      G.room = roomFor(G.room.id, P.flags); G.shots = [];
      G.cap = null; G.toast = null;
      G.hearts = maxHearts(); toast('Hearts filled up!', 3);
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
    // the seal never drops on a hero on a ladder or on a painted step: those are the safe places of the fight
    const onStep = hb.ground && G.st.some((s) => s.st === 'frozen' && Math.abs(s.x - hb.x) < ST_SIZE[s.kind].fw / 2 + HW / 2 && Math.abs(hb.y - frozenBox(s).y) < 4);
    if (k === 'seal' && (hb.climb || onStep)) return;
    if (k === 'seal') {
      if (!flag('tip:seal') && (!G.cap || G.cap.t < 0.5)) { P.flags['tip:seal'] = true; caption('Step out of the red ring!', G.lead, 2.6); }
      const tx = clamp(hb.x, 40, W - 40), ty = floorY(Math.floor((hb.y - 1) / T), tx), tt = 1.5, g = 1400;
      G.shots.push({ who: G.lead, k, x: jx, y: jy, vx: (tx - jx) / tt, vy: (ty - jy - 0.5 * g * tt * tt) / tt, w: 34, h: 34, t: 0, mx: tx, my: ty, warn: tt, live: true });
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
      if (s.who && s.who !== G.lead) continue; // a seal thrown at one hero never costs a heart through the other one, following behind
      const top = s.k === 'roll' || s.k === 'sweep' ? s.y - s.h : s.y - s.h / 2, bot = s.k === 'roll' || s.k === 'sweep' ? s.y : s.y + s.h / 2;
      if (Math.abs(s.x - hb.x) < s.w / 2 + HW / 2 - 4 && hb.y > top + 4 && hb.y - bodyH(hb) < bot - 4) hurt(s.x);
    }
    G.shots = G.shots.filter((s) => s.live);
  }

  /* ---------- statues ---------- */
  const CHARGE_WIND = 0.6;
  /** a dizzy statue knocked again slides off at this speed: about three tiles before it stops */
  const SLIDE = 520;
  /** a charge that ends (a wall, the end of his walk, running past her, or a blow landed) leaves him dazed and open */
  function daze(s: Statue) {
    s.st = 'stun'; s.t = s.tm = P.assist ? 4 : 3; s.vx = 0; s.kx = 0; s.shake = 0.4; s.face = (s.face * -1) as 1 | -1; s.wu = s.lg = 0;
    magnet(s);
    if (!flag('tip:dazed')) { P.flags['tip:dazed'] = true; caption('He is dazed! Knock him now (X): a dizzy statue slides.', 'dora', 3.2); }
  }
  /** the unfinished floor mark a statue's middle is on, if any */
  function markUnder(s: Statue) {
    return ents('mark').find((m) => !flag('mark:' + m.id) && Math.abs(s.y - (m.y + 1) * T) < 4 && s.x >= m.x * T && s.x <= (m.x + m.w) * T);
  }
  /** a dizzy statue near an unfinished mark on its own floor is drawn onto it: within MAGNET of the mark's edge, with
   * unbroken floor and no wall between. Returns true if it is now being pulled (or is already on it) */
  const MAGNET = T * 1.5;
  function magnet(s: Statue) {
    if (s.st !== 'stun' || !s.ground) return false;
    const z = ST_SIZE[s.kind], S = space(s);
    for (const m of ents('mark')) {
      if (flag('mark:' + m.id) || Math.abs(s.y - (m.y + 1) * T) > 4) continue;
      const x0 = m.x * T, x1 = (m.x + m.w) * T, mid = (x0 + x1) / 2;
      const d = s.x < x0 ? x0 - s.x : s.x > x1 ? s.x - x1 : 0;
      if (d > MAGNET) continue;
      let clear = true;
      for (let x = s.x; Math.abs(x - mid) > 6; x += Math.sign(mid - x) * 6) if (!onFloor(S, x, s.y, 4) || blocked(S, x, s.y, z.w, z.h)) { clear = false; break; }
      if (!clear) continue;
      s.kx = 0; s.vx = 0;
      if (Math.abs(s.x - mid) > 1) s.pull = mid; else s.x = mid;
      return true;
    }
    return false;
  }
  /** where a dizzy statue knocked now in direction dir would come to rest: the same slide, edges, walls and mark pull
   * as statuesStep, run on a copy */
  function slideEnd(s0: Statue, dir: 1 | -1) {
    const s: Statue = { ...s0, kx: dir * SLIDE, vx: 0, vy: 0, pull: undefined }, z = ST_SIZE[s.kind], S = space(s);
    for (let i = 0; i < 300; i++) {
      s.vx = s.kx; s.kx *= Math.pow(0.02, DT); if (Math.abs(s.kx) < 8) s.kx = 0;
      if (s.pull !== undefined) { const d = s.pull - s.x, mv = 420 * DT; s.kx = 0; s.vx = 0; if (Math.abs(d) <= mv) { s.x = s.pull; s.pull = undefined; } else s.x += Math.sign(d) * mv; }
      const prevX = s.x;
      s.vy = Math.min(PH.maxFall, s.vy + PH.g * DT);
      const r = moveBox(s, z.w, z.h, S, DT, true);
      s.ground = r.landed;
      const out = s.x < s.l || s.x > s.r;
      if (s.vx !== 0) { const edge = s.ground && !onFloor(S, s.x + Math.sign(s.vx) * (z.w / 2 + 4), s.y, 4); if (edge && !r.wall) s.x = prevX; if (r.wall || edge || out) { s.kx = 0; s.x = clamp(s.x, s.l, s.r); } }
      if (s.kx !== 0 && s.ground) magnet(s);
      if (s.kx === 0 && s.pull === undefined && i > 0) break;
    }
    return s.x;
  }
  /** a walker about to touch her stops and winds up first (a visible shake), then lunges: only the lunge can hurt */
  const WIND = 0.35, LUNGE = 0.3;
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
        s.vx = s.kx; s.kx *= Math.pow(0.02, dt); if (Math.abs(s.kx) < 8) s.kx = 0;
        // being drawn onto a mark: a short visible glide to its middle
        if (s.pull !== undefined) { const d = s.pull - s.x, mv = 420 * dt; s.kx = 0; s.vx = 0; if (Math.abs(d) <= mv) { s.x = s.pull; s.pull = undefined; } else s.x += Math.sign(d) * mv; }
        // a gold mark holds a dizzy statue: it does not wake there until it is painted
        s.hold = s.pull === undefined && s.kx === 0 && s.ground && !!markUnder(s);
        if (s.hold) s.t = s.tm; else s.t -= dt;
        if (s.hold && !flag('tip:held')) { P.flags['tip:held'] = true; caption('The gold mark holds it dizzy! Tab to Enzo, then X to paint it there.', G.lead, 4); }
        // waking with a hero right there: it turns away from her and does not hurt until they are apart
        if (s.t <= 0) { s.st = 'walk'; s.shake = 0.3; s.kx = 0; s.wu = s.lg = 0; if (Math.abs(hb.x - s.x) < 2 * T) { s.face = hb.x < s.x ? 1 : -1; s.calm = 1.2; } }
      }
      else if (s.st === 'rest') { s.t -= dt; s.vx = 0; if (s.t <= 0) s.st = 'walk'; }
      else {
        const see = Math.abs(hb.y - s.y) < 40 && Math.sign(hb.x - s.x) === s.face && Math.abs(hb.x - s.x) < 7 * T;
        if (s.kind === 'ox' || s.kind === 'mtiger') {
          if (s.st === 'walk' && see && s.ground && s.calm <= 0) { s.st = 'charge'; s.t = 0; s.shake = CHARGE_WIND; }
        }
        if (s.st === 'charge') s.t += dt;
        // a walker that comes up to her (from either side) turns to her, shakes, then lunges a short way
        const close = Math.abs(hb.y - s.y) < 40 && Math.abs(hb.x - s.x) < z.w / 2 + HW / 2 + 20;
        if (s.st === 'walk' && !s.wu && !s.lg && close && G.mode === 'play' && s.calm <= 0) { s.wu = WIND; s.shake = WIND; s.face = hb.x < s.x ? -1 : 1; }
        // a charger stamps and lowers his head first (the tell), then runs straight
        let sp = s.st === 'charge' ? (s.t < CHARGE_WIND ? 0 : s.kind === 'ox' ? 290 : 320) : z.speed * s.sp;
        if (s.st === 'walk' && s.wu) { sp = 0; s.wu = Math.max(0, s.wu - dt); if (!s.wu) s.lg = LUNGE; }
        else if (s.st === 'walk' && s.lg) { sp = 170; s.lg = Math.max(0, s.lg - dt); }
        s.vx = s.face * sp;
        // run past her by a few steps and he skids to a stop, dazed
        if (s.st === 'charge' && s.t >= CHARGE_WIND && (s.x - hb.x) * s.face > 2.5 * T) { daze(s); continue; }
        if (s.kind === 'horse' && s.ground && !s.wu && !s.lg) { s.hop -= dt; if (s.hop <= 0) { s.hop = 1.5; s.vy = -560; s.ground = false; } }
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
      // a slide that comes near a floor mark not yet done ends on its middle
      if (s.st === 'stun' && s.kx !== 0 && s.ground) magnet(s);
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
      const lunging = (s.st === 'walk' && !!s.lg) || (s.st === 'charge' && s.t >= CHARGE_WIND);
      if (lunging && G.mode === 'play' && s.calm <= 0) {
        const top = s.y - z.h + 16;
        if (Math.abs(s.x - hb.x) < z.w / 2 + HW / 2 - 16 && hb.y > top && hb.y - bodyH(hb) < s.y - 4) {
          // a knock already swinging at point-blank lands first: the trade goes to her
          const L = lead();
          if (L.act === 'knock' && !L.hit) { L.hit = true; actHit(L); if (s.st === 'stun') continue; }
          const was = G.hearts; hurt(s.x);
          // after it lands a blow, a charger reels dazed and a walker stops, then turns away, so one touch is one heart
          if (G.hearts < was) {
            if (s.st === 'charge') daze(s);
            else { s.st = 'rest'; s.t = 0.9; s.vx = 0; s.wu = s.lg = 0; s.face = hb.x < s.x ? 1 : -1; s.calm = 2.2; }
          }
        }
      }
    }
  }

  /** seconds of walking into a painted step before she steps up onto it */
  const STEP_UP = 0.15;
  /** seconds she must stand on a ledge before a fall brings her back to it */
  const SAFE_DWELL = 0.3;
  /** how far inside a side exit walking on into it takes her through (less than the nearest she is ever placed on entry) */
  const EXIT_IN = T * 0.6;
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
    if (G.swing) { G.swing.t -= DT; if (G.swing.t <= 0) G.swing = null; }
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
    landAssist(h.b, S, busy ? 0 : held.r ? 1 : held.l ? -1 : 0);
    const o = step(h.b, inp, S, can());
    if (h.act === 'knock' && h.af) h.b.face = h.af;
    if (o.jumped) sfx(o.jumped === 'jump' ? 'jump' : o.jumped);
    if (o.landed && o.fallV > 500) sfx('land');
    if (o.wall) gateBump(o.wall);
    // a dizzy statue is solid to walk into: she stops at its side (hop over it, or knock it on), never through it
    if (!h.b.climb) sideStop(h.b, x0, stops());
    // walking into a painted step from its own floor: a moment's push and she steps up onto it
    {
      const dir = busy || h.b.climb || h.b.low || !h.b.ground ? 0 : held.r && !held.l ? 1 : held.l && !held.r ? -1 : 0;
      const q = dir ? G.st.find((q) => { if (q.st !== 'frozen') return false; const fb = frozenBox(q); return Math.abs(h.b.y - (fb.y + fb.h)) < 2 && Math.abs((dir > 0 ? fb.x : fb.x + fb.w) - (h.b.x + dir * HW / 2)) < 2; }) : undefined;
      if (q) {
        G.stepT += DT;
        const fb = frozenBox(q), nx = dir > 0 ? fb.x + HW / 2 + 4 : fb.x + fb.w - HW / 2 - 4;
        if (G.stepT >= STEP_UP && !blocked(space(), nx, fb.y, HW, HH)) { h.b.x = nx; h.b.y = fb.y; h.b.vy = 0; h.b.ground = true; h.anim = 'climboff'; h.animT = 0; G.stepT = 0; sfx('step'); }
      } else G.stepT = 0;
    }
    // walking into a painted statue: it is a step now, not a wall to push (said once)
    if (h.b.ground && (held.l || held.r) && !flag('tip:step')) {
      const dir = held.r ? 1 : -1;
      if (G.st.some((q) => { if (q.st !== 'frozen') return false; const fb = frozenBox(q); return Math.abs(h.b.y - (fb.y + fb.h)) < 6 && Math.abs((dir > 0 ? fb.x : fb.x + fb.w) - (h.b.x + dir * HW / 2)) < 6; })) {
        P.flags['tip:step'] = true; caption('Painted still: now it\'s a step. Keep walking to step up, or jump (Space).', G.lead, 3.2);
      }
    }
    if (h.id === 'dora' && has('lantern') && held.u && !h.b.climb && !wasClimb && h.b.ground && !h.act && !held.l && !held.r) G.lanternUp = true;
    // the action in progress
    if (h.act) {
      h.actT += DT;
      const hitAt = h.act === 'knock' ? 0.08 : h.act === 'paint' ? 0.15 : 9;
      if (!h.hit && h.actT >= hitAt) { h.hit = true; actHit(h); }
      const len = h.act === 'knock' ? 0.34 : h.act === 'paint' ? 0.36 : 0.5;
      if (h.actT >= len) { h.act = ''; if (G.actBuf > 0 && G.mode === 'play') { G.actBuf = 0; doAct(); } }
    }
    G.actBuf = Math.max(0, G.actBuf - DT);
    if (G.mode !== 'play') return;
    h.inv = Math.max(0, h.inv - DT); f.inv = Math.max(0, f.inv - DT);
    animate(h, o, wasGround, Math.abs(h.b.x - x0));
    // safe ledge: the last solid ledge she stood on (cement, a ladder top or a lantern ledge; not a statue)
    if (h.b.ground && !h.b.climb && h.b.kb <= 0 && Math.abs(h.b.y - Math.floor((h.b.y + 1) / T) * T) < 1 && !hazardAt(h.b)) {
      const r = Math.floor((h.b.y + 1) / T), cA = Math.floor((h.b.x - HW / 2 + 2) / T), cB = Math.floor((h.b.x + HW / 2 - 2) / T);
      const st = (c: number) => { const k = ch(c, r); return k === '#' || k === '=' || k === 'H' || k === 'L'; };
      const clear = (c: number) => { for (let rr = r - 2; rr < r; rr++) { const k = ch(c, rr); if (k === '#') return false; } return ch(c, r - 1) !== '^'; };
      let a0 = cA, z0 = cB; while (a0 <= cB && !clear(a0)) a0++; while (z0 >= a0 && !clear(z0)) z0--;
      if (st(cA) && st(cB) && a0 <= z0) {
        // the run of ledge under her feet; she comes back a tile in from its ends (or on the middle of a short one)
        let a = a0, z = z0; while (a > 0 && st(a - 1) && clear(a - 1)) a--; while (z < COLS - 1 && st(z + 1) && clear(z + 1)) z++;
        const lo = a * T + (z - a >= 2 ? T : HW / 2 + 2), hi = (z + 1) * T - (z - a >= 2 ? T : HW / 2 + 2);
        const x = lo <= hi ? clamp(h.b.x, lo, hi) : (a + z + 1) * T / 2;
        // it counts once she has stood on that ledge a moment, not on a tick of a foot passing over its corner
        const k = `${r}:${a}:${z}`;
        if (!blocked(space(), x, r * T, HW, HH)) {
          G.safeC = G.safeC && G.safeC.k === k ? { k, x, y: r * T, t: G.safeC.t + DT } : { k, x, y: r * T, t: DT };
          if (G.safeC.t >= SAFE_DWELL) G.safe = { x, y: r * T };
        }
      }
    }
    else if (!h.b.ground) G.safeC = null;
    // the trail the partner walks
    const last = G.trail[G.trail.length - 1];
    if (!last || Math.hypot(last.x - h.b.x, last.y - h.b.y) >= 2 || last.a !== h.anim || last.g !== (h.b.ground || h.b.climb)) { G.trail.push({ x: h.b.x, y: h.b.y, a: h.anim, f: h.b.face, g: h.b.ground || h.b.climb }); if (G.trail.length > 1200) { const k = Math.min(G.fi, G.trail.length - 600); if (k > 0) { G.trail.splice(0, k); G.fi -= k; } } }
    follow(f);
    // Dora's reach, drawn while a lively or dizzy statue is in it
    G.reach = 0; G.push = null;
    if (h.id === 'dora' && !h.b.climb) {
      const s = target(h, KNOCK_REACH, 'knock');
      if (s && s.st !== 'frozen') G.reach = s.x >= h.b.x ? 1 : -1;
      // a dizzy one in reach: where a knock now would slide it (she turns to it, so it goes away from her)
      if (s && s.st === 'stun' && s.ground && s.pull === undefined) { const x1 = slideEnd(s, s.x === h.b.x ? h.b.face : s.x > h.b.x ? 1 : -1); G.push = { x0: s.x, x1, y: s.y }; }
    }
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
    // walking on into a side exit: the doorway takes her from just inside it, not only once she is through the wall
    else if (!b.climb && ((held.r && !held.l && b.x > W - EXIT_IN) || (held.l && !held.r && b.x < EXIT_IN)) && exitAt(b.x < W / 2 ? 0 : COLS - 1, Math.floor((b.y - 1) / T))) { /* gone */ }
    else if (b.y - bodyH(b) > H - 2) { if (!exitAt(Math.floor(b.x / T), ROWS - 1)) pit(); }
    else if (b.y < T * 0.6 && (b.climb || b.vy < 0 || b.y - HH < 0)) exitAt(Math.floor(b.x / T), 0, true);
    if (G.boss && !G.boss.on && !G.boss.done && !G.dialog) startBoss();
  }
  /** coming down just past the edge of a painted statue: she lands on it, not beside it (its top is a small target) */
  function landAssist(b: Body, S: Space, dir = 0) {
    if (b.ground || b.climb || b.vy <= 0) return;
    // a ledge corner: coming down with her feet just under the top of the wall she is pushing into, she is lifted onto it
    if (dir && !b.low) {
      const top = Math.floor(b.y / T) * T, c = Math.floor((b.x + dir * (HW / 2 + 3)) / T);
      const nx = b.x + dir * 6;
      if (b.y - top > 0.5 && b.y - top < 20 && S.solid(c, Math.floor((b.y - 1) / T)) && !S.solid(c, Math.floor((top - 1) / T)) && !blocked(S, nx, top, HW, bodyH(b))) { b.x = nx; b.y = top; b.vy = 0; return; }
    }
    const ny = b.y + Math.min(PH.maxFall, b.vy + PH.g * DT) * DT;
    for (const s of G.st) {
      if (s.st !== 'frozen') continue;
      const fb = frozenBox(s);
      if (b.y > fb.y + 0.5 || ny < fb.y) continue;
      const l = b.x - HW / 2, r = b.x + HW / 2;
      const off = r < fb.x ? fb.x - r + 1 : l > fb.x + fb.w ? fb.x + fb.w - l - 1 : 0;
      if (off && Math.abs(off) <= 16 && !blocked(S, b.x + off, b.y, HW, bodyH(b))) b.x += off;
    }
  }
  function hazardAt(b: Body) {
    const c0 = Math.floor((b.x - HW / 2 + 4) / T), c1 = Math.floor((b.x + HW / 2 - 4) / T), r = Math.floor((b.y - 4) / T);
    // rebar spikes are the low half of their tile: a jump that has just left the floor beside them clears them
    for (let c = c0; c <= c1; c++) { const k = ch(c, r); if (k === '~' || (k === '^' && b.y > r * T + 28)) return true; }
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
  const shutText = () => (G.room.mural ? 'This door is painted shut from inside. Another door in the mural leads out.' : 'A painted lotus panel, painted shut from this side for now. Come back later: the way into the mural is further on, down in the Courts.');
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
    for (const s of ents('soul')) if (s.v !== 99 && near(s.x, s.y, T * 1.6, T * 1.5)) { now['soul:' + s.id] = true; if (!G.touching['soul:' + s.id] && !P.seen.includes('soul:' + s.id) && (!G.cap || G.cap.flav || G.cap.t < 0.3)) { P.seen.push('soul:' + s.id); G.cap = { text: `A soul in the queue: “${s.line}”`, t: 3.6, who: G.lead, flav: true }; } }
    // hints: one cue where the eye already is (above the hero), only while standing in the spot
    for (const hn of ents('hint')) {
      if (b.x < hn.x * T || b.x > (hn.x + hn.w) * T || b.y < hn.y * T || b.y > (hn.y + hn.h) * T + 1) continue;
      if (hn.need && !has(hn.need)) continue;
      if (hn.lack && has(hn.lack)) continue;
      if (hn.flag && !flag(hn.flag)) continue;
      if (hn.noflag && flag(hn.noflag)) continue;
      if (hn.grab && (b.climb || ladderGrab(space(), b, hn.grab) < 0)) continue;
      // a hint for the other hero's action says to swap first, so the hint and the lead's own key never disagree
      const text = hn.by && hn.by !== G.lead ? `Tab to ${hn.by === 'dora' ? 'Dora' : 'Enzo'} first. ${hn.text}` : hn.text;
      if (!G.cap || G.cap.flav || G.cap.t < 0.3 || G.cap.text === text) G.cap = { text, t: 0.35, who: G.lead };
    }
    G.touching = now;
    // a door you stand at says what Up does
    for (const d of ents('door')) if (near(d.x, d.y, T * 0.9, T) && (!G.cap || G.cap.t < 0.3)) {
      const shut = d.inside && !flag('door:' + d.id);
      G.cap = { text: shut ? shutText() : G.lead === 'enzo' ? 'Up: Enzo reads the mural and steps in' : 'A way into the mural. Tab to Enzo, then Up.', t: 0.35, who: G.lead };
    }
  }
  /** seconds a lantern ledge stays after the light leaves it (the scene blinks it through the last of them) */
  const LIT_HOLD = 2.5;
  function lightStep() {
    // a ledge seen stays while she is in the air on her way to it: the light only runs down while she stands or climbs
    const lb = lead().b;
    if (lb.ground || lb.climb) for (let i = 0; i < G.lit.length; i++) if (G.lit[i] > 0) G.lit[i] = Math.max(0, G.lit[i] - DT);
    if (!has('lantern')) return;
    const d = G.heroes.dora.b, rad = lanternRadius(), g = G.room.grid;
    const cx = d.x, cy = d.y - 40, c0 = Math.max(0, Math.floor((cx - rad) / T)), c1 = Math.min(COLS - 1, Math.floor((cx + rad) / T)), r0 = Math.max(0, Math.floor((cy - rad) / T)), r1 = Math.min(ROWS - 1, Math.floor((cy + rad) / T));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (g[r][c] === 'L' && Math.hypot((c + 0.5) * T - cx, (r + 0.5) * T - cy) < rad) {
      // the light finds a ledge whole: every tile of its run, never half a ledge
      let a = c, z = c; while (a > 0 && g[r][a - 1] === 'L') a--; while (z < COLS - 1 && g[r][z + 1] === 'L') z++;
      for (let k = a; k <= z; k++) G.lit[r * COLS + k] = LIT_HOLD;
    }
  }
  const lanternRadius = () => (G.lanternUp ? 330 : 200);

  /* the partner walks the lead's own trail, point by point, a little way behind: he only ever goes where she went, so he
     never cuts through the air or turns up on a ledge he did not climb to. He stops only on the ground or a ladder, clear
     of her (beside her on the floor, below or above her on a ladder). When the two stand on one floor with open floor
     between, he takes the short way to her; when she comes back onto him, he steps aside */
  function follow(f: Hero) {
    const L = lead().b, S = space();
    if (G.fi > G.trail.length - 1) G.fi = G.trail.length - 1;
    const gap = P.assist && (lead().act || G.st.some((s) => s.st === 'stun')) ? 46 : 64;
    const clear = (x: number, y: number) => Math.abs(x - L.x) >= HW + 10 || (L.climb && Math.abs(y - L.y) >= HH + 4);
    const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
    const standing = !f.b.climb && onFloor(S, f.b.x, f.b.y, HW);
    const leadStands = L.ground && !L.climb;
    const sameFloor = standing && leadStands && Math.abs(f.b.y - L.y) < 2;
    // the short way: one floor, nothing between
    if (sameFloor) {
      let rem = 0; for (let k = G.fi; k < G.trail.length - 1; k++) rem += dist(G.trail[k], G.trail[k + 1]);
      if (rem > Math.abs(f.b.x - L.x) + 2 * T && walkable(f.b.x, L.x, L.y)) setTrail(line(f.b, L, 'run'));
    }
    const tr = G.trail;
    let target = -1;
    {
      let d = 0;
      for (let i = tr.length - 1; i > G.fi; i--) {
        d += dist(tr[i], tr[i - 1]); const q = tr[i - 1];
        if (d >= gap && q.g !== false && clear(q.x, q.y)) { target = i - 1; break; }
      }
    }
    // reaching that point would mean walking through her (she has turned back towards him): wait, or step aside
    if (target >= 0) {
      const q = tr[target], sf = Math.sign(f.b.x - L.x);
      if (sf && Math.sign(q.x - L.x) !== sf && Math.abs(f.b.y - L.y) < HH && Math.abs(q.y - L.y) < HH) target = -1;
    }
    if (target <= G.fi) {
      const here = tr[G.fi]; target = -1;
      const dropped = leadStands && Math.abs(L.vx) < 1 && !sameFloor && Math.abs(f.b.y - L.y) > 4 && tr.slice(G.fi).some((q) => q.g === false);
      if (sameFloor && Math.abs(f.b.x - L.x) < HW + 14) {
        // she has come back onto him: step off beside her on the side he is already on
        const mine = (Math.sign(f.b.x - L.x) || -L.face) as 1 | -1;
        for (const side of [mine, -mine]) {
          const x = clamp(L.x + side * (HW + 14), HW, W - HW);
          if (onFloor(S, x, L.y, HW) && !blocked(S, x, L.y, HW, HH) && walkable(f.b.x, x, L.y)) { setTrail(line(f.b, { x, y: L.y }, 'run')); target = G.trail.length - 1; break; }
        }
      } else if ((!standing && !f.b.climb) || here.g === false || dropped) {
        // never left in the air, and never left up on a ledge she dropped down from: on to the next ground point, or to her
        for (let k = G.fi + 1; k < tr.length; k++) if (tr[k].g !== false && clear(tr[k].x, tr[k].y)) { target = k; break; }
        // no ground ahead yet (she is still in the air): standing, he waits for her to land; already in the air, he
        // keeps to her arc at her own pace below, never drifting after her live position
        if (target < 0 && ((!standing && !f.b.climb) || tr.slice(G.fi + 1).some((q) => q.g !== false))) target = tr.length - 1;
      }
    }
    const t2 = G.trail;
    // never stop in the air: an air point is only a waypoint on her arc
    if (target >= 0) while (target < t2.length - 1 && t2[target].g === false) target++;
    // walk the trail to the target, quicker when far behind
    let left = 0; for (let k = G.fi; k < target; k++) left += dist(t2[k], t2[k + 1]);
    let budget = Math.max(520, Math.min(1400, left * 2.5)) * DT;
    const x0 = f.b.x, y0 = f.b.y;
    let airPts = 0;
    while (budget > 0 && G.fi < target) {
      const q = t2[G.fi + 1], d = dist(q, f.b);
      // along her jump arc he moves at least a point a tick, as fast as she did (the trail takes a point a tick in the air),
      // so his jumps rise and fall like hers instead of drifting through the air at a walk
      if (q.g === false && airPts < 1 && d > budget) { f.b.x = q.x; f.b.y = q.y; G.fi++; airPts++; budget = 0; break; }
      if (q.g === false) airPts++;
      if (d <= budget) { f.b.x = q.x; f.b.y = q.y; G.fi++; budget -= d; }
      else { f.b.x += (q.x - f.b.x) * budget / d; f.b.y += (q.y - f.b.y) * budget / d; budget = 0; }
    }
    const dx = f.b.x - x0, moving = Math.hypot(dx, f.b.y - y0) > 0.3;
    const tp = t2[Math.min(G.fi + (moving ? 1 : 0), t2.length - 1)];
    if (Math.abs(dx) > 0.2) f.b.face = dx > 0 ? 1 : -1; else if (!moving) f.b.face = tp.f;
    f.moving = moving;
    const a = tp.a;
    const nextAnim: Anim = a === 'climb' || a === 'climboff' ? 'climb' : !moving ? (a === 'slither' ? 'slither' : 'idle') : ['rise', 'apex', 'fall', 'double', 'pounce', 'vault', 'slither'].includes(a) ? a : 'run';
    if (nextAnim !== f.anim) { f.anim = nextAnim; f.animT = 0; } else f.animT += DT;
    f.b.climb = nextAnim === 'climb'; f.b.low = nextAnim === 'slither';
  }
  /** open floor all the way from one x to another at feet height y, nothing in the way */
  function walkable(xa: number, xb: number, y: number, h = HH) {
    const S = space(), dir = Math.sign(xb - xa);
    for (let x = xa; ; x += dir * 8) {
      if (dir > 0 ? x > xb : x < xb) x = xb;
      if (!onFloor(S, x, y, HW) || blocked(S, x, y, HW, h)) return false;
      if (x === xb || !dir) return true;
    }
  }
  /** a straight walk between two points, a point every 6 px */
  function line(a: { x: number; y: number }, b: { x: number; y: number }, an: Anim, g = true): Trail[] {
    const d = Math.hypot(b.x - a.x, b.y - a.y), k = Math.max(1, Math.ceil(d / 6)), f: 1 | -1 = b.x >= a.x ? 1 : -1, out: Trail[] = [];
    for (let i = 0; i <= k; i++) out.push({ x: a.x + (b.x - a.x) * i / k, y: a.y + (b.y - a.y) * i / k, a: an, f, g });
    return out;
  }
  function setTrail(t: Trail[]) { G.trail = t; G.fi = 0; }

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
    if (a('lantern')) return 'The Third Court has no judge: light your way on down to the Judge of the Fourth Court.';
    if (f('b1')) return 'Down to the Third Court. Wake the Lantern Boy.';
    if (G.boss && G.boss.on && !G.boss.done && G.boss.cfg.goal) return G.boss.cfg.goal;
    if (G.boss && G.boss.on && !G.boss.done) return `Beat the ${G.boss.cfg.name.replace('King', 'Judge')}: knock him from his bench (Dora, X).`;
    if (G.room.id === 'p5') return 'Climb down the ladder on the right, into the Ten Courts (↓).';
    if (G.room.area === 'park') return 'Follow Ah Ma: the gate to the Ten Courts is at the far right of the park.';
    if (G.room.area === 'c12' && !f('mark:c1a')) return 'Make a step: knock the statue onto the gold mark, then paint it.';
    if (G.room.area === 'c12' && !f('mark:c1b')) return P.visited.includes('c1b') ? 'Open the gate: freeze Ox-Head on the gold mark.' : 'On through the First Court, to the right.';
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
    G, P, events, held, key, releaseAll, tick, advanceTime, newGame, continueGame, advance, revive, swap, snapshot, goal, space, stops, can, ladderAt,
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
