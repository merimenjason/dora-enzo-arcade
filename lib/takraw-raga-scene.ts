// Takraw · Sepak raga circle: drawing only. The painted void deck, the ring of players (Dora from behind, nearest
// the camera; Enzo and the teammate from behind on the near sides; Auntie, Uncle and the rider facing us across the
// ring), the watchers, the landing ring, the pass labels and the ball, on the same 1536×1024 canvas as the match.
import { IMG, loadImg } from './takraw-scene';
import { SPR_STYLE } from './takraw-data';
import { CROWD_POSES } from './takraw-game';
import { RAGA_ART, WATCHERS, type Raga, type RagaActorView } from './takraw-raga';

/** a pinhole camera behind Dora, measured against the painting: the horizon at y 300, the camera 6.6 m behind the
 *  ring's middle and 2 m up. Dora's spot (z −2.6) lands at y ≈ 860, the far side of the ring at y ≈ 545. */
const HOR = 300, CAM = 6.6, F = 1107, CAMH = 2.02;
export function rproj(x: number, z: number, h = 0) { const s = F / (z + CAM); return { x: 768 + x * s, y: HOR + (CAMH - h) * s, ppm: s }; }

export function loadRaga(mateSpr: string) {
  const ps: Promise<boolean>[] = [loadImg('voiddeck', '/takraw/raga-voiddeck.jpg'), loadImg('ball', '/takraw/ball.webp'), loadImg('ballpro', '/takraw/ballpro.webp')];
  for (const [k, poses] of Object.entries(RAGA_ART)) for (const p of poses) ps.push(loadImg(`raga-${k}-${p}`, `/takraw/raga-${k}-${p}.webp`));
  const realMate = SPR_STYLE[mateSpr]?.base ?? mateSpr;
  for (const s of ['dora', 'enzo', realMate]) for (const p of ['ready', 'run1', 'run2', 'run3', 'run4', 'kick', 'dig', 'sad', 'cheer']) ps.push(loadImg(`${s}-${p}`, `/takraw/${s}-${p}.webp`));
  for (const k of WATCHERS) for (const p of CROWD_POSES) ps.push(loadImg(`crowd-${k}-${p}`, `/takraw/crowd-${k}-${p}.webp`));
  return Promise.race([Promise.all(ps), new Promise((r) => setTimeout(r, 10000))]);
}

/** the watchers sit out at the back, in canvas pixels: grandma on a stone stool, the twins by the lift, the cat by the pot */
const SPOTS: Record<string, { x: number; y: number; h: number; lag: number }> = {
  grandma: { x: 240, y: 400, h: 70, lag: .25 },
  twins: { x: 1052, y: 398, h: 78, lag: .05 },
  cat: { x: 1262, y: 396, h: 34, lag: .55 },
};

function imgOf(v: RagaActorView) {
  if (v.front) return { im: IMG[`raga-${v.k}-${v.pose}`] || IMG[`raga-${v.k}-ready`], base: IMG[`raga-${v.k}-ready`], filter: '' };
  const style = SPR_STYLE[v.spr], spr = style ? style.base : v.spr;
  const own = v.k === 'dora' && (v.pose === 'juggle' || v.pose === 'pass') ? IMG[`raga-dora-${v.pose}`] : IMG[`${spr}-${v.pose}`];
  return { im: own || IMG[`${spr}-ready`], base: IMG[`${spr}-ready`], filter: style?.filter || '' };
}
function drawActor(cx: CanvasRenderingContext2D, v: RagaActorView) {
  const { im, base, filter } = imgOf(v); if (!im || !base) return;
  const p = rproj(v.x, v.z), hpx = v.hm * p.ppm * .9, f = hpx / base.height, w = im.width * f, h = im.height * f;
  cx.fillStyle = 'rgba(40,20,10,.28)'; cx.beginPath(); cx.ellipse(p.x, p.y, Math.max(w * .3, hpx * .2), hpx * .06, 0, 0, 7); cx.fill();
  if (v.me) { cx.strokeStyle = '#e8394f'; cx.lineWidth = 4; cx.beginPath(); cx.ellipse(p.x, p.y, hpx * .3, hpx * .08, 0, 0, 7); cx.stroke(); }
  cx.save(); cx.translate(p.x, p.y - v.bob * 1.5); if (v.flip < 0) cx.scale(-1, 1); if (filter) cx.filter = filter;
  cx.drawImage(im, -w / 2, -h, w, h); cx.restore();
}
function drawBall(cx: CanvasRenderingContext2D, b: { x: number; z: number; h: number; spin: number; on: boolean; pro?: boolean }) {
  if (!b.on) return;
  const g = rproj(b.x, b.z), r = .11 * g.ppm * 1.3;
  cx.fillStyle = 'rgba(40,20,10,.35)'; cx.beginPath(); cx.ellipse(g.x, g.y, r * .9, r * .3, 0, 0, 7); cx.fill();
  const p = rproj(b.x, b.z, b.h);
  const im = b.pro && IMG.ballpro ? IMG.ballpro : IMG.ball;
  if (im) { cx.save(); cx.translate(p.x, p.y - r); cx.rotate(b.spin); cx.drawImage(im, -r, -r, r * 2, r * 2); cx.restore(); }
  else { cx.fillStyle = '#f4c95d'; cx.beginPath(); cx.arc(p.x, p.y - r, r, 0, 7); cx.fill(); }
}
/** a ring of radius r metres on the floor, drawn in true perspective (so the drawn edge is the edge that counts) */
function floorRing(cx: CanvasRenderingContext2D, x: number, z: number, r: number) {
  cx.beginPath();
  for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = rproj(x + Math.cos(a) * r, z + Math.sin(a) * r); if (i) cx.lineTo(q.x, q.y); else cx.moveTo(q.x, q.y); }
  cx.closePath();
}
function drawMarks(cx: CanvasRenderingContext2D, g: Raga) {
  const m = g.marks(), t = g.clock;
  if (m.need) {
    const n = m.need, p = rproj(n.x, n.z), pulse = n.tl > 0 && n.tl < .35 ? .15 * Math.sin(t * 30) : 0;
    cx.save(); cx.lineWidth = 5; cx.strokeStyle = 'rgba(255,255,255,.9)'; floorRing(cx, n.x, n.z, n.r - 2.5 / p.ppm); cx.stroke();
    cx.fillStyle = n.inW ? `rgba(244,201,93,${.82 + pulse})` : 'rgba(244,214,140,.5)'; floorRing(cx, n.x, n.z, n.pr); cx.fill();
    cx.restore();
  }
}
const KEYS: Record<string, string> = { ArrowLeft: '←', ArrowUp: '↑', ArrowRight: '→' };
/** while Dora juggles: a label over each player she can pass to, the arrow, the name and the points */
function drawPick(cx: CanvasRenderingContext2D, g: Raga, actors: RagaActorView[]) {
  const pk = g.marks().pick; if (!pk) return;
  cx.save(); cx.textAlign = 'center';
  for (const o of pk.opts) {
    const a = actors.find((v) => v.k === o.k)!, p = rproj(a.x, a.z), hpx = a.hm * p.ppm * .9;
    const y = p.y - hpx - 26, label = `${KEYS[o.key]} ${o.name} +${o.gain}`;
    cx.font = '800 36px "Barlow Condensed",sans-serif';
    const w = cx.measureText(label).width + 26;
    cx.fillStyle = o.far ? '#f4c95d' : 'rgba(12,30,24,.92)'; cx.strokeStyle = o.far ? '#7a4a06' : '#f4c95d'; cx.lineWidth = 3;
    cx.beginPath(); cx.roundRect(p.x - w / 2, y - 40, w, 48, 8); cx.fill(); cx.stroke();
    cx.fillStyle = o.far ? '#1d1406' : '#fff'; cx.fillText(label, p.x, y - 5);
    if (o.far) { cx.font = '800 32px "Barlow Condensed",sans-serif'; cx.lineWidth = 6; cx.strokeStyle = 'rgba(12,30,24,.95)'; cx.strokeText('far: comes back harder', p.x, y - 52); cx.fillStyle = '#ffe9a8'; cx.fillText('far: comes back harder', p.x, y - 52); }
  }
  // the time left to pick, as a bar over Dora
  const d = actors.find((v) => v.k === 'dora')!, q = rproj(d.x, d.z), k = Math.max(0, pk.left / pk.of);
  cx.fillStyle = 'rgba(12,30,24,.8)'; cx.fillRect(q.x - 80, q.y + 18, 160, 12); cx.fillStyle = '#f4c95d'; cx.fillRect(q.x - 78, q.y + 20, 156 * k, 8);
  cx.restore();
}
function drawWatchers(cx: CanvasRenderingContext2D, g: Raga) {
  const c = g.crowd(), t = g.clock;
  WATCHERS.forEach((k, i) => {
    const s = SPOTS[k], base = IMG[`crowd-${k}-watch`]; if (!base) return;
    const mood = c.mood !== 'watch' && c.since >= s.lag ? c.mood : 'watch', im = IMG[`crowd-${k}-${mood}`] || base;
    const f = s.h / base.height, w = im.width * f, h = im.height * f;
    const lift = mood === 'cheer' && k !== 'cat' ? Math.abs(Math.sin((t - s.lag) * 9 + i)) * s.h * .07 : 0;
    cx.fillStyle = 'rgba(40,20,10,.25)'; cx.beginPath(); cx.ellipse(s.x, s.y, w * .32, s.h * .05, 0, 0, 7); cx.fill();
    cx.drawImage(im, s.x - w / 2, s.y - h - lift, w, h);
  });
}
export function renderRaga(cx: CanvasRenderingContext2D, g: Raga) {
  cx.clearRect(0, 0, 1536, 1024);
  if (IMG.voiddeck) cx.drawImage(IMG.voiddeck, 0, 0, 1536, 1024); else { cx.fillStyle = '#9a8478'; cx.fillRect(0, 0, 1536, 1024); }
  drawWatchers(cx, g);
  drawMarks(cx, g);
  const v = g.view();
  const items = v.actors.map((a) => ({ z: a.z, f: () => drawActor(cx, a) }));
  items.push({ z: v.ball.z - .05, f: () => drawBall(cx, v.ball) });
  items.sort((a, b) => b.z - a.z).forEach((i) => i.f());
  drawPick(cx, g, v.actors);
}
