// The Ship: Marina Bay Sands — the engine. Deterministic, seeded, no DOM. One fixed step is 1/60 s.
// Positions are in pixels on a 1280×720 room; a body's x is its centre and y is its feet.
import {
  ABILITY_INFO, AREA, COLS, H, ROOM, ROOMS, ROWS, START_ROOM, TALK, TILE, W,
  type Ability, type AreaId, type BossId, type Region, type RoomDef, type Side, type Who,
} from './the-ship-world.js';

export const DT = 1 / 60;
export const RUN = 230, JUMP_V = 720, G_UP = 1900, G_CUT = 4200, G_DOWN = 2100, MAXFALL = 900;
export const LADDER = 170, SWIM = 170, COYOTE = 0.1, JBUF = 0.12;
export const BW = 24, BH = 54;
export const TROLLEY_V = 330, GONDOLA_V = 200, LINE_RANGE = 330, ZIP_V = 620, HANG = 58;
export const SAVE_KEY = 'the-ship-v1';
export type Hero = 'dora' | 'enzo';
export type Mode = 'norm' | 'ladder' | 'swim';

/* ───────────── tiles ───────────── */
export interface Grid { t: string[]; things: Thing[] }
export interface Thing { id: string; k: string; c: number; r: number; x: number; y: number }
export const cellAt = (g: Grid, c: number, r: number) => g.t[r < 0 ? 0 : r >= ROWS ? ROWS - 1 : r][c < 0 ? 0 : c >= COLS ? COLS - 1 : c];
export const isSolid = (ch: string) => ch === '#' || ch === 'D' || ch === 'G';
export const isWater = (ch: string) => ch === 'w';
export const rowOf = (y: number) => Math.floor(y / TILE);
export const colOf = (x: number) => Math.floor(x / TILE);
const oneWay = (g: Grid, c: number, r: number) => { const ch = cellAt(g, c, r); return ch === '=' || (ch === 'H' && cellAt(g, c, r - 1) !== 'H'); };

/** the plain tile under a thing's letter */
const UNDER: Record<string, string> = { T: 'r', g: 'c', D: 'D', G: 'G' };
const THING = 'TgDGVEBkhi!@mdunXo';
export function buildGrid(def: RoomDef, state: 'hotel' | 'ship', opened: Record<string, boolean>): Grid {
  const src = (state === 'ship' ? def.ship ?? def.hotel : def.hotel ?? def.ship)!;
  const things: Thing[] = [];
  const t = src.map((row, r) => [...row].map((ch, c) => {
    if (!THING.includes(ch)) return ch;
    things.push({ id: `${def.id}:${c},${r}`, k: ch, c, r, x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 });
    return UNDER[ch] ?? '.';
  }).join(''));
  const g: Grid = { t, things };
  // hatches: a vertical run of D is one hatch, keyed by its top cell. A turned valve opens every gate in the room.
  const valveOpen = things.some((th) => th.k === 'V' && opened[th.id]);
  for (const th of things) {
    if (th.k === 'D' && (cellAt(g, th.c, th.r - 1) !== 'D' || th.r === 0)) {
      if (opened[th.id]) for (let r = th.r; r < ROWS && g.t[r][th.c] === 'D'; r++) setCell(g, th.c, r, '.');
    }
    if (th.k === 'G' && valveOpen) setCell(g, th.c, th.r, '.');
  }
  return g;
}
const setCell = (g: Grid, c: number, r: number, ch: string) => { g.t[r] = g.t[r].slice(0, c) + ch + g.t[r].slice(c + 1); };

/* ───────────── bodies and the shared physics step (the bot planner runs this same function) ───────────── */
export interface Body {
  x: number; y: number; vx: number; vy: number; face: number; mode: Mode; ground: boolean;
  coyote: number; jbuf: number; drop: number; bump: string;
}
export interface Inp { l: boolean; r: boolean; u: boolean; d: boolean; jump: boolean; jumpP: boolean; act?: boolean; swap?: boolean }
export const NOINP: Inp = { l: false, r: false, u: false, d: false, jump: false, jumpP: false };
export const newBody = (x: number, y: number): Body => ({ x, y, vx: 0, vy: 0, face: 1, mode: 'norm', ground: false, coyote: 0, jbuf: 0, drop: 0, bump: '' });
export const cloneBody = (b: Body): Body => ({ ...b });

function moveX(b: Body, g: Grid, dx: number) {
  let nx = b.x + dx;
  const r0 = rowOf(b.y - BH + 1), r1 = rowOf(b.y - 1);
  if (dx > 0) {
    const c = colOf(nx + BW / 2);
    for (let r = r0; r <= r1; r++) { const ch = cellAt(g, c, r); if (isSolid(ch)) { nx = c * TILE - BW / 2 - 0.01; b.bump = ch; break; } }
  } else if (dx < 0) {
    const c = colOf(nx - BW / 2);
    for (let r = r0; r <= r1; r++) { const ch = cellAt(g, c, r); if (isSolid(ch)) { nx = (c + 1) * TILE + BW / 2 + 0.01; b.bump = ch; break; } }
  }
  b.x = nx;
}
/** returns true when it landed */
function moveY(b: Body, g: Grid, dy: number, ignoreOneWay: boolean): boolean {
  let ny = b.y + dy;
  const c0 = colOf(b.x - BW / 2), c1 = colOf(b.x + BW / 2 - 0.01);
  if (dy > 0) {
    for (let r = Math.ceil(b.y / TILE - 1e-6); r * TILE <= ny; r++) {
      for (let c = c0; c <= c1; c++) {
        const ch = cellAt(g, c, r);
        if (isSolid(ch) || (!ignoreOneWay && b.drop <= 0 && oneWay(g, c, r) && b.y <= r * TILE + 0.01)) { b.y = r * TILE; b.vy = 0; return true; }
      }
    }
  } else if (dy < 0) {
    for (let r = rowOf(b.y - BH - 0.01); r >= rowOf(ny - BH); r--) {
      for (let c = c0; c <= c1; c++) if (isSolid(cellAt(g, c, r))) { ny = (r + 1) * TILE + BH + 0.01; b.vy = 0; b.y = ny; return false; }
    }
  }
  b.y = ny;
  return false;
}
const footCells = (b: Body, g: Grid) => { const r = rowOf(b.y + 1); return [cellAt(g, colOf(b.x - BW / 2), r), cellAt(g, colOf(b.x + BW / 2 - 0.01), r)]; };

/** one physics step for a walking/climbing/swimming body. Returns an event name or ''. */
export function phys(b: Body, i: Inp, g: Grid, canSwim: boolean, dt = DT): string {
  b.bump = '';
  const dir = (i.r ? 1 : 0) - (i.l ? 1 : 0);
  const c = colOf(b.x);
  let ev = '';
  if (b.mode === 'ladder') {
    const v = ((i.d ? 1 : 0) - (i.u ? 1 : 0)) * LADDER;
    if (i.jumpP) { b.mode = 'norm'; b.vy = -JUMP_V * 0.55; if (dir) b.face = dir; return 'jump'; }
    if (dir && !i.u && !i.d) { b.mode = 'norm'; b.face = dir; b.vx = 0; return ''; }
    b.vx = 0; b.vy = v;
    if (v < 0) {
      moveY(b, g, v * dt, true);
      if (cellAt(g, c, rowOf(b.y - 1)) !== 'H') { b.y = (rowOf(b.y - 1) + 1) * TILE; b.mode = 'norm'; b.ground = true; b.vy = 0; return 'climboff'; }
    } else if (v > 0) {
      const ny = b.y + v * dt;
      for (let r = Math.ceil(b.y / TILE - 1e-6); r * TILE <= ny; r++) {
        const ch = cellAt(g, c, r);
        if (isSolid(ch) || ch === '=') { b.y = r * TILE; b.mode = 'norm'; b.ground = true; b.vy = 0; return 'land'; }
      }
      b.y = ny;
      if (cellAt(g, c, rowOf(b.y - 1)) !== 'H' && cellAt(g, c, rowOf(b.y - BH / 2)) !== 'H') { b.mode = 'norm'; b.ground = false; }
    }
    return '';
  }
  if (b.mode === 'swim') {
    const dy = (i.d ? 1 : 0) - (i.u ? 1 : 0);
    b.vx = dir * SWIM; b.vy = dy * SWIM; if (dir) b.face = dir;
    moveX(b, g, b.vx * dt);
    moveY(b, g, b.vy * dt, true);
    const rc = rowOf(b.y - BH / 2);
    if (!isWater(cellAt(g, colOf(b.x), rc))) {
      if (isWater(cellAt(g, colOf(b.x), rc + 1))) b.y = (rc + 1) * TILE + 1 + BH / 2;
      else { b.mode = 'norm'; return ''; }
    }
    if (i.jumpP && !isWater(cellAt(g, colOf(b.x), rowOf(b.y - BH)))) { b.mode = 'norm'; b.vy = -JUMP_V * 0.9; b.jbuf = 0; return 'jump'; }
    return '';
  }
  // walking / jumping
  b.vx = dir * RUN; if (dir) b.face = dir;
  const rc = rowOf(b.y - BH / 2);
  // a ladder is grabbed from anywhere within 30 px of its middle, not only from its own column
  const lad = (r: number) => { if (cellAt(g, c, r) === 'H') return c; const n = b.x - c * TILE < TILE / 2 ? c - 1 : c + 1; return cellAt(g, n, r) === 'H' && Math.abs(b.x - (n * TILE + TILE / 2)) < 30 ? n : -1; };
  if (i.u && !(i.jumpP && b.ground)) { const lc = lad(rc); if (lc >= 0) { b.mode = 'ladder'; b.x = lc * TILE + TILE / 2; b.vx = b.vy = 0; b.ground = false; return 'grab'; } }
  if (i.d && !i.jumpP && b.ground) { const lc = lad(rowOf(b.y + 1)); if (lc >= 0) { b.mode = 'ladder'; b.x = lc * TILE + TILE / 2; b.y += 2; b.vx = b.vy = 0; b.ground = false; return 'grab'; } }
  if (i.jumpP) b.jbuf = JBUF; else b.jbuf = Math.max(0, b.jbuf - dt);
  if (b.ground) b.coyote = COYOTE; else b.coyote = Math.max(0, b.coyote - dt);
  if (b.jbuf > 0) {
    const feet = footCells(b, g);
    if (i.d && b.ground && !feet.some(isSolid) && feet.some((ch) => ch === '=' || ch === 'H')) { b.drop = 0.22; b.y += 1; b.ground = false; b.jbuf = 0; b.coyote = 0; }
    else if (b.coyote > 0) { b.vy = -JUMP_V; b.ground = false; b.coyote = 0; b.jbuf = 0; ev = 'jump'; }
  }
  const gr = b.vy < 0 ? (i.jump ? G_UP : G_CUT) : G_DOWN;
  b.vy = Math.min(MAXFALL, b.vy + gr * dt);
  moveX(b, g, b.vx * dt);
  const wasGround = b.ground;
  b.ground = moveY(b, g, b.vy * dt, false);
  if (b.ground && !wasGround && !ev) ev = 'land';
  b.drop = Math.max(0, b.drop - dt);
  if (isWater(cellAt(g, colOf(b.x), rowOf(b.y - BH / 2)))) {
    if (canSwim) { b.mode = 'swim'; b.vy = 0; b.ground = false; return 'splash'; }
    return 'deep';
  }
  return ev;
}

/** which mooring ring the line launcher reaches from a body, preferring the way it faces or is pushed */
export function pickRing(rings: Ring[], b: Body, want: number, from: Ring | null): Ring | null {
  const hx = b.x, hy = b.y - BH / 2;
  let best: Ring | null = null, bs = 1e9;
  for (const r of rings) {
    if (r === from || (from && r.id === from.id)) continue;
    const d = Math.hypot(r.x - hx, r.y - hy);
    if (d > LINE_RANGE) continue;
    const side = Math.sign(r.x - hx) || want;
    const score = d + (side === want ? 0 : 400) + (r.y > hy + 20 ? 200 : 0);
    if (score < bs) { bs = score; best = r; }
  }
  return best;
}

/* ───────────── world state ───────────── */
export type FoeKind = 'cart' | 'drone' | 'gull' | 'snake';
export const FOE_SIZE: Record<FoeKind, [number, number]> = { cart: [44, 52], drone: [58, 44], gull: [46, 30], snake: [50, 30] };
export interface Foe { id: string; kind: FoeKind; x: number; y: number; hx: number; hy: number; vx: number; vy: number; hp: number; face: number; st: string; t: number; hitT: number; dead: number }
export interface Boss { id: BossId; x: number; y: number; w: number; h: number; hp: number; max: number; st: string; t: number; face: number; hitT: number; n: number; ax: number; ay: number; lane: number; beamX: number; dead: number }
export interface Veh { id: string; kind: 'trolley' | 'gondola'; pts: { x: number; y: number }[]; s: number; len: number; target: number; rider: boolean; idle: number; moving: boolean }
export interface Ring { id: string; x: number; y: number }
export interface Drop { x: number; y: number; vy: number; st: string; t: number; lane: number }
export type Pose = 'idle' | 'run' | 'start' | 'skid' | 'turn' | 'rise' | 'apex' | 'fall' | 'land' | 'climb' | 'climboff' | 'wind' | 'hit'
  | 'work' | 'trolley' | 'gondola' | 'swim' | 'dive' | 'hurt' | 'ko' | 'revive' | 'aim' | 'hang' | 'pull' | 'lever';
export interface TrailPt { x: number; y: number; pose: Pose; face: number }
export interface Settings { assist: boolean; sound: boolean }
export interface Talk { key: string; lines: [Who, string][]; i: number; then?: () => void }

export interface SaveData {
  v: 1; room: string; bell: { room: string; x: number; y: number }; lead: Hero;
  woke: Partial<Record<AreaId, boolean>>; ab: Partial<Record<Ability, boolean>>; beaten: Partial<Record<BossId, boolean>>;
  opened: Record<string, boolean>; taken: Record<string, boolean>; seen: Record<string, boolean>;
  hearts: number; done: boolean; landed: boolean; time: number; settings: Settings;
}

const mulberry = (seed: number) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const BOSS_NAME: Record<BossId, string> = { keeper: 'The head housekeeper', crane: 'The window-cleaning crane', motor: 'The lift motor', bridge: "The ship's bridge", winch: 'The anchor winch' };

export class Ship {
  rnd: () => number;
  settings: Settings = { assist: true, sound: true };
  room = START_ROOM; grid!: Grid;
  lead: Hero = 'dora';
  b: Body = newBody(160, 640);
  hp = 8; hearts = 0;
  woke: Partial<Record<AreaId, boolean>> = {}; ab: Partial<Record<Ability, boolean>> = {}; beaten: Partial<Record<BossId, boolean>> = {};
  opened: Record<string, boolean> = {}; taken: Record<string, boolean> = {}; seen: Record<string, boolean> = {};
  done = false; landed = false; time = 0;
  bell = { room: START_ROOM, x: 160, y: 640 };
  safe = { x: 160, y: 640 };
  foes: Foe[] = []; boss: Boss | null = null; vehs: Veh[] = []; rings: Ring[] = []; drops: Drop[] = [];
  riding: Veh | null = null; ring: Ring | null = null; zip: Ring | null = null;
  pose: Pose = 'idle'; poseT = 0; anim = 0;
  atk = 0; atkHit = false; knock = 0; bellX = false; quiet = 0; enterT = 0; work = 0; workOn: Thing | null = null; hurt = 0; inv = 0; ko = 0; revive = 0; land = 0; turnT = 0; startT = 0;
  trail: TrailPt[] = []; fol: TrailPt = { x: 120, y: 640, pose: 'idle', face: 1 };
  talk: Talk | null = null; talkQ: Talk[] = [];
  cut: { id: string; t: number } | null = null;
  peel: { area: AreaId; t: number; dur: number; room: string } | null = null;
  msg = ''; msgT = 0; hintT: Record<string, number> = {};
  events: string[] = [];
  sign = ''; prompt = '';
  bellNear = false; title = true; frame = 0;

  constructor(seed = 1) { this.rnd = mulberry(seed); }

  /* ── derived ── */
  get maxHp() { return (this.settings.assist ? 8 : 5) + this.hearts; }
  get def() { return ROOM[this.room]; }
  stateOf(id: string): 'hotel' | 'ship' { const d = ROOM[id]; return !d.hotel ? 'ship' : !d.ship ? 'hotel' : this.woke[d.area] ? 'ship' : 'hotel'; }
  get state() { return this.stateOf(this.room); }
  posOf(id: string): [Region, number, number] {
    const d = ROOM[id];
    if (this.stateOf(id) === 'ship' && d.atShip && !this.landed) return [d.regionShip ?? 'air', d.atShip[0], d.atShip[1]];
    return [d.region ?? 'main', d.at[0], d.at[1]];
  }
  neighbour(id: string, side: Side): string | null {
    const d = ROOM[id];
    const link = this.stateOf(id) === 'ship' ? d.linkShip ?? d.link : d.link;
    if (link?.[side] && !this.landed) return link[side]!;
    const [rg, x, y] = this.posOf(id);
    const [dx, dy] = side === 'L' ? [-1, 0] : side === 'R' ? [1, 0] : side === 'U' ? [0, -1] : [0, 1];
    for (const r of ROOMS) { const [rg2, x2, y2] = this.posOf(r.id); if (rg2 === rg && x2 === x + dx && y2 === y + dy) return r.id; }
    return null;
  }
  canSwim() { return !!this.ab.dive; }
  say(text: string, t = 2.6) { this.msg = text; this.msgT = t; }
  hint(key: string, text: string, gap = 3) { if ((this.hintT[key] ?? -99) + gap > this.time) return; this.hintT[key] = this.time; this.say(text, 3.2); this.events.push('deny'); }
  queueTalk(key: string, then?: () => void) { const lines = TALK[key]; if (!lines) { then?.(); return; } const t: Talk = { key, lines, i: 0, then }; if (this.talk) this.talkQ.push(t); else this.talk = t; this.events.push('talk'); }

  /* ── new game / save ── */
  newGame() {
    const s = this.settings;
    Object.assign(this, new Ship(7));
    this.settings = s; this.title = false;
    this.hp = this.maxHp;
    this.loadRoom(START_ROOM);
    const at = this.grid.things.find((t) => t.k === '@')!;
    this.b = newBody(at.x, (at.r + 1) * TILE); this.safe = { x: this.b.x, y: this.b.y };
    this.bell = { room: START_ROOM, x: this.b.x, y: this.b.y };
    this.placeFollower();
    this.cut = { id: 'cut-intro', t: 0 };
  }
  toSave(): SaveData {
    return { v: 1, room: this.room, bell: { ...this.bell }, lead: this.lead, woke: { ...this.woke }, ab: { ...this.ab }, beaten: { ...this.beaten },
      opened: { ...this.opened }, taken: { ...this.taken }, seen: { ...this.seen }, hearts: this.hearts, done: this.done, landed: this.landed, time: this.time, settings: { ...this.settings } };
  }
  fromSave(s: SaveData) {
    if (!s || s.v !== 1 || !ROOM[s.bell?.room]) return false;
    Object.assign(this, new Ship(7));
    this.woke = s.woke; this.ab = s.ab; this.beaten = s.beaten; this.opened = s.opened; this.taken = s.taken; this.seen = s.seen;
    this.hearts = s.hearts; this.done = s.done; this.landed = s.landed; this.time = s.time; this.settings = { ...s.settings }; this.lead = s.lead;
    this.bell = s.bell; this.title = false; this.hp = this.maxHp;
    this.loadRoom(s.bell.room);
    this.b = newBody(s.bell.x, s.bell.y); this.safe = { x: s.bell.x, y: s.bell.y }; this.bellNear = true;
    this.placeFollower();
    return true;
  }

  /* ── rooms ── */
  loadRoom(id: string) {
    this.room = id; this.seen[id] = true; this.eaten = new Set();
    this.grid = buildGrid(ROOM[id], this.stateOf(id), this.opened);
    this.foes = []; this.vehs = []; this.rings = []; this.drops = []; this.boss = null; this.riding = null; this.ring = null; this.zip = null;
    for (const th of this.grid.things) {
      const kind = ({ m: 'cart', d: 'drone', u: 'gull', n: 'snake' } as Record<string, FoeKind>)[th.k];
      if (kind) {
        const fy = kind === 'gull' ? th.y : this.floorBelow(th.c, th.r);
        this.foes.push({ id: th.id, kind, x: th.x, y: fy, hx: th.x, hy: fy, vx: 0, vy: 0, hp: kind === 'drone' || kind === 'snake' ? 2 : 1, face: -1, st: 'walk', t: this.rnd() * 1.5, hitT: 0, dead: 0 });
      }
      if (th.k === 'o') this.rings.push({ id: th.id, x: th.x, y: th.y });
      if (th.k === 'T') this.vehs.push(this.trolley(th));
      if (th.k === 'g') this.vehs.push(this.gondola(th));
      if (th.k === 'X') {
        const bid = ROOM[id].boss!;
        if (!this.beaten[bid]) this.boss = this.makeBoss(bid, th);
      }
    }
  }
  floorBelow(c: number, r: number) { for (let rr = r + 1; rr < ROWS; rr++) { const ch = cellAt(this.grid, c, rr); if (isSolid(ch) || ch === '=') return rr * TILE; } return (r + 1) * TILE; }
  trolley(th: Thing): Veh {
    let c0 = th.c, c1 = th.c; const row = this.grid.t[th.r];
    while (c0 > 0 && row[c0 - 1] === 'r') c0--;
    while (c1 < COLS - 1 && row[c1 + 1] === 'r') c1++;
    const y = (th.r + 1) * TILE;
    const pts = [{ x: c0 * TILE + 20, y }, { x: c1 * TILE + 20, y }];
    const len = pts[1].x - pts[0].x, s = th.x - pts[0].x;
    return { id: th.id, kind: 'trolley', pts, s, len, target: s, rider: false, idle: 0, moving: false };
  }
  gondola(th: Thing): Veh {
    const pts = [{ x: th.x, y: th.y + 100 }]; let c = th.c, r = th.r; const seen = new Set([`${c},${r}`]);
    for (;;) {
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [c + dx, r + dy]).find(([x, y]) => y >= 0 && y < ROWS && x >= 0 && x < COLS && this.grid.t[y][x] === 'c' && !seen.has(`${x},${y}`));
      if (!nb) break; [c, r] = nb; seen.add(`${c},${r}`); pts.push({ x: c * TILE + 20, y: r * TILE + 20 + 100 });
    }
    let len = 0; for (let k = 1; k < pts.length; k++) len += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y);
    return { id: th.id, kind: 'gondola', pts, s: 0, len, target: 0, rider: false, idle: 0, moving: false };
  }
  vehPos(v: Veh) {
    let s = v.s;
    for (let k = 1; k < v.pts.length; k++) {
      const a = v.pts[k - 1], b = v.pts[k], d = Math.hypot(b.x - a.x, b.y - a.y);
      if (s <= d || k === v.pts.length - 1) { const f = d ? Math.min(1, s / d) : 0; return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f }; }
      s -= d;
    }
    return v.pts[0];
  }
  makeBoss(id: BossId, th: Thing): Boss {
    const A = this.settings.assist;
    const size: Record<BossId, [number, number]> = { keeper: [96, 100], crane: [150, 120], motor: [170, 230], bridge: [150, 170], winch: [130, 150] };
    const [w, h] = size[id];
    const max = id === 'motor' || id === 'winch' ? 3 : A ? 4 : 5;
    const y = id === 'crane' ? 300 : this.floorBelow(th.c, th.r);
    return { id, x: th.x, y, w, h, hp: max, max, st: 'idle', t: 1.2, face: -1, hitT: 0, n: 0, ax: 640, ay: 560, lane: -1, beamX: -1, dead: 0 };
  }
  placeFollower() { this.trail = []; this.fol = { x: this.b.x - this.b.face * 44, y: this.b.y, pose: 'idle', face: this.b.face }; }

  /* ── one fixed step ── */
  step(i: Inp) {
    this.frame++;
    this.events.length = 0;
    if (this.title) return;
    if (this.msgT > 0) this.msgT -= DT;
    if (this.cut) { this.cut.t += DT; this.quiet = 0.35; if ((i.jumpP || i.act) && this.cut.t > 0.8) this.endCut(); return; }
    if (this.talk) { this.quiet = 0.35; if ((i.jumpP || i.act) && this.talk) { this.talk.i++; this.events.push('talk'); if (this.talk.i >= this.talk.lines.length) { const t = this.talk; this.talk = this.talkQ.shift() ?? null; t.then?.(); } } return; }
    if (this.peel) { this.peel.t += DT; if (this.peel.t >= this.peel.dur) this.finishPeel(); return; }
    if (this.done && !this.landed) return;
    if (this.quiet > 0) { this.quiet -= DT; i = { ...i, jumpP: false, act: false, jump: i.jump && this.b.mode !== 'ladder' ? false : i.jump }; }
    this.time += DT;
    this.anim += DT;
    this.inv = Math.max(0, this.inv - DT); this.enterT = Math.max(0, this.enterT - DT);
    if (this.ko > 0) { this.ko -= DT; this.pose = 'ko'; if (this.ko <= 0) this.respawn(); return; }
    if (this.revive > 0) { this.revive -= DT; this.pose = 'revive'; this.updateWorld(); return; }
    if (i.swap) this.trySwap();
    this.updateHero(i);
    this.updateWorld();
    this.checkExits();
    this.updateFollower();
  }

  trySwap() {
    const b = this.b;
    if (this.riding || this.ring || this.zip || this.work > 0 || this.hurt > 0 || !(b.ground || b.mode !== 'norm')) { this.hint('swap', 'Land first, then swap.', 1.5); return; }
    // the two trade roles where they stand: the leader's body stays put, so a swap never drops anyone off a ladder
    this.lead = this.lead === 'dora' ? 'enzo' : 'dora';
    this.trail = [];
    this.events.push('swap');
    this.say(this.lead === 'dora' ? 'Dora leads: X swings the suitcase.' : "Enzo leads: X works valves, hatches and breakers.", 2);
  }
  overlapsSolid(b: Body) {
    for (let r = rowOf(b.y - BH + 1); r <= rowOf(b.y - 1); r++) for (let c = colOf(b.x - BW / 2); c <= colOf(b.x + BW / 2 - 0.01); c++) if (isSolid(cellAt(this.grid, c, r))) return true;
    return false;
  }

  updateHero(i: Inp) {
    const b = this.b, A = this.settings.assist;
    this.prompt = '';
    if (this.hurt > 0) { this.hurt -= DT; const f = b.face; const p = phys(b, this.knock && b.mode === 'norm' ? { ...NOINP, l: this.knock < 0, r: this.knock > 0 } : NOINP, this.grid, this.canSwim()); b.face = f; if (p === 'deep') this.deep(); this.pose = 'hurt'; return; }
    if (this.work > 0) {
      this.work -= DT; this.pose = 'work';
      if (this.work <= 0 && this.workOn) { const th = this.workOn; this.workOn = null; this.finishWork(th); }
      return;
    }
    // riding a trolley or gondola
    if (this.riding) {
      const v = this.riding, p = this.vehPos(v);
      b.x = p.x; b.y = p.y; b.vx = b.vy = 0; b.mode = 'norm'; b.ground = true;
      this.pose = v.kind === 'trolley' ? 'trolley' : 'gondola';
      const atEnd = !v.moving;
      if (i.jumpP) { this.leaveVeh(); b.vy = v.kind === 'trolley' ? -JUMP_V * 0.85 : -JUMP_V * 0.6; b.ground = false; this.events.push('jump'); return; }
      if (atEnd && (i.l || i.r)) { this.leaveVeh(); return; }
      if (atEnd && i.act) { v.target = v.target === 0 ? v.len : 0; v.moving = true; this.events.push('ride'); }
      if (atEnd) this.prompt = 'Space: hop off · X: ride back';
      return;
    }
    if (this.zip) {
      const z = this.zip, dx = z.x - b.x, dy = z.y + HANG - b.y, d = Math.hypot(dx, dy);
      if (d < ZIP_V * DT) { b.x = z.x; b.y = z.y + HANG; this.ring = z; this.zip = null; this.events.push('clank'); }
      else { b.x += dx / d * ZIP_V * DT; b.y += dy / d * ZIP_V * DT; }
      b.vx = b.vy = 0; this.pose = 'pull'; return;
    }
    if (this.ring) {
      const r = this.ring; b.x = r.x; b.y = r.y + HANG; b.vx = b.vy = 0; b.ground = false; b.mode = 'norm';
      if (i.l) b.face = -1; if (i.r) b.face = 1;
      this.pose = 'hang';
      if (i.jumpP) { this.ring = null; b.vy = -JUMP_V * 0.8; this.events.push('jump'); return; }
      if (i.d) { this.ring = null; b.vy = 0; return; }
      if (i.act) { const n = this.pickRing(r, i); if (n) { this.zip = n; this.ring = null; this.events.push('line'); } else this.hint('noring', 'No mooring ring in reach that way.', 1.5); }
      else this.prompt = this.pickRing(r, i) ? 'X: next ring · Space: jump off' : 'Space: jump off · Down: let go';
      return;
    }
    // X: machines first, then vehicles, then rings, then the swing
    const near = this.nearMachine();
    const fight = this.foeInReach();
    const veh = fight ? null : this.nearVeh();
    // a foe in swing reach takes X before the line launcher, so Dora can fight under a mooring ring
    const ring = this.lead === 'dora' && this.ab.line && !fight ? this.pickRing(null, i) : null;
    if (near) this.prompt = this.machinePrompt(near);
    else if (veh) this.prompt = this.ab[veh.kind] ? `X: ride the ${veh.kind}` : '';
    else if (ring && this.atk <= 0) this.prompt = 'X: fire the line';
    else if (this.boss && this.boss.dead <= 0 && this.bossWeak(this.boss)) {
      const part = this.bossWeak(this.boss)!, close = Math.abs(part.x - b.x) < part.w / 2 + 70;
      const where = ({ keeper: 'she is dizzy', crane: 'the motor box is open', motor: 'the brake is open', bridge: 'the eye is down', winch: this.boss.st === 'bite' ? 'the clutch lever is free' : 'the brake valve is free' } as Record<BossId, string>)[this.boss.id];
      this.prompt = !close ? `Quick, ${where}: get next to it!` : this.boss.id === 'motor' && this.lead !== 'enzo' ? 'The brake is open: Tab to Enzo, then X!' : 'Now! X to hit it!';
    }
    else if (!this.boss && !fight && this.grid.things.some((t) => t.k === 'B' && Math.abs(t.x - b.x) < 60 && Math.abs(t.y - (b.y - 20)) < 70)) this.prompt = 'X: ring the bell to save';
    if (i.act && this.atk <= 0) {
      // a breaker still guarded by its boss only gives the hint, and X still swings (the keeper is dizzy right beside it)
      const guarded = near?.k === 'E' && !!this.boss && !this.woke[this.def.area];
      if (near && !guarded) { this.useMachine(near); return; }
      if (near) this.useMachine(near);
      if (veh) { this.boardVeh(veh); return; }
      const bell = this.grid.things.find((t) => t.k === 'B' && Math.abs(t.x - b.x) < 60 && Math.abs(t.y - (b.y - 20)) < 70);
      if (bell && !fight && !this.boss) { this.bellNear = false; this.bellX = true; return; }
      if (ring) { this.zip = ring; this.events.push('line'); return; }
      if (this.ab.line && this.lead === 'enzo' && this.rings.length && this.rings.some((r) => Math.hypot(r.x - b.x, r.y - (b.y - BH / 2)) < LINE_RANGE)) this.hint('enzoline', "The line launcher is Dora's. Tab to swap.");
      this.atk = 0.3; this.atkHit = false; this.events.push('swing');
    }
    if (this.atk > 0) { this.atk -= DT; if (!this.atkHit && this.atk < 0.22) this.attackHits(); }
    const was = { ground: b.ground, mode: b.mode, face: b.face, vx: b.vx };
    const ev = phys(b, i, this.grid, this.canSwim());
    if (ev === 'deep') { this.deep(); return; }
    if (ev === 'land') { this.land = 0.12; this.events.push('land'); }
    if (ev === 'jump' || ev === 'splash' || ev === 'climboff') this.events.push(ev);
    if (b.bump === 'D') this.hint('hatch', this.lead === 'enzo' ? 'A rusted hatch. Face it and press X to open it.' : "A rusted ship's hatch. Enzo's spanner opens it: press Tab to swap, then X.");
    if (b.bump === 'G') this.hint('gate', 'The sluice gate is shut tight. Its valve must be somewhere in this room.');
    // hazards and safe ledges
    const feetCells = footCells(b, this.grid), bodyCell = cellAt(this.grid, colOf(b.x), rowOf(b.y - 6));
    if (bodyCell === '^' || (b.ground && feetCells.includes('^'))) { this.hazard(); return; }
    if (b.ground && b.mode === 'norm' && feetCells.every((c) => isSolid(c) || c === '=' || c === 'H') && !this.nearHazard(b)) this.safe = { x: b.x, y: b.y };
    // pose
    this.land = Math.max(0, this.land - DT);
    if (b.face !== was.face && b.ground) this.turnT = 0.1;
    if (b.ground && was.vx === 0 && b.vx !== 0) this.startT = 0.08;
    this.turnT = Math.max(0, this.turnT - DT); this.startT = Math.max(0, this.startT - DT);
    if (this.atk > 0) this.pose = this.atk > 0.22 ? 'wind' : 'hit';
    else if (b.mode === 'ladder') this.pose = 'climb';
    else if (ev === 'climboff') { this.pose = 'climboff'; this.poseT = 0.15; }
    else if (b.mode === 'swim') this.pose = b.vy > 0 ? 'dive' : 'swim';
    else if (!b.ground) this.pose = b.vy < -150 ? 'rise' : b.vy < 150 ? 'apex' : 'fall';
    else if (this.poseT > 0) this.poseT -= DT;
    else if (this.land > 0) this.pose = 'land';
    else if (this.turnT > 0) this.pose = 'turn';
    else if (b.vx === 0 && was.vx !== 0) { this.pose = 'skid'; this.poseT = 0.08; }
    else if (this.startT > 0) this.pose = 'start';
    else this.pose = b.vx !== 0 ? 'run' : 'idle';
    void A;
  }
  nearHazard(b: Body) { const r = rowOf(b.y + 1), c = colOf(b.x); for (let dc = -2; dc <= 2; dc++) if (cellAt(this.grid, c + dc, r) === '^' || cellAt(this.grid, c + dc, r - 1) === '^') return true; return false; }

  pickRing(from: Ring | null, i: Inp): Ring | null { return pickRing(this.rings, this.b, i.l ? -1 : i.r ? 1 : this.b.face, from); }

  /* ── machines: valves, hatches, breakers ── */
  nearMachine(): Thing | null {
    const b = this.b;
    if (!b.ground) return null;
    for (const th of this.grid.things) {
      if (th.k === 'V' || th.k === 'E') { if (Math.abs(th.x - b.x) < 72 && Math.abs(th.y - (b.y - 20)) < 70) return th; }
      if (th.k === 'D' && !this.opened[th.id] && (th.r === 0 || this.grid.t[th.r - 1]?.[th.c] !== 'D')) {
        let r1 = th.r; while (r1 + 1 < ROWS && this.grid.t[r1 + 1][th.c] === 'D') r1++;
        const left = th.c * TILE, right = left + TILE;
        if (b.y > th.r * TILE && b.y <= (r1 + 1) * TILE + 2 && (Math.abs(b.x - left) < 50 || Math.abs(b.x - right) < 50)) return th;
      }
    }
    return null;
  }
  machinePrompt(th: Thing) {
    if (th.k === 'V') return this.opened[th.id] ? '' : this.lead === 'enzo' ? 'X: turn the valve' : 'A valve: Tab to Enzo';
    if (th.k === 'D') return this.lead === 'enzo' ? 'X: open the hatch' : 'A hatch: Tab to Enzo';
    const d = this.def;
    if (this.woke[d.area] || (this.boss && !this.boss.dead)) return '';
    return this.lead === 'enzo' ? (d.id === 'p5' ? 'X: throw the master breaker' : d.id === 's4' ? 'X: start the pump' : 'X: throw the breaker') : 'Breaker: Tab to Enzo';
  }
  useMachine(th: Thing) {
    const d = this.def;
    if (th.k === 'V' && this.opened[th.id]) { this.hint('valvedone', 'The valve is open. The gate is up.'); return; }
    if (th.k === 'E') {
      if (this.woke[d.area]) { this.hint('awake', `${AREA[d.area].short} is already awake.`); return; }
      if (d.boss && !this.beaten[d.boss]) { this.hint('guard', `${BOSS_NAME[d.boss]} won't let anyone near the breaker. Stop it first.`); return; }
    }
    if (this.lead !== 'enzo') {
      const what = th.k === 'V' ? 'Valves' : th.k === 'D' ? 'Hatches' : 'Breakers';
      this.hint('enzojob', `${what} are Enzo's job. Press Tab to swap to him, then X.`);
      if (th.k === 'V' && !this.seen['talk:valveHint']) { this.seen['talk:valveHint'] = true; this.queueTalk('valveHint'); }
      return;
    }
    this.work = 0.8; this.workOn = th; this.b.vx = 0; this.events.push('wrench');
    this.b.face = th.x >= this.b.x ? 1 : -1;
  }
  finishWork(th: Thing) {
    if (th.k === 'V') { this.opened[th.id] = true; this.grid = buildGrid(this.def, this.state, this.opened); this.events.push('open'); this.say('The sluice gate grinds open.'); }
    if (th.k === 'D') { this.opened[th.id] = true; this.grid = buildGrid(this.def, this.state, this.opened); this.events.push('open'); this.say('The hatch swings open.'); }
    if (th.k === 'E') {
      const area = this.def.area;
      if (area === 'sky' && !this.seen['warn:sky']) { this.seen['warn:sky'] = true; this.queueTalk('beat_bridge'); return; }
      this.startPeel(area);
    }
  }
  startPeel(area: AreaId) { this.peel = { area, t: 0, dur: 2.4, room: this.room }; this.events.push('peel'); }
  finishPeel() {
    const area = this.peel!.area; this.peel = null;
    this.woke[area] = true;
    const keep = { x: this.b.x, y: this.b.y };
    this.loadRoom(this.room);
    this.b = newBody(keep.x, keep.y); this.b.face = 1;
    this.unstick(this.b);
    this.safe = { x: this.b.x, y: this.b.y };
    this.placeFollower();
    if (area === 'sky') {
      this.cut = { id: 'cut-liftoff', t: 0 };
      this.bell = { room: this.room, x: this.b.x, y: this.b.y };
      this.events.push('save');
    } else this.queueTalk(`peel_${area}`);
  }
  /** after a map change, lift a body out of anything solid and onto a floor */
  unstick(b: Body) {
    for (let k = 0; k < 40 && this.overlapsSolid(b); k++) b.y -= TILE / 2;
    b.mode = 'norm'; b.vy = 0;
    for (let k = 0; k < 120; k++) { const was = b.y; if (moveY(b, this.grid, 8, false)) { b.ground = true; break; } if (b.y === was || b.y > H) break; }
    if (b.y > H || !b.ground) { const bell = this.grid.things.find((t) => t.k === 'B'); if (bell) { b.x = bell.x; b.y = this.floorBelow(bell.c, bell.r); b.ground = true; } }
  }
  endCut() {
    const id = this.cut!.id; this.cut = null;
    if (id === 'cut-intro') this.queueTalk('intro');
    if (id === 'cut-liftoff') this.queueTalk('liftoff');
    if (id === 'cut-home') {
      this.queueTalk('ending', () => { this.done = true; this.events.push('done'); });
    }
  }
  /** after the ending: keep exploring with the ship back on its towers */
  keepExploring() {
    this.landed = true; this.woke.sky = true;
    this.loadRoom('p5');
    const bell = this.grid.things.find((t) => t.k === 'B')!;
    this.b = newBody(bell.x, this.floorBelow(bell.c, bell.r)); this.safe = { x: this.b.x, y: this.b.y };
    this.bell = { room: 'p5', x: this.b.x, y: this.b.y };
    this.hp = this.maxHp; this.placeFollower();
  }

  /* ── vehicles ── */
  nearVeh(): Veh | null {
    const b = this.b;
    if (!b.ground || b.mode !== 'norm') return null;
    for (const v of this.vehs) { const p = this.vehPos(v); if (!v.moving && Math.abs(p.x - b.x) < 80 && Math.abs(p.y - b.y) < 64) return v; }
    return null;
  }
  boardVeh(v: Veh) {
    if (!this.ab[v.kind]) {
      this.hint('chain', v.kind === 'trolley' ? 'The trolley is chained to its rail. The head housekeeper keeps the key.' : 'The gondola needs a safety harness. The window-cleaning crane has one.');
      return;
    }
    this.riding = v; v.rider = true; v.target = v.s < v.len / 2 ? v.len : 0; v.moving = true; this.events.push('ride');
  }
  leaveVeh() { if (this.riding) { this.riding.rider = false; this.riding.idle = 0; this.riding = null; } }

  /* ── combat ── */
  foeInReach() {
    const b = this.b, reach = this.lead === 'dora' ? 54 : 42;
    const ax0 = b.face > 0 ? b.x - BW / 2 : b.x - reach, ax1 = b.face > 0 ? b.x + reach : b.x + BW / 2, ay0 = b.y - BH - 10, ay1 = b.y + 4;
    return this.foes.some((f) => { if (f.dead || f.hp <= 0) return false; const [w, h] = FOE_SIZE[f.kind]; return f.x + w / 2 > ax0 && f.x - w / 2 < ax1 && f.y > ay0 && f.y - h < ay1; });
  }
  attackHits() {
    const b = this.b, reach = this.lead === 'dora' ? 54 : 42;
    const ax0 = b.face > 0 ? b.x - BW / 2 : b.x - reach, ax1 = b.face > 0 ? b.x + reach : b.x + BW / 2, ay0 = b.y - BH - 10, ay1 = b.y + 4;
    const hit = (x: number, y: number, w: number, h: number) => x + w / 2 > ax0 && x - w / 2 < ax1 && y > ay0 && y - h < ay1;
    for (const f of this.foes) {
      if (f.dead || f.hitT > 0) continue;
      const [w, h] = FOE_SIZE[f.kind];
      if (hit(f.x, f.y, w, h)) {
        this.atkHit = true; f.hp--; f.hitT = 0.3; f.x += b.face * 24; this.events.push('hit');
        if (f.hp <= 0) { f.dead = 0.6; this.events.push('break'); }
        else if (f.kind === 'drone' || f.kind === 'snake') { f.st = 'walk'; f.t = 0.6; }
      }
    }
    const B = this.boss;
    if (B && !B.dead && B.hitT <= 0) {
      const part = this.bossWeak(B);
      if (part && hit(part.x, part.y, part.w, part.h)) {
        this.atkHit = true;
        if (B.id === 'motor') {
          if (this.lead !== 'enzo') { this.hint('brake', "The brake bolts need a spanner. Tab to Enzo!"); return; }
          this.damageBoss(B);
        } else if (B.id === 'winch') {
          if (B.st === 'bite' && this.lead !== 'dora') { this.hint('clutch', "The clutch lever wants a good whack with Dora's suitcase. Tab to Dora!"); return; }
          if (B.st === 'bite') { B.st = 'clutch'; B.t = this.settings.assist ? 8 : 5; this.events.push('clank'); if (!this.seen['talk:winch_brake']) { this.seen['talk:winch_brake'] = true; this.queueTalk('winch_brake'); } else this.say('Clutch free! Enzo: the brake valve.'); }
          else if (B.st === 'clutch') { if (this.lead !== 'enzo') this.hint('winchbrake', 'The brake valve is a spanner job. Tab to Enzo!'); else this.damageBoss(B); }
        } else this.damageBoss(B);
      } else if (part) { if (Math.abs(part.x - b.x) < 320) this.hint('bossclose', 'Closer! Stand right next to the open part and swing.', 1.5); }
      else if (hit(B.x, B.y, B.w, B.h)) { this.atkHit = true; this.events.push('clank'); this.hint('bossarmour', this.bossTip(B), 4); }
    }
  }
  bossTip(B: Boss) {
    return ({ keeper: 'Too busy to notice. Make her charge into a wall, then swing while she is dizzy.', crane: 'Wait for the slam: the motor box pops open.', motor: 'Dodge the counterweights. The brake opens after three drops.',
      bridge: 'Jump the beam. When the eye leans down for a look, bop it.', winch: 'When the anchor bites the deck, hit the clutch lever at the winch.' } as Record<BossId, string>)[B.id];
  }
  /** the part of a boss you can hit right now, or null */
  bossWeak(B: Boss): { x: number; y: number; w: number; h: number } | null {
    if (B.id === 'keeper') return B.st === 'stun' ? B : null;
    if (B.id === 'crane') return B.st === 'open' ? { x: B.x, y: B.y, w: B.w, h: B.h } : null;
    if (B.id === 'motor') return B.st === 'brake' ? { x: B.x + 30, y: B.y - 10, w: B.w + 40, h: 120 } : null;
    if (B.id === 'bridge') return B.st === 'peer' ? { x: B.x + 30, y: B.y, w: 110, h: 90 } : null;
    if (B.id === 'winch') return B.st === 'bite' || B.st === 'clutch' ? { x: B.x - 50, y: B.y, w: 200, h: 120 } : null;
    return null;
  }
  damageBoss(B: Boss) {
    B.hp--; B.hitT = 0.5; this.events.push('bosshit');
    // one hit per opening: every boss closes up again when struck, so each heart is its own small fight
    if (B.id === 'motor' || B.id === 'winch') { B.st = B.id === 'motor' ? 'idle' : 'swing'; B.t = B.id === 'motor' ? 1.5 : 0; B.n = 0; }
    else if (B.id === 'keeper') { B.st = 'back'; B.face = Math.sign(this.b.x - B.x) || B.face; B.t = 1.2; }
    else if (B.id === 'crane') { B.st = 'rise'; }
    else if (B.id === 'bridge') { B.st = 'idle'; B.t = 1.5; }
    if (B.hp <= 0) { B.dead = 1.6; B.st = 'broken'; this.events.push('bossdown'); }
  }
  bossDefeated(B: Boss) {
    this.beaten[B.id] = true; this.boss = null;
    const d = this.def;
    const item = AREA[d.area].item && d.item ? d.item : undefined;
    if (B.id === 'winch') { this.cut = { id: 'cut-home', t: 0 }; return; }
    if (B.id === 'bridge') { this.foes = this.foes.filter((f) => f.id !== 'summon'); this.say('The bridge is quiet. The master breaker is free: a job for Enzo.', 4); return; }
    this.queueTalk(`beat_${B.id}`, () => { if (item) this.gain(item); });
    if (!item) this.say('Now the breaker. That is a job for Enzo.', 4);
  }
  gain(a: Ability) { this.ab[a] = true; this.taken[`ab:${a}`] = true; this.events.push('pickup'); this.say(`${ABILITY_INFO[a].name}! ${ABILITY_INFO[a].how}`, 6); }
  damage(n = 1, from = 0) {
    if (this.inv > 0 || this.ko > 0) return;
    this.hp -= n; this.inv = this.settings.assist ? 1.8 : 1.2; this.events.push('hurt');
    this.leaveVeh(); this.ring = null; this.zip = null; this.work = 0; this.workOn = null;
    if (this.hp <= 0) { this.hp = 0; this.ko = 1.6; this.events.push('ko'); return; }
    this.hurt = 0.25; if (from) this.b.face = from > this.b.x ? 1 : -1; this.knock = from ? -this.b.face : 0;
  }
  hazard() {
    const A = this.settings.assist;
    this.damage(1); this.inv = Math.max(this.inv, 1);
    if (this.hp > 0) this.returnToLedge();
    void A;
  }
  fall() {
    this.events.push('fall');
    if (!this.settings.assist) this.damage(1);
    this.inv = Math.max(this.inv, 1);
    if (this.hp > 0) { this.returnToLedge(); this.say(this.def.outside && this.posOf(this.room)[0] === 'air' ? 'The gulls squawk. Back on the last ledge.' : 'Back on the last ledge.', 1.8); }
  }
  deep() { this.hint('deep', 'Too deep to swim down without proper pool goggles.', 2); this.returnToLedge(); }
  returnToLedge() { this.b = newBody(this.safe.x, this.safe.y); this.b.ground = true; this.hurt = 0; this.leaveVeh(); this.ring = null; this.zip = null; this.placeFollower(); this.events.push('return'); }
  respawn() {
    this.hp = this.maxHp; this.inv = 1.5;
    this.loadRoom(this.bell.room);
    this.b = newBody(this.bell.x, this.bell.y); this.b.ground = true; this.safe = { ...this.bell };
    this.placeFollower(); this.revive = 0.8; this.events.push('revive');
  }

  /* ── foes, bosses, pickups ── */
  updateWorld() {
    const b = this.b, A = this.settings.assist, k = A ? 0.75 : 1;
    // vehicles: move to their target; an empty one comes to the end nearer the leader
    for (const v of this.vehs) {
      if (v.moving) {
        const sp = (v.kind === 'trolley' ? TROLLEY_V : GONDOLA_V) * DT, d = v.target - v.s;
        if (Math.abs(d) <= sp) { v.s = v.target; v.moving = false; v.idle = 0; if (v.rider) this.events.push('stop'); } else v.s += Math.sign(d) * sp;
      } else if (!v.rider) {
        v.idle += DT;
        const a = this.vehPosAt(v, 0), z = this.vehPosAt(v, v.len);
        const da = Math.hypot(a.x - b.x, a.y - b.y), dz = Math.hypot(z.x - b.x, z.y - b.y);
        const want = da < dz ? 0 : v.len;
        if (v.idle > 0.6 && want !== v.s && Math.min(da, dz) < 220) { v.target = want; v.moving = true; }
      }
    }
    // foes
    for (const f of this.foes) {
      if (f.dead > 0) { f.dead -= DT; continue; }
      if (f.dead < 0 || f.hp <= 0) continue;
      f.hitT = Math.max(0, f.hitT - DT); f.t -= DT;
      const dx = b.x - f.x, adx = Math.abs(dx), sameLevel = Math.abs(b.y - f.y) < 70;
      if (f.kind === 'cart' || f.kind === 'drone') {
        if (f.st === 'walk') {
          const sp = (f.kind === 'cart' ? 60 : 50) * k;
          if (f.face === 0) f.face = -1;
          const nx = f.x + f.face * sp * DT, [w] = FOE_SIZE[f.kind];
          const front = colOf(nx + f.face * w / 2), r = rowOf(f.y - 10), below = rowOf(f.y + 1);
          const ground = cellAt(this.grid, front, below);
          if (isSolid(cellAt(this.grid, front, r)) || !(isSolid(ground) || ground === '=') || nx < 30 || nx > W - 30) f.face = -f.face as number; else f.x = nx;
          if (f.kind === 'drone' && sameLevel && adx < 210 && f.t <= 0) { f.st = 'wind'; f.t = A ? 0.7 : 0.45; f.face = Math.sign(dx) || 1; }
        } else if (f.st === 'wind') { if (f.t <= 0) { f.st = 'lunge'; f.t = 0.35; } }
        else if (f.st === 'lunge') {
          const nx = f.x + f.face * 380 * k * DT, [w] = FOE_SIZE.drone;
          const front = colOf(nx + f.face * w / 2), ground = cellAt(this.grid, front, rowOf(f.y + 1));
          if (!isSolid(cellAt(this.grid, front, rowOf(f.y - 10))) && (isSolid(ground) || ground === '=') && nx > 30 && nx < W - 30) f.x = nx;
          if (f.t <= 0) { f.st = 'walk'; f.t = 1.4; }
        }
      } else if (f.kind === 'gull') {
        if (f.st === 'walk') { f.x = f.hx + Math.sin(this.anim * 0.9 + f.hx) * 90; f.y = f.hy + Math.sin(this.anim * 2.1) * 14; f.face = Math.cos(this.anim * 0.9 + f.hx) > 0 ? 1 : -1;
          if (adx < 170 && b.y > f.y + 40 && f.t <= 0) { f.st = 'dive'; f.vx = dx; f.vy = b.y - BH / 2 - f.y; const d = Math.hypot(f.vx, f.vy); f.vx *= 260 * k / d; f.vy *= 260 * k / d; f.t = 1.1; f.face = Math.sign(dx) || 1; } }
        else if (f.st === 'dive') { f.x += f.vx * DT; f.y += f.vy * DT; if (f.t <= 0) { f.st = 'back'; f.t = 1.6; } }
        else { f.x += (f.hx - f.x) * 2 * DT; f.y += (f.hy - f.y) * 2 * DT; if (f.t <= 0) { f.st = 'walk'; f.t = 1.2; } }
      } else if (f.kind === 'snake') {
        f.face = Math.sign(dx) || f.face;
        if (f.st === 'walk' && sameLevel && adx < 130 && f.t <= 0) { f.st = 'wind'; f.t = A ? 0.65 : 0.4; }
        else if (f.st === 'wind' && f.t <= 0) { f.st = 'lunge'; f.t = 0.3; }
        else if (f.st === 'lunge') { if (f.t <= 0) { f.st = 'back'; f.t = 0.4; } }
        else if (f.st === 'back' && f.t <= 0) { f.st = 'walk'; f.t = 1; }
      }
      // touching a foe hurts
      const [w, h] = FOE_SIZE[f.kind];
      const reach = f.kind === 'snake' && f.st === 'lunge' ? 46 : 0;
      const fx0 = f.x - w / 2 - (f.face < 0 ? reach : 0), fx1 = f.x + w / 2 + (f.face > 0 ? reach : 0);
      if (!this.riding && this.enterT <= 0 && b.x + BW / 2 > fx0 && b.x - BW / 2 < fx1 && b.y > f.y - h && b.y - BH < f.y) this.damage(1, f.x);
    }
    this.foes = this.foes.filter((f) => f.hp > 0 || f.dead > 0);
    if (this.boss) this.updateBoss(this.boss);
    // pickups, bells, signs
    this.sign = '';
    let atBell = this.bellX; this.bellX = false;
    let signIdx = 0;
    const signs = (this.state === 'ship' ? this.def.signsShip ?? this.def.signs : this.def.signs) ?? [];
    for (const th of this.grid.things) {
      const near = Math.abs(th.x - b.x) < 34 && th.y > b.y - BH - 24 && th.y < b.y + 10;
      if (th.k === 'i') { if (Math.abs(th.x - b.x) < 60 && Math.abs(th.y - (b.y - 20)) < 70) this.sign = signs[signIdx] ?? ''; signIdx++; }
      if (!near) { if (th.k === 'B' && Math.abs(th.x - b.x) < 44 && Math.abs(th.y - (b.y - 20)) < 50) atBell = true; continue; }
      if (th.k === 'k' && !this.eaten.has(th.id)) { if (this.hp < this.maxHp) { this.eaten.add(th.id); this.hp = Math.min(this.maxHp, this.hp + 2); this.events.push('heal'); this.say('Kaya toast. Two hearts back.', 1.6); } }
      if (th.k === 'h' && !this.taken[th.id]) { this.taken[th.id] = true; this.hearts++; this.hp = this.maxHp; this.events.push('pickup'); this.say('A tiffin carrier of lunch! One more heart, for good.', 3); }
      if (th.k === '!') { const it = this.state === 'ship' ? this.def.itemShip : this.def.item; if (it && !this.ab[it]) { this.gain(it); if (it === 'dive') this.queueTalk('got_dive'); } }
      if (th.k === 'B') atBell = true;
    }
    if (atBell && !this.bellNear) {
      const bell = this.grid.things.find((t) => t.k === 'B')!;
      this.bell = { room: this.room, x: bell.x, y: this.floorBelow(bell.c, bell.r) };
      this.hp = this.maxHp; this.events.push('save'); this.say('Ding! Saved, and both of you rested.', 2);
    }
    this.bellNear = atBell;
  }
  eaten = new Set<string>();
  vehPosAt(v: Veh, s: number) { const o = v.s; v.s = s; const p = this.vehPos(v); v.s = o; return p; }

  updateBoss(B: Boss) {
    const b = this.b, A = this.settings.assist, slow = A ? 1.45 : 1;
    B.hitT = Math.max(0, B.hitT - DT);
    if (B.dead > 0) { B.dead -= DT; if (B.dead <= 0) this.bossDefeated(B); return; }
    if (!this.seen[`boss:${B.id}`]) { this.seen[`boss:${B.id}`] = true; this.queueTalk(`boss_${B.id}`); return; }
    if (B.id !== 'winch') B.t -= DT;   // the winch keeps its own clock (its swing counts up)
    const touch = (x: number, y: number, w: number, h: number) => b.x + BW / 2 > x - w / 2 && b.x - BW / 2 < x + w / 2 && b.y > y - h && b.y - BH < y;
    const floor = 640;
    if (B.id === 'keeper') {
      if (B.st === 'back') { B.x -= B.face * 120 * DT; if (B.t <= 0) { B.st = 'walk'; B.t = 1.6; } }
      else if (B.st === 'idle' || B.st === 'walk') { B.st = 'walk'; B.face = Math.sign(b.x - B.x) || B.face; if (b.mode !== 'ladder') B.x += B.face * 70 * DT; if (B.t <= 0) { B.st = 'wind'; B.t = 0.6 * slow; } }
      else if (B.st === 'wind') { B.face = Math.sign(b.x - B.x) || B.face; if (B.t <= 0) { B.st = 'charge'; this.events.push('charge'); } }
      else if (B.st === 'charge') { B.x += B.face * (A ? 330 : 430) * DT; const lim = B.face > 0 ? W - 40 - B.w / 2 : 40 + B.w / 2; if ((B.face > 0 && B.x >= lim) || (B.face < 0 && B.x <= lim)) { B.x = lim; B.st = 'stun'; B.t = A ? 3.2 : 2.2; this.events.push('crash'); } }
      else if (B.st === 'stun') { if (B.t <= 0) { B.st = 'walk'; B.t = 1.6; } }
      B.x = Math.max(40 + B.w / 2, Math.min(W - 40 - B.w / 2, B.x));
      if (B.st !== 'stun' && B.st !== 'back' && b.mode !== 'ladder' && touch(B.x, B.y, B.w - 20, B.h)) this.damage(1, B.x);
    } else if (B.id === 'crane') {
      if (B.st === 'idle' || B.st === 'track') { B.st = 'track'; const d = b.x - B.x; B.x += Math.sign(d) * Math.min(Math.abs(d), 120 * DT); B.y = 300; if (B.t <= 0) { B.st = 'aim'; B.t = 0.8 * slow; } }
      else if (B.st === 'aim') { if (B.t <= 0) { B.st = 'slam'; this.events.push('charge'); } }
      else if (B.st === 'slam') { B.y = Math.min(floor, B.y + 900 * DT); if (B.y >= floor) { B.st = 'open'; B.t = A ? 3.2 : 2.2; this.events.push('crash'); } }
      else if (B.st === 'open') { if (B.t <= 0) B.st = 'rise'; }
      else if (B.st === 'rise') { B.y = Math.max(300, B.y - 300 * DT); if (B.y <= 300) { B.st = 'track'; B.t = 2.4; } }
      if (B.st === 'slam' && touch(B.x, B.y, B.w, B.h)) this.damage(1, B.x);
    } else if (B.id === 'motor') {
      // counterweights drop in the leader's lane; after three, the brake opens
      if (B.st === 'idle' && B.t <= 0) { B.st = 'drops'; B.n = 0; B.t = 0; }
      if (B.st === 'drops') {
        if (!this.drops.length) {
          if (B.n >= 3) { B.st = 'brake'; B.t = A ? 4.5 : 3; this.events.push('open'); }
          else if (B.t <= 0) { const lane = Math.max(2, Math.min(9, Math.floor(b.x / 120))); this.drops.push({ x: lane * 120 + 60, y: -60, vy: 0, st: 'warn', t: 0.9 * slow, lane }); B.n++; B.t = 0.5 * slow; }
        }
      }
      if (B.st === 'brake' && B.t <= 0) { B.st = 'idle'; B.t = 1; }
      for (const d of this.drops) {
        d.t -= DT;
        if (d.st === 'warn' && d.t <= 0) { d.st = 'fall'; }
        else if (d.st === 'fall') { d.y = Math.min(floor, d.y + 1100 * DT); if (d.y >= floor) { d.st = 'down'; d.t = 0.6; this.events.push('crash'); } }
        else if (d.st === 'down' && d.t <= 0) d.st = 'up';
        else if (d.st === 'up') d.y -= 600 * DT;
        if ((d.st === 'fall' || d.st === 'down') && touch(d.x, d.y, 110, 90)) this.damage(1, d.x);
      }
      this.drops = this.drops.filter((d) => d.y > -80);
    } else if (B.id === 'bridge') {
      if (B.st === 'idle' && B.t <= 0) { B.st = 'warn'; B.t = 0.8 * slow; B.n++; }
      else if (B.st === 'warn' && B.t <= 0) { B.st = 'sweep'; B.beamX = B.x + B.w / 2; this.events.push('beam'); }
      else if (B.st === 'sweep') {
        B.beamX += (A ? 520 : 700) * DT;
        if (b.x > B.beamX - 30 && b.x < B.beamX + 30 && b.y > B.y - 40 && b.y - BH < B.y - 16) this.damage(1, B.beamX - 40);   // the beam skims the bridge's own deck
        if (B.beamX > W) { B.beamX = -1; if (B.n % 2 === 0 && this.foes.filter((f) => f.kind === 'drone' && f.hp > 0).length < 1) { this.foes.push({ id: 'summon', kind: 'drone', x: W - 140, y: B.y, hx: W - 140, hy: B.y, vx: 0, vy: 0, hp: 2, face: -1, st: 'walk', t: 1.5, hitT: 0, dead: 0 }); this.events.push('summon'); } B.st = 'peer'; B.t = A ? 3.5 : 2.5; }
      } else if (B.st === 'peer' && B.t <= 0) { B.st = 'idle'; B.t = 1.5; }
      if (touch(B.x, B.y, B.w - 30, B.h)) this.damage(1, B.x);
    } else if (B.id === 'winch') {
      // the anchor swings on its chain from the gantry; every second swing it bites the deck
      const L = 560, per = A ? 4.2 : 3.2;
      if (B.st === 'idle') { B.st = 'swing'; B.t = 0; }
      if (B.st === 'swing') {
        B.t += DT;
        const th = 0.95 * Math.sin((B.t / per) * Math.PI * 2);
        B.ax = 600 + L * Math.sin(th); B.ay = 40 + L * Math.cos(th);
        if (B.t >= per * 2) { B.st = 'bite'; B.t = A ? 4.5 : 3; B.ax = 600; B.ay = floor; this.events.push('crash'); }
      } else if (B.st === 'bite' || B.st === 'clutch') { B.t -= DT; if (B.t <= 0) { B.st = 'swing'; B.t = 0; } }
      if (B.st === 'swing' && Math.hypot(b.x - B.ax, b.y - BH / 2 - (B.ay - 40)) < 64) this.damage(1, B.ax);
    }
  }

  /* ── leaving the screen ── */
  checkExits() {
    const b = this.b;
    if (this.ko > 0 || this.peel || this.talk || this.cut) return;
    let side: Side | null = null;
    if (b.x < 0) side = 'L'; else if (b.x > W) side = 'R'; else if (b.y < BH / 2 && (b.mode === 'ladder' || b.vy < 0)) side = 'U'; else if (b.y - BH > H) side = 'D';
    if (!side) {
      // edges with no room beyond are walls
      if (b.x < BW / 2 + 2 && !this.neighbour(this.room, 'L')) b.x = BW / 2 + 2;
      return;
    }
    const to = this.neighbour(this.room, side);
    if (!to) {
      if (side === 'L') b.x = BW / 2 + 2;
      else if (side === 'R') b.x = W - BW / 2 - 2;
      else if (side === 'U') { b.y = BH / 2; if (b.vy < 0) b.vy = 0; }
      else this.fall();
      return;
    }
    const prevArea = this.def.area;
    const ride = this.riding;
    this.loadRoom(to);
    if (side === 'L') b.x = W - 14; else if (side === 'R') b.x = 14; else if (side === 'U') b.y = H - 4; else b.y = b.y - H;
    if (ride) { b.ground = false; }
    if (side === 'D' && b.mode === 'ladder' && cellAt(this.grid, colOf(b.x), rowOf(b.y - 1)) !== 'H') b.mode = 'norm';
    this.safe = { x: b.x, y: b.y };
    if (side === 'L' || side === 'R') { const s2 = { ...b }; this.unstickSide(s2); }
    this.placeFollower();
    this.events.push('room');
    this.enterT = 1;   // a foe parked at the doorway can't hit you in your first second in a room
    const area = this.def.area;
    if (area !== prevArea && !this.seen[`area:${area}`]) { this.seen[`area:${area}`] = true; this.queueTalk(`area_${area}`); }
  }
  unstickSide(b: Body) { void b; if (this.overlapsSolid(this.b)) this.unstick(this.b); }

  updateFollower() {
    const b = this.b, last = this.trail[this.trail.length - 1];
    // the line launcher carries Dora alone: her partner waits on the last ledge and catches up when she lands
    if (this.ring || this.zip) { this.fol.face = b.x >= this.fol.x ? 1 : -1; if (!['idle', 'climb', 'swim', 'trolley', 'gondola'].includes(this.fol.pose)) this.fol.pose = 'idle'; this.trail = []; return; }
    const pt: TrailPt = { x: b.x, y: b.y, pose: this.pose === 'wind' || this.pose === 'hit' || this.pose === 'work' ? 'idle' : this.pose, face: b.face };
    if (!last || Math.hypot(last.x - pt.x, last.y - pt.y) > 3 || last.pose !== pt.pose) this.trail.push(pt);
    if (this.trail.length > 240) this.trail.shift();
    let d = 0, k = this.trail.length - 1;
    while (k > 0 && d < 46) { d += Math.hypot(this.trail[k].x - this.trail[k - 1].x, this.trail[k].y - this.trail[k - 1].y); k--; }
    const p = this.trail[k];
    if (d >= 46) { const moved = Math.hypot(p.x - this.fol.x, p.y - this.fol.y) > 0.5; this.fol = { ...p, pose: moved && p.pose === 'idle' ? 'run' : p.pose }; }
    else { this.fol = { ...this.fol, pose: ['run', 'start', 'skid', 'turn', 'land'].includes(this.fol.pose) ? 'idle' : this.fol.pose, face: b.x >= this.fol.x ? 1 : -1 }; if (this.fol.pose === 'run') this.fol.pose = 'idle'; }
  }

  /* ── what to do next, and which way ── */
  goal(): { text: string; room: string } {
    const o = this.opened, ab = this.ab, bt = this.beaten, wk = this.woke;
    if (this.done) return { text: 'Explore! The towers and the SkyPark are yours.', room: this.room };
    if (this.boss && !this.boss.dead) return { text: this.bossTip(this.boss), room: this.room };
    if (!o['s2:8,14']) return { text: 'Get through the sluice gate. Enzo turns valves.', room: 's2' };
    if (!o['s3:28,9']) return { text: 'Get Enzo to the hatch past the Rain Oculus pool.', room: 's3' };
    if (!wk.shoppes) return { text: 'Start the bilge pump in the pump room.', room: 's4' };
    if (!bt.keeper) return { text: 'Climb Tower 1 to the head housekeeper.', room: 't1e' };
    if (!wk.t1) return { text: "Throw Tower 1's breaker (Enzo).", room: 't1e' };
    if (!bt.crane) return { text: 'Ride the cargo rail east into Tower 2 and up to the terrace.', room: 't2e' };
    if (!wk.t2) return { text: "Throw Tower 2's breaker (Enzo).", room: 't2e' };
    if (!bt.motor) return { text: 'Ride the gondola across to Tower 3, up to the lift motor.', room: 't3e' };
    if (!wk.t3) return { text: "Throw Tower 3's breaker (Enzo).", room: 't3e' };
    if (!ab.dive) return { text: "Find the lifeguard's goggles at the infinity pool.", room: 'p2' };
    if (!bt.bridge) return { text: 'Reach the observation deck at the west end of the SkyPark.', room: 'p5' };
    if (!wk.sky) return { text: 'Throw the master breaker (Enzo).', room: 'p5' };
    if (!ab.line) return { text: "Open the deck-hand's locker on the observation deck.", room: 'p5' };
    if (!bt.winch) return { text: 'Cross the hull to the bow and stop the anchor winch.', room: 'b2' };
    return { text: 'Bring her home.', room: this.room };
  }
  /** room-to-room route by open screen edges */
  route(from: string, to: string): Side | null {
    if (from === to) return null;
    const prev = new Map<string, [string, Side]>(); const q = [from]; prev.set(from, ['', 'L']);
    while (q.length) {
      const id = q.shift()!;
      if (id === to) break;
      for (const side of ['L', 'R', 'U', 'D'] as Side[]) {
        const n = this.neighbour(id, side);
        if (!n || prev.has(n) || !this.edgeOpen(id, side)) continue;
        prev.set(n, [id, side]); q.push(n);
      }
    }
    if (!prev.has(to)) return null;
    let cur = to;
    for (;;) { const [p, side] = prev.get(cur)!; if (p === from) return side; cur = p; }
  }
  edgeOpen(id: string, side: Side) {
    const d = ROOM[id], m = (this.stateOf(id) === 'ship' ? d.ship ?? d.hotel : d.hotel ?? d.ship)!;
    const e = side === 'L' ? m.map((s) => s[0]) : side === 'R' ? m.map((s) => s[COLS - 1]) : side === 'U' ? [...m[0]] : [...m[ROWS - 1]];
    return e.some((ch) => !isSolid(ch));
  }
  nextSide() { const g = this.goal(); return this.route(this.room, g.room); }
  /** where along the top or bottom edge the way out is (the open run of cells nearest the leader), for the arrow */
  exitX(side: Side): number {
    if (side === 'L' || side === 'R') return side === 'L' ? 0 : W;
    const r = side === 'U' ? 0 : ROWS - 1, runs: [number, number][] = [];
    for (let c = 0; c < COLS; c++) { const open = !isSolid(cellAt(this.grid, c, r)); if (!open) continue; const last = runs[runs.length - 1]; if (last && last[1] === c - 1) last[1] = c; else runs.push([c, c]); }
    if (!runs.length) return W / 2;
    const mid = (u: [number, number]) => (u[0] + u[1] + 1) * TILE / 2;
    // a ladder run wins over open air
    const lad = runs.filter((u) => { for (let c = u[0]; c <= u[1]; c++) if (cellAt(this.grid, c, r) === 'H') return true; return false; });
    const pool = lad.length ? lad : runs;
    return mid(pool.reduce((a, u) => Math.abs(mid(u) - this.b.x) < Math.abs(mid(a) - this.b.x) ? u : a));
  }

  /* ── debug, for the browser tests and screenshots ── */
  warp(room: string, opts: { woke?: AreaId[]; ab?: Ability[]; beaten?: BossId[]; x?: number; y?: number } = {}) {
    for (const a of opts.woke ?? []) this.woke[a] = true;
    for (const a of opts.ab ?? []) this.ab[a] = true;
    for (const a of opts.beaten ?? []) this.beaten[a] = true;
    this.title = false; this.cut = null; this.talk = null; this.talkQ = []; this.peel = null;
    this.loadRoom(room);
    const bell = this.grid.things.find((t) => t.k === 'B' || t.k === '@');
    this.b = newBody(opts.x ?? bell?.x ?? 200, opts.y ?? (bell ? this.floorBelow(bell.c, bell.r) : 600));
    this.unstick(this.b); this.safe = { x: this.b.x, y: this.b.y }; this.placeFollower();
  }

  snapshot() {
    const b = this.b;
    return {
      room: this.room, state: this.state, area: this.def.area, lead: this.lead, x: Math.round(b.x), y: Math.round(b.y), mode: b.mode, ground: b.ground,
      pose: this.pose, hp: this.hp, maxHp: this.maxHp, hearts: this.hearts, woke: { ...this.woke }, ab: { ...this.ab }, beaten: { ...this.beaten },
      opened: Object.keys(this.opened).length, riding: this.riding?.kind ?? null, hanging: !!this.ring, talk: this.talk ? this.talk.key : null,
      cut: this.cut?.id ?? null, peel: this.peel?.area ?? null, boss: this.boss ? { id: this.boss.id, hp: this.boss.hp, st: this.boss.st } : null,
      foes: this.foes.length, msg: this.msgT > 0 ? this.msg : '', prompt: this.prompt, sign: this.sign, goal: this.goal().text, done: this.done, title: this.title,
      time: Math.round(this.time), seen: Object.keys(this.seen).filter((k) => !k.includes(':')).length,
    };
  }
}
