// Chope! scene: the Codex miniature photographs set out on the diorama floor. Canvas 2D, drawing only. Figures change pose
// like stop-motion replacement figures, every one throws the same hard noon shadow (its own silhouette laid on the floor),
// and the floor melts out of focus at the top and bottom while the seats stay sharp.
import { ART } from '@/lib/chope-art';
import { BREEZE, SEAT_DY, SMELL, fanAt, isPacket, isStranger, kindOf, rank, seatsOf, breezy, smelly, turnsOf, type Arrival, type Check, type Level, type Role, type Seat, type State, type Step } from '@/lib/chope-game';

export const W = 1600, H = 900, FIG = 0.56;
/** The chinchillas are painted sitting flat, bottom and feet on the frame's lower edge, where the strangers (and the civets) are
 *  painted perched with their legs hanging. So at a stool a chinchilla is drawn smaller, in line with the strangers, and set down
 *  on the cushion (whose middle is SIT_Y below the seat point) instead of on the floor in front of it. */
export const SIT_K = 0.44, SIT_Y = 12, FLAT = new Set(['dora2', 'enzo2', 'ama', 'gong', 'kid']);
export const sheetOf = (r: Role) => (r === 'civet2' ? 'civet' : r);
type P = [number, number];
interface Walker { sheet: string; path: P[]; t0: number; t1: number; sit: number; flipEnd: boolean; tray?: boolean; then?: 'huff' | 'gone'; pre?: boolean }
interface Cue { at: number; fn: () => void; soft?: boolean }
export interface View { level: Level; state: State; hover: number | null; preview: { step: Step | null; later: Arrival[] } | null; hint: number | null; check: Check; faces: { role: Role; seat: number }[]; measure?: number | null; teach?: boolean }
const FOODS = ['rice', 'laksa', 'satay', 'rice', 'kway', 'fishball', 'prata', 'kopi', 'lime'];
const LANE_T = 196, LANE_B = 824, HOME: P = [62, 890], ENZO_X = 1208, AISLE = 72;

export class ChopeScene {
  private img: Record<string, HTMLImageElement> = {}; private dark: Record<string, HTMLCanvasElement> = {}; private floors: Record<string, HTMLCanvasElement> = {};
  private ctx: CanvasRenderingContext2D; private cues: Cue[] = []; private walkers: Walker[] = [];
  private occ: number[] = []; private sat: number[] = []; private packs: Record<number, number> = {}; private group: Record<number, { sheet: string; t: number }> = {};
  now = 0; speed = 1; private last = 0; private level: Level | null = null; private turn = 0; private queueAt = 0;
  dora: { x: number; y: number; clip: string; t: number; flip: boolean; hold?: number } = { x: 600, y: 850, clip: 'idle', t: 0, flip: false };
  enzo: { x: number; y: number; clip: string; t: number; hide?: boolean } = { x: 1212, y: 300, clip: 'idle', t: 0 };
  robot = { clip: 'idle', t: 0 }; huff = -9; private rolled = -9; seen = new Set<string>(); /** where each seated figure was last drawn, in floor units: the e2e test holds the group to the strangers' size */ drawn: Record<number, { sheet: string; f: string; x: number; y: number; w: number; h: number; at: P }> = {}; private cheering = false; private late = 0; private endAt = 0; private ended: '' | 'won' | 'lost' = ''; reduced = false;
  constructor(private canvas: HTMLCanvasElement) { this.ctx = canvas.getContext('2d')!; }
  async load() {
    const names = [...Object.keys(ART), 'room1', 'room2', 'room3', 'room4', 'sign', 'packet', 'packet2', 'tag', 'tag2', 'title'];
    await Promise.all(names.map((n) => new Promise<void>((ok, bad) => { const i = new Image(); i.onload = () => { this.img[n] = i; ok(); }; i.onerror = () => bad(new Error(n)); i.src = `/art/chope/${n}.webp`; })));
    for (const n of Object.keys(ART)) { const c = document.createElement('canvas'); c.width = this.img[n].width; c.height = this.img[n].height; const x = c.getContext('2d')!; x.drawImage(this.img[n], 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#1a1020'; x.fillRect(0, 0, c.width, c.height); this.dark[n] = c; }
  }
  // ---- layout ----
  get dx() { return 0; }
  view() { const s = Math.min(this.canvas.width / W, this.canvas.height / H); return { s, ox: (this.canvas.width - W * s) / 2, oy: (this.canvas.height - H * s) / 2 }; }
  toWorld(px: number, py: number): P { const { s, ox, oy } = this.view(); return [(px - ox) / s, (py - oy) / s]; }
  seatAt(px: number, py: number): number | null { if (!this.level) return null; const [x, y] = this.toWorld(px, py); let b: number | null = null, d = 1e9; for (const q of seatsOf(this.level)) { const a = Math.abs(x - q.x - this.dx), c = y - q.y; if (a < 60 && c > -74 && c < 80 && a + Math.abs(c) < d) { d = a + Math.abs(c); b = q.id; } } return b; }
  /** which coming stranger the pointer is on: 0 or 1 for whoever is at the door (or the mat), null elsewhere */
  doorAt(px: number, py: number): number | null { const l = this.level; if (!l || this.ended) return null; const [x, y] = this.toWorld(px, py); for (let i = 0; i < Math.min(l.per, l.queue.length - this.queueAt); i++) { const p = this.spot(i); if (Math.abs(x - p[0]) < 54 && y > p[1] - 120 && y < p[1] + 48) return this.queueAt + i; } return null; }
  /** where the i-th of those at the door stands: the second beside the first, clear of it */
  private spot(i: number): P { const [x, y] = this.door(this.level!.queue[this.queueAt + i]?.d ?? 0); return [x, y + (y < 400 ? 1 : -1) * 196 * i]; }
  seatPx(seat: number): P { const q = seatsOf(this.level!)[seat], { s, ox, oy } = this.view(), k = this.canvas.width / this.canvas.clientWidth; return [((q.x + this.dx) * s + ox) / k, (q.y * s + oy) / k]; }
  setLevel(l: Level, st: State) { this.level = l; this.ended = ''; this.cheering = false; this.endAt = 0; this.walkers = []; this.cues = []; this.group = {}; this.occ = st.occ.slice(); this.packs = {}; this.sat = st.occ.map(() => this.now - 5); this.turn = st.turn; this.queueAt = st.turn * l.per; this.enzo = { x: ENZO_X, y: 884, clip: 'idle', t: this.now }; this.dora = { x: HOME[0], y: HOME[1], clip: 'idle', t: this.now, flip: false }; this.robot = { clip: 'idle', t: this.now }; }
  sync(st: State) { if (this.level) { const l = this.level; this.setLevel(l, st); } }
  get busy() { return this.cues.some((c) => !c.soft); }
  skip() { for (const c of this.cues.sort((a, b) => a.at - b.at)) c.fn(); this.cues = []; this.walkers = []; }
  private cue(dt: number, fn: () => void, soft = false) { this.cues.push({ at: this.now + dt, fn, soft }); }
  private clip(who: 'dora' | 'enzo' | 'robot', clip: string) { this[who].clip = clip; this[who].t = this.now; this.seen.add(`${who}:${clip}`); }
  private route(a: P, seat: Seat): P[] { const x = seat.x + this.dx, out = x + (seat.side ? AISLE : -AISLE), lane = LANE_B; return [a, [a[0], lane], [out, lane], [out, seat.y + 72], [x, seat.y + 76]]; }
  /** the middle of the seats the family ends up on */
  private focus: P = [628, 467];
  private door(d: number): P { const p = this.level!.doors[d]; return [p[0] + this.dx, p[1]]; }
  private walk(sheet: string, seat: Seat, from: P, at: number, dur: number, done: () => void) { const w: Walker = { sheet, path: this.route(from, seat), t0: this.now + at, t1: this.now + at + dur, sit: 0.16, flipEnd: seat.side === 1 }; this.walkers.push(w); this.seen.add(`${sheet}:walk`); this.cue(at + dur + 0.16, () => { this.walkers = this.walkers.filter((q) => q !== w); done(); }); }
  /** plays one turn: Dora plonks the packet, strangers walk in, the rooster and the robot do their part. `say` marks each moment for the sound. */
  playStep(step: Step, displaced: boolean, say: (k: string) => void, done: () => void) {
    const l = this.level!, seats = seatsOf(l), s = seats[step.seat], k = this.reduced ? 0.02 : 1; let t = 0;
    const gx = s.x + this.dx + (s.side ? AISLE : -AISLE), gy = s.y + 74, from: P = [this.dora.x, this.dora.y];
    const wd: Walker = { sheet: 'dora', path: [from, [gx, from[1]], [gx, gy]], t0: this.now, t1: this.now + 0.32 * k, sit: 0, flipEnd: s.side === 1 }; this.clip('dora', 'walk'); this.walkers.push(wd);
    this.cue(t = 0.32 * k, () => { this.walkers = this.walkers.filter((w) => w !== wd); this.dora.x = gx; this.dora.y = gy; this.dora.flip = s.side === 1; this.clip('dora', 'reach'); });
    this.cue(t += 0.13 * k, () => { this.clip('dora', 'drop'); this.occ = this.occ.map((c, i) => (i === step.seat ? c : c === 3 ? 2 : c === 22 ? 21 : c)); this.occ[step.seat] = s.robot ? 3 : 1; this.packs[step.seat] = this.now; say('drop'); if (displaced) { this.huff = this.now; this.seen.add('huff'); say('huff'); } });
    this.cue(t += 0.2 * k, () => this.clip('dora', 'after'));
    this.cue(t + 0.3 * k, () => { this.dora.x = HOME[0]; this.dora.y = HOME[1]; this.dora.flip = false; this.clip('dora', 'idle'); this.clip('enzo', 'take'); });
    t += displaced ? 0.28 * k : 0.05 * k;
    for (const a of step.arrivals) {
      this.cue(t, () => { this.queueAt = a.n + 1; say('step'); });
      if (a.seat >= 0) this.walk(a.kind, seats[a.seat], this.door(a.from), t, 0.62 * k, () => { this.occ[a.seat] = step.state.occ[a.seat] || (a.kind === 'rooster' ? 22 : 10); this.sat[a.seat] = this.now; say('sit'); });
      t += step.arrivals.length > 1 ? 0.36 * k : 0;
    }
    t += 0.82 * k;
    for (const q of step.left) { this.cue(t, () => { this.occ[q] = 0; this.seen.add('leave'); say('leave'); const z = seats[q]; const w: Walker = { sheet: 'rooster', path: [...this.route(this.door(0), z)].reverse(), t0: this.now + 0.3 * k, t1: this.now + 0.95 * k, sit: 0, flipEnd: true, pre: true, then: 'gone' }; this.walkers.push(w); }); }
    if (step.cleared.length) { this.cue(t, () => this.clip('robot', 'roll1')); this.cue(t + 0.12 * k, () => this.clip('robot', 'roll2')); this.cue(t + 0.24 * k, () => this.clip('robot', 'roll1')); t += 0.36 * k; this.cue(t, () => this.clip('robot', 'strike')); this.cue(t + 0.18 * k, () => { this.clip('robot', 'grab'); for (const q of step.cleared) { this.occ[q] = 0; } say('robot'); }); this.cue(t + 0.4 * k, () => this.clip('robot', 'lift')); this.cue(t + 0.62 * k, () => this.clip('robot', 'tray')); this.cue(t + 0.9 * k, () => this.clip('robot', 'idle')); t += 0.5 * k; }
    this.cue(t + 0.02, () => { this.occ = step.state.occ.slice(); this.turn = step.state.turn; this.rolled = this.now; this.queueAt = Math.min(l.queue.length, step.state.turn * l.per); done(); });
  }
  playRefuse() { this.clip('dora', 'no'); this.cue(0.5, () => { if (this.dora.clip === 'no') this.clip('dora', 'idle'); }, true); }
  playHint() { this.clip('enzo', 'point'); this.cue(1.6, () => { if (this.enzo.clip === 'point') this.clip('enzo', 'idle'); }, true); this.clip('dora', 'point'); this.cue(0.9, () => { if (this.dora.clip === 'point') this.clip('dora', 'idle'); }, true); }
  playUndo(seat: number, st: State) { const q = seatsOf(this.level!)[seat]; this.sync(st); this.dora.x = q.x + this.dx + (q.side ? AISLE : -AISLE); this.dora.y = q.y + 74; this.dora.flip = q.side === 1; this.clip('dora', 'pick'); this.cue(this.reduced ? 0.02 : 0.32, () => { this.dora.x = HOME[0]; this.dora.y = HOME[1]; this.dora.flip = false; this.clip('dora', 'idle'); }, true); }
  playEnd(step: Step, say: (k: string) => void, done: () => void) {
    const k = this.reduced ? 0.05 : 1, seats = seatsOf(this.level!); this.ended = step.over as 'won' | 'lost'; say(step.over);
    if (step.over === 'won') {
      this.enzo.hide = true; const zs = step.check.seats.map((g) => seats[g.seat]); this.focus = [zs.reduce((a, q) => a + q.x, 0) / zs.length, zs.reduce((a, q) => a + q.y, 0) / zs.length + 10]; const start: P = [1330, 800]; this.dora.hold = 1; let i = 0;
      const order = [...step.check.seats].sort((a, b) => (a.role === 'enzo' ? -1 : b.role === 'enzo' ? 1 : 0));
      for (const g of order) { const z = seats[g.seat], sh = sheetOf(g.role), from: P = g.role === 'dora' ? HOME : start, w = 0.1 + i++ * 0.12; this.walk(sh, z, from, w * k, 0.6 * k, () => { this.group[g.seat] = { sheet: sh, t: this.now }; this.occ[g.seat] = 0; say('sit'); if (g.role === 'enzo') this.seen.add('enzo:set'); }); if (g.role === 'dora') this.cue(w * k, () => { this.dora.clip = 'gone'; }); }
      // the card comes up once the last of us is sitting, so nobody is caught in the aisle
      const end = (0.1 + (i - 1) * 0.12 + 0.6) * k + 0.2; this.cue(end, () => { this.cheering = true; say('cheer'); }, true); this.cue(end + 0.05 * k, () => { this.endAt = this.now; done(); });
    } else { this.late = this.now; this.clip('dora', 'sad1'); this.clip('enzo', 'sad1'); this.enzo.x = 560; this.enzo.y = 182; this.dora.x = 448; this.dora.y = 182; this.dora.flip = false; this.cue(0.7, () => { this.clip('dora', 'sad2'); this.clip('enzo', 'sad2'); }); this.cue(this.reduced ? 0.5 : 1.2, done); }
  }
  // ---- drawing ----
  private rect(sheet: string, f: string, x: number, y: number, k: number, flip: boolean, at: P) { const [, , w, h, ax] = ART[sheet][f]; return { sheet, f, x: flip ? x - (w - ax) * k : x - ax * k, y: y - h * k, w: w * k, h: h * k, at }; }
  private spr(sheet: string, f: string, x: number, y: number, scale: number, o: { flip?: boolean; alpha?: number; shadow?: boolean; sy?: number } = {}) { this.seen.add(`${sheet}/${f}`);
    const b = ART[sheet]?.[f]; if (!b) return; const c = this.ctx, [sx, sy, w, h, ax] = b;
    if (o.shadow !== false) { c.save(); c.globalAlpha = 0.36 * (o.alpha ?? 1); c.translate(x, y); c.transform(1, 0, 0.55, -0.26, 0, 0); if (o.flip) c.scale(-1, 1); c.drawImage(this.dark[sheet], sx, sy, w, h, -ax * scale, -h * scale, w * scale, h * scale); c.restore(); }
    c.save(); c.globalAlpha = o.alpha ?? 1; c.translate(x, y); if (o.flip) c.scale(-1, 1); c.drawImage(this.img[sheet], sx, sy, w, h, -ax * scale, -h * scale, w * scale, h * scale); c.restore();
  }
  private lit: Record<string, HTMLCanvasElement> = {};
  /** the pale edge round a ghost: one white cut-out per frame, kept */
  private glow(sheet: string, f: string, x: number, y: number, k: number, flip: boolean) {
    const b = ART[sheet][f], key = `${sheet}/${f}`, pad = 12; let w = this.lit[key];
    if (!w) { w = document.createElement('canvas'); w.width = b[2] + pad * 2; w.height = b[3] + pad * 2; const g = w.getContext('2d')!; for (let i = 0; i < 16; i++) g.drawImage(this.img[sheet], b[0], b[1], b[2], b[3], pad + Math.cos((i / 8) * Math.PI) * 8, pad + Math.sin((i / 8) * Math.PI) * 8, b[2], b[3]); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w.width, w.height); this.lit[key] = w; }
    const c = this.ctx; c.save(); c.globalAlpha = 0.6; c.translate(x, y); if (flip) c.scale(-1, 1); c.drawImage(w, (-b[4] - pad) * k, (-b[3] - pad) * k, w.width * k, w.height * k); c.restore();
  }
  private prop(f: string, x: number, y: number, w: number, o: { alpha?: number; shadow?: boolean; flat?: boolean; sheet?: string } = {}) { const sh = o.sheet ?? 'props', b = ART[sh][f], k = w / b[2]; this.spr(sh, f, x, o.flat ? y + (b[3] * k) / 2 : y, k, { alpha: o.alpha, shadow: o.shadow }); }
  private floor(n: number, VW: number, VH: number, x0: number, y0: number) {
    const key = `${n}:${VW}x${VH}`; let f = this.floors[key];
    if (!f) {
      const i = this.img[`room${n + 1}`], q = 0.75, mk = () => { const c = document.createElement('canvas'); c.width = Math.ceil(VW * q); c.height = Math.ceil(VH * q); return c; }, s = Math.max(VW / i.width, (VH + 92) / i.height), w = i.width * s, h = i.height * s, dr = (c: CanvasRenderingContext2D, pad: number) => { c.setTransform(q, 0, 0, q, 0, 0); c.drawImage(i, (VW - w) / 2 - pad, -92 + (VH + 92 - h) / 2 - pad, w + pad * 2, h + pad * 2); };
      f = mk(); dr(f.getContext('2d')!, 0); const g = f.getContext('2d')!;
      for (const [blur, a, b] of [[2.5, 0.14, 0.88], [8, 0.02, 0.96]]) { const t = mk(), tc = t.getContext('2d')!; tc.filter = `blur(${blur * q}px)`; dr(tc, blur * 2); tc.filter = 'none'; tc.globalCompositeOperation = 'destination-in'; const gr = tc.createLinearGradient(0, 0, 0, VH); gr.addColorStop(0, '#000'); gr.addColorStop(a, '#000'); gr.addColorStop(Math.min(a + 0.1, b - 0.1), '#0000'); gr.addColorStop(b - 0.08, '#0000'); gr.addColorStop(Math.min(1, b + 0.04), '#000'); gr.addColorStop(1, '#000'); tc.setTransform(q, 0, 0, q, 0, 0); tc.fillStyle = gr; tc.fillRect(0, 0, VW, VH); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(t, 0, 0); }
      g.setTransform(q, 0, 0, q, 0, 0); const v = g.createRadialGradient(VW * 0.45, VH * 0.5, VH * 0.35, VW * 0.5, VH * 0.5, VW * 0.72); v.addColorStop(0, '#fff3d018'); v.addColorStop(1, '#1a0c2070'); g.fillStyle = v; g.fillRect(0, 0, VW, VH);
      this.floors = { [key]: f };
    }
    this.ctx.drawImage(f, x0, y0, VW, VH);
  }
  private tag(n: number, x: number, y: number, r: number, first: boolean) { const c = this.ctx; c.save(); c.fillStyle = '#0005'; c.beginPath(); c.roundRect(x - r - 2, y - r + 3, r * 2, r * 2, r * 0.35); c.fill(); c.fillStyle = first ? '#d21f1f' : '#127f8c'; c.beginPath(); c.roundRect(x - r, y - r, r * 2, r * 2, r * 0.35); c.fill(); c.fillStyle = '#fff8e6'; c.beginPath(); c.roundRect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6, r * 0.22); c.fill(); c.fillStyle = first ? '#a31212' : '#0b5560'; c.font = `800 ${Math.round(r * 1.35)}px "Barlow Semi Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(n), x, y + 1); c.restore(); }
  private badge(text: string, x: number, y: number, bg: string) { const c = this.ctx; c.save(); c.font = '800 21px "Barlow Semi Condensed", sans-serif'; const w = c.measureText(text).width + 16; c.fillStyle = bg; c.beginPath(); c.roundRect(x - w / 2, y - 14, w, 28, 8); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, x, y + 1); c.restore(); }
  private star(x: number, y: number) { const c = this.ctx; c.save(); c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 7 : 15, a = -Math.PI / 2 + (i * Math.PI) / 5; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); c.lineWidth = 5; c.strokeStyle = '#6b3d00'; c.stroke(); c.fillStyle = '#ffc21a'; c.fill(); c.restore(); }
  private idle(t: number, off: number) { const p = (t + off * 1.37) % 3.4; return p > 3.2; }
  private eat(t: number, off: number) { const p = (t + off * 0.83) % 4.2; return p < 1.5 ? 'sit' : p < 1.65 ? 'sitblink' : p < 2.6 ? 'sit' : p < 3.1 ? 'eat1' : p < 3.6 ? 'eat2' : p < 3.9 ? 'eat1' : 'sit'; }
  /** a small round picture standing at a seat: the face of whoever will sit there */
  private face(r: Role, x: number, y: number, rad: number, soft: boolean) { const c = this.ctx, sh = sheetOf(r), [sx, sy, w, h, ax] = ART[sh].stand, k = (rad * 2.3) / (h * 0.5); c.save(); c.fillStyle = '#0005'; c.beginPath(); c.arc(x - 2, y + 3, rad + 3, 0, 7); c.fill(); c.fillStyle = soft ? '#cdeccf' : '#fff8e6'; c.beginPath(); c.arc(x, y, rad + 3, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = '#13783a'; c.stroke(); c.beginPath(); c.arc(x, y, rad, 0, 7); c.clip(); c.drawImage(this.img[sh], sx, sy, w, h * 0.6, x - ax * k, y - rad * 1.06, w * k, h * 0.6 * k); c.restore(); this.seen.add(`face:${r}`); }
  /** the stamp on a stool's post: breeze or drain */
  private stamp(f: 'fan1' | 'drain', x: number, y: number, faint: boolean) { const c = this.ctx, b = ART.props[f], h = f === 'fan1' ? 30 : 22, k = h / b[3]; c.save(); c.globalAlpha = faint ? 0.45 : 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 21, 0, 7); c.fill(); c.lineWidth = 5; c.strokeStyle = f === 'fan1' ? '#1267b8' : '#7a3e00'; c.stroke(); c.drawImage(this.img.props, b[0], b[1], b[2], b[3], x - (b[2] * k) / 2, y - h / 2, b[2] * k, h); c.restore(); }
  private zone(x: number, y: number, r: number, col: string) { const c = this.ctx, g = c.createRadialGradient(x, y, r * 0.2, x, y, r); g.addColorStop(0, col + '70'); g.addColorStop(0.8, col + '4a'); g.addColorStop(1, col + '00'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
  private table(n: number, x: number, y: number, robot: boolean) {
    this.seen.add(`tables/t${n}`);
    const c = this.ctx, b = ART.tables[`t${n}`], w = 146, k = w / b[2], leg = b[2] * 0.6, th = (n - 1) * SEAT_DY + 112, top = y - th / 2 - 14, sh = b[3] - leg;
    c.save(); c.globalAlpha = 0.32; c.drawImage(this.dark.tables, b[0], b[1], b[2], sh, x - w / 2 - 36, top + 50, w, th); c.restore();
    c.drawImage(this.img.tables, b[0], b[1] + sh, b[2], leg, x - w / 2, top + th - 1, w, leg * k); c.drawImage(this.img.tables, b[0], b[1], b[2], sh, x - w / 2, top, w, th);
    if (robot) { c.save(); c.strokeStyle = '#c2410c'; c.lineWidth = 6; c.setLineDash([14, 10]); c.beginPath(); c.roundRect(x - w / 2 + 9, top + 9, w - 18, th - 24, 18); c.stroke(); c.restore(); }
  }
  render(ms: number, v: View | null) {
    const c = this.ctx, dt = this.last ? Math.min(0.12, (ms - this.last) / 1000) : 0; this.last = ms; this.now += dt * this.speed;
    for (;;) { let k = -1; this.cues.forEach((q, i) => { if (q.at <= this.now && (k < 0 || q.at < this.cues[k].at)) k = i; }); if (k < 0) break; const [q] = this.cues.splice(k, 1); q.fn(); }
    const { s, ox, oy } = this.view(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#2a211c'; c.fillRect(0, 0, this.canvas.width, this.canvas.height); if (!v || !this.level || this.level !== v.level) return;
    c.setTransform(s, 0, 0, s, ox, oy); if (this.endAt && this.ended === 'won' && v.level.id === 15) { const a = this.reduced ? 1 : Math.min(1, (this.now - this.endAt) / 2.4), e = a * a * (3 - 2 * a), z = 1 + 0.5 * e, [fx, fy] = this.focus, tx = fx + (600 - fx) * e, ty = fy + (470 - fy) * e; c.setTransform(s * z, 0, 0, s * z, ox + (tx - fx * z) * s, oy + (ty - fy * z) * s); } c.imageSmoothingQuality = 'medium';
    const VW = Math.ceil(this.canvas.width / s), VH = Math.ceil(this.canvas.height / s), l = v.level, seats = seatsOf(l), now = this.now, still = this.reduced;
    this.floor(l.centre, VW, VH, -ox / s, -oy / s);
    const idle = !this.busy && !this.ended, pv = idle ? v.preview : null, fan = fanAt(l, this.turn), moving = l.fan.length > 1, hov = idle && v.hover !== null ? seats[v.hover] : null;
    // while a packet is held over a stool, the breeze shown is the one Enzo's group would be judged in: where the fan has rolled to
    const judge = pv?.step ? pv.step.state.turn : this.turn, jf = fanAt(l, judge), items: { y: number; f: () => void }[] = [], needFan = l.needs.includes('fan'), needDry = l.needs.includes('dry');
    const gp = this.ended || !v.preview ? null : idle ? pv : { ...v.preview, step: null };
    const faces = new Map(idle ? v.faces.map((q) => [q.seat, q.role] as const) : []);
    if (hov && jf && needFan && (moving || breezy(l, hov, judge))) this.zone(jf[0], jf[1], BREEZE, '#2f8fe6');
    if (hov && needDry && smelly(l, hov)) for (const d of l.drains) if ((hov.x - d[0]) ** 2 + (hov.y - d[1]) ** 2 <= SMELL * SMELL) this.zone(d[0], d[1], SMELL, '#8a5200');
    for (const d of l.drains) this.prop('drain', d[0], d[1], 84, { flat: true, shadow: false });
    const labels: (() => void)[] = [];
    const label = (text: string, x: number, y: number, bg: string) => labels.push(() => this.badge(text, x, y, bg));
    // the room round the tables: the doorway the strangers really come through, and what stands by the walls
    const R = ART.room, rp = (f: string, x: number, y: number, w: number) => items.push({ y, f: () => this.prop(f, x, y, w, { sheet: 'room' }) });
    if (!R) for (const d of l.doors) { this.prop('mat', d[0] + this.dx, d[1] + 8, 116, { flat: true, shadow: false }); label('door', d[0] + this.dx, d[1] + 52, '#9a2c06'); }
    if (R) { for (const d of l.doors) { const x = d[0] + (d[0] < 600 ? 11 : -7); items.push({ y: d[1] - 30, f: () => { this.prop('door', x, d[1] + 24, 130, { sheet: 'room', shadow: false }); } }); } const L = l.doors.some((d) => d[0] < 600), dy = l.doors.find((d) => (d[0] < 600) === L)![1]; rp('rack', L ? 1222 : 30, 700, 92); rp('bins', L ? 1224 : 34, 560, 88); rp('plant', L ? 1224 : 34, 290, 66); }
    l.tables.forEach((q) => items.push({ y: q.y, f: () => this.table(q.n, q.x, q.y, !!q.robot) }));
    this.drawn = {};
    for (const q of seats) {
      const { x } = q, o = this.occ[q.id], stool = q.wobbly ? 'wobbly' : ['stoolO', 'stoolT', 'stoolY'][(q.table + q.row) % 3], flip = q.side === 1, hover = v.hover === q.id && idle, out = q.side ? 1 : -1;
      const ghosts = gp?.step ? gp.step.arrivals : gp ? gp.later.slice(0, l.per) : [], g = ghosts.find((a) => a.seat === q.id), who = faces.get(q.id), rest = gp ? (gp.step ? gp.later : gp.later.slice(l.per)).filter((a) => a.seat === q.id) : [];
      items.push({ y: q.y + 14, f: () => {
        this.prop(stool, x, q.y + 94, q.wobbly ? 138 : 88);
        if (this.group[q.id]) { const m = this.group[q.id], a = now - m.t, f = this.cheering && a < 8 && (a * 3) % 2 < 1 ? 'cheer' : this.eat(now, q.id), two = m.sheet === 'dora' || m.sheet === 'enzo', sh = two ? m.sheet + '2' : m.sheet; const fr = two && f === 'cheer' ? (Math.floor(now * 6) % 2 ? 'cheer1' : 'cheer2') : f, flat = FLAT.has(sh), sy = flat ? q.y + SIT_Y : q.y + 79, k = flat ? SIT_K : FIG; this.spr(sh, fr, x, sy, k, { flip }); this.drawn[q.id] = this.rect(sh, fr, x, sy, k, flip, [x, q.y]); return; }
        if (this.ended === 'won' && isPacket(o) && l.needs.includes('bag') && q.near.some((m) => this.group[m])) { this.prop('bag', x, q.y + 30, 92); return; }
        if (isPacket(o)) { const k = this.packs[q.id] ? Math.min(1, (now - this.packs[q.id]) / 0.12) : 1; this.prop(['packB', 'packP', 'packG'][q.id % 3], x, q.y + 22 - (1 - k) * 50, 82, { shadow: k < 1 }); if (o > 1 && !this.ended) label(`robot in ${o - 1}`, x, q.y - 20, '#9a2c06'); }
        else if (isStranger(o)) { const fr = this.eat(now - this.sat[q.id] + 1, q.id); this.spr(kindOf(o), fr, x, q.y + 79, FIG, { flip }); this.drawn[q.id] = this.rect(kindOf(o), fr, x, q.y + 79, FIG, flip, [x, q.y]); if (o >= 20 && !this.ended) label(`leaves in ${o - 20}`, x, q.y + 6, '#0b5a4d'); }
        else {
          if (hover) this.prop(['packB', 'packP', 'packG'][q.id % 3], x, q.y + 18, 82, { alpha: 0.42, shadow: false });
          if (g) { if (!idle) this.seen.add('ghost:busy'); const f = this.idle(now, 1) ? 'sitblink' : 'sit'; this.glow(g.kind, f, x, q.y + 79, FIG, flip); this.spr(g.kind, f, x, q.y + 79, FIG, { flip, alpha: still ? 0.82 : 0.8 + Math.sin(now * 3) * 0.08, shadow: false }); }
        }
      } });
      items.push({ y: 3900 + q.y, f: () => {
        if ((hover && o === 0) || v.hint === q.id) { c.save(); c.strokeStyle = '#2a1408'; c.lineWidth = 11; c.beginPath(); c.ellipse(x, q.y + 2, 58, 45, 0, 0, 7); c.stroke(); c.strokeStyle = v.hint === q.id ? '#ffd400' : '#fff'; c.lineWidth = 6; c.stroke(); c.restore(); }
      } });
      items.push({ y: 4000 + q.y, f: () => {
        if (!this.ended) { const br = needFan && breezy(l, q, judge), sm = needDry && smelly(l, q), soon = needFan && moving && !pv?.step && breezy(l, q, this.turn + 1); const two = (br || soon) && sm; if (br || soon) this.stamp('fan1', x - (two ? 23 : 0), q.y + 60, !br); if (sm) this.stamp('drain', x + (two ? 23 : 0), q.y + 60, false); }
      } });
      items.push({ y: 5000 + q.y, f: () => {
        if (this.group[q.id]) return;
        if (who && !q.robot && (isPacket(o) || (hover && o === 0))) this.face(who, x, q.y - 34, 24, !isPacket(o)); // a robot stool's packet is cleared away, so no face promises one of us sits there
        if (g && !(hover && o === 0)) label(`${g.n + 1} sits next`, x, q.y - 8, '#d21f1f');
        rest.slice(0, 2).forEach((a, k, A) => { const rb = o > 1 && isPacket(o), up = !!g || isStranger(o) || (hover && o === 0) || rb; /* clear of a robot packet's label */ this.tag(a.n + 1, up ? x + out * ((rb ? 84 : 52) + k * 36) : x + (k - (A.length - 1) / 2) * 38, up ? q.y - 30 : q.y - 2, 17, false); });
      } });
      if (q.id === l.treat) { items.push({ y: Math.max(q.y + 15, l.tables[q.table].y + 1), f: () => this.prop('kacang', x - out * 72, q.y + 16, 56, { sheet: 'food' }) }); labels.push(() => this.star(x - out * 72, q.y + 24)); }
      else if (isStranger(o) || this.group[q.id]) items.push({ y: Math.max(q.y + 15, l.tables[q.table].y + 1), f: () => this.prop(FOODS[(q.id * 5 + q.table) % 9], x - out * 72, q.y + 22, [64, 58, 64, 64, 64, 58, 66, 38, 32][(q.id * 5 + q.table) % 9], { sheet: 'food' }) });
    }
    if (fan) {
      const roll = moving ? Math.min(1, (now - this.rolled) / 0.5) : 1, p0 = roll < 1 ? l.fan[(this.turn + l.fan.length - 1) % l.fan.length] : fan, fx = p0[0] + (fan[0] - p0[0]) * roll, fy = p0[1] + (fan[1] - p0[1]) * roll;
      items.push({ y: fy + 60, f: () => this.prop(!still && Math.floor(now * 12) % 2 ? 'fan2' : 'fan1', fx, fy + 66, 78) });
      if (moving && !this.ended) {
        // the whole round: where it is, where it rolls next, and after that, joined by its track
        c.save(); c.strokeStyle = '#0f559a'; c.lineWidth = 5; c.setLineDash([4, 13]); c.lineCap = 'round'; c.beginPath(); l.fan.forEach((p, i) => (i ? c.lineTo(p[0], p[1] + 58) : c.moveTo(p[0], p[1] + 58))); c.closePath(); c.stroke(); c.restore();
        const names = l.fan.length === 2 ? ['fan now', 'fan next'] : ['fan now', 'fan next', 'then here']; names.forEach((w, i) => { const n = fanAt(l, this.turn + i)!; if (i) items.push({ y: n[1] + 50, f: () => this.prop('fan1', n[0], n[1] + 66, 70, { alpha: 0.42, shadow: false }) }); label(w, n[0], n[1] + 30, '#0f559a'); });
      }
    }
    const rt = l.tables.find((q) => q.robot); if (rt) items.push({ y: rt.y + (rt.n - 1) * 68 + 110, f: () => { const f = this.robot.clip === 'idle' ? (this.idle(now, 2) ? 'blink' : 'stand') : this.robot.clip; this.spr('robot', f, rt.x - 4, rt.y + (rt.n - 1) * 68 + 138, 0.46); } });
    // who is next, standing in the doorway, each with a number
    const nexts = this.ended ? [] : l.queue.slice(this.queueAt, this.queueAt + l.per);
    nexts.forEach((q, i) => { const [x, y] = this.spot(i), hf = now - this.huff < 0.5; items.push({ y: y + 12, f: () => { this.spr(q.k, hf ? 'huff' : this.idle(now, i) ? 'blink' : 'stand', x, y + 20, FIG, { flip: x > 640 }); } }); labels.push(() => this.tag(this.queueAt + i + 1, x + (x > 640 ? 34 : 38), y - 128, 22, true)); });
    this.walkers = this.walkers.filter((w) => !(w.then === 'gone' && now >= w.t1));
    for (const w of this.walkers) {
      const a = Math.max(0, Math.min(1, (now - w.t0) / Math.max(0.001, w.t1 - w.t0))); if (now < w.t0 && !w.pre) continue; if (w.then === 'gone' && a >= 1) continue;
      let len = 0; const ls = w.path.slice(1).map((p, i) => { const d = Math.hypot(p[0] - w.path[i][0], p[1] - w.path[i][1]); len += d; return d; }); let at = a * len, i = 0; while (i < ls.length - 1 && at > ls[i]) at -= ls[i++]; const u = ls[i] ? at / ls[i] : 0, p0 = w.path[i], p1 = w.path[i + 1] ?? p0, x = p0[0] + (p1[0] - p0[0]) * u, y = p0[1] + (p1[1] - p0[1]) * u;
      const dir = p1[0] - p0[0], flip = a >= 1 ? w.flipEnd : Math.abs(dir) > 2 ? dir < 0 : w.flipEnd, two = w.sheet === 'dora' || w.sheet === 'enzo', sitting = a >= 1 && w.sit, f = now < w.t0 ? 'leave' : sitting ? 'down' : ['walk1', 'walk2', 'walk3', 'walk2'][Math.floor(now * 13) % 4];
      const sh = sitting && two ? w.sheet + '2' : w.sheet, fr = sitting && w.sheet === 'enzo' ? 'set' : f;
      const perch = sitting && fr === 'down' && FLAT.has(sh); // a chinchilla dropping onto the stool: already at the seat's size and height
      items.push({ y: y + 4, f: () => this.spr(sitting && w.sheet === 'enzo' ? 'enzo' : sh, fr, x, perch ? y - 76 + SIT_Y : y, perch ? SIT_K : FIG, { flip }) });
    }
    const dw = this.walkers.some((w) => w.sheet === 'dora'), D = this.dora;
    if (D.clip !== 'gone' && !dw) items.push({ y: D.y, f: () => { const t = now - D.t, f = D.clip === 'idle' ? (v.hover !== null && t > 0.2 ? 'think' : this.idle(now, 0) ? 'blink' : 'stand') : D.clip === 'walk' ? 'walk1' : D.clip; this.spr(f.startsWith('sad') ? 'dora2' : 'dora', f, D.x, D.y, FIG, { flip: D.flip }); } });
    const E = this.enzo; if (!E.hide) items.push({ y: E.y, f: () => { const t = now - E.t, left = turnsOf(l) - this.turn, f = E.clip === 'take' && t < 0.7 ? 'take' : E.clip === 'point' ? (Math.floor(t * 3) % 2 ? 'nod' : 'point') : E.clip.startsWith('sad') ? E.clip : left <= 1 && !this.ended ? (Math.floor(now * 1.2) % 2 ? 'worry' : 'wave') : this.idle(now, 3) ? 'blink' : 'stand'; if (E.clip === 'take' && t >= 0.7) E.clip = 'idle'; this.spr(f.startsWith('sad') ? 'enzo2' : 'enzo', f, E.x, E.y, FIG, { flip: true }); } });
    if (this.ended === 'lost') l.group.filter((r) => r !== 'dora' && r !== 'enzo').forEach((r, i) => items.push({ y: E.y - 1 - i, f: () => { const t = now - this.late; this.spr(sheetOf(r), t < 0.45 ? 'stand' : t < 0.65 ? 'blink' : 'sad', E.x + 112 * (i + 1), E.y, FIG, { flip: true }); } }));
    items.sort((a, b) => a.y - b.y); for (const q of items) q.f();
    if (hoverBad(v, this.occ) && idle) { const q = seats[v.hover!]; c.save(); c.strokeStyle = '#d21f1f'; c.lineWidth = 6; c.beginPath(); c.ellipse(q.x, q.y + 2, 58, 45, 0, 0, 7); c.stroke(); c.restore(); }
    for (const f of labels) f();
    // how far is far: straight lines from the door (or the fan) to the stools being weighed, best one solid
    if (idle && v.measure !== null && v.measure !== undefined && l.queue[v.measure]) {
      const q = l.queue[v.measure], from = q.k === 'lizard' && jf ? fanAt(l, this.turn)! : this.door(q.d), opts = rank(l, this.occ, q, this.turn);
      [...opts].reverse().forEach((o, k, A) => { const z = seats[o.seat], best = k === A.length - 1; c.save(); c.lineCap = 'round'; if (!best) c.setLineDash([3, 14]); for (const [w, col] of [[11, '#2a1408'], [6, best ? '#ffd400' : '#fff']] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(from[0], from[1]); c.lineTo(z.x, z.y); c.stroke(); } c.restore(); });
      opts.forEach((o, k) => { const z = seats[o.seat]; this.badge(`${o.d} steps`, z.x, z.y - 4, k ? '#5b4b3c' : '#9a2c06'); });
    }
    if (v.teach && idle) { const g = v.preview?.later[0], z = g && seats[g.seat]; if (z) { const tx = Math.max(250, Math.min(960, z.x)), ty = z.y - 168; c.save(); c.strokeStyle = '#fff'; c.lineWidth = 6; c.setLineDash([3, 12]); c.lineCap = 'round'; c.beginPath(); c.moveTo(tx, ty + 10); c.lineTo(z.x, z.y - 70); c.stroke(); c.restore(); this.badge('Point at a stool to see where everyone goes', tx, ty, '#9a2c06'); } }
    if (this.endAt && this.ended === 'won' && l.id === 15) { const a = Math.min(1, (now - this.endAt) / 1.6), g = c.createRadialGradient(this.focus[0], this.focus[1], 220, this.focus[0], this.focus[1], 620); g.addColorStop(0, '#1a0c2000'); g.addColorStop(1, '#1a0c20cc'); c.globalAlpha = a; c.fillStyle = g; c.fillRect(-ox / s, -oy / s, VW, VH); c.globalAlpha = 1; }
  }
}
const hoverBad = (v: View, occ: number[]) => v.hover !== null && occ[v.hover] !== 0;
