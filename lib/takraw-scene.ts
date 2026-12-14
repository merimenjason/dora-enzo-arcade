// Takraw: drawing only. The painted Toa Payoh court, the players, the ball and its trail, the net, the landing rings,
// the red lane and the puffs, on a 1536×1024 canvas. Ported from the prototype's game.js drawing code unchanged.
import { CROWD, CROWD_POSES, NZ, CW, CL, posesOf, proj, type ActorView, type Fx, type Takraw, type View } from './takraw-game';
import { PROPS, SPR_STYLE, STAND_CROWD, STYLED_LOOKS, UPGRADES, VENUES, type Look, type VenueId } from './takraw-data';

export const IMG: Record<string, HTMLImageElement> = {};
const TINT_CACHE: Record<string, HTMLCanvasElement> = {};
const loading: Record<string, Promise<boolean>> = {};
export function loadImg(key: string, src: string) {
  if (!loading[key]) loading[key] = new Promise((res) => { const im = new Image(); im.onload = () => { IMG[key] = im; res(true); }; im.onerror = () => res(false); im.src = src; });
  return loading[key];
}
const POSES_N = posesOf('').length;
function fallbackSpr(s: string): { base: string; filter: string; accent?: string } | null {
  if (SPR_STYLE[s]) return SPR_STYLE[s];
  const [plain, look] = s.split('-') as [string, Look | undefined];
  const sl = look ? STYLED_LOOKS[look] : undefined;
  return sl ? { base: sl.base ? `${plain}-${sl.base}` : plain, filter: sl.filter, accent: sl.accent } : null;
}
function tinted(cacheKey: string, im: HTMLImageElement, filter: string): HTMLCanvasElement | HTMLImageElement {
  if (TINT_CACHE[cacheKey]) return TINT_CACHE[cacheKey];
  if (typeof document === 'undefined') return im;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
  const x = c.getContext('2d'); if (!x) return im;
  x.filter = filter; x.drawImage(im, 0, 0);
  return (TINT_CACHE[cacheKey] = c);
}
export function loadSet(sprs: string[], poses: string[]) {
  const ps: Promise<boolean>[] = [];
  const expanded = new Set<string>();
  for (const s of sprs) {
    expanded.add(s);
    const fb = fallbackSpr(s);
    if (fb) { expanded.add(fb.base); expanded.add(fb.base.split('-')[0]); }
  }
  for (const s of expanded) {
    // skip probing missing files for styled variants that don't ship painted webps yet, while still keeping plain/base fast
    const fb = fallbackSpr(s);
    if (fb) continue;
    for (const p of [...poses, ...posesOf(s).slice(POSES_N)]) ps.push(loadImg(`${s}-${p}`, `/takraw/${s}-${p}.webp`));
  }
  return Promise.race([Promise.all(ps), new Promise((r) => setTimeout(r, 10000))]);
}

/** the competition ball and the bench props, from the shop's own paintings */
export function loadKit() { return Promise.all([loadImg('ballpro', '/takraw/ballpro.webp'), ...[...PROPS, ...HOME_PROPS].map((k) => loadImg('prop-' + k, UPGRADES.find((u) => u.id === k)!.img))]); }
/** the home court upgrades drawn on the court, from the shop's own paintings */
const HOME_PROPS = ['leds', 'stall', 'bus'] as const;
/** what the last frame drew, for the browser tests: each actor's image key, the ball's, and the props */
export const DRAWN: { actors: Record<string, string>; ball: string; props: string[]; crowd: string[]; at?: { x: number; y: number; r: number } } = { actors: {}, ball: '', props: [], crowd: [] };
export function loadCrowd() { return Promise.all([loadImg('stand', '/takraw/bleachers.webp'), ...[...CROWD, ...STAND_CROWD].flatMap((k) => CROWD_POSES.map((p) => loadImg(`crowd-${k}-${p}`, `/takraw/crowd-${k}-${p}.webp`)))]); }
/** an away court's painted surroundings: transparent over the court and the floor beside it, so the lines that
 *  `proj` was measured from are court.jpg's own pixels */
export function loadVenue(v: VenueId) {
  const vn = VENUES[v], ps: Promise<boolean>[] = [];
  if (vn.base) { const bsrc = VENUES[vn.base].img; if (bsrc) ps.push(loadImg('venue-' + vn.base, bsrc)); }
  else if (vn.img) ps.push(loadImg('venue-' + v, vn.img));
  return ps.length ? Promise.all(ps) : Promise.resolve(true);
}

/** the portable stand behind the far baseline (painted, 1100×220), between the pavilion's inner pillars. Its three
 *  benches' tops are at y 240, 286 and 334; the far baseline is at 393, and a rival at the back of the court stands
 *  about 140 px tall from y 410 to 450, so the top two tiers stay clear of their heads */
const STAND = { x: 218, y: 168, w: 1100, h: 220 };
/** where each neighbour stands or sits on the stand, in canvas pixels: x is the middle, y the feet, h the height of
 *  the watch pose. The auntie and the grandma sit on the middle bench; `lag` is how long after the point they react
 *  (the cat takes its time) */
export const SPOTS: Record<string, { x: number; y: number; h: number; lag: number }> = {
  cat: { x: 1190, y: 336, h: 46, lag: .55 },
  auntie: { x: 560, y: 308, h: 88, lag: 0 },
  uncle: { x: 400, y: 242, h: 106, lag: .12 },
  twins: { x: 785, y: 242, h: 88, lag: .05 },
  grandma: { x: 985, y: 308, h: 84, lag: .25 },
  rider: { x: 1140, y: 242, h: 110, lag: .08 },
};
/** at the stadium (and any `courtside` venue: the Bangkok arena) the packed stand is part of the painted court, and the neighbours have courtside seats: three
 *  by the left camera, three by the right, on the floor beside the far end, clear of the rivals' court */
export const SPOTS_STADIUM: Record<string, { x: number; y: number; h: number; lag: number }> = {
  uncle: { x: 292, y: 398, h: 100, lag: .12 },
  twins: { x: 372, y: 394, h: 82, lag: .05 },
  auntie: { x: 448, y: 390, h: 80, lag: 0 },
  grandma: { x: 1088, y: 390, h: 78, lag: .25 },
  rider: { x: 1170, y: 396, h: 102, lag: .08 },
  cat: { x: 1244, y: 400, h: 42, lag: .55 },
};
/** the bigger stand's neighbours, one a level, on the benches' free places; at home only, with the whole crowd in */
export const SPOTS_HOME: Record<string, { x: number; y: number; h: number; lag: number }> = {
  makcik: { x: 1050, y: 338, h: 84, lag: .1 },
  ahgong: { x: 590, y: 242, h: 96, lag: .35 },
  student: { x: 395, y: 312, h: 80, lag: .03 },
};
function drawCrowd(cx: CanvasRenderingContext2D, g: Takraw) {
  const c = g.crowd(), t = g.clock, st = !!VENUES[g.G.venue].courtside, spots: Record<string, { x: number; y: number; h: number; lag: number }> = st ? SPOTS_STADIUM : { ...SPOTS, ...SPOTS_HOME };
  if (IMG.stand && !st) cx.drawImage(IMG.stand, STAND.x, STAND.y, STAND.w, STAND.h);
  const extra = (g.G.venue === 'home' || g.G.venue === 'legends') && c.n === CROWD.length ? STAND_CROWD.slice(0, g.P.stand) : [];
  DRAWN.crowd = [];
  // the extra neighbours sit behind the first six, so they are drawn first, from the top bench down
  [...extra.map((k) => ({ k, i: CROWD.length + STAND_CROWD.indexOf(k) })).sort((a, b) => spots[a.k].y - spots[b.k].y), ...CROWD.slice(0, c.n).map((k, i) => ({ k, i }))].forEach(({ k, i }) => {
    const s = spots[k], base = IMG[`crowd-${k}-watch`]; if (!base) return;
    DRAWN.crowd.push(k);
    const mood = c.mood !== 'watch' && c.since >= s.lag ? c.mood : 'watch', im = IMG[`crowd-${k}-${mood}`] || base;
    const f = s.h / base.height, w = im.width * f, h = im.height * f;
    // cheering and standing ones bounce, clapping ones bob in time; the cat only stretches
    const lift = (mood === 'cheer' || mood === 'stand') && k !== 'cat' ? Math.abs(Math.sin((t - s.lag) * 9 + i)) * s.h * (mood === 'stand' ? .1 : .07)
      : mood === 'clap' ? Math.abs(Math.sin((t - s.lag) * 7 + i * .7)) * s.h * .025 : Math.sin(t * 1.6 + i * 1.9) * .8;
    cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(s.x, s.y, w * .32, s.h * .05, 0, 0, 7); cx.fill();
    cx.drawImage(im, s.x - w / 2, s.y - h - lift, w, h);
  });
}

/** screen shake jitter: its own little generator, so drawing never touches the game's dice */
let jit = 7;
const jr = (a: number, b: number) => { jit = (jit * 16807) % 2147483647; return a + (jit / 2147483647) * (b - a); };

// The roster is painted from one baseline. In the opposite view use the pose
// outlines as a two-colour tactical replay, so nobody faces away from play.
function silhouette(key: string, image: HTMLImageElement | HTMLCanvasElement, rival: boolean) {
  const id = 'angle-' + (rival ? 'away-' : 'home-') + key;
  if (TINT_CACHE[id]) return TINT_CACHE[id];
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(image, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  const ink = ctx.createLinearGradient(0, 0, 0, canvas.height);
  ink.addColorStop(0, rival ? '#72efff' : '#ffca80');
  ink.addColorStop(.5, rival ? '#219bd0' : '#f35937');
  ink.addColorStop(1, rival ? '#114183' : '#aa2035');
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return TINT_CACHE[id] = canvas;
}

export function drawActor(cx: CanvasRenderingContext2D, v: ActorView, mateName: string, rallyOn = false, tactical = false) {
  // a kit look (`dora-club`) or styled variant (`macaw`, `dora-feiyue`) is painted to its plain set's scale
  const fb = fallbackSpr(v.spr);
  const plain = (fb ? fb.base : v.spr).split('-')[0], base = IMG[plain + '-ready']; if (!base) return;
  const nativeKey = v.spr + '-' + v.pose;
  let key: string;
  let im: HTMLImageElement | HTMLCanvasElement;
  if (IMG[nativeKey]) {
    key = nativeKey; im = IMG[nativeKey];
  } else if (fb) {
    const rawKey = IMG[fb.base + '-' + v.pose] ? fb.base + '-' + v.pose : IMG[plain + '-' + v.pose] ? plain + '-' + v.pose : plain + '-ready';
    key = nativeKey;
    im = tinted(`${v.spr}::${rawKey}`, IMG[rawKey], fb.filter);
  } else {
    key = IMG[plain + '-' + v.pose] ? plain + '-' + v.pose : plain + '-ready';
    im = IMG[key];
  }
  DRAWN.actors[v.k] = key;
  const p = proj(v.x, v.z), hpx = v.hm * p.ppm * .72, f = hpx / base.height;
  let w = im.width * f, h = im.height * f;
  if (v.sq) { w *= 1.06; h *= .92; }
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(p.x, p.y, Math.max(w * .3, hpx * .2), hpx * .07, 0, 0, 7); cx.fill();
  if (rallyOn && !v.k.startsWith('o')) {
    cx.save(); cx.strokeStyle = 'rgba(255,212,72,.82)'; cx.lineWidth = 4;
    cx.beginPath(); cx.ellipse(p.x, p.y, hpx * .38, hpx * .12, 0, 0, 7); cx.stroke(); cx.restore();
  } else if (fb?.accent && !v.k.startsWith('o')) {
    cx.save(); cx.strokeStyle = fb.accent; cx.globalAlpha = .45; cx.lineWidth = 2.5;
    cx.beginPath(); cx.ellipse(p.x, p.y, hpx * .29, hpx * .09, 0, 0, 7); cx.stroke(); cx.restore();
  }
  if (v.me) { cx.strokeStyle = '#e8394f'; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(p.x, p.y, hpx * .34, hpx * .11, 0, 0, 7); cx.stroke(); }
  const y = p.y - v.h * p.ppm * .45 - v.bob * 1.5;
  BOX[v.k] = { x: p.x - w / 2, y: y - h, w, h };
  cx.save(); cx.translate(p.x, y); if (v.flip < 0) cx.scale(-1, 1);
  if (tactical) {
    im = silhouette(key, im, v.k.startsWith('o'));
    cx.shadowColor = '#041329';
    cx.shadowBlur = 12;
    cx.shadowOffsetY = 4;
  }
  cx.drawImage(im, -w / 2, -h, w, h); cx.restore();
}
/** the "YOU" tag names the controlled player and their job (`YOU · Enzo · set`). It sits under their feet, never over
 *  their head, where the ball comes down, and moves with the red ring at once when control passes, with a short pop, so
 *  the name and the ring never disagree. If another of our players stands over that spot, it moves beside the feet
 *  instead, pointing at them. Between touches it stays, dimmed, on the last player, so it never blinks out */
const TAG = { k: '', t: -1, pop: -1 };
const BOX: Record<string, { x: number; y: number; w: number; h: number }> = {};   // each actor's sprite, as last drawn
export const MARKER = { k: '', x: 0, y: 0, w: 0, h: 0, hit: false, job: '' };   // what the last frame drew, for the browser tests
const OUR = ['dora', 'enzo', 'mate'];
function drawMarker(cx: CanvasRenderingContext2D, view: View, mateName: string, job: string) {
  const me = view.actors.find((a) => a.me), on = me || view.actors.find((a) => a.k === TAG.k);
  if (!on) { MARKER.k = ''; return; }
  if (on.k !== TAG.k || view.t < TAG.t) TAG.pop = view.t;
  TAG.k = on.k; TAG.t = view.t;
  const p = proj(on.x, on.z), hpx = on.hm * p.ppm * .72, fx = p.x, fy = p.y + hpx * .11;
  const label = 'YOU · ' + (on.k === 'mate' ? mateName : on.k === 'dora' ? 'Dora' : on.k === 'enzo' ? 'Enzo' : on.k) + (me && job ? ' · ' + job : '');
  cx.save(); cx.globalAlpha = me ? 1 : .8;   // between touches: dimmed but still readable on the court
  cx.font = '800 28px "Barlow Condensed",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  const tw = cx.measureText(label).width + 22, th = 34;
  const cl = (r: { x: number; y: number }) => ({ x: Math.max(4, Math.min(1532 - tw, r.x)), y: Math.max(4, Math.min(1024 - th - 2, r.y)) });
  const hit = (r: { x: number; y: number }) => OUR.filter((k) => k !== on.k && BOX[k] && view.actors.some((a) => a.k === k)).reduce((s, k) => { const b = BOX[k];
    return s + Math.max(0, Math.min(r.x + tw, b.x + b.w) - Math.max(r.x, b.x)) * Math.max(0, Math.min(r.y + th, b.y + b.h) - Math.max(r.y, b.y)); }, 0);
  // under the feet first; then beside them, left or right, a little further out each try
  const spots: { x: number; y: number; side: number }[] = [{ ...cl({ x: fx - tw / 2, y: fy + 18 }), side: 0 }];
  for (const d of [0, 60, 120]) for (const side of [-1, 1]) spots.push({ ...cl({ x: side < 0 ? fx - hpx * .38 - 14 - tw - d : fx + hpx * .38 + 14 + d, y: fy - th / 2 }), side });
  let best = spots[0], bh = hit(best);
  for (const s of spots.slice(1)) { if (bh === 0) break; const h = hit(s); if (h < bh) { best = s; bh = h; } }
  const k = Math.max(0, Math.min(1, (view.t - TAG.pop) / .3)), sc = 1 + .3 * (1 - k) * (1 - k);   // the pop when control passes
  const cxm = best.x + tw / 2, cym = best.y + th / 2;
  cx.translate(cxm, cym); cx.scale(sc, sc); cx.translate(-cxm, -cym);
  cx.fillStyle = '#b0263a'; cx.strokeStyle = '#fff'; cx.lineWidth = 3;
  cx.beginPath();
  if (best.side === 0) { const ax = Math.max(best.x + 12, Math.min(best.x + tw - 12, fx)); cx.moveTo(ax - 9, best.y); cx.lineTo(ax, best.y - 10); cx.lineTo(ax + 9, best.y); }   // points up at the feet
  else { const ex = best.side < 0 ? best.x + tw : best.x, d = -best.side; cx.moveTo(ex, cym - 9); cx.lineTo(ex + d * 11, cym); cx.lineTo(ex, cym + 9); }   // points sideways at the feet
  cx.closePath(); cx.fill();
  cx.beginPath(); cx.roundRect(best.x, best.y, tw, th, 7); cx.fill(); cx.stroke();
  cx.fillStyle = '#fff'; cx.fillText(label, cxm, cym + 1);
  cx.restore();
  Object.assign(MARKER, { k: on.k, x: best.x - (best.side < 0 ? 0 : best.side > 0 ? 11 : 0), y: best.y - (best.side === 0 ? 10 : 0), w: tw + (best.side ? 11 : 0), h: th + (best.side === 0 ? 10 : 0), hit: bh > 0, job: me ? job : '' });
}
/** a ring of radius r metres on the court floor, drawn in true perspective (so the drawn edge is the edge that counts) */
function floorRing(cx: CanvasRenderingContext2D, x: number, z: number, r: number) {
  cx.beginPath();
  for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = proj(x + Math.cos(a) * r, z + Math.sin(a) * r); if (i) cx.lineTo(q.x, q.y); else cx.moveTo(q.x, q.y); }
  cx.closePath();
}
function drawBall(cx: CanvasRenderingContext2D, b: View['ball'], trailPts: { x: number; z: number; h: number }[], kind: string | null) {
  if (!b.on) return;
  const g = proj(b.x, b.z), r = .11 * g.ppm * 1.3;
  cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(g.x, g.y, r * .9, r * .35, 0, 0, 7); cx.fill();
  if (kind && trailPts.length) {
    trailPts.forEach((t, i) => { const q = proj(t.x, t.z, t.h), a = (i + 1) / (trailPts.length + 1);
      cx.fillStyle = kind === 'fire' ? `rgba(255,${120 + i * 12},40,${a * .7})`
        : kind === 'curve' ? `rgba(179,136,255,${a * .68})`
        : kind === 'counter' ? `rgba(94,242,165,${a * .68})`
        : `rgba(255,240,190,${a * .45})`;
      cx.beginPath(); cx.arc(q.x, q.y - r, r * (.5 + a * .5), 0, 7); cx.fill(); });
  }
  const p = proj(b.x, b.z, b.h);
  const key = b.pro && IMG.ballpro ? 'ballpro' : 'ball', im = IMG[key]; DRAWN.ball = key; DRAWN.at = { x: p.x, y: p.y - r, r };
  if (im) { cx.save(); cx.translate(p.x, p.y - r); cx.rotate(b.spin); cx.drawImage(im, -r, -r, r * 2, r * 2); cx.restore(); }
  else { cx.fillStyle = '#f4c95d'; cx.beginPath(); cx.arc(p.x, p.y - r, r, 0, 7); cx.fill(); }
}
function drawNet(cx: CanvasRenderingContext2D, ripple?: View['ripple']) {
  if (ripple) {
    const hit = proj(ripple.x, NZ).x;
    const wave = Math.sin(ripple.age * 32) * Math.exp(-ripple.age * 7) * 25;
    const dip = (x: number) => wave * Math.exp(-(((x - hit) / 155) ** 2));
    cx.save();
    cx.strokeStyle = 'rgba(20,24,22,.55)';
    cx.lineWidth = 2;
    cx.beginPath();
    for (let x = 243; x <= 1293; x += 13) {
      cx.moveTo(x, 503 + dip(x)); cx.lineTo(x, 596);
    }
    cx.stroke();
    for (let y = 501; y < 598; y += 13) {
      cx.beginPath();
      for (let x = 243; x <= 1293; x += 5) cx.lineTo(x, y + dip(x) * (600 - y) / 99);
      if (y === 501) { cx.save(); cx.lineWidth = 9; cx.strokeStyle = '#fff'; cx.stroke(); cx.restore(); }
      else cx.stroke();
    }
    cx.restore();
    return;
  }
  const yb = 600, yt = 497, x0 = 243, x1 = 1293;
  cx.save(); cx.strokeStyle = 'rgba(20,24,22,.55)'; cx.lineWidth = 2; cx.beginPath();
  for (let x = x0; x <= x1; x += 13) { cx.moveTo(x, yt + 6); cx.lineTo(x, yb - 4); }
  for (let y = yt + 6; y < yb - 2; y += 13) { cx.moveTo(x0, y); cx.lineTo(x1, y); }
  cx.stroke(); cx.fillStyle = '#f1f1ea'; cx.fillRect(x0, yt, x1 - x0, 9); cx.restore();
}
function quad(cx: CanvasRenderingContext2D, x0: number, x1: number, z0: number, z1: number, fill: string) { const a = proj(x0, z0), b = proj(x1, z0), c = proj(x1, z1), d = proj(x0, z1); cx.fillStyle = fill; cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.lineTo(c.x, c.y); cx.lineTo(d.x, d.y); cx.closePath(); cx.fill(); }
function drawMarks(cx: CanvasRenderingContext2D, g: Takraw) {
  const m = g.marks(), clock = g.clock;
  if (m.need) {
    const n = m.need, p = proj(n.x, n.z), tl = n.tl;
    // the white ring is reach, its outer edge exactly where reach ends (the stroke sits inside it); the filled middle
    // is the perfect spot, pale gold, turning bright gold while the player stands in it
    const pulse = tl > 0 && tl < .35 ? .15 * Math.sin(clock * 30) : 0;
    cx.save(); cx.lineWidth = 5; cx.strokeStyle = 'rgba(255,255,255,.9)';
    floorRing(cx, n.x, n.z, n.r - 2.5 / p.ppm); cx.stroke();
    cx.fillStyle = n.inW ? `rgba(244,201,93,${.8 + pulse})` : 'rgba(244,214,140,.45)';
    floorRing(cx, n.x, n.z, n.pr); cx.fill();
    cx.restore();
  }
  if (m.kuda) {
    // the kuda: a gold ring round the serve ring. Thin and dim until a second Space would call it, then thick and bright
    const k = m.kuda, p = proj(k.x, k.z);
    cx.save(); cx.lineWidth = k.open ? 9 : 3; cx.strokeStyle = k.open ? `rgba(255,205,60,${.85 + .15 * Math.sin(clock * 24)})` : 'rgba(255,205,60,.35)';
    floorRing(cx, k.x, k.z, k.r + (k.open ? 7 : 4) / p.ppm); cx.stroke(); cx.restore();
  }
  if (m.dive) {
    // the dive save: a ring where their spike lands out of reach. Thin, dashed and white while it waits, so only the
    // light is blue: thick, solid and pulsing while Space would dive; grey after an early press in the drill
    const d = m.dive, p = proj(d.x, d.z);
    cx.save(); cx.lineWidth = d.lit ? 10 : 4; if (!d.lit) cx.setLineDash([14, 12]);
    cx.strokeStyle = d.early ? 'rgba(120,140,170,.35)' : d.lit ? `rgba(70,170,255,${.85 + .15 * Math.sin(clock * 24)})` : 'rgba(255,255,255,.6)';
    floorRing(cx, d.x, d.z, d.r + (d.lit ? 9 : 5) / p.ppm); cx.stroke(); cx.restore();
  }
  if (m.threat) {
    const t = m.threat, w = t.wide ? 1 : .5;   // ↑ held for the double block: the lane twice as wide
    quad(cx, t.x - w, t.x + w, .6, NZ - .1, 'rgba(255,40,40,.22)');
    quad(cx, t.x - w, t.x + w, NZ - 1.3, NZ - .1, t.now ? 'rgba(255,215,80,.75)' : 'rgba(255,40,40,.5)');
    if (t.far) {   // Dora is out of the lane: an arrow on the floor from her feet toward it
      const a = proj(t.far.x, t.far.z), b = proj(t.far.x + Math.sign(t.x - t.far.x) * Math.min(1.1, Math.abs(t.x - t.far.x) - .3), t.far.z), d = Math.sign(b.x - a.x);
      cx.save(); cx.strokeStyle = 'rgba(255,90,90,.95)'; cx.fillStyle = 'rgba(255,90,90,.95)'; cx.lineWidth = 9; cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(a.x + d * 30, a.y); cx.lineTo(b.x - d * 14, b.y); cx.stroke();
      cx.beginPath(); cx.moveTo(b.x + d * 12, b.y); cx.lineTo(b.x - d * 18, b.y - 16); cx.lineTo(b.x - d * 18, b.y + 16); cx.closePath(); cx.fill(); cx.restore();
    }
    if (t.ask) {
      const q = proj(t.x, NZ - .6); cx.font = '800 64px "Barlow Condensed",sans-serif'; cx.textAlign = 'center';
      cx.lineWidth = 6; cx.strokeStyle = '#1a0d0a'; cx.strokeText('?', q.x, q.y - 4); cx.fillStyle = '#ffd34d'; cx.fillText('?', q.x, q.y - 4);
    }
  }
  if (m.aim != null) {
    const pulse = .25 + .15 * Math.sin(clock * 6);
    quad(cx, m.aim - .9, m.aim + .9, 8.6, 12.8, `rgba(255,214,70,${pulse + .25})`);
  }
}
/** the block lane's net end drawn again over the players, see-through, so a body never hides the gold; SPACE shows on it
 *  while a block counts */
function drawLaneTop(cx: CanvasRenderingContext2D, g: Takraw) {
  const k = g.marks().kuda;
  if (k && k.open) {   // SPACE (or C for curve) beside the gold serve ring, toward the middle of the court
    const q = proj(k.x + (k.x > 3.05 ? -1.25 : 1.25), k.z); cx.save(); cx.font = '800 38px "Barlow Condensed",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    const word = k.curve ? 'SPACE / C' : 'SPACE';
    cx.lineWidth = 6; cx.strokeStyle = '#1a0d0a'; cx.strokeText(word, q.x, q.y); cx.fillStyle = '#ffd34d'; cx.fillText(word, q.x, q.y); cx.restore();
  }
  if (g.marks().counter) {
    const q = proj(3.05, NZ - .4); cx.save(); cx.font = '800 34px "Barlow Condensed",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.lineWidth = 6; cx.strokeStyle = '#07241a'; cx.strokeText('QUICK COUNTER READY', q.x, q.y - 120); cx.fillStyle = '#5ef2a5'; cx.fillText('QUICK COUNTER READY', q.x, q.y - 120); cx.restore();
  }
  const dv = g.marks().dive;
  if (dv && dv.lit && !dv.early) {   // SPACE just beyond the lit blue dive ring: the diver runs from the side, so a name tag never covers it
    const q = proj(dv.x, dv.z + dv.r + .75); cx.save(); cx.font = '800 40px "Barlow Condensed",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.lineWidth = 6; cx.strokeStyle = '#0a1420'; cx.strokeText('SPACE', q.x, q.y); cx.fillStyle = '#7cc8ff'; cx.fillText('SPACE', q.x, q.y); cx.restore();
  }
  const f = g.marks().feint;
  if (f) {   // the feint (season eight): their blocker's lane at their net, cyan; while the switch counts it pulses and the arrow for another lane shows beside it
    const a = proj(f.x - .5, NZ + .1), b = proj(f.x + .5, NZ + .1), c = proj(f.x + .5, NZ + 1.3), d = proj(f.x - .5, NZ + 1.3), pulse = .2 * Math.sin(g.clock * 24);
    cx.save(); cx.lineWidth = f.open ? 6 : 3; cx.strokeStyle = f.open ? `rgba(110,225,255,${.8 + pulse})` : 'rgba(110,225,255,.4)'; cx.fillStyle = f.open ? 'rgba(110,225,255,.22)' : 'rgba(110,225,255,.08)';
    cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.lineTo(c.x, c.y); cx.lineTo(d.x, d.y); cx.closePath(); cx.fill(); cx.stroke();
    if (f.open) {
      const word = f.ax < 0 ? '→' : f.ax > 0 ? '←' : '← or →', q = proj(f.ax === 0 ? f.x : f.x - f.ax * 1.35, NZ + .7);
      cx.font = '800 76px "Barlow Condensed",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.lineWidth = 10; cx.strokeStyle = '#06222c'; cx.strokeText(word, q.x, q.y - (f.ax === 0 ? 60 : 0)); cx.fillStyle = '#8fe6ff'; cx.fillText(word, q.x, q.y - (f.ax === 0 ? 60 : 0));
    }
    cx.restore();
  }
  const t = g.marks().threat; if (!t) return;
  const w = t.wide ? 1 : .5, a = proj(t.x - w, NZ - .1), b = proj(t.x + w, NZ - .1), c = proj(t.x + w, NZ - 1.3), d = proj(t.x - w, NZ - 1.3);
  cx.save(); cx.lineWidth = 5; cx.strokeStyle = t.now ? 'rgba(255,215,80,.95)' : 'rgba(255,70,70,.8)'; cx.fillStyle = t.now ? 'rgba(255,215,80,.28)' : 'rgba(255,40,40,.1)';
  cx.beginPath(); cx.moveTo(a.x, a.y); cx.lineTo(b.x, b.y); cx.lineTo(c.x, c.y); cx.lineTo(d.x, d.y); cx.closePath(); cx.fill(); cx.stroke();
  if (t.now) {
    // beside the lane, so it never sits on the blocker standing in it
    const q = proj(t.x + (t.x > 3.6 ? -1 : 1) * (w + .55), NZ - .5), word = t.wide ? '↑ + SPACE' : 'SPACE'; cx.font = '800 40px "Barlow Condensed",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.lineWidth = 6; cx.strokeStyle = '#1a0d0a'; cx.strokeText(word, q.x, q.y); cx.fillStyle = '#ffd34d'; cx.fillText(word, q.x, q.y);
  }
  cx.restore();
}
function drawFx(cx: CanvasRenderingContext2D, fx: Fx[], still: boolean) {
  for (const f of fx) {
    const k = f.t / f.life;
    if (f.burst) {
      if (still) continue;
      const p = proj(f.x, f.z, f.h), maxR = f.r || 110, r = 14 + k * maxR, a = Math.max(0, 1 - k);
      cx.save();
      cx.globalAlpha = a * .32;
      const gr = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      gr.addColorStop(0, f.col || '#ffd34d'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      cx.fillStyle = gr; cx.beginPath(); cx.arc(p.x, p.y, r, 0, 7); cx.fill();
      cx.globalAlpha = a * .9; cx.strokeStyle = f.col || '#ffd34d'; cx.lineWidth = 6 * a + 1.5;
      cx.beginPath(); cx.arc(p.x, p.y, r, 0, 7); cx.stroke();
      cx.globalAlpha = a * .55; cx.lineWidth = 2.5;
      cx.beginPath(); cx.arc(p.x, p.y, r * .62, 0, 7); cx.stroke();
      cx.restore();
      continue;
    }
    if (f.ring) { const p = proj(f.x, f.z, f.h); cx.strokeStyle = `rgba(255,224,130,${1 - k})`; cx.lineWidth = 4; cx.beginPath(); cx.arc(p.x, p.y, 10 + k * 60, 0, 7); cx.stroke(); continue; }
    const p = proj(f.x, f.z); const r = (f.r! + f.vr! * f.t) * p.ppm;
    cx.fillStyle = f.col! + (.35 * (1 - k)) + ')'; cx.beginPath(); cx.ellipse(p.x, p.y - r * .2, r, r * .4, 0, 0, 7); cx.fill();
  }
}
/** the owned 100PLUS, Tiger Balm and MILO stand on the floor by our side of the net, left of the court and clear
 *  of the stand: canvas pixels, x the middle, y the base, h the drawn height */
export const PROP_SPOTS: Record<string, { x: number; y: number; h: number }> = {
  drink: { x: 92, y: 668, h: 52 }, balm: { x: 140, y: 676, h: 34 }, milo: { x: 58, y: 684, h: 50 },
};
function drawProps(cx: CanvasRenderingContext2D, g: Takraw) {
  DRAWN.props = [];
  for (const k of PROPS) {
    const im = IMG['prop-' + k], s = PROP_SPOTS[k]; if (!im || !(g.P[k] > 0)) continue;
    const w = im.width * s.h / im.height;
    cx.fillStyle = 'rgba(0,0,0,.28)'; cx.beginPath(); cx.ellipse(s.x, s.y, w * .55, s.h * .08, 0, 0, 7); cx.fill();
    cx.drawImage(im, s.x - w / 2, s.y - s.h, w, s.h); DRAWN.props.push(k);
  }
}
/** the LED court lights (`leds`, at home only): each level swaps two of the pavilion's warm floodlights for cool LED
 *  panels, from the middle out, each with a soft cool-white wash on the court; canvas pixels of the old lamps */
export const LED_SPOTS = [[{ x: 544, y: 84 }, { x: 997, y: 84 }], [{ x: 237, y: 166 }, { x: 1300, y: 166 }], [{ x: 87, y: 116 }, { x: 1450, y: 116 }]];
/** the kopi stall (`stall`, at home only): on the floor right of our half, by the near net post */
export const STALL_SPOT = { x: 1450, y: 694, h: 140 };
/** the team bus (`bus`, at home only, once owned): parked out by the void deck, seen between the two right-hand pillars
 *  over the hedge. Drawn clipped to the gap (`clip`), so the pillars and the hedge stay in front, and dimmed for the night */
export const BUS_SPOT = { x: 1384, y: 318, h: 74, clip: { x: 1377, y: 100, w: 105, h: 194 } };
let busNight: HTMLCanvasElement | null = null;
function nightBus(im: HTMLImageElement) {
  if (busNight) return busNight;
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); if (!x) return im;
  x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(14,24,52,.38)'; x.fillRect(0, 0, c.width, c.height);
  return (busNight = c);
}
function drawHome(cx: CanvasRenderingContext2D, g: Takraw) {
  if (g.G.venue !== 'home' && g.G.venue !== 'legends') return;
  const L = IMG['prop-leds'], lv = Math.min(LED_SPOTS.length, g.P.leds || 0);
  if (L && lv > 0) {
    cx.save(); cx.globalCompositeOperation = 'screen';
    const wash = cx.createLinearGradient(0, 80, 0, 1024); wash.addColorStop(0, `rgba(200,225,255,${.05 * lv})`); wash.addColorStop(1, 'rgba(200,225,255,0)');
    cx.fillStyle = wash; cx.fillRect(0, 0, 1536, 1024); cx.restore();
    for (const p of LED_SPOTS.slice(0, lv).flat()) {
      const h = 44, w = L.width * h / L.height;
      cx.save(); cx.globalCompositeOperation = 'screen';
      const gr = cx.createRadialGradient(p.x, p.y + 10, 0, p.x, p.y + 10, 90); gr.addColorStop(0, 'rgba(225,240,255,.55)'); gr.addColorStop(1, 'rgba(225,240,255,0)');
      cx.fillStyle = gr; cx.beginPath(); cx.arc(p.x, p.y + 10, 90, 0, 7); cx.fill(); cx.restore();
      cx.drawImage(L, p.x - w / 2, p.y - h / 2, w, h);
    }
    DRAWN.props.push('leds');
  }
  const S = IMG['prop-stall'];
  if (S && g.P.stall > 0) {
    const s = STALL_SPOT, w = S.width * s.h / S.height;
    cx.fillStyle = 'rgba(0,0,0,.28)'; cx.beginPath(); cx.ellipse(s.x, s.y, w * .5, s.h * .07, 0, 0, 7); cx.fill();
    cx.drawImage(S, s.x - w / 2, s.y - s.h, w, s.h); DRAWN.props.push('stall');
  }
  const B = IMG['prop-bus'];
  if (B && g.P.bus > 0) {
    const s = BUS_SPOT, c = s.clip, w = B.width * s.h / B.height;
    cx.save(); cx.beginPath(); cx.rect(c.x, c.y, c.w, c.h); cx.clip();
    cx.drawImage(nightBus(B), s.x, s.y - s.h, w, s.h); cx.restore(); DRAWN.props.push('bus');
  }
}
/** one frame: `live` adds the marks, the puffs and the shake; a replay frame draws without them */
export function render(cx: CanvasRenderingContext2D, g: Takraw, view: View, live: boolean, still: boolean, reverse = false) {
  // Rotate the play about centre court before projection. Depth sorting then puts the blockers in front.
  if (reverse && !still) {
    view = { ...view, actors: view.actors.map(a => ({ ...a, x: CW-a.x, z: CL-a.z, flip: -a.flip })),
      ball: { ...view.ball, x: CW-view.ball.x, z: CL-view.ball.z },
      ripple: view.ripple && { ...view.ripple, x: CW-view.ripple.x } };
  }
  cx.save();
  const shake = g.shake;
  if (shake > 0 && live && !still) cx.translate(jr(-6, 6) * shake * 3, jr(-4, 4) * shake * 3);
  cx.clearRect(-20, -20, 1576, 1064);
  if (!still && view.ball.on && g.G.mode === 'match') {
    const b = proj(view.ball.x, view.ball.z, view.ball.h);
    const lift = Math.max(0, Math.min(1, (view.ball.h - 1) / 2.5));
    const zoom = live ? .035 * lift * lift : .18;
    const x = Math.max(230, Math.min(1306, b.x));
    const y = Math.max(210, Math.min(845, b.y));
    cx.translate(-zoom*x, -zoom*y); cx.scale(1+zoom,1+zoom);
  }
  if (IMG.court) cx.drawImage(IMG.court, 0, 0, 1536, 1024); else { cx.fillStyle = '#1d5a3a'; cx.fillRect(0, 0, 1536, 1024); }
  const venue = g.G.venue, V = VENUES[venue], vim = IMG['venue-' + venue] || (V.base ? IMG['venue-' + V.base] : undefined);
  if (vim) cx.drawImage(vim, 0, 0, 1536, 1024);
  if (V.grade) {
    cx.save(); cx.globalCompositeOperation = 'screen';
    const gr = cx.createLinearGradient(0, 0, 0, 620); gr.addColorStop(0, V.grade); gr.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = gr; cx.fillRect(0, 0, 1536, 620); cx.restore();
  }
  if (V.rings) drawOlympicRings(cx);
  if (V.lanterns) drawLanterns(cx, view.t);
  if (V.rain) drawWet(cx, view.t);
  drawCrowd(cx, g);
  drawProps(cx, g);
  drawHome(cx, g);
  if (reverse && !still) {
    cx.fillStyle = 'rgba(2, 16, 42, .64)';
    cx.fillRect(0, 0, 1536, 1024);
    cx.strokeStyle = '#a6e6eb88';
    cx.lineWidth = 3;
    cx.beginPath();
    for (const [x,z] of [[0,0],[CW,0],[CW,CL],[0,CL]]) {
      const pt = proj(x,z);
      cx.lineTo(pt.x, pt.y);
    }
    cx.closePath();
    cx.stroke();
  }
  if (live) drawMarks(cx, g);
  const mate = g.G.mateNow.name, rallyOn = live && g.marks().capRally;
  const far = view.actors.filter((a) => a.z > NZ).sort((a, b) => b.z - a.z), near = view.actors.filter((a) => a.z <= NZ).sort((a, b) => b.z - a.z);
  const trail = g.trailFrom(view.t);
  const trailPts = reverse && !still ? trail.map(p => ({ ...p, x: CW-p.x, z: CL-p.z })) : trail;
  far.forEach((a) => drawActor(cx, a, mate, rallyOn, reverse && !still));
  if (view.ball.z > NZ) drawBall(cx, view.ball, trailPts, view.trail);
  drawNet(cx, still ? undefined : view.ripple);
  const items = near.map((a) => ({ z: a.z, f: () => drawActor(cx, a, mate, rallyOn, reverse && !still) }));
  if (view.ball.z <= NZ) items.push({ z: view.ball.z - .01, f: () => drawBall(cx, view.ball, trailPts, view.trail) });
  items.sort((a, b) => b.z - a.z).forEach((i) => i.f());
  // the tag shows only while play is on (not behind a drill card), on the controlled player at once
  if (live && g.G.run) { drawLaneTop(cx, g); drawMarker(cx, view, mate, g.marks().job); } else { MARKER.k = ''; TAG.k = ''; }
  if (live) drawFx(cx, g.fx, still);
  if (V.rain) drawRain(cx, view.t);
  cx.restore();
}
function drawOlympicRings(cx: CanvasRenderingContext2D) {
  const cols = ['#2d8cf0', '#f4c95d', '#f5f5f5', '#2ec46b', '#e63946'];
  const pts: [number, number][] = [[698, 76], [733, 98], [768, 76], [803, 98], [838, 76]];
  cx.save(); cx.globalAlpha = .72; cx.lineWidth = 6;
  pts.forEach(([x, y], i) => { cx.strokeStyle = cols[i]; cx.beginPath(); cx.arc(x, y, 24, 0, Math.PI * 2); cx.stroke(); });
  cx.restore();
}
function drawLanterns(cx: CanvasRenderingContext2D, t: number) {
  cx.save();
  cx.strokeStyle = 'rgba(255,212,120,.45)'; cx.lineWidth = 2.5;
  cx.beginPath(); cx.moveTo(80, 46); cx.quadraticCurveTo(768, 128, 1456, 46); cx.stroke();
  for (let i = 0; i < 11; i++) {
    const u = (i + .5) / 11, x = 80 + (1456 - 80) * u;
    const y = (1 - u) * (1 - u) * 46 + 2 * (1 - u) * u * 128 + u * u * 46 + Math.sin(t * 2 + i) * 2.5;
    const gr = cx.createRadialGradient(x, y + 16, 2, x, y + 16, 46);
    gr.addColorStop(0, i % 2 ? 'rgba(255,204,80,.42)' : 'rgba(255,95,70,.42)');
    gr.addColorStop(1, 'rgba(255,140,40,0)');
    cx.fillStyle = gr; cx.beginPath(); cx.arc(x, y + 16, 46, 0, 7); cx.fill();
    cx.fillStyle = i % 2 ? '#f4b942' : '#d63434';
    cx.beginPath(); cx.ellipse(x, y + 15, 11, 15, 0, 0, 7); cx.fill();
    cx.fillStyle = '#ffd97d'; cx.fillRect(x - 6, y, 12, 4); cx.fillRect(x - 5, y + 29, 10, 3);
  }
  cx.restore();
}
/** the void deck court in the rain: a wet shine on the court (the painting keeps it dry, so the lines stay exact)
 *  and rain over everything. Positions come from the clock, never the game's dice */
function drawWet(cx: CanvasRenderingContext2D, t: number) {
  cx.save(); cx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 9; i++) {
    const z = 1 + (i * 1.47) % 12, x = .6 + (i * 2.31) % 5, p = proj(x, z), r = p.ppm * (.5 + (i % 3) * .25);
    const a = .06 + .03 * Math.sin(t * .8 + i);
    const gr = cx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, `rgba(190,220,255,${a})`); gr.addColorStop(1, 'rgba(190,220,255,0)');
    cx.fillStyle = gr; cx.beginPath(); cx.ellipse(p.x, p.y, r, r * .3, 0, 0, 7); cx.fill();
  }
  cx.restore();
}
function drawRain(cx: CanvasRenderingContext2D, t: number) {
  cx.save(); cx.strokeStyle = 'rgba(200,220,255,.28)'; cx.lineWidth = 2; cx.beginPath();
  for (let i = 0; i < 150; i++) {
    const sp = 1300 + (i % 5) * 120, x = (i * 97.3 + t * 140) % 1600 - 40, y = ((i * 61.7) % 1100 + t * sp) % 1100 - 40, l = 22 + (i % 4) * 6;
    cx.moveTo(x, y); cx.lineTo(x - l * .2, y + l);
  }
  cx.stroke();
  // splashes on the floor
  cx.fillStyle = 'rgba(210,230,255,.3)';
  for (let i = 0; i < 24; i++) { const k = (t * 3 + i * .37) % 1, p = proj((i * 1.9) % 6.1, (i * 3.7) % 13.4); cx.beginPath(); cx.ellipse(p.x, p.y, 3 + k * 9, (3 + k * 9) * .3, 0, 0, 7); cx.globalAlpha = 1 - k; cx.fill(); }
  cx.globalAlpha = 1; cx.restore();
}
