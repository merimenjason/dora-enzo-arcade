// The Ship: drawing only, Canvas 2D on a 1280×720 logical canvas. Every picture is a painted file from
// public/the-ship (see lib/the-ship-art.ts); code only composites, tints, flips and scales them, and draws transient
// effects (the bridge beam, fades) and the HUD text. A file that is missing or not loaded yet shows as a loud magenta
// box, so missing art is obvious and never covered up with a code-drawn stand-in.
import { ABILITY_INFO, AREA, COLS, H, ROOM, ROWS, TILE, W, type AreaId, type RoomDef } from './the-ship-world';
import { BOSS_NAME, buildGrid, type Boss, type Foe, type Grid, type Hero, type Pose, type Ship } from './the-ship-game';
import { ART, BOSS_FRAMES, FOE_FRAMES, POSE_ANIM, allAssets, bgFor } from './the-ship-art';
import { FRAMES } from './the-ship-frames';

/* ───────────── images ───────────── */
export const IMG: Record<string, HTMLImageElement> = {};
const loading: Record<string, Promise<boolean>> = {};
export const MISSING = new Set<string>();
/** bumps whenever an image arrives, so cached layers rebuild */
export let imgGen = 0;
/** key is the path under /the-ship/ without the extension, e.g. 'hero/dora-stand' */
export function loadImg(key: string) {
  if (!loading[key]) loading[key] = new Promise((res) => {
    const im = new Image();
    im.onload = () => { IMG[key] = im; imgGen++; res(true); };
    im.onerror = () => { MISSING.add(key); res(false); };
    im.src = `${ART}${key}.webp`;
  });
  return loading[key];
}
/** load every painted file; resolves when all have loaded or failed, or after `ms` */
export function loadAll(ms = 15000) {
  const keys = allAssets().map((p) => p.replace(/^the-ship\//, '').replace(/\.webp$/, ''));
  return Promise.race([Promise.all(keys.map(loadImg)), new Promise((r) => setTimeout(r, ms))]);
}
const img = (k: string) => { const im = IMG[k]; if (!im) void loadImg(k); return im; };

/** the frame box for a file, in file px (files are 2× game scale) */
function frameOf(k: string, im: HTMLImageElement) {
  const short = k.slice(k.indexOf('/') + 1);
  const f = FRAMES[k] ?? FRAMES[short] ?? FRAMES[`${k}.webp`] ?? FRAMES[`${short}.webp`];
  return f ?? { w: im.naturalWidth, h: im.naturalHeight, ax: im.naturalWidth / 2, ay: im.naturalHeight };
}

function magenta(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label = '') {
  cx.save();
  cx.fillStyle = '#ff00ff'; cx.fillRect(x, y, w, h);
  cx.strokeStyle = '#000'; cx.lineWidth = 2; cx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  if (label && w > 30) { cx.fillStyle = '#000'; cx.font = '10px system-ui,sans-serif'; cx.textBaseline = 'top'; cx.fillText(label.slice(0, Math.floor(w / 6)), x + 3, y + 3, w - 6); }
  cx.restore();
}

/** draw a sprite so its anchor sits on (x,y), at half the file's scale (files are 2×); flip mirrors it */
function sprite(cx: CanvasRenderingContext2D, k: string, x: number, y: number, flip = false, s = 0.5, missW = 40, missH = 60) {
  const im = img(k);
  if (!im) { magenta(cx, x - missW / 2, y - missH, missW, missH, k); return; }
  const f = frameOf(k, im);
  cx.save(); cx.translate(x, y); if (flip) cx.scale(-1, 1);
  cx.drawImage(im, -f.ax * s, -f.ay * s, im.naturalWidth * s, im.naturalHeight * s);
  cx.restore();
}

/** fit a prop inside a box (keeping its shape), bottom-centred on (x,y) */
function prop(cx: CanvasRenderingContext2D, name: string, x: number, y: number, maxW: number, maxH: number, flip = false) {
  const k = `prop/${name}`, im = img(k);
  if (!im) { magenta(cx, x - maxW / 2, y - maxH, maxW, maxH, k); return; }
  const s = Math.min(maxW / im.naturalWidth, maxH / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s;
  cx.save(); cx.translate(x, y); if (flip) cx.scale(-1, 1);
  cx.drawImage(im, -w / 2, -h, w, h); cx.restore();
}
/** stretch a prop over a rectangle (hatches and gates fill their door cells) */
function propRect(cx: CanvasRenderingContext2D, name: string, x: number, y: number, w: number, h: number) {
  const k = `prop/${name}`, im = img(k);
  if (!im) { magenta(cx, x, y, w, h, k); return; }
  cx.drawImage(im, x, y, w, h);
}

/** fill a rectangle with a painted seamless texture (80 px tile in the file = 40 px in game) */
function texFill(cx: CanvasRenderingContext2D, name: string, x: number, y: number, w: number, h: number) {
  const k = `tex/${name}`, im = img(k);
  if (!im) { magenta(cx, x, y, w, h, k); return; }
  const pat = cx.createPattern(im, 'repeat'); if (!pat) return;
  pat.setTransform(new DOMMatrix().scale(TILE * 2 / im.naturalWidth));
  cx.save(); cx.fillStyle = pat; cx.fillRect(x, y, w, h); cx.restore();
}

/** a horizontal piece run: left cap, tiled middle, right cap, 40 px tall, top at y */
function pieceRun(cx: CanvasRenderingContext2D, name: string, x0: number, x1: number, y: number, capL = true, capR = true) {
  const L = img(`piece/${name}-l`), M = img(`piece/${name}-m`), R = img(`piece/${name}-r`);
  const w = x1 - x0;
  if (!M) { magenta(cx, x0, y, w, TILE, `piece/${name}-m`); return; }
  const sc = (im: HTMLImageElement) => TILE / im.naturalHeight;
  const lw = capL && L ? Math.min(w / 2, L.naturalWidth * sc(L)) : 0, rw = capR && R ? Math.min(w / 2, R.naturalWidth * sc(R)) : 0;
  cx.save(); cx.beginPath(); cx.rect(x0 + lw - 0.5, y - 1, w - lw - rw + 1, TILE + 2); cx.clip();
  const mw = M.naturalWidth * sc(M);
  for (let x = x0 + lw; x < x1 - rw; x += mw - 0.5) cx.drawImage(M, x, y, mw, TILE);
  cx.restore();
  if (capL) { if (L) cx.drawImage(L, x0, y, lw, TILE); else magenta(cx, x0, y, 20, TILE, `piece/${name}-l`); }
  if (capR) { if (R) cx.drawImage(R, x1 - rw, y, rw, TILE); else magenta(cx, x1 - 20, y, 20, TILE, `piece/${name}-r`); }
}
/** a vertical piece run (ladders, hanging cables): l = top, m = middle, r = bottom, 40 px wide */
function pieceCol(cx: CanvasRenderingContext2D, name: string, x: number, y0: number, y1: number) {
  for (let y = y0; y < y1; y += TILE) {
    const part = y === y0 ? 'l' : y + TILE >= y1 ? 'r' : 'm';
    const k = `piece/${name}-${y0 + TILE >= y1 ? 'm' : part}`, im = img(k);
    if (!im) { magenta(cx, x, y, TILE, TILE, k); continue; }
    cx.drawImage(im, x, y, TILE, TILE);
  }
}
/** a cable piece turned on its side, for vertical cable runs */
function cableCol(cx: CanvasRenderingContext2D, x: number, y0: number, y1: number) {
  cx.save(); cx.translate(x + TILE, y0); cx.rotate(Math.PI / 2);
  pieceRun(cx, 'cable', 0, y1 - y0, 0, false, false);
  cx.restore();
}

/* ───────────── the static tile layer ───────────── */
const layerCache = new Map<string, HTMLCanvasElement>();
function mkCanvas() { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }

/** paint a room's tiles (no background) into a context, in one state */
export function drawTiles(cx: CanvasRenderingContext2D, g: Grid, state: 'hotel' | 'ship') {
  const t = g.t, at = (c: number, r: number) => (r < 0 || r >= ROWS || c < 0 || c >= COLS ? '' : t[r][c]);
  const wall = state === 'hotel' ? 'hotel-wall' : 'ship-wall', S = state;
  // solid fill, in horizontal runs
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS;) {
      if (t[r][c] !== '#') { c++; continue; }
      let e = c; while (e < COLS && t[r][e] === '#') e++;
      texFill(cx, wall, c * TILE, r * TILE, (e - c) * TILE, TILE);
      c = e;
    }
  }
  // the floor piece along every exposed top edge of a solid run, so standable surfaces read in both states
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS;) {
      const top = (cc: number) => t[r][cc] === '#' && r > 0 && !['#', 'D', 'G'].includes(at(cc, r - 1));
      if (!top(c)) { c++; continue; }
      let e = c; while (e < COLS && top(e)) e++;
      pieceRun(cx, `${S}-floor`, c * TILE, e * TILE, r * TILE, c > 0, e < COLS);
      c = e;
    }
  }
  // thin ledges, rails, hazards and horizontal cables
  const runs: [string, string][] = [['=', `${S}-ledge`], ['r', `${S}-rail`], ['^', `${S}-hazard`]];
  for (const [ch, piece] of runs) for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS;) {
    if (t[r][c] !== ch) { c++; continue; }
    let e = c; while (e < COLS && t[r][e] === ch) e++;
    pieceRun(cx, piece, c * TILE, e * TILE, r * TILE, c > 0, e < COLS);
    c = e;
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS;) {
    if (t[r][c] !== 'c' || (at(c - 1, r) !== 'c' && at(c + 1, r) !== 'c' && (at(c, r - 1) === 'c' || at(c, r + 1) === 'c'))) { c++; continue; }
    let e = c; while (e < COLS && t[r][e] === 'c') e++;
    pieceRun(cx, 'cable', c * TILE, e * TILE, r * TILE, false, false);
    c = e;
  }
  // ladders and vertical cables, in columns
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS;) {
    const ch = t[r][c];
    if (ch === 'H') { let e = r; while (e < ROWS && t[e][c] === 'H') e++; pieceCol(cx, 'ladder', c * TILE, r * TILE, e * TILE); r = e; continue; }
    if (ch === 'c' && at(c - 1, r) !== 'c' && at(c + 1, r) !== 'c') { let e = r; while (e < ROWS && t[e][c] === 'c' && at(c - 1, e) !== 'c' && at(c + 1, e) !== 'c') e++; if (e === r) e = r + 1; cableCol(cx, c * TILE, r * TILE, e * TILE); r = e; continue; }
    r++;
  }
}

/** the room's fixed things that belong to the static layer: hatches and gates */
function drawDoors(cx: CanvasRenderingContext2D, g: Grid) {
  for (const th of g.things) {
    if (th.k !== 'D' && th.k !== 'G') continue;
    const above = th.r > 0 ? g.things.find((o) => o.k === th.k && o.c === th.c && o.r === th.r - 1) : null;
    if (above) continue;
    let n = 1; while (g.things.some((o) => o.k === th.k && o.c === th.c && o.r === th.r + n)) n++;
    const shut = g.t[th.r][th.c] === th.k;
    if (th.k === 'D') propRect(cx, shut ? 'hatch' : 'hatch-open', th.c * TILE, th.r * TILE, TILE, n * TILE);
    else if (shut) propRect(cx, 'gate', th.c * TILE, th.r * TILE, TILE, n * TILE);
  }
}

/** background plus tiles plus doors for one room in one state, cached */
export function roomLayer(def: RoomDef, state: 'hotel' | 'ship', opened: Record<string, boolean>, g?: Grid) {
  const ids = Object.keys(opened).filter((k) => opened[k] && k.startsWith(def.id + ':')).sort().join(',');
  const key = `${def.id}|${state}|${ids}|${imgGen}`;
  let c = layerCache.get(key);
  if (c) return c;
  if (layerCache.size > 24) layerCache.clear();
  c = mkCanvas(); const cx = c.getContext('2d')!;
  const bg = img(bgFor(def.id, def.area, state));
  if (bg) cx.drawImage(bg, 0, 0, W, H); else magenta(cx, 0, 0, W, H, bgFor(def.id, def.area, state));
  const grid = g ?? buildGrid(def, state, opened);
  drawTiles(cx, grid, state);
  drawDoors(cx, grid);
  layerCache.set(key, c);
  return c;
}

/* ───────────── things that change ───────────── */
function drawThings(cx: CanvasRenderingContext2D, G: Ship) {
  const g = G.grid, ship = G.state === 'ship';
  for (const th of g.things) {
    const floor = (th.r + 1) * TILE;
    switch (th.k) {
      case 'V': prop(cx, G.opened[th.id] ? 'valve-open' : 'valve', th.x, floor, 64, 64); break;
      case 'E': prop(cx, G.woke[G.def.area] ? 'breaker-on' : 'breaker', th.x, floor, 64, 80); break;
      case 'B': prop(cx, ship ? 'bell-ship' : 'bell-hotel', th.x, floor, 60, 72); break;
      case 'i': prop(cx, 'plaque', th.x, floor, 44, 60); break;
      case 'k': if (!G.eaten.has(th.id)) prop(cx, 'toast', th.x, floor - 2, 40, 30); break;
      case 'h': if (!G.taken[th.id]) prop(cx, 'tiffin', th.x, floor - 2, 34, 44); break;
      case '!': {
        const it = ship ? G.def.itemShip : G.def.item;
        if (it && !G.ab[it]) prop(cx, ABILITY_INFO[it].img, th.x, floor - 4 + Math.sin(G.anim * 3) * 3, 44, 44);
        break;
      }
      case 'o': prop(cx, 'ring', th.x, th.y + 20, 40, 40); break;
    }
  }
}
function drawVehs(cx: CanvasRenderingContext2D, G: Ship) {
  for (const v of G.vehs) {
    const p = G.vehPos(v);
    if (v.kind === 'trolley') {
      const face = v.rider ? G.b.face : 1;
      prop(cx, 'trolley', p.x + face * 26, p.y + 12, 84, 64, face < 0);
    } else {
      // the cradle hangs from its cable, 100 px above the floor of the cradle; the hanger is a cable piece
      const top = p.y - 100 + 20, cradleH = 64;
      cableColThin(cx, p.x, top, p.y - cradleH + 6);
      prop(cx, 'gondola', p.x, p.y + 14, 96, cradleH + 14);
    }
  }
}
function cableColThin(cx: CanvasRenderingContext2D, x: number, y0: number, y1: number) {
  if (y1 <= y0) return;
  const M = img('piece/cable-m');
  if (!M) { magenta(cx, x - 3, y0, 6, y1 - y0); return; }
  cx.save(); cx.translate(x + 6, y0); cx.rotate(Math.PI / 2);
  cx.drawImage(M, 0, 0, y1 - y0, 12); cx.restore();
}

/* ───────────── heroes, foes, bosses ───────────── */
function heroFrame(hero: Hero, pose: Pose, t: number) {
  const a = POSE_ANIM[pose] ?? POSE_ANIM.idle;
  const fs = 'f' in a ? a.f : a[hero];
  const i = a.fps ? Math.floor(t * a.fps) % fs.length : 0;
  return `hero/${hero}-${fs[i]}`;
}
function drawHero(cx: CanvasRenderingContext2D, hero: Hero, x: number, y: number, pose: Pose, face: number, t: number, alpha = 1) {
  cx.save(); cx.globalAlpha = alpha;
  sprite(cx, heroFrame(hero, pose, t), x, y, face < 0, 0.5, 36, 60);
  cx.restore();
}
function foeFrame(f: Foe, t: number) {
  const fs = FOE_FRAMES[f.kind];
  const k = (n: string) => `foe/${f.kind}-${n}`;
  if (f.hp <= 0 || f.dead > 0) return k(fs[4]);
  if (f.st === 'lunge' || f.st === 'dive') return k(fs[3]);
  if (f.st === 'wind') return k(f.kind === 'cart' ? 'alert' : fs[0]);
  const cyc = fs.slice(1, 3);
  return k(cyc[Math.floor(t * (f.kind === 'gull' ? 6 : 4)) % 2]);
}
function drawFoe(cx: CanvasRenderingContext2D, f: Foe, t: number) {
  const hurt = f.hitT > 0 && Math.floor(t * 20) % 2 === 0;
  cx.save(); if (f.dead > 0) cx.globalAlpha = Math.min(1, f.dead / 0.6);
  // gulls hang by their centre; the rest stand on their feet
  sprite(cx, foeFrame(f, t), f.x, f.kind === 'gull' ? f.y + 15 : f.y, f.face < 0, 0.5, 44, 44);
  if (hurt) { cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.35; sprite(cx, foeFrame(f, t), f.x, f.kind === 'gull' ? f.y + 15 : f.y, f.face < 0); }
  cx.restore();
}
function bossFrame(B: Boss) {
  const [stand, a, b2, broken] = BOSS_FRAMES[B.id];
  const st = B.st;
  let n = stand;
  if (B.dead > 0 || st === 'broken') n = broken;
  else if (B.id === 'keeper') n = st === 'charge' || st === 'wind' ? a : st === 'stun' ? b2 : stand;
  else if (B.id === 'crane') n = st === 'slam' || st === 'track' ? a : st === 'open' ? b2 : stand;
  else if (B.id === 'motor') n = st === 'drops' ? a : st === 'brake' ? b2 : stand;
  else if (B.id === 'bridge') n = st === 'warn' || st === 'sweep' ? a : st === 'peer' ? b2 : stand;
  else if (B.id === 'winch') n = st === 'swing' ? a : st === 'bite' || st === 'clutch' ? b2 : stand;
  return `boss/${B.id}-${n}`;
}
function drawBoss(cx: CanvasRenderingContext2D, G: Ship, B: Boss) {
  const t = G.anim;
  // the crane's shadow on the floor while it lines up a slam
  if (B.id === 'crane' && (B.st === 'aim' || B.st === 'track' || B.st === 'slam')) {
    const k = B.st === 'aim' ? 0.55 + 0.25 * Math.sin(t * 20) : 0.35;
    cx.save(); cx.fillStyle = `rgba(0,0,0,${k})`; cx.beginPath(); cx.ellipse(B.x, 640, B.w / 2, 12, 0, 0, Math.PI * 2); cx.fill(); cx.restore();
  }
  // the motor's counterweights, with a warning stripe in their lane first
  for (const d of G.drops) {
    if (d.st === 'warn') {
      cx.save(); cx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 24);
      const gr = cx.createLinearGradient(d.x - 55, 0, d.x + 55, 0);
      gr.addColorStop(0, 'rgba(255,170,0,0)'); gr.addColorStop(0.5, 'rgba(255,170,0,1)'); gr.addColorStop(1, 'rgba(255,170,0,0)');
      cx.fillStyle = gr; cx.fillRect(d.x - 55, 0, 110, 640); cx.restore();
    }
    prop(cx, 'counterweight', d.x, d.y, 110, 150);
  }
  // the winch's anchor on its chain from the gantry
  if (B.id === 'winch') {
    const ax = B.ax, ay = B.ay;
    const M = img('piece/cable-m');
    const len = Math.hypot(ax - 600, ay - 40 - 60), ang = Math.atan2(ay - 60 - 40, ax - 600);
    if (M) { cx.save(); cx.translate(600, 40); cx.rotate(ang); cx.drawImage(M, 0, -8, len, 16); cx.restore(); }
    else magenta(cx, 596, 40, 8, 40, 'piece/cable-m');
    prop(cx, 'anchor', ax, ay, 120, 130);
  }
  const flash = B.hitT > 0 && Math.floor(t * 20) % 2 === 0;
  cx.save(); if (B.dead > 0) cx.globalAlpha = 0.5 + 0.5 * Math.min(1, B.dead);
  sprite(cx, bossFrame(B), B.x, B.y, B.face > 0, 0.5, B.w, B.h);
  if (flash) { cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = 0.4; sprite(cx, bossFrame(B), B.x, B.y, B.face > 0, 0.5, B.w, B.h); }
  cx.restore();
  // the bridge's beam: a transient light effect along the deck
  if (B.id === 'bridge' && (B.st === 'sweep' || B.st === 'warn')) {
    cx.save();
    const x0 = B.x + B.w / 2, x1 = B.st === 'sweep' ? B.beamX : x0;
    if (B.st === 'warn') { cx.globalAlpha = 0.3 + 0.3 * Math.sin(t * 30); cx.fillStyle = '#ffb347'; cx.fillRect(x0, B.y - 40, W - x0, 24); }
    else {
      // a faint trail behind, bright only where it burns (±30 px of beamX)
      const gr = cx.createLinearGradient(0, B.y - 44, 0, B.y - 12); gr.addColorStop(0, 'rgba(255,190,80,0)'); gr.addColorStop(0.5, 'rgba(255,200,90,.9)'); gr.addColorStop(1, 'rgba(255,190,80,0)');
      cx.globalAlpha = 0.25; cx.fillStyle = gr; cx.fillRect(x0, B.y - 44, Math.max(0, x1 - x0), 32);
      cx.globalAlpha = 1; cx.fillRect(x1 - 30, B.y - 44, 60, 32);
      cx.fillStyle = 'rgba(255,240,200,.95)'; cx.beginPath(); cx.arc(x1, B.y - 28, 16, 0, Math.PI * 2); cx.fill();
    }
    cx.restore();
  }
}

/* ───────────── water in front ───────────── */
function drawWater(cx: CanvasRenderingContext2D, g: Grid, state: 'hotel' | 'ship', t: number) {
  const name = state === 'hotel' ? 'pool' : 'bilge', im = img(`tex/${name}`);
  cx.save(); cx.globalAlpha = 0.62;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS;) {
    if (g.t[r][c] !== 'w') { c++; continue; }
    let e = c; while (e < COLS && g.t[r][e] === 'w') e++;
    if (!im) magenta(cx, c * TILE, r * TILE, (e - c) * TILE, TILE, `tex/${name}`);
    else {
      const pat = cx.createPattern(im, 'repeat');
      if (pat) { pat.setTransform(new DOMMatrix().translate((t * 12) % (TILE * 2), 0).scale(TILE * 2 / im.naturalWidth)); cx.fillStyle = pat; cx.fillRect(c * TILE, r * TILE, (e - c) * TILE, TILE); }
    }
    c = e;
  }
  cx.restore();
}

/* ───────────── the peel ───────────── */
let peelCv: HTMLCanvasElement | null = null;
function drawPeel(cx: CanvasRenderingContext2D, G: Ship) {
  const P = G.peel!, def = ROOM[P.room];
  const hotel = roomLayer(def, 'hotel', G.opened), ship = roomLayer(def, 'ship', G.opened);
  const k = Math.min(1, P.t / P.dur), e = k * k * (3 - 2 * k);
  // the tear runs from the right edge to the left, leaning, with a jagged edge
  const lean = 260, X = W + lean + 80 - e * (W + 2 * lean + 160);
  const edge: [number, number][] = [];
  for (let y = -20, i = 0; y <= H + 20; y += 24, i++) {
    const j = Math.sin(i * 2.3 + 1) * 14 + Math.sin(i * 5.1) * 9;
    edge.push([X + (y / H) * lean - lean / 2 + j, y]);
  }
  cx.drawImage(ship, 0, 0);
  // the hotel layer, left of the tear
  cx.save(); cx.beginPath(); cx.moveTo(-10, -20); for (const [x, y] of edge) cx.lineTo(x, y); cx.lineTo(-10, H + 20); cx.closePath(); cx.clip();
  cx.drawImage(hotel, 0, 0); cx.restore();
  // the curl: a mirrored, shaded strip of the hotel layer just right of the tear, as if its skin curls back
  if (!peelCv) { peelCv = document.createElement('canvas'); peelCv.width = W; peelCv.height = H; }
  const pc = peelCv.getContext('2d')!; pc.clearRect(0, 0, W, H);
  const curlW = 70 + 40 * Math.sin(k * Math.PI);
  pc.save(); pc.beginPath(); for (const [x, y] of edge) pc.lineTo(x, y);
  for (let i = edge.length - 1; i >= 0; i--) { const [x, y] = edge[i]; pc.lineTo(x + curlW * (0.7 + 0.3 * Math.sin(i * 1.7)), y); }
  pc.closePath(); pc.clip();
  pc.translate(2 * X, 0); pc.scale(-1, 1); pc.drawImage(hotel, 0, 0); pc.restore();
  pc.save(); pc.globalCompositeOperation = 'source-atop';
  const gr = pc.createLinearGradient(X - 60, 0, X + curlW + 60, 0);
  gr.addColorStop(0, 'rgba(255,250,235,.55)'); gr.addColorStop(0.45, 'rgba(0,0,0,.05)'); gr.addColorStop(1, 'rgba(20,10,5,.6)');
  pc.fillStyle = gr; pc.fillRect(0, 0, W, H); pc.restore();
  // its shadow on the steel
  cx.save(); cx.globalAlpha = 0.35; cx.filter = 'blur(6px)'; cx.translate(14, 8); cx.globalCompositeOperation = 'multiply';
  cx.drawImage(peelCv, 0, 0); cx.restore();
  cx.drawImage(peelCv, 0, 0);
}

/* ───────────── HUD ───────────── */
function panel(cx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a = 0.82) {
  cx.save(); cx.fillStyle = `rgba(14,18,28,${a})`; cx.strokeStyle = 'rgba(255,214,140,.55)'; cx.lineWidth = 2;
  cx.beginPath(); cx.roundRect(x, y, w, h, 10); cx.fill(); cx.stroke(); cx.restore();
}
function wrap(cx: CanvasRenderingContext2D, text: string, maxW: number) {
  const out: string[] = []; let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (cx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; }
  if (line) out.push(line);
  return out;
}
function textBox(cx: CanvasRenderingContext2D, text: string, cxX: number, y: number, maxW: number, font = '600 20px system-ui,sans-serif', color = '#fff6e4') {
  cx.save(); cx.font = font;
  const lines = wrap(cx, text, maxW - 32), lh = parseInt(font.match(/(\d+)px/)![1]) * 1.3;
  const w = Math.min(maxW, Math.max(...lines.map((l) => cx.measureText(l).width)) + 32), h = lines.length * lh + 18;
  panel(cx, cxX - w / 2, y, w, h);
  cx.fillStyle = color; cx.textAlign = 'center'; cx.textBaseline = 'top';
  lines.forEach((l, i) => cx.fillText(l, cxX, y + 10 + i * lh));
  cx.restore();
  return h;
}

const CAPTION: Record<string, string> = {
  'cut-intro': 'Closing time at the Shoppes canal. Under the polished floor, something made of steel is waking up.',
  'cut-liftoff': 'The SkyPark tears free of its three towers and lifts into the night over Marina Bay.',
  'cut-home': 'Dawn over the bay. The ship settles back on her towers, with a crew of two.',
};

function drawHud(cx: CanvasRenderingContext2D, G: Ship) {
  // hearts
  for (let i = 0; i < G.maxHp; i++) {
    const x = 24 + i * 34, y = 20, full = i < G.hp;
    const im = img(full ? 'prop/heart' : 'prop/heart-empty');
    if (im) cx.drawImage(im, x, y, 30, 30); else magenta(cx, x, y, 30, 30);
  }
  // area and room
  cx.save(); cx.font = '700 18px system-ui,sans-serif';
  const label = `${AREA[G.def.area as AreaId].short} · ${G.def.name}`, lw = cx.measureText(label).width + 28;
  panel(cx, W - lw - 20, 16, lw, 36);
  cx.fillStyle = '#ffe3a6'; cx.textBaseline = 'middle'; cx.textAlign = 'right'; cx.fillText(label, W - 34, 35);
  cx.restore();
  // the goal
  const goal = G.goal().text;
  // the goal line fades while the leader is up behind it (the SkyPark's high rings)
  cx.save(); if (G.b.y - 54 < 110) cx.globalAlpha = 0.3;
  textBox(cx, goal, W / 2, 62, 760, '600 17px system-ui,sans-serif', '#e9f2ff');
  cx.restore();
  // compass arrow at the edge toward the next room
  const side = G.nextSide();
  if (side) {
    const pulse = 0.75 + 0.25 * Math.sin(G.anim * 5);
    const [x, y, a] = side === 'L' ? [34, H / 2, Math.PI] : side === 'R' ? [W - 34, H / 2, 0] : side === 'U' ? [Math.max(40, Math.min(W - 40, G.exitX('U'))), 104, -Math.PI / 2] : [Math.max(40, Math.min(W - 40, G.exitX('D'))), H - 34, Math.PI / 2];
    cx.save(); cx.translate(x, y); cx.rotate(a); cx.globalAlpha = pulse;
    cx.fillStyle = 'rgba(14,18,28,.8)'; cx.beginPath(); cx.arc(0, 0, 24, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = '#ffcf5a'; cx.beginPath(); cx.moveTo(14, 0); cx.lineTo(-8, -12); cx.lineTo(-3, 0); cx.lineTo(-8, 12); cx.closePath(); cx.fill();
    cx.restore();
  }
  // the prompt above the leader
  if (G.prompt && !G.talk && !G.cut) {
    cx.save(); cx.font = '700 17px system-ui,sans-serif';
    const w = cx.measureText(G.prompt).width + 24, x = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, G.b.x)), y = Math.max(40, G.b.y - 108);
    panel(cx, x - w / 2, y, w, 30, 0.88);
    cx.fillStyle = '#ffe9a8'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(G.prompt, x, y + 15);
    cx.restore();
  }
  // the sign
  if (G.sign) textBox(cx, G.sign, W / 2, G.b.y > 420 ? 214 : H - 150, 820, '600 19px system-ui,sans-serif', '#fff6e4');
  // the toast
  if (G.msgT > 0 && G.msg && !G.talk) { cx.save(); cx.globalAlpha = Math.min(1, G.msgT * 3); textBox(cx, G.msg, W / 2, G.boss ? 176 : 128, 800, '700 20px system-ui,sans-serif', '#ffe3a6'); cx.restore(); }
  // the boss bar
  const B = G.boss;
  if (B && !(B.dead > 0 && B.dead < 0.2)) {
    const bw = 520, x = (W - bw) / 2, y = 140;
    panel(cx, x - 14, y - 30, bw + 28, 58);
    cx.save(); cx.font = '700 16px system-ui,sans-serif'; cx.fillStyle = '#ffd7c2'; cx.textBaseline = 'top'; cx.fillText(BOSS_NAME[B.id], x, y - 24);
    cx.fillStyle = 'rgba(255,255,255,.15)'; cx.fillRect(x, y, bw, 14);
    cx.fillStyle = '#e8553a'; cx.fillRect(x, y, bw * Math.max(0, B.hp) / B.max, 14);
    cx.restore();
  }
}

function drawCut(cx: CanvasRenderingContext2D, G: Ship) {
  const c = G.cut!, im = img(`cut/${c.id}`);
  cx.fillStyle = '#05070c'; cx.fillRect(0, 0, W, H);
  if (im) { const s = Math.max(W / im.naturalWidth, H / im.naturalHeight); const w = im.naturalWidth * s, h = im.naturalHeight * s; cx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); }
  else magenta(cx, 0, 0, W, H, `cut/${c.id}`);
  cx.save(); cx.globalAlpha = Math.min(1, c.t * 2);
  textBox(cx, CAPTION[c.id] ?? '', W / 2, H - 120, 900, '600 22px system-ui,sans-serif', '#fff6e4');
  if (c.t > 0.8) { cx.font = '700 16px system-ui,sans-serif'; const s = 'Space: continue', w = cx.measureText(s).width + 24; panel(cx, W - w - 24, H - 46, w, 30); cx.fillStyle = '#ffe3a6'; cx.textAlign = 'right'; cx.textBaseline = 'middle'; cx.fillText(s, W - 36, H - 31); }
  cx.restore();
}

/* ───────────── one frame ───────────── */
export function render(cx: CanvasRenderingContext2D, G: Ship) {
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (G.title) {
    const def = ROOM.s1;
    cx.drawImage(roomLayer(def, 'hotel', {}), 0, 0);
    cx.fillStyle = 'rgba(5,8,16,.45)'; cx.fillRect(0, 0, W, H);
    return;
  }
  if (G.cut) { drawCut(cx, G); return; }
  if (G.peel) { drawPeel(cx, G); drawHud(cx, G); return; }
  const state = G.state;
  cx.drawImage(roomLayer(G.def, state, G.opened, G.grid), 0, 0);
  drawThings(cx, G);
  drawVehs(cx, G);
  if (G.boss) drawBoss(cx, G, G.boss);
  for (const f of G.foes) drawFoe(cx, f, G.anim);
  const other: Hero = G.lead === 'dora' ? 'enzo' : 'dora';
  drawHero(cx, other, G.fol.x, G.fol.y, G.fol.pose, G.fol.face, G.anim + 0.3);
  const blink = G.inv > 0 && Math.floor(G.inv * 12) % 2 === 0;
  drawHero(cx, G.lead, G.b.x, G.b.y, G.pose, G.b.face, G.anim, blink ? 0.3 : 1);
  // the line from Dora to the ring while she zips or hangs
  const r = G.zip ?? G.ring;
  if (r) {
    const M = img('piece/cable-m'), x0 = G.b.x, y0 = G.b.y - 50, len = Math.hypot(r.x - x0, r.y - y0);
    if (M && len > 2) { cx.save(); cx.translate(x0, y0); cx.rotate(Math.atan2(r.y - y0, r.x - x0)); cx.drawImage(M, 0, -4, len, 8); cx.restore(); }
  }
  drawWater(cx, G.grid, state, G.anim);
  if (G.ko > 0) { cx.fillStyle = `rgba(0,0,0,${Math.min(0.6, (1.6 - G.ko) * 0.6)})`; cx.fillRect(0, 0, W, H); }
  if (G.revive > 0) { cx.fillStyle = `rgba(0,0,0,${G.revive * 0.6})`; cx.fillRect(0, 0, W, H); }
  drawHud(cx, G);
}

/** the hero's stand frame as a data URL-free path, for the dialogue portrait */
export const portrait = (h: Hero) => `${ART}hero/${h}-stand.webp`;
