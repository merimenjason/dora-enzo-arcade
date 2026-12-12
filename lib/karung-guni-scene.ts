// Karung Guni (game 136): the scene. Drawing only, Canvas 2D, on a fixed 1280×800 stage with a fixed side-on camera.
// Every picture is a Codex painting from public/karung-guni/ (made by scripts/karung-guni-art.py; sizes and the
// measured cart and arc points are in lib/karung-guni-art.ts). Simple shapes are drawn only while a picture is still
// loading. The scene keeps a little state of its own (SceneFx) for things the engine doesn't hold: Dora's poses
// through a haggle, the gate that just shut, dust, coins, items left lying on the road. Rules: lib/karung-guni-game.ts.
import {
  ITEMS, NEIGHBOURS, SLOTS, SLIDE_TICKS, SALE_TICKS, needle, tiltOf, landY, canDropAt, preview, telegraph, redAt, amberAt, zoneOf,
  warnTicks, rows, overhang, type Game, type Placed, type Who, type Ev,
} from './karung-guni-game';
import { SIZES, ARC, CART } from './karung-guni-art';

export const W = 1280, H = 800;
export const SLOT_W = 64, ROW_H = 36, TRAY_CX = 1020, TRAY_Y = 600, GROUND = 690;
export const TRAY_X = TRAY_CX - (SLOTS / 2) * SLOT_W;
export const ROAD_SPEED = 1.6;      // px per tick that the road, signs and bumps scroll by
const FAR = 0.45;                    // the estate behind the road scrolls slower
const NEAR = 0.92;                   // trees, lamps and signs on the footpath
const ROAD_Y = 693;                  // where the painted road starts (the kerb's foot)
const FEET = 756;                    // where people and wheels touch the road
const ART = '/karung-guni/';

// ------------------------------------------------------------------------------------------------- loading
export interface Art { img: Record<string, HTMLImageElement>; total: number; loaded: number; failed: string[] }
/** start loading every sprite (call from an effect, never at module scope: the page also renders on the server) */
export function loadArt(): Art {
  const names = Object.keys(SIZES);
  const art: Art = { img: {}, total: names.length, loaded: 0, failed: [] };
  for (const n of names) {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => { art.loaded++; };
    im.onerror = () => { art.failed.push(n); };
    im.src = ART + n + '.webp';
    art.img[n] = im;
  }
  return art;
}
export const artUrls = () => Object.keys(SIZES).map((n) => ART + n + '.webp');
const ready = (art: Art | null, n: string) => { const im = art?.img[n]; return im && im.complete && im.naturalWidth > 0 ? im : null; };

// ------------------------------------------------------------------------------------------------- scene state
interface Puff { x: number; y: number; t0: number; big: boolean; vx: number }
interface Coin { x0: number; y0: number; x1: number; y1: number; t0: number; dur: number }
interface Left { id: string; broken: boolean; wx: number }
export interface SceneFx {
  g: Game | null; seen: WeakSet<Ev>;
  bought: { t0: number; hi: number } | null; frown: { t0: number; hi: number } | null;
  shut: { t0: number; hi: number } | null; bye: { t0: number; hi: number } | null;
  arrive: { t0: number; hi: number } | null; pleased: number; putout: number; wobble: number; cheer: boolean;
  puffs: Puff[]; coins: Coin[]; left: Left[]; lastEvAt: number; dist: number; frame: number; resultAt: number;
}
export const newFx = (): SceneFx => ({ g: null, seen: new WeakSet(), bought: null, frown: null, shut: null, bye: null, arrive: null, pleased: -999, putout: -999, wobble: -999, cheer: false, puffs: [], coins: [], left: [], lastEvAt: -1, dist: 0, frame: 0, resultAt: 0 });

// ------------------------------------------------------------------------------------------------- where things are
// the painted block: five gates a floor; the two lower corridors are used (the top one is under the goal line)
const GATE_X = [52, 210, 367, 525, 667], GATE_W = 65;
const FLOOR_Y = [259, 412];          // the corridor floor (top of the parapet) of the two corridors used
const GATE_H = 97;
const gateOf = (g: Game, hi: number) => {
  const h = g.houses[hi]; const m = h?.unit.match(/#(\d+)-/); const floor = m ? +m[1] : 3;
  return { x: GATE_X[1 + (hi % 4)], y: FLOOR_Y[floor % 2] };
};
// the cart: the painted frame scaled so its tray spans the five slots (plus the rim)
// the slots start right of the handlebar stem and bell (the painted tray runs on under them), so nothing on slot 1 overlaps them
const TRAY_L = 455;
const CS = (SLOTS * SLOT_W + 12) / (CART.trayR - TRAY_L);
const FRAME_X = TRAY_X - 6 - TRAY_L * CS, FRAME_Y = TRAY_Y - CART.trayTop * CS;
const at = (p: number[]) => [FRAME_X + p[0] * CS, FRAME_Y + p[1] * CS];
const HUBS = CART.hubs.map(at);
const SEAT = at(CART.seat), CRANK = at(CART.crank);
const WHEEL_R = FEET - HUBS[1][1];

// ------------------------------------------------------------------------------------------------- helpers
type Ctx = CanvasRenderingContext2D;
/** draw a sprite by its foot point: (x, y) is the bottom centre; h its height in stage pixels; flip mirrors it */
function sprite(c: Ctx, art: Art | null, n: string, x: number, y: number, h: number, o: { flip?: boolean; rot?: number; alpha?: number; ax?: number; ay?: number } = {}) {
  const im = ready(art, n), sz = SIZES[n]; if (!sz) return;
  const w = (sz[0] / sz[1]) * h, ax = o.ax ?? 0.5, ay = o.ay ?? 1;
  if (!im) return false;
  c.save(); c.translate(x, y); if (o.rot) c.rotate(o.rot); if (o.flip) c.scale(-1, 1);
  if (o.alpha != null) c.globalAlpha = o.alpha;
  c.drawImage(im, -w * ax, -h * ay, w, h);
  c.restore();
  return true;
}
const ease = (u: number) => u * u * (3 - 2 * u);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.roundRect(x, y, w, h, r); }
function label(c: Ctx, text: string, x: number, y: number, size = 14, bg = 'rgba(29,21,16,.92)', fg = '#fff8ea', align: CanvasTextAlign = 'center') {
  c.font = `800 ${size}px Nunito, system-ui, sans-serif`;
  const w = c.measureText(text).width + 14, h = size + 9, lx = align === 'center' ? x - w / 2 : align === 'left' ? x : x - w;
  c.fillStyle = bg; roundRect(c, lx, y - h / 2, w, h, 7); c.fill();
  c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, lx + w / 2, y + 1); c.textBaseline = 'alphabetic';
}

// ------------------------------------------------------------------------------------------------- events → poses
function follow(fx: SceneFx, g: Game) {
  if (fx.g !== g) { const f = fx.frame; Object.assign(fx, newFx()); fx.g = g; fx.frame = f; }
  for (const e of g.log) {
    if (fx.seen.has(e)) continue;
    fx.seen.add(e);
    const t = fx.frame;   // the scene's own clock: the game's tick stands still while a gate waits for an answer
    if (e.kind === 'bought') {
      fx.bought = { t0: t, hi: g.hi }; fx.frown = null;
      const gt = gateOf(g, g.hi);
      for (let i = 0; i < 5; i++) fx.coins.push({ x0: 60, y0: 74, x1: gt.x - 30, y1: gt.y - 40, t0: t + i * 4, dur: 34 });
    } else if (e.kind === 'frown') fx.frown = { t0: t, hi: g.hi };
    else if (e.kind === 'gateShut') { fx.shut = { t0: t, hi: g.hi - 1 }; fx.frown = null; }
    else if (e.kind === 'noThanks') fx.bye = { t0: t, hi: g.hi - 1 };
    else if (e.kind === 'drop') fx.pleased = t;
    else if (e.kind === 'slide' || e.kind === 'break') { fx.putout = t; fx.wobble = t; }
    else if (e.kind === 'fall') {
      fx.wobble = t;
      const p = g.sliding?.p;
      if (p) fx.left.push({ id: p.id, broken: !!ITEMS[p.id].fragile, wx: fx.dist + TRAY_CX + (p.x + ITEMS[p.id].w / 2 - SLOTS / 2) * SLOT_W + g.sliding!.dir * fallReach(p.x, ITEMS[p.id].w, g.sliding!.dir) });
    } else if (e.kind === 'result' && g.result) {
      fx.cheer = g.result.cleared; fx.resultAt = t;
      if (g.result.sold > 0) for (let i = 0; i < 8; i++) fx.coins.push({ x0: 470, y0: 640, x1: 60, y1: 74, t0: t + 10 + i * 4, dur: 40 });
    }
  }
}

// ------------------------------------------------------------------------------------------------- the frame
export function drawScene(cv: HTMLCanvasElement, g: Game | null, menu: boolean, art: Art | null, fx: SceneFx, now: number) {
  const c = cv.getContext('2d'); if (!c) return;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  const tick = fx.frame = Math.floor(now / (1000 / 60));   // the scene's own 60-a-second clock
  if (g) follow(fx, g);
  const r = g?.ride ?? null;
  const riding = !!g && !!r && (g.phase === 'ride' || (g.phase === 'done' && !r.short) || g.phase === 'ready');
  const dist = riding && r ? r.t * ROAD_SPEED : 0;
  fx.dist = dist;
  const atYard = !!g && g.phase === 'done' && !!r && !r.short;

  // ── the backdrop
  if (atYard) drawImg(c, art, 'bg-yard', 0, 0, W, H, '#cfe6f2');
  else {
    // Block 43 (stage 6's second block) is painted in its own colours: a cool green-blue instead of Block 41's pink
    drawImg(c, art, 'bg-block', -dist * FAR, 0, W, H, '#cfe6f2');
    if (blk43(g)) {
      // the block's floors only (not the sky or trees), redrawn in a cool green
      c.save(); c.beginPath(); c.rect(-dist * FAR, 0, 805, 475); c.clip();
      c.filter = 'hue-rotate(150deg) saturate(0.85) brightness(1.03)';
      drawImg(c, art, 'bg-block', -dist * FAR, 0, W, H, '#cfe6f2');
      c.restore();
    }
    if (dist > 0) {
      // the estate strip carries on past the block painting's right edge; a far rain tree hides each join
      const edge = W - dist * FAR, tw = SIZES['bg-road'][0];
      if (edge < W) {
        c.save(); c.beginPath(); c.rect(Math.max(0, edge), 0, W, H); c.clip();
        for (let x = edge; x < W; x += tw) { drawImg(c, art, 'bg-road', x, 0, tw, H, '#cfe6f2'); shopSigns(c, x); }
        c.restore();
        for (let x = edge; x < W + 420; x += tw) sprite(c, art, 'tree1', x, ROAD_Y + 4, 640);
      }
      const rw = SIZES['road'][0];
      for (let x = -(dist % rw); x < W; x += rw) drawImg(c, art, 'road', x, ROAD_Y, rw, H - ROAD_Y, '#77716a');
    }
    if (!atYard) drawPlaque(c, g, -dist * FAR);
    drawLaundry(c, art, tick, -dist * FAR);
  }
  drawBird(c, art, now);
  if (dist > 0 && g) drawFootpath(c, art, dist);
  if (g && r && riding && !atYard) drawRoadThings(c, art, g);
  const rainU = g?.ride?.wet && g.phase === 'ride' ? clamp01((g.ride.t - g.ride.rainAt) / 45) : 0;
  if (rainU > 0) {
    c.fillStyle = `rgba(30,40,62,${0.5 * rainU})`; c.fillRect(0, 0, W, H);
    // puddle sheen on the road
    c.fillStyle = `rgba(190,215,255,${0.22 * rainU})`;
    for (let i = 0; i < 14; i++) { const x = ((i * 233 - dist * 1.0) % (W + 200) + W + 200) % (W + 200) - 100; c.beginPath(); c.ellipse(x, ROAD_Y + 30 + (i % 3) * 22, 70 + (i % 4) * 18, 5, 0, 0, 7); c.fill(); }
  }
  if (g) {
    drawPeople(c, art, g, fx, tick, dist, atYard);
    drawGates(c, art, g, fx, tick, dist);
    drawCart(c, art, g, fx, tick, dist);
    if (r && riding && !atYard && g.phase === 'ride') drawSigns(c, art, g);
    // what fell off stays where it landed, in the near lane, and drops behind as the cart rides on
    for (const L of fx.left) { const x = L.wx - dist; if (x > -120 && x < W + 120 && !g.sliding) drawItem(c, art, L.id, x - ITEMS[L.id].w * SLOT_W / 2, LAND_Y, 1, L.broken); }
    drawPuffs(c, art, fx, tick, g);
    drawCoins(c, art, fx, tick);
    drawWallet(c, art, g);
  }
  if (g && rainU > 0) {
    // the shower: heavy slanting streaks in two layers over everything
    c.strokeStyle = `rgba(215,228,255,${0.75 * rainU})`; c.lineWidth = 2.5;
    for (let i = 0; i < 260; i++) { const x = ((i * 137 + g.tick * 9) % (W + 120)) - 60, y = ((i * 89 + g.tick * 24) % H); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 11, y + 34); c.stroke(); }
    c.strokeStyle = `rgba(235,242,255,${0.45 * rainU})`; c.lineWidth = 1.5;
    for (let i = 0; i < 200; i++) { const x = ((i * 211 + g.tick * 6) % (W + 120)) - 60, y = ((i * 53 + g.tick * 15) % H); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 6, y + 18); c.stroke(); }
    if (g.ride!.t - g.ride!.rainAt < 150) label(c, 'Rain! Paper is 1 heavier now', TRAY_CX, 160, 16, 'rgba(29,95,184,.94)', '#fff');
  }
  if (menu || !g) { c.fillStyle = 'rgba(10,14,20,.35)'; c.fillRect(0, 0, W, H); }
}

function drawImg(c: Ctx, art: Art | null, n: string, x: number, y: number, w: number, h: number, fallback: string) {
  const im = ready(art, n);
  if (im) c.drawImage(im, x, y, w, h);
  else { c.fillStyle = fallback; c.fillRect(x, y, w, h); }
}

const blk43 = (g: Game | null) => !!g && g.stage === 6 && (g.hi >= 2 || !!(g.ride && !g.ride.short));
/** the shop's painted signboards on the estate strip, lettered */
function shopSigns(c: Ctx, x: number) {
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#7a2e1c'; c.font = '900 18px Nunito, system-ui, sans-serif'; c.fillText('KOPI · TEH · ROTI', x + 460, 356);
  c.fillStyle = '#2f4a6b'; c.font = '900 10px Nunito, system-ui, sans-serif'; c.fillText('MAMA', x + 673, 347); c.fillText('SHOP', x + 673, 364);
  c.restore();
}
function drawPlaque(c: Ctx, g: Game | null, ox: number) {
  const txt = blk43(g) ? 'BLK 43' : 'BLK 41';
  const x = 14 + ox, y = 128;
  if (x < -120) return;
  c.fillStyle = '#2f4a6b'; roundRect(c, x, y, 82, 30, 6); c.fill();
  c.strokeStyle = '#e9dcc4'; c.lineWidth = 2; roundRect(c, x + 3, y + 3, 76, 24, 4); c.stroke();
  c.fillStyle = '#fff8ea'; c.font = '900 17px Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(txt, x + 41, y + 21);
}

/** laundry poles flapping on the corridors, with the block */
function drawLaundry(c: Ctx, art: Art | null, tick: number, ox: number) {
  const f = Math.floor(tick / 14) % 2 ? 'laundry1' : 'laundry2';
  for (const [x, y, h] of [[455, 262, 58], [100, 414, 52]] as const) if (x + ox > -200) sprite(c, art, f, x + ox, y - 16, h, { ay: 0 });
}

/** a myna or two crossing the sky now and then */
function drawBird(c: Ctx, art: Art | null, now: number) {
  for (const [period, off, y0, hgt] of [[14000, 0, 150, 34], [21000, 7000, 90, 26]] as const) {
    const u = ((now + off) % period) / 7000; if (u > 1) continue;
    const x = -80 + u * (W + 160), y = y0 + Math.sin(u * 9) * 14;
    sprite(c, art, Math.floor(now / 110) % 2 ? 'bird1' : 'bird2', x, y, hgt, { ay: 0.5 });
  }
}

/** trees, lamps and signs on the footpath behind the road, in the ride */
const PROPS: [string, number][] = [['tree1', 330], ['lamp', 250], ['busstop', 150], ['bush', 80], ['tree2', 240], ['bollards', 40], ['lamp', 250], ['roadsign', 150], ['bin', 60], ['tree1', 330]];
function drawFootpath(c: Ctx, art: Art | null, dist: number) {
  const span = 520, d = dist * NEAR;
  for (let i = Math.floor((d - 400) / span); i * span - d < W + 400; i++) {
    if (i < 3) continue;   // nothing in front of the block at the start
    const [n, h] = PROPS[((i % PROPS.length) + PROPS.length) % PROPS.length];
    sprite(c, art, n, i * span - d, ROAD_Y + 6, h);
  }
}

function drawRoadThings(c: Ctx, art: Art | null, g: Game) {
  const r = g.ride!;
  for (const e of r.evs) {
    const x = TRAY_CX + (e.at - r.t) * ROAD_SPEED;
    if (x < -160 || x > W + 140) continue;
    if (e.kind === 'bump') { if (!sprite(c, art, 'bump', x, FEET + 4, 22)) { c.fillStyle = '#e2b93b'; c.fillRect(x - 50, FEET - 14, 100, 16); } }
    else if (e.kind === 'kerb') { if (!sprite(c, art, 'kerb', x, FEET + 4, 30)) { c.fillStyle = '#cfcfcf'; c.fillRect(x - 50, FEET - 26, 100, 30); } }
    else { c.strokeStyle = 'rgba(255,250,235,.7)'; c.lineWidth = 5; c.setLineDash([22, 16]); c.beginPath(); c.moveTo(x - 120, FEET + 24); c.quadraticCurveTo(x, FEET + 24 - 26 * e.dir, x + 120, FEET + 24); c.stroke(); c.setLineDash([]); }
  }
}
/** the warning sign for the push being warned of, in front of everything in the clear strip right of the cart: it
 *  drifts in from the right edge as the warning starts, stands there readable until NOW, then rolls away behind */
const SIGN_H = 104;
function drawSigns(c: Ctx, art: Art | null, g: Game) {
  const tg = telegraph(g), r = g.ride!; if (!tg) return;
  const e = tg.e, warn = warnTicks(g), past = r.t - e.at;
  const home = W - 40;
  const sx = tg.active ? home - past * ROAD_SPEED * 2 : home + Math.max(0, tg.inT - (warn - 20)) * 5;
  const alpha = tg.active ? clamp01(1 - past / 30) : 1;
  if (alpha <= 0) return;
  const n = e.kind === 'bump' ? 'sign-bump' : e.kind === 'kerb' ? 'sign-kerb' : 'sign-corner';
  c.save(); c.globalAlpha = alpha;
  c.shadowColor = 'rgba(10,6,2,.7)'; c.shadowBlur = 8;
  const foot = FEET + 30;   // on the near verge, in front of the cart's front wheel
  if (!sprite(c, art, n, sx, foot, SIGN_H, { flip: e.kind === 'corner' && e.dir < 0 })) { c.fillStyle = '#ffcc2e'; c.fillRect(sx - 26, foot - SIGN_H, 52, 52); }
  c.shadowBlur = 0;
  label(c, e.dir < 0 ? '◀ pushes left' : 'pushes right ▶', Math.min(W - 8, sx + 56), foot - SIGN_H - 26, 15, 'rgba(29,21,16,.94)', '#ffe08a', 'right');
  c.restore();
}

// ------------------------------------------------------------------------------------------------- people
const NB_H = 104, DORA_H = 98, DORA_GROUND_H = 96, SINK = 18;   // SINK: the corridor floor is below the parapet's top
function nbFace(who: Who, mood: number, shut = false) { return `nb-${who}-${shut ? 'shut' : mood >= 2 ? 'cheer' : mood === 1 ? 'neutral' : 'frown'}`; }

/** the active gate (and a gate that has just shut) on the block: the doorway, the neighbour, the item, Dora */
function drawGates(c: Ctx, art: Art | null, g: Game, fx: SceneFx, tick: number, dist: number) {
  if (dist > 0 || g.phase === 'done' && g.ride && !g.ride.short) return;
  const shutOn = fx.shut && (g.card?.kind === 'gate' || tick - fx.shut.t0 < 50);
  const scenes: { hi: number; kind: 'gate' | 'bought' | 'shut' | 'bye' }[] = [];
  if (shutOn) scenes.push({ hi: fx.shut!.hi, kind: 'shut' });
  else {
    if (fx.bye && tick - fx.bye.t0 < 40) scenes.push({ hi: fx.bye.hi, kind: 'bye' });
    if (fx.bought && tick - fx.bought.t0 < 50) scenes.push({ hi: fx.bought.hi, kind: 'bought' });
    else if (g.phase === 'gate') scenes.push({ hi: g.hi, kind: 'gate' });
  }
  for (const s of scenes) {
    const h = g.houses[s.hi]; if (!h) continue;
    const { x, y } = gateOf(g, s.hi), cx = x + GATE_W / 2;
    // the doorway: the unit's own gate folded open and the dim flat inside, or the gate slammed shut
    if (s.kind !== 'shut') {
      const grad = c.createLinearGradient(0, y - GATE_H, 0, y); grad.addColorStop(0, '#3a2a20'); grad.addColorStop(1, '#5c4433');
      c.fillStyle = grad; c.fillRect(x, y - GATE_H, GATE_W, GATE_H);
      sprite(c, art, 'gate-open', x + GATE_W - 6, y, GATE_H);
    }
    // the neighbour, holding the item out to Dora
    const face = s.kind === 'shut' ? nbFace(h.who, 0, true) : s.kind === 'bought' ? nbFace(h.who, 2) : s.kind === 'bye' ? nbFace(h.who, 1) : nbFace(h.who, h.mood);
    const nh = h.who === 'twins' ? NB_H * 0.8 : NB_H;
    c.save(); c.beginPath(); c.rect(0, 0, W, y + 1); c.clip();
    const nbOk = sprite(c, art, face, cx + 6, y + SINK, nh + SINK * 0.6);
    c.restore();
    if (!nbOk) { c.fillStyle = '#8a6a4f'; c.beginPath(); c.arc(cx, y - 50, 26, 0, 7); c.fill(); }
    if (s.kind === 'gate' || s.kind === 'bye') {
      const it = ITEMS[h.item], bw = Math.min(64, it.w * 30), bh = it.h === 2 ? 46 : 26;
      drawItemBox(c, art, h.item, cx - 46 - bw / 2, y - nh * 0.46 + bh / 2, bw, bh);
    }
    if (s.kind === 'shut') sprite(c, art, 'gate-closed', cx, y, GATE_H + 4, { alpha: 0.82 });   // the grumpy face shows through the grille
    // Dora at the gate, facing the neighbour
    const dx = cx - 82;
    let pose = 'dora-offer', px = dx, flip = false;
    if (s.kind === 'shut') { pose = 'dora-shut'; px = dx - Math.min(14, (tick - fx.shut!.t0) * 1.5); }
    else if (s.kind === 'bought') pose = 'dora-pleased';
    else if (s.kind === 'bye') { label(c, NEIGHBOURS[h.who].name.replace(/^the /, 'The '), cx - 30, y - GATE_H - 14, 13); continue; }   // Dora has already gone on to the next gate
    else {
      const arr = fx.arrive && fx.arrive.hi === s.hi ? fx.arrive : (fx.arrive = { t0: tick, hi: s.hi });
      const u = clamp01((tick - arr.t0) / 45);
      if (u < 1) { pose = Math.floor(tick / 8) % 2 ? 'dora-walk1' : 'dora-walk2'; px = dx - 150 * (1 - ease(u)); }
      else if (fx.frown && fx.frown.hi === s.hi && tick - fx.frown.t0 < 80) pose = 'dora-putout';
    }
    if (px > -40) {
      // in the corridor, behind the parapet: her feet are hidden by it, like the neighbour's
      c.save(); c.beginPath(); c.rect(0, 0, W, y + 1); c.clip();
      sprite(c, art, pose, px, y + SINK, DORA_H, { flip });
      c.restore();
    }
    // the neighbour's name over the doorway
    label(c, NEIGHBOURS[h.who].name.replace(/^the /, 'The '), cx - 30, y - GATE_H - 14, 13);
  }
}

/** Dora on the road (stacking, the carry down, the ride's send-off, the result), the buffalo uncle at the end */
function drawPeople(c: Ctx, art: Art | null, g: Game, fx: SceneFx, tick: number, dist: number, atYard: boolean) {
  const res = g.result;
  // the scrap-yard uncle comes to buy the pile: at the yard after a ride, or with his lorry at the block in stage 2
  if (res && (atYard || (g.stage > 1 && !g.ride))) {
    const t = tick - fx.resultAt;
    sprite(c, art, t < 120 && res.sold > 0 ? 'buffalo-pay' : res.cleared ? 'buffalo-thumbs' : 'buffalo-inspect', 470, FEET + 4, 196);
  }
  // stage 1: the items still waiting their turn, in a line on the void deck (a slid-off item joins the end)
  if (g.stage === 1 && g.phase === 'stack' && g.queue.length) {
    const n = g.queue.length;
    label(c, `Waiting on the void deck: ${n}`, 90 + (n - 1) * 37, 618, 13);
    g.queue.forEach((id, i) => drawItemBox(c, art, id, 60 + i * 74, 694, 64, 50));
  }
  // Dora
  let pose = 'dora-stand', x = 560, flip = false, show = true;
  if (res) { pose = res.cleared ? 'dora-cheer' : 'dora-putout'; x = atYard || (g.stage > 1 && !g.ride) ? 330 : 560; }
  else if (g.phase === 'gate') show = false;
  else if (g.phase === 'ready' || g.phase === 'ride') { pose = 'dora-wave'; x = 560 - dist; }
  else if (g.phase === 'stack') {
    const b = fx.bought, u = b ? (tick - b.t0 - 50) / 70 : 2;
    if (b && u < 0) show = false;                     // still at the gate, pleased
    else if (b && u < 1) { pose = Math.floor(tick / 8) % 2 ? 'dora-carry1' : 'dora-carry2'; flip = true; x = 300 + 260 * u; }
    else if (tick - fx.putout < 70) pose = 'dora-putout';
    else if (tick - fx.pleased < 40) pose = 'dora-pleased';
  }
  if (show && x > -60 && (g.phase === 'ready' || g.phase === 'ride') && !res) label(c, 'See you at the yard!', x, FEET - DORA_GROUND_H - 22, 13);
  if (show && x > -60) {
    const hop = pose === 'dora-cheer' ? -Math.abs(Math.sin(tick * 0.12)) * 14 : 0;
    if (!sprite(c, art, pose, x, FEET + 2 + hop, DORA_GROUND_H, { flip })) { c.fillStyle = '#f4efe2'; c.beginPath(); c.arc(x, FEET - 50, 24, 0, 7); c.fill(); }
  }
}

// ------------------------------------------------------------------------------------------------- the cart and the pile
/** where a falling item lands: on the road, above the key bar at the foot of the stage, and on screen */
const LAND_Y = FEET - 16;
function fallReach(x: number, w: number, dir: number) {
  const cx = TRAY_CX + (x + w / 2 - SLOTS / 2) * SLOT_W;
  return dir < 0 ? Math.min(300, cx - 80) : Math.max(60, Math.min(220, W - 60 - cx));
}
/** a sprite fitted inside a box (the gate): aspect kept, centred, standing on the box's bottom (x, y) */
function drawItemBox(c: Ctx, art: Art | null, id: string, x: number, y: number, w: number, h: number, alpha = 1, broken = false) {
  const n = 'item-' + id + (broken && ready(art, 'item-' + id + '-broken') ? '-broken' : ''), sz = SIZES[n];
  const im = ready(art, n);
  c.save(); c.globalAlpha = alpha;
  if (im && sz) { const s = Math.min(w / sz[0], h / sz[1]), dw = sz[0] * s, dh = sz[1] * s; c.drawImage(im, x + (w - dw) / 2, y - dh, dw, dh); }
  else { c.fillStyle = ITEMS[id].color; c.fillRect(x + 1, y - h + 1, w - 2, h - 2); }
  c.restore();
}
const RIM = [[-2, 0], [2, 0], [0, -2], [0, 2], [-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]];
const silhouettes = new WeakMap<HTMLImageElement, HTMLCanvasElement>();
/** the sprite's shape in one flat colour (cached), for the pale outline round the pile */
function silhouette(im: HTMLImageElement, color: string): HTMLCanvasElement {
  let cv = silhouettes.get(im);
  if (!cv) {
    cv = document.createElement('canvas'); cv.width = im.naturalWidth; cv.height = im.naturalHeight;
    const x = cv.getContext('2d')!; x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, cv.width, cv.height);
    silhouettes.set(im, cv);
  }
  return cv;
}
const PLANK = 6;          // the board every item sits on: it spans the item's whole footprint, so it rests visibly
const STRETCH = 1.4;      // a sprite may be widened this much (or grow up to 30% taller) to fill its footprint
/** an item filling its slot footprint; (x, y) is the footprint's bottom left. It sits on a board as wide as its
 *  footprint, and the painting is widened (a little) to cover the board, so what it rests on is plain to see. */
function drawItem(c: Ctx, art: Art | null, id: string, x: number, y: number, alpha = 1, broken = false, shade = false) {
  const d = ITEMS[id], w = d.w * SLOT_W - 2, h = d.h * ROW_H, x0 = x + 1;
  const n = 'item-' + id + (broken && ready(art, 'item-' + id + '-broken') ? '-broken' : ''), sz = SIZES[n], im = ready(art, n);
  c.save(); c.globalAlpha = alpha;
  if (shade) { c.shadowColor = 'rgba(16,10,4,.85)'; c.shadowBlur = 3; }
  if (!broken) {
    c.fillStyle = '#7a5130'; c.strokeStyle = '#2a1a10'; c.lineWidth = 2;
    roundRect(c, x0, y - PLANK, w, PLANK, 2); c.fill(); c.stroke();
  }
  if (im && sz) {
    const bw = w - 4, bh = h - PLANK + 1;
    let sx = bw / sz[0], sy = bh / sz[1];
    if (sx > sy * STRETCH) { sy = Math.min(sx / STRETCH, sy * 1.3); sx = Math.min(sx, sy * STRETCH); }
    else if (sy > sx * STRETCH) { sx = Math.min(sy / STRETCH, sx * 1.3); sy = Math.min(sy, sx * STRETCH); }
    const dw = sz[0] * sx, dh = sz[1] * sy, ix = x0 + (w - dw) / 2, iy = y - PLANK + 1 - dh;
    if (shade) {
      // a pale outline first, then a thin dark edge: the pile reads against the dark tree trunk and the bright sky alike
      const rim = silhouette(im, '#fff4d6');
      c.shadowBlur = 0;
      for (const [ox, oy] of RIM) c.drawImage(rim, ix + ox, iy + oy, dw, dh);
      c.shadowColor = 'rgba(16,10,4,.85)'; c.shadowBlur = 3;
    }
    c.drawImage(im, ix, iy, dw, dh);
  } else { c.fillStyle = d.color; c.fillRect(x0 + 1, y - h + 1, w - 2, h - PLANK); }
  c.restore();
}
/** the weight badge and the fragile mark, small, tucked on the item's top corners so they don't cover it */
function badge(c: Ctx, id: string, x: number, y: number, w: number, g?: Game) {
  const d = ITEMS[id], R = 7, wet = !!(g?.ride?.wet && d.paper);
  c.font = '900 10px Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = wet ? '#1d5fb8' : 'rgba(29,21,16,.9)'; c.beginPath(); c.arc(x + 2, y, wet ? R + 2 : R, 0, 7); c.fill();
  c.fillStyle = '#fff8ea'; c.fillText(String(d.wt + (wet ? 1 : 0)), x + 2, y + 1);
  if (wet && g?.ride) {
    const u = (g.ride.t - g.ride.rainAt) / 120;
    if (u < 1) label(c, '+1 wet', x + 4, y - 12 - u * 26, 13, `rgba(29,95,184,${1 - u * 0.6})`, '#fff');
  }
  if (d.fragile) { c.fillStyle = '#b3261e'; c.beginPath(); c.arc(x + w - 2, y, R, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillText('!', x + w - 2, y + 1); }
  c.textBaseline = 'alphabetic';
}

function enzoPose(g: Game, fx: SceneFx, tick: number, dist: number): { n: string; rot: number } {
  const r = g.ride;
  if (g.result) return { n: g.result.cleared ? (Math.floor(tick / 16) % 2 ? 'enzo-cheer1' : 'enzo-cheer2') : 'enzo-idle1', rot: 0 };
  if (r && g.phase === 'ride') {
    const n = needle(g), red = redAt(g);
    if (Math.abs(n) >= red * 0.86 || tick - fx.wobble < 40) return { n: Math.floor(tick / 7) % 2 ? 'enzo-wobble1' : 'enzo-wobble2', rot: Math.sin(tick * 0.6) * 0.08 };
    if (r.lean < 0) return { n: 'enzo-leanL', rot: -0.16 };
    if (r.lean > 0) return { n: 'enzo-leanR', rot: 0.16 };
    return { n: 'enzo-pedal' + (1 + (Math.floor(dist / 14) % 4)), rot: 0 };
  }
  if (tick - fx.wobble < 40) return { n: Math.floor(tick / 7) % 2 ? 'enzo-wobble1' : 'enzo-wobble2', rot: 0 };
  return { n: tick % 360 < 70 ? 'enzo-idle2' : 'enzo-idle1', rot: 0 };
}

function drawCart(c: Ctx, art: Art | null, g: Game, fx: SceneFx, tick: number, dist: number) {
  const r = g.ride, riding = g.phase === 'ride';
  const n = needle(g), red = redAt(g);
  const tg = telegraph(g);
  const hit = tg?.active ? Math.sin(Math.PI * clamp01((r!.t - tg.e.at) / 18)) : 0;
  const bob = riding ? Math.sin(tick * 0.4) * 1.2 + (tg && tg.e.kind !== 'corner' ? hit * -7 : 0) : 0;
  // the wheels, turning with the road
  const spin = dist / WHEEL_R;
  for (const [hx, hy] of HUBS) {
    if (!sprite(c, art, 'cart-wheel', hx, hy, WHEEL_R * 2, { rot: spin, ay: 0.5 })) { c.fillStyle = '#2f2f2f'; c.beginPath(); c.arc(hx, hy, WHEEL_R, 0, 7); c.fill(); }
  }
  c.save(); c.translate(0, bob);
  // Enzo on the saddle, then the frame over his legs' far side
  const pose = enzoPose(g, fx, tick, dist), EH = 138, breathe = riding ? 0 : Math.sin(tick * 0.05) * 1.5;
  const frameIm = ready(art, 'cart-frame');
  if (frameIm) c.drawImage(frameIm, FRAME_X, FRAME_Y, SIZES['cart-frame'][0] * CS, SIZES['cart-frame'][1] * CS);
  else { c.fillStyle = '#8b4b2a'; c.fillRect(TRAY_X - 6, TRAY_Y, SLOTS * SLOT_W + 12, 22); }
  if (!sprite(c, art, pose.n, SEAT[0] + 16, SEAT[1] + EH * 0.38 - breathe, EH, { rot: pose.rot, ay: 0.62, alpha: 1 }) ) {
    c.fillStyle = '#9a9a9f'; c.beginPath(); c.arc(SEAT[0], SEAT[1] - 50, 24, 0, 7); c.fill();
  }
  void CRANK;
  // the slot numbers on the tray's rim
  c.font = '900 12px Nunito, system-ui, sans-serif'; c.textAlign = 'center';
  for (let s = 0; s < SLOTS; s++) { const sx = TRAY_X + s * SLOT_W + SLOT_W / 2; c.fillStyle = 'rgba(29,21,16,.78)'; c.beginPath(); c.arc(sx, TRAY_Y + 21, 8, 0, 7); c.fill(); c.fillStyle = '#fff8ea'; c.fillText(String(s + 1), sx, TRAY_Y + 25); }
  // the pile, tipped a little by the needle
  c.save(); c.translate(TRAY_CX, TRAY_Y + 2); c.rotate(Math.max(-1.5, Math.min(1.5, n)) * 0.07);
  const X = (s: number) => (s - SLOTS / 2) * SLOT_W, Y = (row: number) => -row * ROW_H;
  for (const p of g.pile) drawItem(c, art, p.id, X(p.x), Y(p.y), 1, false, true);
  for (const p of g.pile) {
    // an overhang: the end with nothing under it gets a small explained warning at its foot
    const o = overhang(g.pile, p), d = ITEMS[p.id];
    if (o) {
      const ex = o < 0 ? X(p.x) + 6 : X(p.x + d.w) - 6, ey = Y(p.y) + 9;
      c.strokeStyle = '#ffd34d'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(ex, Y(p.y) - 1); c.lineTo(ex, ey + 6); c.stroke(); c.setLineDash([]);
      warnTri(c, ex, ey + 12, 8);
    }
  }
  for (const p of g.pile) badge(c, p.id, X(p.x) + 6, Y(p.y + ITEMS[p.id].h) + 6, ITEMS[p.id].w * SLOT_W - 12, g);
  // the middle of the tray, while stacking: the needle measures the pile's weight against this line
  if (g.phase === 'stack') {
    const top = Math.min(-60, -rows(g.pile) * ROW_H - 10);
    c.setLineDash([6, 6]);
    c.strokeStyle = 'rgba(29,21,16,.7)'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 14); c.lineTo(0, top); c.stroke();
    c.strokeStyle = '#fff8ea'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, 14); c.lineTo(0, top); c.stroke();
    c.setLineDash([]);
    label(c, 'middle', 0, 38, 11, 'rgba(29,21,16,.85)', '#fff8ea');
  }
  const t = tiltOf(g.pile, !!g.ride?.wet);
  let topY = -rows(g.pile) * ROW_H;
  if (g.hand && g.phase === 'stack') {
    const d = ITEMS[g.hand.id], ly = landY(g.pile, g.hand.x, d.w), ok = canDropAt(g, g.hand.x);
    // where it would land: a faint copy in a dashed box
    drawItem(c, art, g.hand.id, X(g.hand.x), Y(ly), 0.3);
    c.setLineDash([6, 5]); c.strokeStyle = ok ? 'rgba(255,255,255,.95)' : '#e0281c'; c.lineWidth = 3; c.strokeRect(X(g.hand.x) + 2, Y(ly + d.h) + 2, d.w * SLOT_W - 4, d.h * ROW_H - 4); c.setLineDash([]);
    const hy = Math.max(ly + 1, rows(g.pile)) + 0.8 + Math.sin(tick * 0.12) * 0.06;
    const cx = X(g.hand.x) + d.w * SLOT_W / 2;
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.setLineDash([4, 6]); c.lineWidth = 2; c.beginPath(); c.moveTo(cx, Y(hy)); c.lineTo(cx, Y(ly + d.h)); c.stroke(); c.setLineDash([]);
    drawItem(c, art, g.hand.id, X(g.hand.x), Y(hy), 1, false, true);
    // its name beside it, on the side with more room, so it never runs into the arc above
    const side = g.hand.x + d.w / 2 > SLOTS / 2 ? -1 : 1, ex = side < 0 ? X(g.hand.x) - 8 : X(g.hand.x + d.w) + 8;
    label(c, `${d.name} · wt ${d.wt}${d.fragile ? ' · fragile' : ''}`, ex, Y(hy + d.h / 2), 13, undefined, undefined, side < 0 ? 'right' : 'left');
    topY = Math.min(topY, Y(hy + d.h) - 8);
  }
  // a slide-off or a fall, tumbling away
  if (g.sliding) {
    const s = g.sliding, u = Math.min(1, (g.tick - s.t0) / SLIDE_TICKS), d = ITEMS[s.p.id];
    const ox = X(s.p.x) + d.w * SLOT_W / 2, oy = Y(s.p.y + d.h / 2);
    const D = fallReach(s.p.x, d.w, s.dir), drift = riding ? ROAD_SPEED * SLIDE_TICKS * u * u : 0;
    const ey = LAND_Y - TRAY_Y - 2 - d.h * ROW_H / 2;
    // a hop up and outward, a full turn over, then down on the road (where it then stays, rolling away behind)
    c.save(); c.translate(ox + s.dir * D * u - drift, oy + (ey - oy) * u * u - 70 * u * (1 - u)); c.rotate(s.dir * u * Math.PI * 2);
    const broken = s.how === 'break' && u > 0.8;
    drawItem(c, art, s.p.id, -d.w * SLOT_W / 2, d.h * ROW_H / 2, 1, broken);
    c.restore();
    if (s.how === 'break' && u > 0.8) sprite(c, art, 'shards', ox + s.dir * D - drift + s.dir * 30, LAND_Y - TRAY_Y + 4, 34, { alpha: 1.6 - u });
  }
  c.restore();
  c.restore();
  drawArc(c, art, g, n, red, t.over, topY + bob, tick, riding, r?.lean ?? 0);
  void tg;
}

/** the painted tilt arc right above the pile: the needle is mapped onto the painted bands (green, amber, red) */
function drawArc(c: Ctx, art: Art | null, g: Game, n: number, red: number, over: number[], topY: number, tick: number, riding: boolean, lean: number) {
  // over the pile, or (when the pile is too tall for that) beside it, left of the cart, so it never covers an item or label
  const want = TRAY_Y + topY - 26, beside = want < 228;
  const AX = beside ? TRAY_X - 120 : TRAY_CX, arcY = beside ? Math.max(250, Math.min(330, TRAY_Y + topY + 120)) : want, R = 74, span = 1.4 * red;
  const sc = R / ARC.r;
  // engine fractions of the span: green to 0.5/1.4, amber to 1/1.4, red to the end; the painting's own band edges
  const ang = (v: number) => {
    const f = Math.min(1, Math.abs(v) / span), a1 = 0.5 / 1.4, a2 = 1 / 1.4;
    const deg = f <= a1 ? (f / a1) * ARC.green : f <= a2 ? ARC.green + ((f - a1) / (a2 - a1)) * (ARC.amber - ARC.green) : ARC.amber + ((f - a2) / (1 - a2)) * (ARC.end - ARC.amber);
    return Math.sign(v) * deg * Math.PI / 180;
  };
  const im = ready(art, 'arc');
  if (im) c.drawImage(im, AX - ARC.cx * sc, arcY - ARC.cy * sc, SIZES.arc[0] * sc, SIZES.arc[1] * sc);
  else {
    c.lineWidth = 16; const seg = (a: number, b: number, col: string) => { c.strokeStyle = col; c.beginPath(); c.arc(AX, arcY, R, -Math.PI / 2 + ang(a), -Math.PI / 2 + ang(b)); c.stroke(); };
    const am = amberAt(g); seg(-span, -red, '#d63a2f'); seg(-red, -am, '#f0a020'); seg(-am, am, '#3fb35a'); seg(am, red, '#f0a020'); seg(red, span, '#d63a2f');
  }
  const tip = (a: number, rr: number) => [AX + Math.sin(a) * rr, arcY - Math.cos(a) * rr];
  // overhang warning ticks, each named: an item hangs off that side, so that side pushes the pile
  for (const o of new Set(over)) {
    const [px, py] = tip(ang(o * red * 0.75), ARC.ro * sc + 12);
    warnTri(c, px, py, 9);
    label(c, o < 0 ? 'overhang ◀' : 'overhang ▶', px + o * 14, py + 2, 11, 'rgba(29,21,16,.92)', '#ffe08a', o < 0 ? 'right' : 'left');
  }
  // assist: a ghost needle for where the drop would leave the pile
  const pv = g.assist && g.phase === 'stack' && !g.card ? preview(g) : null;
  if (pv != null) { const [px, py] = tip(ang(pv), R + 10); c.strokeStyle = 'rgba(255,255,255,.95)'; c.lineWidth = 3; c.setLineDash([6, 5]); c.beginPath(); c.moveTo(AX, arcY); c.lineTo(px, py); c.stroke(); c.setLineDash([]); }
  // the needle
  const z = zoneOf(g, n), nim = ready(art, 'needle');
  if (nim) {
    const [nw, nh] = SIZES.needle, len = R + 12, s = len / (nh - nw / 2);
    c.save(); c.translate(AX, arcY); c.rotate(ang(n));
    if (z === 'red') { c.shadowColor = '#ff2a1a'; c.shadowBlur = 10 + Math.sin(tick * 0.5) * 4; }
    c.drawImage(nim, -nw * s / 2, -nh * s + (nw / 2) * s, nw * s, nh * s); c.restore();
  } else { const [px, py] = tip(ang(n), R + 10); c.strokeStyle = '#14181e'; c.lineWidth = 6; c.beginPath(); c.moveTo(AX, arcY); c.lineTo(px, py); c.stroke(); }
  // the telegraph: an arrow above the arc pointing the way the push will go, one chevron per strength
  const tg = telegraph(g);
  if (tg) {
    const dir = tg.e.dir, ay = arcY - R - 52, flash = tg.active || (tg.inT < 40 && Math.floor(g.tick / 6) % 2 === 0);
    c.fillStyle = flash ? '#d63a2f' : '#f08a20'; c.strokeStyle = '#1b1f24'; c.lineWidth = 3;
    for (let i = 0; i < tg.level; i++) {
      const x0 = AX + dir * (10 + i * 30);
      c.beginPath(); c.moveTo(x0, ay - 16); c.lineTo(x0 + dir * 24, ay); c.lineTo(x0, ay + 16); c.lineTo(x0 + dir * 10, ay); c.closePath(); c.fill(); c.stroke();
    }
    if (!tg.active) { const w = 120, f = tg.inT / warnTicks(g); c.fillStyle = 'rgba(20,24,30,.75)'; c.fillRect(AX - w / 2, ay + 24, w, 6); c.fillStyle = '#ffd34d'; c.fillRect(AX - w / 2, ay + 24, w * f, 6); }
  }
  if (riding && lean) label(c, lean < 0 ? '◀ leaning left' : 'leaning right ▶', AX, arcY + 22, 13);
}

function warnTri(c: Ctx, px: number, py: number, s: number) {
  c.fillStyle = '#ffef5a'; c.strokeStyle = '#222'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py - s); c.lineTo(px - s, py + s * 0.7); c.lineTo(px + s, py + s * 0.7); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#222'; c.font = `900 ${Math.round(s * 1.2)}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText('!', px, py + s * 0.55);
}

// ------------------------------------------------------------------------------------------------- fx
function drawPuffs(c: Ctx, art: Art | null, fx: SceneFx, tick: number, g: Game) {
  // dust kicks up at the wheels as a bump or kerb starts, and as an item lands on the road
  const tg = telegraph(g);
  if (tg?.active && g.ride && g.phase === 'ride' && tg.e.kind !== 'corner' && fx.lastEvAt !== tg.e.at) {
    fx.lastEvAt = tg.e.at;
    for (const [hx] of HUBS) for (let i = 0; i < 2; i++) fx.puffs.push({ x: hx + (i ? 14 : -18), y: FEET, t0: tick + i * 4, big: tg.e.kind === 'kerb', vx: -ROAD_SPEED * 0.8 });
  }
  if (g.sliding && g.tick - g.sliding.t0 === SLIDE_TICKS - 4) {
    const s = g.sliding, d = ITEMS[s.p.id];
    fx.puffs.push({ x: TRAY_CX + (s.p.x + d.w / 2 - SLOTS / 2) * SLOT_W + s.dir * fallReach(s.p.x, d.w, s.dir) - (g.phase === 'ride' ? ROAD_SPEED * SLIDE_TICKS : 0), y: LAND_Y + 4, t0: tick, big: true, vx: g.phase === 'ride' ? -ROAD_SPEED : 0 });
  }
  fx.puffs = fx.puffs.filter((p) => tick - p.t0 < 40);
  for (const p of fx.puffs) {
    const u = (tick - p.t0) / 40; if (u < 0) continue;
    sprite(c, art, p.big ? 'dust2' : 'dust1', p.x + p.vx * (tick - p.t0), p.y, (p.big ? 46 : 30) * (0.6 + u * 0.9), { alpha: 0.9 * (1 - u) });
  }
}

function drawCoins(c: Ctx, art: Art | null, fx: SceneFx, tick: number) {
  fx.coins = fx.coins.filter((k) => tick - k.t0 < k.dur && !(k.x1 > 100 && fx.g?.phase === 'ride'));   // coins paid at a gate don't follow the cart out
  for (const k of fx.coins) {
    const u = (tick - k.t0) / k.dur; if (u < 0) continue;
    const x = k.x0 + (k.x1 - k.x0) * ease(u), y = k.y0 + (k.y1 - k.y0) * ease(u) - Math.sin(u * Math.PI) * 70;
    sprite(c, art, Math.floor(tick / 4) % 2 ? 'coin' : 'coin-edge', x, y, 20, { ay: 0.5 });
  }
}

function drawWallet(c: Ctx, art: Art | null, g: Game) {
  if (g.stage === 1) return;
  c.fillStyle = 'rgba(29,21,16,.9)'; roundRect(c, 8, 50, 132, 50, 12); c.fill();
  c.strokeStyle = '#ffd34d'; c.lineWidth = 2; roundRect(c, 8, 50, 132, 50, 12); c.stroke();
  if (!sprite(c, art, 'wallet', 40, 94, 38)) { c.fillStyle = '#8b5a2b'; c.fillRect(20, 60, 40, 30); }
  // during the scrap-yard sale the uncle's money counts up into the wallet as the coins fly in
  const sold = g.result?.sold ?? 0, owed = g.result && g.sale > 0 ? Math.round(sold * Math.min(1, g.sale / (SALE_TICKS - 20))) : 0;
  c.fillStyle = '#fff8ea'; c.font = '900 24px Nunito, system-ui, sans-serif'; c.textAlign = 'left'; c.fillText('$' + (g.wallet - owed), 70, 84);
  if (g.result && sold > 0 && g.sale > 0) label(c, `+$${sold} from the uncle`, 74, 118, 13, 'rgba(29,21,16,.92)', '#9be27a');
}

export type { Placed };
