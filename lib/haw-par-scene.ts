// Haw Par Afterhours: drawing only (Canvas 2D). Every picture is painted art from public/haw-par/, cut into
// atlases (lib/haw-par-atlas.ts). The room is drawn once into a cached layer (backdrop + painted cement), then each
// frame adds what moves: statues, judges, the heroes, shots, the dark and its lantern light.
import { ATLAS } from './haw-par-atlas';
import { COLS, H, ROWS, T, W, ST_SIZE, KNOCK_REACH, lively, type Game, type Hero, type Statue } from './haw-par-game';
import { KEEPSAKES } from './haw-par-world';
import type { Ent, Room } from './haw-par-types';

type Fr = [number, number, number, number, number];
const BASE = '/haw-par/';
const imgs: Record<string, HTMLImageElement> = {};
let loading: Promise<void> | null = null;

const TEXS = ['park', 'c14', 'c58', 'c910', 'mural'];
const BGS = ['park1', 'park2', 'park3', 'c12', 'c12b', 'c34', 'c34b', 'c56', 'c56b', 'c78', 'c78b', 'c910', 'c10', 'mural1', 'mural2'];
export function loadArt(): Promise<void> {
  if (loading) return loading;
  const names = [...Object.keys(ATLAS), ...BGS.map((b) => 'bg-' + b), ...TEXS.map((t) => 'tex-' + t)];
  loading = Promise.all(names.map((n) => new Promise<void>((res) => {
    const im = new Image();
    im.onload = () => res(); im.onerror = () => res();
    im.src = BASE + n + '.webp'; imgs[n] = im;
  }))).then(() => undefined);
  return loading;
}
const ok = (n: string) => !!imgs[n] && imgs[n].complete && imgs[n].naturalWidth > 0;

/** draw one atlas frame standing on (x, y) (its bottom centre), scaled, optionally mirrored */
function spr(ctx: CanvasRenderingContext2D, sheet: string, i: number, x: number, y: number, s: number, flip = false, alpha = 1) {
  const f = ATLAS[sheet]?.[i] as Fr | undefined;
  if (!f || !ok(sheet)) return;
  const [fx, fy, fw, fh, ax] = f;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(Math.round(x), Math.round(y));
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(imgs[sheet], fx, fy, fw, fh, -ax * s, -fh * s, fw * s, fh * s);
  ctx.restore();
}
/** draw a frame into a box (no anchor), used for icons and the kit */
function blit(ctx: CanvasRenderingContext2D, sheet: string, i: number, dx: number, dy: number, dw: number, dh: number, sx0 = 0, sy0 = 0, sx1 = 1, sy1 = 1) {
  const f = ATLAS[sheet]?.[i] as Fr | undefined;
  if (!f || !ok(sheet)) return;
  const [fx, fy, fw, fh] = f;
  ctx.drawImage(imgs[sheet], fx + fw * sx0, fy + fh * sy0, fw * (sx1 - sx0), fh * (sy1 - sy0), dx, dy, dw, dh);
}
export const frameOf = (sheet: string, i: number) => ATLAS[sheet]?.[i] as Fr | undefined;
export const sheetSize = (sheet: string) => { const fr = ATLAS[sheet] ?? []; return { w: fr.reduce((m, f) => Math.max(m, f[0] + f[2] + 4), 0), h: fr.reduce((m, f) => Math.max(m, f[1] + f[3] + 4), 0) }; };

/* ---------- the heroes' frames ---------- */
const HERO_S = 0.72;
type Pick = [string, number];
function heroFrame(h: Hero, mural: boolean, t: number, lanternUp: boolean): Pick {
  const id = h.id, a = h.anim, at = h.animT;
  if (mural) {
    const m = 'm' + id;
    switch (a) {
      case 'run': return [m + 'A', 1 + (Math.floor(at * 10) % 4)];
      case 'rise': case 'vault': return [m + 'B', 1];
      case 'apex': case 'fall': return [m + 'B', 2];
      case 'double': case 'pounce': return [m + 'B', 3];
      case 'land': case 'coil': case 'crouch': case 'slither': case 'revive': return [m + 'B', 4];
      case 'knock': case 'paint': case 'read': return [m + 'C', 1];
      case 'hurt': case 'ko': return [m + 'C', 2];
      case 'climb': case 'climboff': return [m + 'C', 3];
      case 'cheer': return [m + 'C', 4];
      default: return [m + 'A', 0];
    }
  }
  const S = id;
  switch (a) {
    case 'idle': {
      const blink = (t + (id === 'enzo' ? 1.3 : 0)) % 3.4 < 0.13;
      if (blink) return [S + 'A', 2];
      return [S + 'A', Math.floor(at * 1.6) % 2 === 0 ? 0 : 1];
    }
    case 'turn': return [S + 'A', 3];
    case 'skid': return [S + 'A', 4];
    case 'run': return [S + 'B', 1 + (Math.floor(at * 10) % 4)];
    case 'start': return [S + 'C', 1];
    case 'rise': return [S + 'C', 2];
    case 'apex': return [S + 'C', 3];
    case 'fall': return [S + 'C', 4];
    case 'land': return [S + 'D', 1];
    case 'climb': return [S + 'D', 2 + (Math.floor(at * 5) % 2)];
    case 'climboff': return [S + 'D', 4];
    case 'knock': case 'paint': return [S + 'E', h.actT < 0.13 ? 1 : 2];
    case 'lantern': return [S + 'E', 3];
    case 'read': return [S + 'E', 3];
    case 'hurt': return [S + 'E', 4];
    case 'coil': return [S + 'F', 1];
    case 'pounce': return [S + 'F', 2];
    case 'vault': return [S + 'F', at < 0.18 ? 3 : 4];
    case 'slither': return [S + 'G', 1 + (Math.floor(at * 6) % 2)];
    case 'double': return [S + 'G', 3];
    case 'ko': return [S + 'G', 4];
    case 'revive': return [S + 'H', at < 0.35 ? 1 : 2];
    case 'crouch': return [S + 'H', 3];
    case 'cheer': return [S + 'H', 4];
    default: return [S + 'A', lanternUp ? 0 : 0];
  }
}

/* ---------- statues ---------- */
const ST_SHEET: Record<string, string> = { guard: 'guard', ox: 'ox', horse: 'horse', mguard: 'mguard', mtiger: 'mtiger' };
function statueFrame(s: Statue, t: number): number {
  if (s.st === 'frozen') return 5;
  if (s.st === 'stun') return s.kind === 'guard' || s.kind === 'mguard' ? (s.t < 1.2 && Math.floor(t * 4) % 2 ? 4 : 3) : 4;
  if (s.st === 'sleep' || s.st === 'rest') return 0;
  if (s.st === 'charge') return s.kind === 'ox' || s.kind === 'mtiger' ? 3 : 1 + (Math.floor(t * 6) % 2);
  if (s.kind === 'horse' && !s.ground) return 3;
  return 1 + (Math.floor((s.x / 26)) % 2 + 2) % 2;
}
function drawStatue(ctx: CanvasRenderingContext2D, s: Statue, t: number) {
  const sheet = ST_SHEET[s.kind], i = statueFrame(s, t), f = frameOf(sheet, i), z = ST_SIZE[s.kind];
  if (!f) return;
  const sh = s.shake > 0 ? Math.sin(t * 90) * (s.wu ? 5 : 3) : 0;
  // held by a gold mark: a glowing ring pins its feet to the mark
  if (s.hold) {
    const p = 0.5 + 0.5 * Math.sin(t * 5);
    ctx.save(); ctx.shadowColor = '#ffd23a'; ctx.shadowBlur = 18 + 10 * p; ctx.strokeStyle = `rgba(255,224,110,${0.75 + 0.25 * p})`; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 4, z.w * 0.75 + 6 * p, 11, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  // frozen: the standable top (the tablet held overhead, the tiger's back) sits exactly on the box top
  const sc = s.st === 'frozen' ? (z.fh + 4) / f[3] : 0.72;
  const flip = s.face < 0, live = lively(s);
  // awake and able to hurt: a red glow on the floor under it, and it breathes (a slow rise and fall)
  if (live) {
    const p = 0.5 + 0.5 * Math.sin(t * 4 + s.x * 0.01);
    ctx.save(); ctx.fillStyle = `rgba(255,40,24,${0.22 + 0.16 * p})`; ctx.shadowColor = '#ff2a18'; ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 3, z.w * 0.7 + 4 * p, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  if (s.hitT > 0) ctx.filter = 'brightness(2.4)';
  if (live) {
    const k = 1 + 0.035 * Math.sin(t * 4 + s.x * 0.01);
    ctx.save(); ctx.translate(s.x + sh, s.y); ctx.scale(1, k); spr(ctx, sheet, i, 0, 0, sc, flip); ctx.restore();
  } else spr(ctx, sheet, i, s.x + sh, s.y, sc, flip, s.st === 'sleep' ? 0.92 : 1);
  ctx.filter = 'none';
  // and a red glint in its eye
  if (live) {
    const ex = s.x + sh + s.face * z.w * 0.2, ey = s.y - z.h * 0.84, p = 0.6 + 0.4 * Math.sin(t * 7 + s.x);
    ctx.save(); ctx.fillStyle = '#ff3a1e'; ctx.shadowColor = '#ff2a10'; ctx.shadowBlur = 12 * p + 6;
    ctx.beginPath(); ctx.arc(ex, ey, 3.5 + p, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1c8'; ctx.shadowBlur = 0; ctx.beginPath(); ctx.arc(ex + 0.8, ey - 0.8, 1.2, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  // asleep: drowsy z's drift up off it (it wakes when you come near)
  if (s.st === 'sleep') {
    ctx.save(); ctx.font = '900 20px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#1a0f0c'; ctx.fillStyle = '#cfe3ff';
    for (let k = 0; k < 2; k++) { const ph = (t * 0.6 + k * 0.5) % 1, zx = s.x + 14 + ph * 16, zy = s.y - z.h - 6 - ph * 30; ctx.globalAlpha = 1 - ph; ctx.strokeText('z', zx, zy); ctx.fillText('z', zx, zy); }
    ctx.restore();
  }
  if (s.hitT > 0.12) fx(ctx, 1, s.x - s.face * 10, s.y - z.h * 0.6, 70 * (1.2 - s.hitT), t);
  // winding up to lunge: a red '!' over its head, the moment to knock it or step away
  if (s.wu || (s.st === 'charge' && s.t < 0.6)) {
    ctx.save(); ctx.font = '900 34px Georgia, serif'; ctx.textAlign = 'center'; ctx.lineWidth = 6; ctx.strokeStyle = '#1a0f0c'; ctx.fillStyle = '#ff3b24';
    const y = s.y - z.h - 18; ctx.strokeText('!', s.x, y); ctx.fillText('!', s.x, y); ctx.restore();
  }
  // dizzy: stars round its head that are the stun timer: they shrink as it runs down, and blink faster and faster at the end
  if (s.st === 'stun' && s.t < 900) {
    const left = Math.max(0, Math.min(1, s.t / (s.tm || 1)));
    const hy = s.y - z.h - 34, size = 18 + 20 * left, rx = 24 + 12 * left;
    const blinkHz = s.t < 2 ? 4 + (2 - s.t) * 6 : 0;
    if (!(blinkHz && Math.floor(t * blinkHz) % 2)) for (let k = 0; k < 3; k++) {
      const a = t * 4 + k * (Math.PI * 2 / 3), x = s.x + Math.cos(a) * rx, y = hy + Math.sin(a) * 8;
      fx(ctx, 0, x, y, size, t);
    }
  }
}
/** a painted effect: the fx sheet when it is there, a flat hard-edged shape when not.
    0 dizzy star, 1 hit burst, 2 joss flame, 3 down arrow, 4 plaque */
function fx(ctx: CanvasRenderingContext2D, i: number, x: number, y: number, size: number, t: number) {
  const f = frameOf('fx', i);
  if (f && ok('fx')) { const sc = size / Math.max(f[2], f[3]); spr(ctx, 'fx', i, x, y + f[3] * sc / 2, sc); return; }
  void t;
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1408'; ctx.lineJoin = 'round';
  const star = (pts: number, r0: number, r1: number) => { ctx.beginPath(); for (let k = 0; k < pts * 2; k++) { const r = k % 2 ? r1 : r0, a = -Math.PI / 2 + k * Math.PI / pts; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke(); };
  if (i === 0) { ctx.fillStyle = '#ffd23a'; star(5, size / 2, size / 4.4); }
  else if (i === 1) { ctx.fillStyle = '#fff3c4'; star(8, size / 2, size / 4); }
  else if (i === 2) { ctx.fillStyle = '#ff9a1f'; ctx.beginPath(); ctx.moveTo(0, -size / 2); ctx.quadraticCurveTo(size / 3, 0, 0, size / 2); ctx.quadraticCurveTo(-size / 3, 0, 0, -size / 2); ctx.fill(); ctx.stroke(); }
  else if (i === 3) { ctx.fillStyle = '#ffd23a'; ctx.strokeStyle = '#8a1410'; const w = size / 2; ctx.beginPath(); ctx.moveTo(-w * 0.45, -w); ctx.lineTo(w * 0.45, -w); ctx.lineTo(w * 0.45, 0); ctx.lineTo(w, 0); ctx.lineTo(0, w); ctx.lineTo(-w, 0); ctx.lineTo(-w * 0.45, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  else { ctx.fillStyle = '#b3261e'; ctx.strokeStyle = '#e7b53c'; ctx.fillRect(-size / 2, -size / 4, size, size / 2); ctx.strokeRect(-size / 2, -size / 4, size, size / 2); }
  ctx.restore();
}

/* ---------- the room layer (cached) ---------- */
const KITS: Record<string, string[]> = {
  park: ['kit-park'], c12: ['kit-c14'], c34: ['kit-c14'], c56: ['kit-c58', 'kit-c14'], c78: ['kit-c58', 'kit-c14'],
  c910: ['kit-c910', 'kit-c14'], mural: ['kit-mural', 'kit-park'],
};
const kitFor = (r: Room) => KITS[r.area].find((k) => ATLAS[k]) ?? 'kit-park';
const cache = new Map<string, HTMLCanvasElement>();
const patCache = new Map<string, CanvasPattern | null>();

const TEX: Record<string, string[]> = { park: ['park'], c12: ['c14'], c34: ['c14'], c56: ['c58', 'c14'], c78: ['c58', 'c14'], c910: ['c910', 'c14'], mural: ['mural', 'park'] };
function rockPattern(ctx: CanvasRenderingContext2D, room: Room): CanvasPattern | null {
  const name = (TEX[room.area].find((t) => ok('tex-' + t)) ?? 'park');
  if (patCache.has(name)) return patCache.get(name)!;
  if (!ok('tex-' + name)) return null;
  const p = ctx.createPattern(imgs['tex-' + name], 'repeat');
  patCache.set(name, p);
  return p;
}

function buildRoom(room: Room): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const bg = 'bg-' + room.bg;
  if (ok(bg)) {
    ctx.save(); if (room.flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    ctx.drawImage(imgs[bg], 0, 0, W, H); ctx.restore();
    if (room.tint) { ctx.fillStyle = room.tint; ctx.fillRect(0, 0, W, H); }
  } else { ctx.fillStyle = '#050304'; ctx.fillRect(0, 0, W, H); }
  // the far wall stays behind the play: in the mural, dim the bright plaster so the painted ledges read
  ctx.fillStyle = room.mural ? 'rgba(12,8,6,0.5)' : 'rgba(4,2,2,0.4)'; ctx.fillRect(0, 0, W, H);
  const g = room.grid, at = (cc: number, r: number) => (cc < 0 || cc >= COLS || r < 0 || r >= ROWS ? '#' : g[r][cc]);
  const solid = (cc: number, r: number) => at(cc, r) === '#';
  const kit = kitFor(room);
  const pat = rockPattern(ctx, room);
  // 1. the rock: solid cells, filled with the area's painted cement, darkened so the top edges are the calm bright thing
  ctx.save();
  ctx.beginPath();
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) if (solid(cc, r)) ctx.rect(cc * T, r * T, T, T);
  ctx.clip();
  ctx.fillStyle = pat ?? '#3a3430'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(8,6,8,0.55)'; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  // hard black seams where rock meets open air at the sides and underneath (floodlit from below: hard shadows)
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    if (!solid(cc, r)) continue;
    if (!solid(cc - 1, r) && cc > 0) ctx.fillRect(cc * T, r * T, 4, T);
    if (!solid(cc + 1, r) && cc < COLS - 1) ctx.fillRect(cc * T + T - 4, r * T, 4, T);
    if (!solid(cc, r + 1) && r < ROWS - 1) ctx.fillRect(cc * T, r * T + T - 6, T, 6);
  }
  // 2. the calm painted top edge on every standable surface: the kit's thin strip, tiled
  const strip = frameOf(kit, 2);
  for (let r = 1; r < ROWS; r++) {
    let cc = 0;
    while (cc < COLS) {
      if (!(solid(cc, r) && !solid(cc, r - 1) && at(cc, r - 1) !== 'c')) { cc++; continue; }
      let e = cc; while (e + 1 < COLS && solid(e + 1, r) && !solid(e + 1, r - 1)) e++;
      if (strip) band(ctx, kit, cc * T - 3, r * T - 5, (e - cc + 1) * T + 6, 22);
      cc = e + 1;
    }
  }
  // 3. one-way ledges: the kit's ledge piece, three-sliced to the run's width
  for (let r = 0; r < ROWS; r++) {
    let cc = 0;
    while (cc < COLS) {
      if (at(cc, r) !== '=') { cc++; continue; }
      let e = cc; while (e + 1 < COLS && at(e + 1, r) === '=') e++;
      ledge(ctx, kit, cc * T - 4, r * T - 5, (e - cc + 1) * T + 8, 44);
      cc = e + 1;
    }
  }
  // 4. ladders, rebar, water, cracks, paw prints, staff sockets
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    const k = g[r][cc], x = cc * T, y = r * T;
    if (k === 'H' || (k >= '1' && k <= '9' && (at(cc, r + 1) === 'H' || at(cc, r - 1) === 'H'))) {
      blit(ctx, 'props', 6, x + 6, y - 2, T - 12, T + 4, 0, 0.18 + (r % 2) * 0.32, 1, 0.5 + (r % 2) * 0.32);
    } else if (k === '^') {
      blit(ctx, 'props', 5, x - 2, y + 10, T + 4, T - 10);
    } else if (k === '~' && frameOf('shots', 4)) {
      const f = frameOf('shots', 4)!, top = at(cc, r - 1) !== '~';
      ctx.fillStyle = '#0b2427'; ctx.fillRect(x, y + (top ? 10 : 0), T, T - (top ? 10 : 0));
      if (top) { const sw = f[2] * 0.2; ctx.drawImage(imgs.shots, f[0] + ((cc * 53) % Math.max(1, f[2] - sw)), f[1], sw, f[3], x, y + 6, T, Math.min(T - 6, f[3] * (T / sw))); }
    } else if (k === '~') {
      ctx.fillStyle = '#0b2427'; ctx.fillRect(x, y + 10, T, T - 10);
      ctx.fillStyle = '#2f7e78'; ctx.fillRect(x, y + 10, T, 4);
      ctx.fillStyle = 'rgba(160,220,210,0.35)'; ctx.fillRect(x + ((cc * 17) % 20), y + 22, 16, 2); ctx.fillRect(x + ((cc * 29) % 26), y + 34, 12, 2);
    } else if (k === 'c') {
      ctx.fillStyle = '#020102'; ctx.fillRect(x, y + 4, T, T - 4);
      ctx.fillStyle = 'rgba(120,110,100,0.5)';
      for (let i = 0; i < 5; i++) ctx.fillRect(x + 4 + i * 9, y + 2 + ((i * 7) % 5), 6, 3);
    } else if (k === 'p') {
      blit(ctx, 'hud', 3, x + 8, y + T - 20, 32, 18);
    } else if (k === 'v') {
      blit(ctx, 'hud', 4, x + 8, y + T - 22, 32, 20);
    }
  }
  return c;
}
function band(ctx: CanvasRenderingContext2D, kit: string, x: number, y: number, w: number, h: number) {
  const f = frameOf(kit, 2); if (!f) return;
  const seg = 120; // tile the strip in short source pieces, so it never stretches
  const srcSeg = Math.min(f[2] - 8, seg * (f[3] / h));
  for (let dx = 0, i = 0; dx < w; dx += seg, i++) {
    const dw = Math.min(seg, w - dx);
    const sx = f[0] + 4 + ((i * 37) % Math.max(1, f[2] - 8 - srcSeg));
    ctx.drawImage(imgs[kit], sx, f[1], srcSeg * (dw / seg), f[3], x + dx, y, dw, h);
  }
}
function ledge(ctx: CanvasRenderingContext2D, kit: string, x: number, y: number, w: number, h: number) {
  const f = frameOf(kit, 1); if (!f) return;
  const [fx, fy, fw, fh] = f, cap = fw * 0.22, dcap = Math.min(w / 2, cap * (h / fh));
  ctx.drawImage(imgs[kit], fx, fy, cap, fh, x, y, dcap, h);
  ctx.drawImage(imgs[kit], fx + fw - cap, fy, cap, fh, x + w - dcap, y, dcap, h);
  const mid = w - dcap * 2, mseg = (fw - cap * 2) * (h / fh);
  for (let dx = 0; dx < mid; dx += mseg) { const dw = Math.min(mseg, mid - dx); ctx.drawImage(imgs[kit], fx + cap, fy, (fw - cap * 2) * (dw / mseg), fh, x + dcap + dx, y, dw, h); }
}
export function clearRoomCache() { cache.clear(); }

/* ---------- the frame ---------- */
const darkC: { c: HTMLCanvasElement | null } = { c: null };
export interface Extra { flagDone: (f: string) => boolean; has: (a: string) => boolean; lanternRadius: number; shrineId: string; shrineRoom: string; doorOpen: (id: string) => boolean }

export function draw(ctx: CanvasRenderingContext2D, G: Game, X: Extra) {
  const room = G.room, t = G.t;
  let layer = cache.get(room.id);
  if (!layer && Object.keys(imgs).length) { layer = buildRoom(room); if (ok('bg-' + room.bg)) cache.set(room.id, layer); }
  if (layer) ctx.drawImage(layer, 0, 0); else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }

  // the Wheel and Meng Po belong to the last two rooms
  if (room.id === 'c10b') spr(ctx, 'mengpo', X.flagDone('finale') ? 3 : 0, 26 * T, 17 * T, 0.62, false);

  // things in the room
  for (const e of room.ents) {
    if (e.t === 'shrine') {
      const lit = X.shrineRoom === room.id && X.shrineId === e.id, sx = (e.x + 0.5) * T, sy = (e.y + 1) * T;
      spr(ctx, 'props', lit ? 1 : 0, sx, sy, 0.62);
      // a checkpoint should look like one: a red plaque over it, and a bobbing arrow while it is not yet the one you saved at
      fx(ctx, 4, sx, sy - 132, 92, t);
      ctx.save(); ctx.font = '700 13px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff3d6';
      ctx.fillText(lit ? 'SAVED' : 'SAVE', sx, sy - 132); ctx.restore();
      if (!lit) fx(ctx, 3, sx, sy - 176 - Math.abs(Math.sin(t * 3)) * 8, 30, t);
    } else if (e.t === 'gate') {
      if (G.open[e.id]) {
        // the way on, once it opens: a bobbing gold arrow through the doorway (drawn over the dark in a dark room)
        if (!room.dark) exitArrow(ctx, e, t);
        continue;
      }
      const f = frameOf('props', 2); if (!f) continue;
      const hh = e.h * T + 6, s = hh / f[3];
      spr(ctx, 'props', 2, (e.x + 0.5) * T, (e.y + e.h) * T, s);
    } else if (e.t === 'mark') {
      const done = X.flagDone('mark:' + e.id);
      blit(ctx, 'props', 3, e.x * T + 2, (e.y + 1) * T - 22, e.w * T - 4, 24);
      // painted bright and outlined, with arrows over it until a frozen statue stands there
      // glowing while it holds a dizzy statue
      const holding = !done && G.st.some((q) => q.hold && q.x >= e.x * T && q.x <= (e.x + e.w) * T && Math.abs(q.y - (e.y + 1) * T) < 4);
      ctx.save(); ctx.lineWidth = 4; ctx.strokeStyle = done ? '#e7b53c' : '#ffd23a'; ctx.fillStyle = done ? 'rgba(231,181,60,0.25)' : holding ? `rgba(255,236,140,${0.7 + 0.3 * Math.sin(t * 5)})` : 'rgba(255,210,58,0.45)';
      if (holding) { ctx.shadowColor = '#ffd23a'; ctx.shadowBlur = 24; }
      ctx.fillRect(e.x * T + 2, (e.y + 1) * T - 10, e.w * T - 4, 10); ctx.strokeRect(e.x * T + 2, (e.y + 1) * T - 10, e.w * T - 4, 10); ctx.restore();
      // no arrow over a tile a statue stands on, so the arrows never mix with its dizzy stars
      if (!done) for (let k = 0; k < e.w; k++) if (!G.st.some((q) => Math.abs(q.x - (e.x + k + 0.5) * T) < T * 0.9 && Math.abs(q.y - (e.y + 1) * T) < 8)) fx(ctx, 3, (e.x + k + 0.5) * T, (e.y + 1) * T - 60 - Math.abs(Math.sin(t * 3 + k)) * 10, 34, t);
      // the painted line that runs from a mark to the gate it opens
      const gate = room.ents.find((g) => g.t === 'gate' && 'mark' in g.need && g.need.mark === e.id);
      if (gate && gate.t === 'gate') {
        ctx.strokeStyle = done ? '#e7b53c' : '#c8231d'; ctx.lineWidth = 5; ctx.setLineDash([14, 9]);
        const y0 = (e.y + 1) * T - 3, gx = (gate.x + 0.5) * T, gy = (gate.y + gate.h) * T - 3;
        ctx.beginPath(); ctx.moveTo((e.x + e.w) * T - 6, y0); ctx.lineTo(gx, y0); ctx.lineTo(gx, gy); ctx.stroke(); ctx.setLineDash([]);
      }
    } else if (e.t === 'door') {
      const open = !e.inside || X.doorOpen(e.id);
      spr(ctx, 'ab3', 3, (e.x + 0.5) * T, (e.y + 1) * T, 0.46, false, open ? 1 : 0.8);
    } else if (e.t === 'abil') {
      const awake = X.has(e.a);
      const map: Record<string, [string, number, number]> = { lantern: ['ab1', 0, 0.7], pounce: ['ab1', 2, 0.72], staff: ['ab2', 0, 0.78], slither: ['ab2', 2, 0.78], crane: ['ab3', 0, 0.62] };
      const [sh, i, s] = map[e.a];
      spr(ctx, sh, i + (awake ? 1 : 0), (e.x + 0.5) * T, (e.y + 1) * T, s);
    } else if (e.t === 'keep') {
      if (G.P.keep.includes(e.n)) continue;
      const f = frameOf('keep', e.n); if (!f) continue;
      const s = 44 / Math.max(f[2], f[3]);
      spr(ctx, 'keep', e.n, (e.x + 0.5) * T, (e.y + 1) * T - 6 - Math.round(Math.sin(t * 2.4) * 3), s);
    } else if (e.t === 'soul') {
      if (e.v === 99) spr(ctx, 'ahma', X.flagDone('finale') ? 3 : 0, (e.x + 0.5) * T, (e.y + 1) * T, 0.72, false, 0.9);
      else spr(ctx, 'souls', e.v % 5, (e.x + 0.5) * T, (e.y + 1) * T, 0.62, false, 0.82);
    }
  }

  // the judge at his bench
  const B = G.boss;
  if (B) {
    const p = B.cfg.perches[B.perch];
    const i = B.anim === 'atk' ? 1 : B.anim === 'hit' ? 2 : B.anim === 'relent' ? 3 : 0;
    const flip = p.x < COLS / 2; // painted facing left; on the left wall he turns to face right
    // beaten, he steps aside from the door he opened
    const jx = (p.x + 0.5 + (B.done ? (flip ? 1.2 : -1.2) : 0)) * T;
    spr(ctx, B.cfg.judge, i, jx, (p.y + 1) * T + 4, 0.7, flip);
  }

  // the partner is furthest back: behind the painted steps and the statues, so he never hides the way up
  const mural = !!room.mural;
  const drawHero = (h: Hero) => {
    const [sh, i] = heroFrame(h, mural, t, G.lanternUp);
    const blink = h.inv > 0 && h.id === G.lead && Math.floor(t * 12) % 2 === 0, partner = h.id !== G.lead;
    // a step back in the picture: a little darker, so the hero you steer always reads first
    if (partner) ctx.filter = 'brightness(0.7)';
    spr(ctx, sh, i, h.b.x, h.b.y + 2, HERO_S, h.b.face < 0, blink ? 0.45 : partner ? 0.9 : 1);
    ctx.filter = 'none';
  };
  // a shrine just lit: joss flames leap up, behind the heroes
  if (G.flare) {
    const k = 1 - G.flare.t / 1.4;
    for (let j = 0; j < 5; j++) fx(ctx, 2, G.flare.x + (j - 2) * 16, G.flare.y - 50 - k * (70 + j * 14) - (j % 2) * 12, 40 * (1 - k * 0.6), t);
  }
  drawHero(G.heroes[G.lead === 'dora' ? 'enzo' : 'dora']);
  // frozen statues are steps, so they sit behind the hero standing on them
  for (const s of G.st) if (s.y < H + 100 && s.st === 'frozen') drawStatue(ctx, s, t);

  // shots: a landing mark first, where it will come down
  for (const s of G.shots) {
    if ((s.k === 'seal' || s.k === 'drop') && s.my) {
      // a wide red ring that pulses and fills as it comes down, with a '!' over it: plenty of warning to step out
      const left = Math.max(0, s.warn - s.t), k = 1 - Math.min(1, left / Math.max(0.01, s.warn)), pulse = 0.5 + 0.5 * Math.sin(t * 16);
      ctx.save(); ctx.strokeStyle = '#ff3b2a'; ctx.lineWidth = 5; ctx.fillStyle = `rgba(255,59,42,${0.15 + 0.35 * k})`;
      ctx.shadowColor = '#ff3b2a'; ctx.shadowBlur = 10 + 10 * pulse;
      ctx.beginPath(); ctx.ellipse(s.mx, s.my - 4, 46, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.font = '900 34px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#1a0f0c';
      ctx.strokeText('!', s.mx, s.my - 24); ctx.fillStyle = '#ff3b2a'; ctx.fillText('!', s.mx, s.my - 24); ctx.restore();
    }
    drawShot(ctx, s.k, s.x, s.y, s.w, s.h, t);
  }

  // Dora's knock reach, faint, while a statue is in it
  if (G.reach && G.lead === 'dora' && G.mode === 'play') {
    const b = G.heroes.dora.b, r = KNOCK_REACH + 14, right = G.reach > 0;
    ctx.save(); ctx.strokeStyle = 'rgba(255,243,214,0.4)'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.ellipse(b.x, b.y - 4, r, r * 0.55, 0, right ? -1.2 : Math.PI - 0.08, right ? 0.08 : Math.PI + 1.2); ctx.stroke(); ctx.restore();
  }
  // where a knock would send the dizzy statue in her reach: a dashed arc out to the spot it would stop on
  if (G.push && G.lead === 'dora' && G.mode === 'play' && Math.abs(G.push.x1 - G.push.x0) > 4) {
    const { x0, x1, y } = G.push, d = Math.sign(x1 - x0), y0 = y - 30, mx = (x0 + x1) / 2, top = y0 - 26 - Math.min(30, Math.abs(x1 - x0) * 0.15);
    ctx.save(); ctx.strokeStyle = 'rgba(255,236,170,0.95)'; ctx.lineWidth = 4; ctx.setLineDash([10, 8]); ctx.lineDashOffset = -t * 40;
    ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, top, x1, y0); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,236,170,0.95)'; ctx.beginPath(); ctx.moveTo(x1 + d * 6, y0 + 4); ctx.lineTo(x1 - d * 10, y0 - 10); ctx.lineTo(x1 - d * 12, y0 + 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,236,170,0.8)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x1, y - 3, 22, 6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  // the hero you steer
  drawHero(G.heroes[G.lead]);
  // live statues in front of the heroes: you always see the one that can hurt you. A judge's guards come out of the
  // dark, so they carry a warm glow behind them
  for (const s of G.st) if (s.y < H + 100 && s.st !== 'frozen') {
    if (s.boss) {
      const gr = ctx.createRadialGradient(s.x, s.y - 50, 10, s.x, s.y - 50, 95);
      gr.addColorStop(0, 'rgba(255,214,120,0.55)'); gr.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = gr; ctx.fillRect(s.x - 100, s.y - 150, 200, 200);
    }
    drawStatue(ctx, s, t);
  }
  // every knock shows its swing: a bright arc out to her reach when it lands, a grey one and 'miss' when it does not
  if (G.swing) {
    const w = G.swing, k = 1 - w.t / 0.25, r = KNOCK_REACH;
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k); ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.strokeStyle = w.hit ? '#fff3d6' : '#9a948a';
    ctx.beginPath(); ctx.ellipse(w.x, w.y, r * (0.6 + 0.4 * k), r * 0.5, 0, w.f > 0 ? -1.1 : Math.PI - 0.5, w.f > 0 ? 0.5 : Math.PI + 1.1); ctx.stroke();
    if (!w.hit) { ctx.font = '800 18px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#1a0f0c'; ctx.strokeText('miss', w.x + w.f * r * 0.8, w.y - 30 - k * 12); ctx.fillStyle = '#d8d2c6'; ctx.fillText('miss', w.x + w.f * r * 0.8, w.y - 30 - k * 12); }
    ctx.restore();
  }

  // the dark, and the lantern's hard-edged light
  if (room.dark) {
    drawDark(ctx, G, X);
    for (const e of room.ents) if (e.t === 'gate' && G.open[e.id]) exitArrow(ctx, e, t);
    // the lantern light's edge: a bright warm ring, so you can judge what the light reaches
    if (X.has('lantern')) {
      const d = G.heroes.dora.b;
      ctx.save(); ctx.strokeStyle = 'rgba(255,214,120,0.75)'; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(255,190,80,0.9)'; ctx.shadowBlur = 12;
      ctx.beginPath(); ctx.arc(d.x, d.y - 40, X.lanternRadius, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
  }
  // lantern ledges show while lit: solid, with a bright top edge (only the last moment fades)
  for (let r = 0; r < ROWS; r++) for (let cc = 0; cc < COLS; cc++) {
    if (room.grid[r][cc] !== 'L') continue;
    const v = G.lit[r * COLS + cc];
    if (v <= 0) continue;
    // solid until the last second, which it blinks through, so a ledge never just vanishes under a jump
    if (v < 1 && Math.floor(t * 8) % 2) continue;
    ctx.save(); ctx.globalAlpha = Math.min(1, v / 0.3);
    band(ctx, kitFor(room), cc * T - 1, r * T - 4, T + 2, 20);
    ctx.fillStyle = '#ffd86a'; ctx.fillRect(cc * T - 1, r * T - 4, T + 2, 3);
    ctx.restore();
  }
  // which hero you are: a small painted marker over the lead's head
  const L = G.heroes[G.lead];
  if (G.mode === 'play') {
    const mx = L.b.x, my = L.b.y - (L.b.low ? 44 : 96) - Math.abs(Math.sin(t * 3)) * 3;
    ctx.fillStyle = G.lead === 'dora' ? '#d8301f' : '#3a4d9a'; ctx.strokeStyle = '#1a0f0c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mx - 9, my - 10); ctx.lineTo(mx + 9, my - 10); ctx.lineTo(mx, my); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (G.fade > 0) { ctx.fillStyle = `rgba(0,0,0,${Math.min(1, G.fade / 0.25)})`; ctx.fillRect(0, 0, W, H); }
}

function drawShot(ctx: CanvasRenderingContext2D, k: string, x: number, y: number, w: number, h: number, t: number) {
  // the judges throw the things on their desks: a seal stamp, a stone tablet, an abacus bead, a brush stroke of ink
  const si = ({ seal: 0, drop: 1, roll: 2 } as Record<string, number>)[k] ?? 3, sf = frameOf('shots', si);
  if (sf) {
    const sc = (k === 'ink' || si === 3 ? w : Math.max(w, h)) / Math.max(sf[2], 1);
    const spin = k === 'seal' ? t * 6 : k === 'roll' ? -t * 10 : 0;
    ctx.save(); ctx.translate(x, k === 'roll' ? y - h / 2 : y); ctx.rotate(spin);
    ctx.drawImage(imgs.shots, sf[0], sf[1], sf[2], sf[3], -sf[2] * sc / 2, -sf[3] * sc / 2, sf[2] * sc, sf[3] * sc);
    ctx.restore(); return;
  }
  ctx.save();
  if (k === 'seal') {
    ctx.translate(x, y); ctx.rotate(t * 6);
    ctx.fillStyle = '#b5241c'; ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = '#e8c15a'; ctx.fillRect(-w / 2 + 5, -h / 2 + 5, w - 10, 6);
    ctx.strokeStyle = '#2a0b08'; ctx.lineWidth = 3; ctx.strokeRect(-w / 2, -h / 2, w, h);
  } else if (k === 'drop') {
    ctx.fillStyle = '#8d8a82'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = '#b5241c'; ctx.fillRect(x - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12);
    ctx.strokeStyle = '#1e1a16'; ctx.lineWidth = 3; ctx.strokeRect(x - w / 2, y - h / 2, w, h);
  } else if (k === 'roll') {
    ctx.translate(x, y - h / 2); ctx.rotate(-t * 10);
    ctx.fillStyle = '#7a3a1c'; ctx.beginPath(); ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9a441'; ctx.fillRect(-w / 2, -3, w, 6);
    ctx.strokeStyle = '#1e0f08'; ctx.lineWidth = 3; ctx.stroke();
  } else {
    ctx.fillStyle = '#141018';
    ctx.beginPath(); ctx.moveTo(x - w / 2, y); ctx.quadraticCurveTo(x, y - h * 1.6, x + w / 2, y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function exitArrow(ctx: CanvasRenderingContext2D, e: Extract<Ent, { t: 'gate' }>, t: number) {
  if (e.way) {
    // the way on is down a ladder: a bobbing gold arrow pointing down its top
    const ax = (e.way.x + 0.5) * T, ay = e.way.y * T - 46 + Math.abs(Math.sin(t * 3)) * 10;
    ctx.save(); ctx.fillStyle = '#ffd23a'; ctx.strokeStyle = '#1a0f0c'; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(255,200,60,0.9)'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(ax - 9, ay - 22); ctx.lineTo(ax + 9, ay - 22); ctx.lineTo(ax + 9, ay); ctx.lineTo(ax + 20, ay); ctx.lineTo(ax, ay + 22); ctx.lineTo(ax - 20, ay); ctx.lineTo(ax - 9, ay); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
    ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeText('EXIT', ax, ay - 30); ctx.fillStyle = '#fff3d6'; ctx.fillText('EXIT', ax, ay - 30);
    ctx.restore(); return;
  }
  const dir = e.x < COLS / 2 ? -1 : 1, ax = (e.x + 0.5) * T + dir * (T * 0.6 + Math.abs(Math.sin(t * 3)) * 10), ay = (e.y + e.h) * T - T * 1.4;
  ctx.save(); ctx.fillStyle = '#ffd23a'; ctx.strokeStyle = '#1a0f0c'; ctx.lineWidth = 3; ctx.shadowColor = 'rgba(255,200,60,0.9)'; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.moveTo(ax - dir * 22, ay - 9); ctx.lineTo(ax, ay - 9); ctx.lineTo(ax, ay - 20); ctx.lineTo(ax + dir * 22, ay); ctx.lineTo(ax, ay + 20); ctx.lineTo(ax, ay + 9); ctx.lineTo(ax - dir * 22, ay + 9); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0; ctx.stroke();
  ctx.font = '800 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeText('EXIT', ax, ay - 28); ctx.fillStyle = '#fff3d6'; ctx.fillText('EXIT', ax, ay - 28);
  ctx.restore();
}
function drawDark(ctx: CanvasRenderingContext2D, G: Game, X: Extra) {
  if (!darkC.c) { darkC.c = document.createElement('canvas'); darkC.c.width = W; darkC.c.height = H; }
  const c = darkC.c, g = c.getContext('2d')!;
  g.globalCompositeOperation = 'source-over';
  g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(3,2,4,0.72)'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-out';
  const hole = (x: number, y: number, r: number) => {
    // hard light: a full circle and one hard half-step ring, no soft falloff
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(x, y, r + 18, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(0,0,0,1)'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  };
  const d = G.heroes.dora;
  if (X.has('lantern')) hole(d.b.x, d.b.y - 40, X.lanternRadius); else hole(d.b.x, d.b.y - 40, 70);
  const e = G.heroes.enzo; hole(e.b.x, e.b.y - 36, 46);
  for (const s of G.room.ents) if (s.t === 'shrine') hole((s.x + 0.5) * T, (s.y + 0.5) * T, 64);
  // a judge sits under his own lamp, so you always see who you are fighting
  if (G.boss) { const p = G.boss.cfg.perches[G.boss.perch]; hole((p.x + 0.5) * T, (p.y - 1) * T, 120); }
  ctx.drawImage(c, 0, 0);
}

/** the keepsake picture for a dialog card, if any */
export const keepName = (n: number) => KEEPSAKES[n]?.name ?? '';
