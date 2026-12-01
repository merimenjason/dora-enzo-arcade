// Still Warm: the thermal camera. Everything (ground, heat field, sprites) is composed as temperature in one greyscale
// buffer, and one lookup turns temperature into false colour: in WebGL at full size, or in plain Canvas when WebGL is missing.
import { ART } from './still-warm-art';
import { CELL, COLS, FH, FW, H, RANGE, ROWS, TILE, TPS, W, type Animal, type Ev, type Print, type Spot, type StillWarmGame } from './still-warm-game';
/** sensor pixels per world unit */
const Q = 1.4, SW = W * Q, SH = H * Q, PX = 2, base = '/art/still-warm/';
type Stop = [number, [number, number, number]];
export const IRON: Stop[] = [[0, [3, 3, 12]], [0.08, [8, 10, 44]], [0.17, [18, 26, 98]], [0.27, [50, 40, 156]], [0.38, [104, 48, 176]], [0.5, [176, 44, 140]], [0.63, [232, 84, 50]], [0.74, [250, 142, 18]], [0.85, [255, 206, 60]], [0.94, [255, 246, 168]], [1, [255, 255, 250]]];
export function lut(): Uint8Array { const o = new Uint8Array(256 * 4), s = IRON; for (let i = 0; i < 256; i++) { const v = i / 255; let k = 0; while (k < s.length - 2 && v > s[k + 1][0]) k++; const f = Math.max(0, Math.min(1, (v - s[k][0]) / (s[k + 1][0] - s[k][0]))); for (let c = 0; c < 3; c++) o[i * 4 + c] = Math.round(s[k][1][c] + (s[k + 1][1][c] - s[k][1][c]) * f); o[i * 4 + 3] = 255; } return o; }
/** how far the warmed ground has pulled every reading up towards a print's at this point of the night */
export const lift = (dawn: number) => 0.74 * dawn ** 1.8;
const SIZE: Record<string, [string, number, number]> = { log: ['props3', 5, 60], bush: ['props3', 4, 58], drain: ['props3', 3, 58], crate: ['props3', 6, 54], burrow: ['props3', 7, 58], hut: ['props3', 8, 56], mound: ['props3', 7, 52], tree: ['props3', 9, 64], stone: ['props2', 6, 40], engine: ['props2', 2, 96], lamp: ['props2', 3, 17], compost: ['props2', 4, 46], generator: ['props2', 5, 40] };
/** which painted foot each animal leaves */
/** the size a print is drawn: so that toes and heel read and steps do not run together */
const BIG = (foot: number) => (foot === 3 ? 14 : foot === 4 ? 16.5 : 15.5);
/** which painted foot an animal's prints use: a porcupine's and an otter's read best with the round-toed pads */
const PAD: Record<number, number> = { 3: 9, 4: 1 };
const FEET = ['loris', 'civet', 'mousedeer', 'porcupine', 'otter', 'colugo', 'fishingcat', 'pangolin', 'binturong', 'cub'], SHADES = 24;
export const SHEETS = ['dora1', 'dora2', 'enzo', 'loris', 'civet', 'mousedeer', 'porcupine', 'otter', 'colugo', 'fishingcat', 'pangolin', 'binturong', 'cub', 'props1', 'props2', 'props3', 'paws', 'riders', 'fx'];
const PICS = ['title', 'win', 'win2', 'win3', 'lose', 'howto', 'tile-water', 'tile-boards', 'tile-hot', 'tile-road'];
/** every clip: sheet, frames, ticks per frame. No two states share a frame. */
export const CLIPS: Record<string, { s: string; f: number[]; d: number; hold?: boolean }> = {
  'dora-walk-down': { s: 'dora1', f: [0, 1, 2, 3, 4, 5], d: 6 }, 'dora-walk-side': { s: 'dora1', f: [6, 7, 8, 9, 10, 11], d: 6 }, 'dora-walk-up': { s: 'dora1', f: [12, 13, 14, 15, 16, 17], d: 6 },
  'dora-idle-down': { s: 'dora1', f: [18, 18, 18, 18, 18, 18, 18, 18, 18, 19], d: 13 }, 'dora-idle-side': { s: 'dora1', f: [20, 20, 20, 20, 20, 20, 20, 20, 20, 21], d: 13 }, 'dora-idle-up': { s: 'dora1', f: [22, 22, 22, 22, 22, 23], d: 18 },
  'dora-coax': { s: 'dora2', f: [0, 1, 2, 3, 4, 5], d: 8, hold: true }, 'dora-empty': { s: 'dora2', f: [6, 7, 8, 9, 10, 11], d: 8, hold: true }, 'dora-win': { s: 'dora2', f: [12, 13, 14, 15, 16, 17], d: 8 }, 'dora-lose': { s: 'dora2', f: [18, 19, 20, 21, 22, 23], d: 18, hold: true },
  'enzo-drive': { s: 'enzo', f: [0, 1, 2, 3], d: 6 }, 'enzo-idle': { s: 'enzo', f: [4, 4, 4, 4, 4, 4, 5, 4, 4, 4, 6, 6, 4, 4, 5, 4, 7, 7], d: 16 }, 'enzo-wave': { s: 'enzo', f: [8, 9], d: 14 }, 'enzo-welcome': { s: 'enzo', f: [12], d: 30, hold: true }, 'enzo-win': { s: 'enzo', f: [13, 14], d: 14 }, 'enzo-lose': { s: 'enzo', f: [15], d: 30, hold: true },
  'animal-walk': { s: '*', f: [0, 1, 2, 3], d: 9 }, 'animal-wait': { s: '*', f: [4, 4, 4, 4, 4, 4, 5], d: 14 }, 'animal-peek': { s: '*', f: [6], d: 30 }, 'animal-out': { s: '*', f: [7], d: 30 }, 'animal-bolt': { s: '*', f: [8, 9], d: 7 }, 'animal-home': { s: '*', f: [11, 11, 11, 10], d: 30, hold: true },
  'colugo-hop': { s: 'colugo', f: [0, 1], d: 9 }, 'colugo-glide': { s: 'colugo', f: [2, 3], d: 20 }, 'pangolin-curl': { s: 'pangolin', f: [8, 9, 10], d: 14, hold: true }, 'pangolin-home': { s: 'pangolin', f: [11], d: 30 },
};
const FX = { puff: [0, 1, 2, 3], breath: [4, 5, 6, 7], splash: [8], heart: [9], rain: [10], star: [11] };
interface Fx { k: keyof typeof FX; x: number; y: number; t: number; life: number; w: number; rise: number }
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export class ThermalScene {
  private buf: HTMLCanvasElement; private c: CanvasRenderingContext2D; private field: HTMLCanvasElement; private fc: CanvasRenderingContext2D; private neg: HTMLCanvasElement; private nc: CanvasRenderingContext2D; private mask: HTMLCanvasElement; private mc: CanvasRenderingContext2D; private ground: HTMLCanvasElement; private groundOf = -1; private img: Record<string, HTMLImageElement> = {};
  private hot: Record<string, HTMLCanvasElement> = {}; private gl: WebGL2RenderingContext | null = null; private c2: CanvasRenderingContext2D | null = null; private out: ImageData | null = null; private u: Record<string, WebGLUniformLocation | null> = {}; private table: Uint8Array; private frame = 0; private fx: Fx[] = []; private helloT = -1; private heatAt = -1; private heatOf: StillWarmGame | null = null;
  private welcomeT = -1e9; still = false; playing = { dora: '', enzo: '', animals: [] as string[] }; backend = 'webgl'; drawn = 0;
  static async create(cv: HTMLCanvasElement, flat = false) { const s = new ThermalScene(cv, flat); await s.load([...SHEETS, ...PICS, 'ground1']); void s.load(Array.from({ length: 9 }, (_, i) => `ground${i + 2}`)).catch((e) => console.warn(e)); return s; }
  constructor(private cv: HTMLCanvasElement, flat: boolean) {
    const mk = (w: number, h: number) => { const q = document.createElement('canvas'); q.width = w; q.height = h; return q; };
    this.buf = mk(SW, SH); this.c = this.buf.getContext('2d', { willReadFrequently: flat })!; this.field = mk(FW, FH); this.fc = this.field.getContext('2d')!; this.neg = mk(FW, FH); this.nc = this.neg.getContext('2d')!; this.mask = mk(FW, FH); this.mc = this.mask.getContext('2d')!; this.ground = mk(SW, SH); this.table = lut();
    cv.width = W * 2; cv.height = H * 2; const gl = flat ? null : cv.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: true });
    if (gl) this.initGl(gl); if (!this.gl) { this.backend = 'canvas'; cv.width = SW; cv.height = SH; this.c2 = cv.getContext('2d'); this.out = new ImageData(SW, SH); }
  }
  private async load(names: string[]) { await Promise.all(names.map((n) => new Promise<void>((ok, no) => { const i = new Image(); i.onload = () => { this.img[n] = i; ok(); }; i.onerror = () => no(new Error(`missing picture ${n}`)); i.src = `${base}${n}.webp`; }))); }
  private initGl(gl: WebGL2RenderingContext) {
    const sh = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 a; out vec2 v; void main(){ v = a*.5+.5; v.y = 1.-v.y; gl_Position = vec4(a,0.,1.); }'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D tx, lut; uniform vec2 px; uniform float seed, lift, grain;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
  float t = texture(tx, v).r;
  // the lens bleeds a little heat into what is next to it
  float b = 0.; for(int i=0;i<8;i++){ float a = float(i)*.7854; b += texture(tx, v + vec2(cos(a),sin(a))*px*3.2).r; } b /= 8.; t = mix(t, b, .16) + max(0., b-.62)*.16;
  t += (max(t,.96)-t)*lift*(1.-smoothstep(.86,.97,t));
  vec2 s = floor(v/px); t += (h(s+seed)-.5)*.026*grain + (h(vec2(s.x,7.))-.5)*.010*grain;
  vec2 d = v-.5; t -= dot(d,d)*.05;
  o = vec4(texture(lut, vec2(clamp(t,.002,.998),.5)).rgb, 1.);
}`)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return; gl.useProgram(p);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    for (const n of ['tx', 'lut', 'px', 'seed', 'lift', 'grain']) this.u[n] = gl.getUniformLocation(p, n);
    for (const unit of [0, 1]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
    gl.uniform1i(this.u.tx, 0); gl.uniform1i(this.u.lut, 1); gl.uniform2f(this.u.px, 1 / SW, 1 / SH); this.gl = gl; this.uploadLut();
  }
  private uploadLut() { const gl = this.gl; if (!gl) return; gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.table); }
  newNight() { this.near = {}; this.fx = []; this.lead = { p: [], until: 0 }; this.groundOf = -1; this.heatAt = -1; this.welcomeT = -1e9; this.playing.animals = []; }
  dispose() { this.img = {}; }
  // ---- the look-up: temperature to colour ----
  private show(up: number) {
    this.frame++; const gl = this.gl, seed = this.still ? 1 : this.frame % 97;
    if (gl) { gl.viewport(0, 0, this.cv.width, this.cv.height); gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.buf); gl.uniform1f(this.u.seed, seed); gl.uniform1f(this.u.lift, up); gl.uniform1f(this.u.grain, 1); gl.drawArrays(gl.TRIANGLES, 0, 3); return; }
    const src = this.c.getImageData(0, 0, SW, SH).data, o = this.out!.data, T = this.table; for (let i = 0; i < src.length; i += 4) { let t = src[i] / 255; if (t < 0.96) t += (0.96 - t) * up * (t > 0.86 ? Math.max(0, 1 - (t - 0.86) * 9) : 1); t += (((i * 16807 + seed * 7919) % 1021) / 1021 - 0.5) * 0.026; const k = (t < 0 ? 0 : t > 1 ? 255 : (t * 255) | 0) * 4; o[i] = T[k]; o[i + 1] = T[k + 1]; o[i + 2] = T[k + 2]; o[i + 3] = 255; } this.c2!.putImageData(this.out!, 0, 0);
  }
  // ---- drawing temperature ----
  private spr(s: string, f: number, x: number, y: number, o: { flip?: boolean; w?: number; alpha?: number; k?: number } = {}) {
    const im = this.img[s], q = ART[s]?.[f]; if (!im || !q) return; const c = this.c, k = (o.w ? o.w / q[2] : (o.k ?? 1) / PX); c.globalAlpha = o.alpha ?? 1; c.save(); c.translate(x, y); if (o.flip) c.scale(-1, 1); c.drawImage(im, q[0], q[1], q[2], q[3], -q[4] * k, -q[5] * k, q[2] * k, q[3] * k); c.restore(); c.globalAlpha = 1;
  }
  /** the same shape filled with flat heat, to add a warm or cold cast to a prop */
  private cast(s: string, f: number, x: number, y: number, w: number, v: number, alpha: number) {
    const key = `${s}${f}`, q = ART[s][f]; let h = this.hot[key]; if (!h) { h = this.hot[key] = document.createElement('canvas'); h.width = q[2]; h.height = q[3]; const g = h.getContext('2d')!; g.drawImage(this.img[s], q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, q[2], q[3]); }
    const c = this.c, k = w / q[2]; c.globalAlpha = alpha; c.globalCompositeOperation = v > 0 ? 'lighter' : 'multiply'; if (v > 0) c.drawImage(h, x - q[4] * k, y - q[5] * k, w, q[3] * k); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1;
  }
  private clip(name: string, t: number, sheet = '') { const k = CLIPS[name], n = Math.floor(t / k.d), f = k.f[k.hold ? Math.min(n, k.f.length - 1) : n % k.f.length]; return [k.s === '*' ? sheet : k.s, f] as const; }
  private paintGround(g: StillWarmGame) {
    const im = this.img[`ground${g.stage.id + 1}`]; if (!im || this.groundOf === g.stage.id) return; this.groundOf = g.stage.id; const c = this.ground.getContext('2d')!; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, SW, SH); c.drawImage(im, 0, 0, SW, SH); c.scale(Q, Q);
    const patch = (chars: string, tile: string, soft: number, grow: number) => {
      const m = document.createElement('canvas'); m.width = SW; m.height = SH; const k = m.getContext('2d')!; k.scale(Q, Q); k.filter = soft ? `blur(${soft}px)` : 'none'; k.fillStyle = '#fff'; let any = false; const round = chars !== 's' && chars !== '=_';
      for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) if (chars.includes(g.map[r][q])) { any = true; if (round) { k.beginPath(); k.arc(q * TILE + 15 + (hash(q, r) - 0.5) * 7, r * TILE + 15 + (hash(r, q) - 0.5) * 7, 23 + grow, 0, 7); k.fill(); } else k.fillRect(q * TILE - grow, r * TILE - grow, TILE + grow * 2, TILE + grow * 2); } if (!any) return;
      k.filter = 'none'; k.globalCompositeOperation = 'source-in'; const t = this.img[tile], full = document.createElement('canvas'); full.width = SW; full.height = SH; const z = full.getContext('2d')!; z.scale(Q, Q); for (let y = 0; y < H; y += 200) for (let x = 0; x < W; x += 300) { z.save(); z.translate(x, y); if (x % 600) { z.translate(300, 0); z.scale(-1, 1); } if (y % 400) { z.translate(0, 200); z.scale(1, -1); } z.drawImage(t, -0.5, -0.5, 301, 201); z.restore(); } k.drawImage(full, 0, 0, W, H); c.drawImage(m, 0, 0, W, H);
    };
    patch('~', 'tile-water', 3, 1); patch('wSZ', 'tile-hot', 4, 2); patch('s', 'tile-boards', 0, 0); patch('=_', 'tile-road', 0, 1);
    if (g.stage.rain) { c.globalAlpha = 0.28; c.fillStyle = '#000'; for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) if (g.map[r][q] !== 's') c.fillRect(q * TILE, r * TILE, TILE, TILE); c.globalAlpha = 1; }
    for (const p of g.gates) { const down = g.roadY > H / 2, y = down ? p.y - 15 : p.y + 15, gr = c.createRadialGradient(p.x, y, 2, p.x, y, 34); gr.addColorStop(0, '#3c3c3c'); gr.addColorStop(1, '#3c3c3c00'); c.globalCompositeOperation = 'lighter'; c.fillStyle = gr; c.fillRect(p.x - 40, y - 40, 80, 80); c.globalCompositeOperation = 'source-over'; }
  }
  private heatMap(g: StillWarmGame) {
    const step = Math.floor(g.t / 8); if (step === this.heatAt && this.heatOf === g) return; this.heatAt = step; this.heatOf = g; const d = this.fc.createImageData(FW, FH), n = this.nc.createImageData(FW, FH), p = d.data, m = n.data, h = g.heat, hotG = new Uint8Array(COLS * ROWS); for (let i = 0; i < hotG.length; i++) hotG[i] = 'wSZ'.includes(g.map[(i / COLS) | 0][i % COLS]) ? 1 : 0;
    for (let i = 0; i < h.length; i++) { const v = h[i]; if (v > 0) { const warm = hotG[(((i / FW) | 0) / 15 | 0) * COLS + ((i % FW) / 15 | 0)]; const q = v ** 0.8 * (warm ? 26 : 62); p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = q; p[i * 4 + 3] = 255; } else if (v < 0) m[i * 4 + 3] = Math.min(235, -v * 400); }
    this.fc.putImageData(d, 0, 0); this.nc.putImageData(n, 0, 0);
  }
  /** the hand-held camera only resolves ground heat near Dora: all of it inside the circle, none outside. Colour never depends on distance. */
  private inRange(g: StillWarmGame) { const c = this.mc; c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, FW, FH); c.drawImage(this.field, 0, 0); c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#fff'; c.beginPath(); c.arc(g.x / CELL, g.y / CELL, (g.over ? 9 : 1) * RANGE / CELL, 0, 7); c.fill(); return this.mask; }
  /** 0 to 1: how well the camera reads something this far from Dora */
  private clear(g: StillWarmGame, x: number, y: number) { const d = Math.hypot(x - g.x, y - g.y); return g.over ? 1 : Math.max(0, Math.min(1, (RANGE + 4 - d) / 12)); }
  /** a paw print's painted shape, filled flat with one of a few temperatures */
  private foot(f: number, shade: number) { f = PAD[f] ?? f; const key = `paw${f}-${shade}`; let h = this.hot[key]; if (h) return h; const q = ART.paws[f]; h = this.hot[key] = document.createElement('canvas'); h.width = q[2]; h.height = q[3]; const g = h.getContext('2d')!, v = Math.round(255 * (0.34 + 0.64 * (shade / SHADES))); g.drawImage(this.img.paws, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); g.globalCompositeOperation = 'source-in'; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, q[2], q[3]); return h; }
  private print(f: number, x: number, y: number, a: number, size: number, v: number) { const h = this.foot(f, Math.max(0, Math.min(SHADES, Math.round(v ** 0.85 * SHADES)))), c = this.c, k = size / Math.max(h.width, h.height); c.save(); c.translate(x, y); c.rotate(a); c.drawImage(h, -h.width * k / 2, -h.height * k / 2, h.width * k, h.height * k); c.restore(); }
  private prints(g: StillWarmGame) {
    const c = this.c, foot = FEET.indexOf(g.stage.animal), r2 = RANGE * RANGE; c.globalCompositeOperation = 'lighten';
    for (const p of g.prints) { const d = (p.x - g.x) ** 2 + (p.y - g.y) ** 2; if (d > r2 && !g.over) continue; c.globalAlpha = Math.min(1, p.v * 9); this.print(p.k === 'drip' ? 10 : foot, p.x, p.y, p.a, p.k === 'drip' ? 9 : BIG(foot) * p.s, p.v); if (p.k === 'drip') { this.print(10, p.x - Math.sin(p.a) * 8, p.y + Math.cos(p.a) * 8, 0, 6, p.v); this.print(10, p.x - Math.sin(p.a) * 13.5, p.y + Math.cos(p.a) * 13.5, 0, 3.8, p.v); } if (foot === 2 && p.k === 'paw') for (const e of [-1, 1]) this.print(10, p.x + e * 3.2 * Math.cos(p.a) - Math.sin(p.a) * 9.5, p.y + e * 3.2 * Math.sin(p.a) + Math.cos(p.a) * 9.5, 0, 4.6, p.v); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  /** nothing that stands up hides a print: those behind it are drawn again over it, in their own colour */
  private onTop(g: StillWarmGame, x0: number, y0: number, x1: number, y1: number) {
    const foot = FEET.indexOf(g.stage.animal), c = this.c; for (const p of g.prints) { if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1 || (!g.over && Math.hypot(p.x - g.x, p.y - g.y) > RANGE)) continue; c.globalAlpha = Math.min(0.9, p.v * 9); this.print(p.k === 'drip' ? 10 : foot, p.x, p.y, p.a, p.k === 'drip' ? 9 : BIG(foot) * p.s, p.v); } c.globalAlpha = 1;
  }
  private lead: { p: Print[]; until: number } = { p: [], until: 0 };
  /** after a wrong knock the prints that lead away from that place flash, for as far as the circle shows them */
  private leading(g: StillWarmGame, x: number, y: number) {
    const near = g.stage.glide ? 85 : 58, ok = g.prints.filter((p) => Math.hypot(p.x - g.x, p.y - g.y) < RANGE), out = new Set(ok.filter((p) => { const d = Math.hypot(p.x - x, p.y - y - 12) || 1; return d < near && ((p.x - x) * Math.sin(p.a) - (p.y - y - 12) * Math.cos(p.a)) / d > 0.35; }));
    for (const p of out) for (const q of ok) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d > 1 && d < 34 && q.v > p.v - 0.01 && ((q.x - p.x) * Math.sin(p.a) - (q.y - p.y) * Math.cos(p.a)) / d > 0.3) out.add(q); } return [...out];
  }
  private flash(g: StillWarmGame) { if (g.t > this.lead.until || (!this.still && g.t % 24 > 13)) return; const foot = FEET.indexOf(g.stage.animal); for (const p of this.lead.p) this.print(p.k === 'drip' ? 10 : foot, p.x, p.y, p.a, (p.k === 'drip' ? 12 : BIG(foot) + 4) * p.s, 1); }
  render(g: StillWarmGame, dt: number) {
    const c = this.c, t = g.t + g.overT; this.paintGround(g); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(this.ground, 0, 0); c.setTransform(Q, 0, 0, Q, 0, 0);
    this.heatMap(g); c.imageSmoothingEnabled = true; c.globalCompositeOperation = 'lighter'; c.drawImage(this.inRange(g), 0, 0, W, H); c.globalCompositeOperation = 'source-over'; if (g.stage.cold) { c.save(); c.beginPath(); c.arc(g.x, g.y, 96, 0, 7); c.clip(); c.drawImage(this.neg, 0, 0, W, H); c.restore(); }
    if (!g.over) { const gr = c.createRadialGradient(g.x, g.y, RANGE, g.x, g.y, RANGE + 16); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.38)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }
    if (!g.over) { c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgb(15,15,15)'; c.beginPath(); c.arc(g.x, g.y, RANGE, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over'; }
    this.prints(g);
    // everything that stands up, back to front
    const list: { y: number; f: () => void }[] = [], behind = (x: number, y: number, w: number, h: number) => Math.abs(g.x - x) < w / 2 + 16 && g.y + 6 < y - 4 && g.y > y - h;
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      const ch = g.map[r][q], x = q * TILE + 15, y = r * TILE + 30, k = hash(q + g.stage.id * 31, r);
      if (ch === '#') { const open = r + 1 < ROWS && g.map[r + 1][q] !== '#', f = k < 0.4 ? 0 : k < 0.72 ? 1 : 2; list.push({ y: y - 2, f: () => this.spr('props1', f, x + (hash(r, q) - 0.5) * 5, y + (open ? 2 : 3), { w: 44 + k * 8, flip: hash(q, r + 9) > 0.5, alpha: r && r < ROWS - 1 && q && q < COLS - 1 && behind(x, y, 34, 44) ? 0.6 : 1 }) }); }
      else if (ch === 'o') list.push({ y: y - 1, f: () => this.spr('props1', 3, x, y + 1, { w: 41, flip: k > 0.5 }) });
      else if (ch === 'r') list.push({ y: y - 1, f: () => this.spr('props3', 10, x, y, { w: 36, alpha: behind(x, y, 36, 40) ? 0.6 : 1 }) });
      else if (ch === 'T') list.push({ y: y - 4, f: () => this.spr('props1', 11, x, y, { w: 54, alpha: behind(x, y, 46, 74) ? 0.45 : 1 }) });
      else if (ch === '=') { const down = g.roadY > H / 2; list.push({ y: y - 60, f: () => this.spr('props2', 0, x, down ? y - 22 : y + 2, { w: 32 }) }); }
      else if (ch === '_') { const down = g.roadY > H / 2; list.push({ y: y - 59, f: () => this.spr('props3', 2, x, down ? y - 16 : y + 9, { w: 56 }) }); }
      else if (ch === 's') { const row = (d: number) => g.map[r][q + d] === 's', col = (d: number) => g.map[r + d]?.[q] === 's'; if (row(1) || row(-1)) { let n = 0; while (g.map[r][q - n - 1] === 's') n++; if (n % 2 === 0) list.push({ y: y - 30, f: () => this.spr('props3', 0, x + (row(1) ? 15 : 0), y - 22, { w: row(1) ? 62 : 34, alpha: g.over ? 1 : 1 - 0.78 * this.clear(g, x, y - 20) }) }); } else if (col(1) || col(-1)) { if (r % 2 === 0) list.push({ y: y - 6, f: () => this.spr('props3', 1, x, y - 2, { w: 46, alpha: 0.6 - 0.4 * this.clear(g, x, y - 10) }) }); } }
    }
    for (const s of g.spots) list.push({ y: s.y + 10, f: () => { this.spot(g, s, t, behind(s.x, s.y + 14, SIZE[s.kind][2], s.kind === 'tree' ? 78 : 40)); if (s.kind !== 'stone') this.onTop(g, s.x - SIZE[s.kind][2] / 2 - 4, s.y - (s.kind === 'tree' ? 46 : 34), s.x + SIZE[s.kind][2] / 2 + 4, s.y + 16); } });
    this.playing.animals = []; for (const a of g.animals) { const o = this.animal(g, a, t); if (o) list.push(o); }
    const [ds, df, flip] = this.dora(g, t); const thin = g.spots.some((q) => !q.spent && Math.abs(q.x - g.x) < 22 && g.y > q.y - 4 && g.y < q.y + 52 && g.close(q)) && !g.over && !g.pose ? 0.75 : 1;
    list.push({ y: Math.abs(g.x - g.buggy.x) < 60 && g.y > H - 80 ? H : g.y + 6, f: () => { if (!g.stage.cold) { const gr = c.createRadialGradient(g.x, g.y - 12, 14, g.x, g.y - 12, 44), k = (0.42 + 0.5 * g.dawn) * (thin < 1 ? 0.25 : 1); gr.addColorStop(0, `rgba(0,0,0,${k})`); gr.addColorStop(0.5, `rgba(0,0,0,${k * 0.7})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(g.x - 46, g.y - 58, 92, 92); } c.save(); c.beginPath(); c.arc(g.x, g.y - 12, 44, 0, 7); c.clip(); this.prints(g); c.restore(); this.spr(ds, df, g.x, g.y + 7, { flip, alpha: thin }); } });
    list.push({ y: g.roadY - 15, f: () => { this.enzo(g, t); if (!g.over) this.onTop(g, g.box.x0 - 4, g.box.y0, g.box.x1 + 4, g.roadY - 8); } }); list.sort((a, b) => a.y - b.y); for (const o of list) o.f(); this.drawn = list.length;
    this.flash(g); this.effects(g, dt, t); this.show(lift(g.dawn));
  }
  private spot(g: StillWarmGame, s: Spot, t: number, faded: boolean) {
    const [sh, f0, w] = SIZE[s.kind], f = s.kind === 'stone' && hash(s.x, s.y) > 0.5 ? 7 : f0, y = s.y + 15, alpha = faded ? (s.kind === 'tree' ? 0.45 : 0.5) : 1; const near = this.ease(g, s); if (s.kind === 'stone') { const v = 0.85 + (s.heat - 0.85) * (s.heat < 0.6 ? near : 1); this.spr(sh, f, s.x, y, { w, alpha }); const c = this.c, q = ART[sh][f], k = w / q[2]; if (v < 0.95) { this.dark(sh, f, s.x, y, w, Math.min(0.85, (1 - v) * 0.85)); } void c; void k; return; }
    const who = s.who, v = s.decoy || this.quiet(g, s) ? s.heat : s.base + (s.heat - s.base) * near, seen = who || s.nap ? near : 0, shake = who?.scared ? Math.sin(t * 1.9) * 1.8 : 0; this.spr(sh, f, s.x + shake, y, { w, alpha });
    if (s.spent) { this.dark(sh, f, s.x + shake, y, w, 0.5 * alpha); return; }
    if (!s.decoy && v > 0.02) this.cast(sh, f, s.x + shake, y, w, 1, Math.min(0.62, v * 0.62) * alpha * (s.kind === 'tree' && !this.quiet(g, s) ? 0.8 : 1));
    // a climbed tree has its animal's prints going up the bark
    if (this.quiet(g, s) && seen > 0) { const foot = FEET.indexOf(g.stage.animal), c = this.c; c.globalAlpha = seen; for (const [dx, dy] of [[-6, 2], [5, -7], [-6, -16], [5, -25]]) this.print(foot, s.x + dx, s.y + dy, 0, 13, 0.95); c.globalAlpha = 1; }
    if (who && !g.stage.id && seen > 0.5) { const p = t % 200; if (p > 120 && p < 190) this.eyes(g, s, p); if (p === 60) this.puff('breath', s.x + 4, s.y - 8, 26, 60, 16); }
  }
  /** the glow comes up over a few frames once Space can reach the place, and goes as softly */
  private ease(g: StillWarmGame, s: Spot) { const k = `${g.stage.id}${s.id}`, to = g.over ? 1 : g.close(s), v = this.near[k] ?? 0; return (this.near[k] = v + Math.max(-0.12, Math.min(0.12, to - v))); }
  private near: Record<string, number> = {};
  private quiet(g: StillWarmGame, s: Spot) { return s.kind === 'tree' && !!g.stage.warmTrees; }
  /** the animal peeks out of its hiding place: low in the opening, cut off at the ground */
  private eyes(g: StillWarmGame, s: Spot, p: number) { const c = this.c, k = Math.min(1, (p - 120) / 8, (190 - p) / 8); c.save(); c.beginPath(); c.rect(s.x - 22, s.y - 20, 44, 35); c.clip(); this.spr(g.stage.animal, 6, s.x + (s.kind === 'log' ? -12 : 0), s.y + 18 + (1 - k) * 10, { alpha: 0.55 * k, k: 0.8 }); c.restore(); }
  private dark(sh: string, f: number, x: number, y: number, w: number, a: number) { const q = ART[sh][f], k = w / q[2], key = `${sh}${f}`; if (!this.hot[key]) this.cast(sh, f, -999, -999, w, 1, 0); const key2 = `${key}d`; let h = this.hot[key2]; if (!h) { h = this.hot[key2] = document.createElement('canvas'); h.width = q[2]; h.height = q[3]; const d = h.getContext('2d')!; d.drawImage(this.hot[key], 0, 0); d.globalCompositeOperation = 'source-in'; d.fillStyle = '#000'; d.fillRect(0, 0, q[2], q[3]); } this.c.globalAlpha = a; this.c.drawImage(h, x - q[4] * k, y - q[5] * k, w, q[3] * k); this.c.globalAlpha = 1; }
  private dora(g: StillWarmGame, t: number): [string, number, boolean] {
    const side = g.dir === 'left' || g.dir === 'right', d = side ? 'side' : g.dir; const n = g.over === 'win' ? 'dora-win' : g.over === 'dawn' ? 'dora-lose' : g.pose === 'coax' ? 'dora-coax' : g.pose === 'empty' ? 'dora-empty' : g.moving ? `dora-walk-${d}` : `dora-idle-${d}`;
    this.playing.dora = n; const time = g.over ? g.overT : g.pose ? g.poseT : t, [s, f] = this.clip(n, time); return [s, f, (n.includes('side') || n === 'dora-coax') && g.dir === 'left'];
  }
  private enzo(g: StillWarmGame, t: number) {
    const b = g.buggy, n = g.over === 'win' ? 'enzo-win' : g.over === 'dawn' ? 'enzo-lose' : b.moving ? 'enzo-drive' : t - this.welcomeT < 60 ? 'enzo-welcome' : g.following.length && Math.hypot(g.x - b.x, g.y - g.gateY) < 150 ? 'enzo-wave' : 'enzo-idle'; this.playing.enzo = n; if (b.moving && !this.still && g.t % 6 === 0 && this.dust !== g.t) { this.dust = g.t; this.puff('puff', b.x - b.face * 44, g.roadY + 12, 22, 26, 6); }
    const aboard = g.animals.filter((a) => a.state === 'home'), sit = (a: Animal, i: number) => { const p = g.stage.animal, n2 = p === 'pangolin' ? 'pangolin-home' : 'animal-home', [s2, f2] = this.clip(n2, a.t, p), k = Math.min(1, a.t / 24), x = b.x + b.face * (-30 + i * 13), y = g.roadY - 6; this.spr(s2, f2, a.x + (x - a.x) * k, a.y + (y - a.y) * k - Math.sin(k * Math.PI) * 26, { k: 0.62, flip: b.face < 0 }); this.playing.animals[a.id] = n2; };
    aboard.forEach((a, i) => { if (a.t >= 24) sit(a, i); }); const [s, f] = this.clip(n, g.over ? g.overT : t); this.spr(s, f, b.x, g.roadY + 12, { flip: b.face < 0 });
    // one that is climbing in is in front; once aboard it sits in the bed, behind the side of it
    aboard.forEach((a, i) => { if (a.t < 24) sit(a, i); });
  }
  private animal(g: StillWarmGame, a: Animal, t: number) {
    const p = g.stage.animal, st = a.state; if (st === 'hide') { this.playing.animals[a.id] = 'animal-peek'; return null; } if (st === 'home') return null;
    const n = st === 'glide' ? 'colugo-glide' : st === 'out' ? (p === 'pangolin' && a.t < 34 ? 'pangolin-curl' : 'animal-out') : st === 'bolt' ? (p === 'pangolin' ? 'animal-walk' : 'animal-bolt') : st === 'follow' && !a.moving ? (p === 'pangolin' ? 'animal-wait' : 'animal-wait') : p === 'colugo' ? 'colugo-hop' : 'animal-walk'; this.playing.animals[a.id] = n;
    const time = st === 'out' ? a.t : t, [s, f] = this.clip(n, time + a.id * 5, p), lift0 = st === 'glide' ? 26 : st === 'out' ? Math.abs(Math.sin(a.t / 12 * Math.PI)) * 4 * (a.t < 36 ? 1 : a.slips && a.t < 100 ? 2.4 : 0) : 0; return { y: a.y + 4 + (st === 'glide' ? 60 : st === 'out' ? 14 : 0), f: () => this.spr(s, f, a.x, a.y + 7 - lift0, { flip: a.face < 0, alpha: st === 'follow' || st === 'out' || st === 'bolt' ? 1 : this.clear(g, a.x, a.y) }) };
  }
  private dust = -1;
  private puff(k: Fx['k'], x: number, y: number, w: number, life: number, rise = 10) { this.fx.push({ k, x, y, t: 0, life, w, rise }); if (this.fx.length > 60) this.fx.shift(); }
  event(e: Ev, g: StillWarmGame) {
    if (e.k === 'empty' && (e.cost || e.kind === 'stone')) this.lead = { p: this.leading(g, e.x, e.y), until: g.t + 150 }; if (e.k === 'empty') this.puff('puff', e.x, e.y - 2, 46, 44, 16); else if (e.k === 'follow') { const a = g.animals[e.a]; this.puff('heart', a.x, a.y - 22, 18, 50, 18); } else if (e.k === 'scare') this.puff('puff', e.x, e.y - 12, 30, 40, 20); else if (e.k === 'found') this.puff('breath', e.x, e.y - 8, 34, 40, 16); else if (e.k === 'home') { this.welcomeT = g.t; this.puff('heart', g.buggy.x, g.roadY - 34, 20, 60, 20); }
    else if (e.k === 'win') for (let i = 0; i < 5; i++) this.puff('star', g.x + (i - 2) * 22, g.y - 34 - Math.abs(i - 2) * -6, 14, 110, 22);
  }
  private effects(g: StillWarmGame, dt: number, t: number) {
    const c = this.c; for (const f of this.fx) { f.t += dt * TPS; const k = Math.min(1, f.t / f.life), fr = FX[f.k], i = fr[Math.min(fr.length - 1, Math.floor(k * fr.length))], q = ART.fx?.[i]; if (!q) continue; const w = f.w * (fr.length > 1 ? 0.45 + 0.55 * k : 1); this.spr('fx', i, f.x, f.y - f.rise * k + (q[3] * w / q[2]) * 0.4, { w, alpha: (f.k === 'puff' ? 0.95 : f.k === 'breath' ? 0.5 : 0.8) * (1 - k ** 3) }); } this.fx = this.fx.filter((f) => f.t < f.life);
    if (g.stage.rain && this.img.fx) { const q = ART.fx[FX.rain[0]], s = ART.fx[FX.splash[0]]; for (let i = 0; i < 70; i++) { const cyc = 34 + (i % 11), n = Math.floor((t + i * 7) / cyc), p = ((t + i * 7) % cyc) / cyc, x = hash(i, n) * W, y = hash(n, i + 3) * H; if (g.tileAt(x, y) === 's') continue; if (p < 0.6) this.spr('fx', FX.rain[0], x + (0.6 - p) * 16, y - (0.6 - p) * 120, { w: Math.max(3, q[2] * 8 / q[3] * 2.2), alpha: 0.4 }); else this.spr('fx', FX.splash[0], x, y, { w: 6 + p * 5, alpha: 0.5 * (1 - p) * 2 }); void s; } }
    void c;
  }
  /** a menu picture through the same camera; `title` also writes the name in heat that is still cooling */
  picture(n: 'title' | 'win' | 'lose' | 'howto', t: number, riders?: { who: number; n: number }) {
    const c = this.c, im = this.img[n === 'win' ? ['win', 'win2', 'win3'][(riders?.who ?? 0) % 3] : n]; if (!im) return; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; const z = (n === 'title' ? 1.06 : 1.02) + (this.still ? 0 : 0.008 * Math.sin(t * 0.2)); if (n !== 'win') c.drawImage(im, (SW - SW * z) / 2, n === 'title' ? -SH * 0.045 : (SH - SH * z) / 2, SW * z, SH * z); if (n === 'title') { c.fillStyle = '#040404'; c.fillRect(0, SH * 0.96, SW, SH * 0.05); }
    if (n === 'win') { // the buggy a little smaller, at the right; whoever came home sits in its bed, behind the rail it was painted with
      const k = 0.94 * SW / im.width, at = (x: number, y: number): [number, number] => [SW - (im.width - x) * k, SH - (im.height - y) * k], px = (x: number) => x * 0.859, py = (y: number) => y * 0.859 - 77; c.drawImage(im, 0, 0, im.width, 120, 0, 0, SW, SH * 0.2); c.drawImage(im, 0, 0, 80, im.height, 0, 0, SW * 0.1, SH); c.drawImage(im, ...at(0, 0), im.width * k, im.height * k);
      const r = riders ?? { who: 0, n: 1 }, q = ART.riders[r.who], size = r.n > 1 ? 150 : 215, j = size / Math.max(q[2], q[3] * 0.9) * k;
      // they are cut off at the cart's own edges: above the front rail inside its ends, and below it only between them
      c.save(); c.beginPath(); { const [x0, y0] = at(px(446), py(596)), [x1, y1] = at(px(742), py(700)); c.rect(x0 - 12 * k, 0, x1 - x0 + 16 * k, y0); c.rect(x0, y0 - 1, x1 - x0, y1 - y0); } c.clip();
      for (let i = r.n - 1; i >= 0; i--) { const w = q[2] * j / k, lo = px(452) + w / 2, hi = px(752) - w / 2, [x, y] = at(r.n > 1 ? lo + (hi - lo) * i / (r.n - 1) : (lo + hi) / 2, py(700) - i * 2), hop = this.still ? 0 : Math.abs(Math.sin(t * 2.2 + i)) * 3; c.drawImage(this.img.riders, q[0], q[1], q[2], q[3], x - q[2] * j / 2, y - q[3] * j - hop, q[2] * j, q[3] * j); } c.restore();
      for (const [x0, y0, x1, y1] of [[441, 596, 746, 622], [441, 618, 468, 662], [532, 618, 558, 662], [638, 618, 664, 662], [720, 618, 746, 662], [441, 660, 746, 726]]) { const sx = px(x0), sy = py(y0), sw = px(x1) - sx, sh = py(y1) - sy; c.drawImage(im, sx, sy, sw, sh, ...at(sx, sy), sw * k, sh * k); }
    }
    if (n === 'title') { // each letter was drawn on the cold dark by a warm finger, left to right, and cools in turn
      const s = 'STILL WARM', cyc = 9, p = this.still ? 4 : t % cyc; c.setTransform(Q, 0, 0, Q, 0, 0); c.globalCompositeOperation = 'lighter'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = '900 64px "Trebuchet MS", "Arial Rounded MT Bold", Arial, sans-serif'; let x = (W - c.measureText(s).width) / 2; const y = 66;
      for (let i = 0; i < s.length; i++) { const at = i * 0.22, age = p >= at ? p - at : p + cyc - at, v = 0.42 + 0.58 * Math.exp(-age / 4.2), g = Math.round(v * 225); c.shadowColor = `rgb(${g},${g},${g})`; c.shadowBlur = 12; c.fillStyle = `rgb(${g},${g},${g})`; c.globalAlpha = 0.95; c.fillText(s[i], x, y); x += c.measureText(s[i]).width; } c.shadowBlur = 0; c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
    }
    this.show(0);
  }
}
