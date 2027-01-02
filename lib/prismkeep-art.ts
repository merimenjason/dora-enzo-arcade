// The prism fencers are articulated at the level of paws, ears, tail and cape.
// All motion here is presentation only. The simulation owns hits and trajectories.
import type { PrismkeepState as Game, EnemyEntity as Enemy, ProjectileEntity } from './prismkeep-game.js';
import { gap } from './prismkeep-archons.js';
import { lensById, SPECTRUM_META } from './prismkeep-data.js';

type C = CanvasRenderingContext2D;
const { PI, sin, cos, min, max, hypot } = Math;
const TAU = PI * 2;
const ink = '#291829',
  gold = '#ffda7b',
  milk = '#fff5d8',
  cyan = '#7fffe1';
const paths = new Map<string, Path2D>();
function path(d: string) {
  let out = paths.get(d);
  if (!out) {
    out = new Path2D(d);
    paths.set(d, out);
  }
  return out;
}
function art(c: C, d: string, fill: string | CanvasGradient = '', stroke = '', width = 1) {
  const p = path(d);
  if (fill) {
    c.fillStyle = fill;
    c.fill(p);
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke(p);
  }
}
function pivot(c: C, x: number, y: number, angle = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
}
function oval(c: C, x: number, y: number, w: number, h: number, fill: string | CanvasGradient, stroke = '', width = 1) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, TAU);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function wash(c: C, from: string, to: string, h: number, dy = 0) {
  const g = c.createLinearGradient(0, dy - h, 0, dy + h);
  g.addColorStop(0, from);
  g.addColorStop(1, to);
  return g;
}
export function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function star(c: C, x: number, y: number, r: number, color = milk) {
  pivot(c, x, y);
  c.scale(r, r);
  art(c, 'M0 -1 Q.04 -.12 .67 0 Q.04 .1 0 1 Q-.04 .12 -.67 0 Q-.04 -.1 0 -1Z', color);
  c.restore();
}
const frontEar = 'M-7 4 C-15 1 -16 -20 -5 -20 Q8 -18 7 -4 L3 3Z';
function face(c: C, t: number, dora: boolean, blinking: boolean, ear: number, hurt: boolean, cheer: boolean) {
  const fur = dora ? '#fffcf1' : '#ccc4ca',
    low = dora ? '#ddbb9f' : '#72677d',
    mid = dora ? '#ffedce' : '#9d97ac';
  const earFur = wash(c, fur, low, 12, -8);
  pivot(c, 11, -12, 0.22 + 0.05 * cos(t * 2) - ear * 0.2);
  c.scale(-0.85, 0.92);
  art(c, frontEar, earFur, ink, 2);
  oval(c, -4, -8, 6, 9, '#e88c97');
  c.restore();
  art(
    c,
    'M-19 0 Q-18 -18 0 -18 C18 -18 14 -7 22 -1 Q26 6 19 10 L20 11 C13 18 -9 18 -16 12 L-14 11 L-20 8 L-18 6 L-22 5Z',
    wash(c, fur, low, 21, 1),
    ink,
    2,
  );
  art(c, 'M-12 1 Q-9 -9 2 -7 Q13 -9 19 0 Q23 7 15 12 Q3 17 -9 9Z', mid);
  art(c, 'M0 8 Q3 0 9 2 Q14 -3 21 1 C24 3 23 10 14 11 Q6 13 0 8Z', dora ? '#fffaf1' : '#f7e3d8');
  pivot(c, -9, -10, -0.29 + 0.09 * sin(4 * t) - ear * 0.6);
  art(c, frontEar, earFur, ink, 2);
  art(c, 'M-8 0 C-15 -10 -9 -19 -4 -16 Q4 -14 3 -6 L-1 -4 Q-6 -6 -8 0Z', wash(c, '#f3aba6', '#d16581', 9, -7), '#a75c68', 0.85);
  art(c, 'M-10 -9 Q-10 -14 -6 -14', '', '#ffdfcf', 1.6);
  c.restore();
  oval(c, -4, 5, 4, 2, '#fc999484');
  if (blinking || hurt || cheer)
    art(c, hurt ? 'M1 -6 L8 -2 L1 0 M16 -5 L14 -3 L17 -2' : 'M0 -2 Q3 -6 7 -2 M14 -3 Q16 -6 17 -3', '', ink, 2);
  else {
    for (const [x, y, w] of [
      [15, -4, 2.3],
      [3, -2, 4],
    ]) {
      oval(c, x, y, w, 4.5, dora ? '#9f2441' : '#241a29', ink, 1.2);
      oval(c, x + 0.8, y - 0.3, w * 0.63, 3, '#2a101d');
      oval(c, x - 0.68, y - 1.6, 1.2, 1.3, '#fff');
    }
  }
  art(c, 'M12 2 Q16 -1 19 2 Q15 8 12 2Z', '#a3525d', ink, 1);
  if (hurt || cheer) oval(c, 13, 7, 2.6, 1.8, '#932c4e', ink, 0.9);
  else art(c, 'M16 4 Q14 8 10 6 M15 5 Q17 7 19 6', '', ink, 1.1);
  art(c, 'M5 5 L-3 4 M6 7 L-3 9 M19 4 L27 1 M19 6 L27 7', '', '#6e414c', 0.7);
}
function tail(c: C, t: number, dora: boolean, drive: number) {
  pivot(c, -10, 15, -0.11 + 0.24 * sin(5 * t) + drive * 0.27);
  art(
    c,
    'M0 5 C-24 19 -42 -2 -35 -21 L-33 -18 L-30 -25 L-26 -19 L-24 -22 C-13 -13 -30 1 -4 -5Z',
    wash(c, dora ? '#eee5da' : '#bdb6bd', dora ? '#af998e' : '#494259', 19, -6),
    ink,
    1.8,
  );
  art(c, 'M-29 -23 Q-21 -19 -24 -8 L-26 -10 L-26 -6 Q-33 -10 -33 -17 L-31 -15Z', dora ? '#fff8e9' : '#e0dade');
  c.restore();
}
function wings(c: C, t: number, color: string, full: boolean) {
  for (const d of [-1, 1]) {
    pivot(c, 0, 5, d * 0.26 * sin(15 * t));
    c.scale(d * (full ? 1 : 0.62), full ? 1 : 0.62);
    for (let i = 0; i < 3; i++) {
      pivot(c, 0, 0, i * 0.37 - 0.9 + 0.05 * sin(10 * t - i));
      c.scale(1 - i * 0.12, 1);
      art(c, 'M0 0 C23 -11 42 -10 66 -1 Q37 11 0 0Z', color + 'b8', ink, 2.3);
      art(c, 'M0 0 C23 -11 42 -10 66 -1 Q37 11 0 0Z M6 0 L66 -1 M29 -6 L36 0 L29 4 M45 -6 L49 0 L45 3', '', gold, 1);
      c.restore();
    }
    c.restore();
  }
}
function rapier(c: C, color: string, shine: boolean, lens: Game['lens'], t: number) {
  // The point stays ahead of the guide as the wrist turns.
  art(c, 'M-8 -2 H7 V2 H-8Z', '#714330', ink, 1.7);
  art(c, 'M5 0 Q11 -16 14 -7 C15 -1 0 11 -5 6 Q-10 3 0 0Z', '#a36b37', ink, 2);
  art(c, 'M7 0 Q10 -11 14 -8 M10 0 Q-1 11 -6 4', '', gold, 1.8);
  art(c, 'M7 0 L17 -4.8 L52 0 L17 4.8Z', '#fffbe3', ink, 1.9);
  art(c, 'M8 0 L17 3.7 L51 0Z', color);
  art(c, 'M17 -3 L29 0 L17 0 L13 0Z', '#98bcdb');
  oval(c, 9, 0, 3, 4, color, gold, 1.4);
  // Distinct fittings for each lens. The tip is always kept at the same reach.
  switch (lens) {
    case 'sunwing':
      art(c, 'M11 0L3 -17L11 -14L16 -8L17 -3L15 5L10 9L4 10Z', gold, ink, 1.3);
      art(c, 'M6 -12L14 -6L9 -6L14 -1', '', milk, 1.6);
      break;
    case 'chronospire':
      oval(c, 10, 0, 7, 7, '#183052', color, 2);
      pivot(c, 10, 0, t * 2);
      art(c, 'M0 -5V0L4 1', '', milk, 1.7);
      c.restore();
      break;
    case 'amberguard':
      art(c, 'M3 -10L12 -12L16 -3L12 9L5 13L1 4Z', '#864022', gold, 1.7);
      art(c, 'M4 -4L9 -8L12 -3L6 6Z', color, milk, 1.4);
      break;
    case 'starrefract':
      star(c, 11, 0, 11, color);
      star(c, 11, 0, 6, milk);
      break;
    case 'clockhorn':
      art(c, 'M8 3L16 -4L18 -15M15 -5L11 -13M11 2L16 11L20 8', '', ink, 4);
      art(c, 'M8 3L16 -4L18 -15M15 -5L11 -13M11 2L16 11L20 8', '', color, 2);
      break;
    case 'rosefire':
      pivot(c, 10, 0, t * 0.5);
      for (let i = 0; i < 5; i++) {
        oval(c, 0, -5, 3, 4, color, '#5d193c', 1);
        c.rotate(TAU / 5);
      }
      oval(c, 0, 0, 3, 3, gold);
      c.restore();
      break;
    case 'ecliptic':
      art(c, 'M8 -2Q15 -16 42 -8L17 -7L10 0Z', color, ink, 1);
      oval(c, 10, 0, 6, 6, '#140e25', gold, 1.6);
      oval(c, 12, -2, 3, 3, color);
      break;
  }
  if (shine) {
    glow(c, 51, 0, 13, '#fffbd192');
    star(c, 51, 0, 9);
  }
}
function enzo(c: C, t: number, helper: boolean, hurt: boolean, cheer: boolean) {
  tail(c, t, false, 1);
  for (const d of [-1, 1]) oval(c, d * 7, 23 + 3 * sin(t * 10 + d), 4, 3, '#dca49e', ink, 1.9);
  oval(c, 0, 10, 14, 15, wash(c, '#968da1', '#4b4a63', 12, 11), ink, 2);
  art(c, 'M0 0 L12 3 L9 20 L0 23 L2 18Z', '#efe6dc');
  pivot(c, 1, 0, 0.12 * sin(t * 6) + 0.12);
  face(c, t + 0.8, false, t % 3.7 < 0.15, helper ? 0.7 : 0, hurt, cheer);
  c.restore();
  art(c, 'M-12 11 Q-2 17 9 13 L8 17 L-19 19Z', '#47386b', gold, 1.6);
  // Mechanical orrery. Each brass hoop has a distinct precession rate.
  pivot(c, 20, 19 + 2 * sin(5 * t), -0.55);
  const r = helper ? 16 : 12;
  glow(c, 0, 0, r * 2.6, helper ? '#c48affd9' : '#ffe49691');
  oval(c, 0, 0, r, r, '#4b3075', ink, 4);
  oval(c, 0, 0, r, r, '', gold, 2.5);
  for (let i = 0; i < 3; i++) {
    c.rotate(t * (helper ? 3 : 1) + 2);
    oval(c, 0, 0, r * 1.22, r * (0.23 + 0.13 * sin(4 * t + i)), '', gold, 1.6);
  }
  oval(c, 0, 0, r * 0.44, r * 0.44, '#d3c1ff', milk, 1.5);
  c.restore();
  oval(c, 6, 17, 4.5, 4, '#bdb1b5', ink, 1.5);
}

export class PrismDuo {
  private ex = 0;
  private ey = 0;
  private lastScene = -1;
  private facing = 1;
  private run = 0;
  private stamp = -1;
  private dash = -1;
  private celebrate = -1;
  private dodge = -1;
  private pulse = -1;
  draw(c: C, s: Game, t: number, dt: number, events: Game['events']) {
    const p = s.player,
      color = lensById(s.lens).accent;
    if (this.lastScene !== s.sceneVersion) this.stamp = this.dash = this.celebrate = this.dodge = this.pulse = -1;
    const right = cos(p.angle);
    if (Math.abs(right) > 0.08) this.facing = right > 0 ? 1 : -1;
    const f = this.facing;
    for (const ev of events) {
      if (ev.type === 'slice') this.dash = t;
      if (ev.type === 'bank') this.stamp = t;
      if (ev.type === 'ko' || ev.type === 'boss_ko') this.celebrate = t;
      if (ev.type === 'hurt') this.dodge = t;
      if (ev.type === 'pulse') this.pulse = t;
    }
    const cut = max(0, 1 - (t - this.dash) * 3.7);
    const thrust = sin(cut * PI * 0.75);
    const hurt = p.hitFlash > 0 || t - this.dodge < 0.24,
      cheering = t - this.celebrate < 0.5;
    const pulse = t - this.pulse < 0.52;
    const angle = Math.atan2(sin(p.angle), right * f);
    const drive = min(1, hypot(p.vx, p.vy) / 310);
    this.run += dt * drive * 16;
    const stride = sin(this.run) * drive;
    const bob = sin(4 * t) * 1.3 - Math.abs(stride) * 2;
    const orbit = p.x < 88 ? 1 : p.x > 1192 ? -1 : -f;
    const ex = p.x + orbit * (p.aiming ? 76 : 64) + 9 * sin(2 * t);
    const ey = p.y + (p.y < 157 ? 42 : -38) + sin(t * 4) * 6 - (cheering ? 6 : 0);
    if (this.lastScene !== s.sceneVersion || hypot(this.ex - ex, this.ey - ey) > 230) {
      this.ex = ex;
      this.ey = ey;
      this.lastScene = s.sceneVersion;
    }
    const follow = 1 - Math.exp(-dt * 10);
    this.ex += (ex - this.ex) * follow;
    this.ey += (ey - this.ey) * follow;

    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    oval(c, p.x, p.y + 26, 23, 6, '#0a071868');
    glow(c, p.x, p.y, 58, hurt ? '#ff573bad' : p.aiming ? '#a4ffe87c' : '#ffe88068');
    pivot(c, p.x, p.y + bob);
    c.scale(f * 0.93, 0.93);
    if (s.legend || (t - this.stamp < 0.32 && s.perfect))
      wings(c, t, s.legend ? SPECTRUM_META[s.legend].color : color, !!s.legend);
    c.rotate((drive * 0.13 + thrust * 0.23) * (hurt ? -1 : 1));
    c.translate(0, -6 * cut);
    tail(c, t, true, drive);
    for (const d of [-1, 1]) {
      pivot(c, d * 6, 15, d * (stride * 0.72 + thrust * 0.82));
      oval(c, 0, 4, 6, 7, milk, ink, 1.7);
      oval(c, 3, 10, 6.4, 3, '#e9ac9c', ink, 1.4);
      c.restore();
    }
    oval(c, -1, 8, 15, 15, wash(c, '#fff9e7', '#dbb89b', 15, 10), ink, 2);
    // Silk lining, overlapping panels and embroidered border.
    pivot(c, -1, 4, 0.09 * sin(t * 7) + 0.29 * drive + 0.2 * thrust);
    art(c, 'M10 -1 Q0 4 -20 -2 Q-39 -8 -50 7 Q-45 5 -40 10 Q-28 22 -8 16 L5 21Z', wash(c, '#087159', '#0b303e', 11, 8), ink, 2);
    art(c, 'M-47 6 Q-35 -1 -22 8 Q-7 16 7 3 M-42 7 Q-26 23 -9 14 M-17 16 L-8 10 L0 18Z', '', gold, 1.25);
    art(c, 'M-34 6 L-26 3 L-23 10Z M-26 11 L-19 10 L-14 14Z', color);
    c.restore();
    pivot(c, 2, -7, hurt ? -0.17 : p.aiming ? angle * 0.12 : sin(t * 4) * 0.05);
    face(c, t, true, t % 4.5 < 0.12, thrust + drive * 0.28, hurt, false);
    c.restore();
    art(c, 'M-14 5 Q-6 11 13 4 L7 13 Q-6 14 -14 5Z', '#0c6c58', ink, 1.5);
    oval(c, 5, 10, 3.3, 3.3, color, gold, 1.6);
    c.rotate((drive * 0.13 + thrust * 0.23) * (hurt ? 1 : -1));
    const arm = p.aiming || cut ? angle : -0.85 + 0.07 * cos(t * 3);
    pivot(c, 16 + Math.max(0, -arm) * 7, 12, arm);
    c.translate(3 + thrust * 12, 0);
    rapier(c, color, p.powered || cut > 0.3, s.lens, t);
    oval(c, -2, 0, 5, 4.4, milk, ink, 1.6);
    c.restore();
    c.restore();

    // Lift Enzo over the ears on a quick change of facing.
    const clearance = max(0, 1 - Math.abs(p.x - this.ex) / 55);
    pivot(c, this.ex, this.ey + (this.ey < p.y ? -40 : 40) * clearance, 0.11 * sin(3 * t) + (hurt ? 0.25 : 0));
    c.scale(-orbit * 0.66, 0.66);
    enzo(c, t, pulse, hurt, cheering);
    c.restore();
    c.restore();
  }
}

// Coordinates are measured in the original 384px guardian and 256px sentinel paintings.
// Each entry is a joint and its silhouette. Masks are baked once per decoded image.
type Joint = [number, number, string];
const archons: Joint[][] = [
  [
    [144, 132, 'M1 0H156L144 75 L145 110 L153 120 L142 144 L118 130 L1 106Z'],
    [140, 154, 'M0 118 L70 134 L101 128 Q115 127 144 150 L139 177 L70 184 L0 208Z'],
    [128, 193, 'M0 182L120 183 L139 178 L104 228 L89 245 L8 220Z'],
    [226, 130, 'M226 99 L232 60 L360 1 L376 86 L291 123 L245 131 L226 146 L223 133Z'],
    [236, 149, 'M223 148 L245 131 L287 124 L380 110 L384 201 L264 179 L239 177Z'],
    [246, 198, 'M237 178 L274 184 L340 303 L255 279 L240 227 L237 220Z'],
    [128, 211, 'M122 203 L138 215 L123 259 L108 318 L7 348 L10 268 L54 231 L88 242 L109 224Z'],
  ],
  [
    [103, 111, 'M42 22 L134 0 L153 50 L148 75 L114 97 L106 119 L65 119Z'],
    [135, 110, 'M119 108 L138 91 L152 73 L152 0 L266 0 L250 93 L151 117 L136 120Z'],
    [171, 249, 'M156 249 L181 241 L180 367 L151 374 L157 298Z'],
    [277, 256, 'M265 254 L286 243 L334 290 L340 370 L284 367 L291 296Z'],
    [140, 250, 'M117 237 L153 250 L157 313 L145 370 L106 364Z'],
    [243, 259, 'M228 255 L249 249 L267 281 L243 359 L210 364 L233 303Z'],
  ],
  [
    [99, 175, 'M18 130 L77 144 L121 165 L117 201 L100 228 L98 306 L12 302Z'],
    [289, 161, 'M253 152 L309 123 L364 169 L359 304 L271 301 L268 240 L270 205Z'],
    [126, 268, 'M103 252 L124 265 L155 262 L171 355 L74 383 L77 311 L101 287Z'],
    [237, 266, 'M206 258 L243 257 L261 241 L268 272 L298 378 L200 383Z'],
  ],
  [
    [228, 61, 'M155 0H300V105L252 99 L251 81 L231 91 L217 94 L201 84 L197 95 L152 93Z'],
    [178, 172, 'M167 150 L190 170 L178 208 L161 242 L85 299 L29 323 L35 244 L138 176Z'],
    [277, 167, 'M260 159 L294 137 L328 215 L288 231 L273 235 L265 210 L263 179Z'],
    [272, 224, 'M281 226 L230 254 L167 300 L180 273 L247 216 L261 196 L278 219Z'],
    [265, 247, 'M268 245 L287 229 L346 258 L340 349 L279 367 L258 287 L282 297Z'],
  ],
];
const sentinels: Joint[][] = [
  [],
  [[120, 99, 'M31 0H250V207L196 206L153 148L111 121L92 80L65 76Z']],
  [[93, 123, 'M41 0H100L97 55L119 62L107 78L108 119L104 142L112 245H78L75 108L40 95Z']],
  [
    [96, 92, 'M0 0H63L90 49L104 80L87 113L55 120L0 100Z'],
    [124, 78, 'M160 0H255V117L185 120L139 94L109 83L120 71Z'],
  ],
  [],
  [[103, 112, 'M0 43L99 88L112 122L79 142L0 126Z']],
  [[81, 130, 'M0 0L106 61L106 161L76 227L33 246L0 162Z']],
];
type Section = { x: number; y: number; layer: HTMLCanvasElement };
const layers = new WeakMap<HTMLImageElement, { body: HTMLCanvasElement; sections: Section[] }>();
function cutSprite(img: HTMLImageElement, joints: Joint[]) {
  const loaded = layers.get(img);
  if (loaded) return loaded;
  function surface() {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    return canvas;
  }
  const body = surface(),
    bg = body.getContext('2d')!;
  bg.drawImage(img, 0, 0);
  bg.globalCompositeOperation = 'destination-out';
  // Clear the trapped paper between the sovereign's arm and tunic.
  if (joints === archons[3])
    art(
      bg,
      'M256 154 Q264 161 265 171 L273 192 L274 206 L270 220 L260 211 L245 181 L243 168 L250 164Z M240 312 Q244 342 234 348 L233 327Z M172 206 L191 176 L198 165 L196 184 L190 187 L185 199Z',
      ink,
    );
  if (joints === sentinels[1])
    art(bg, 'M87 164L104 168Q95 190 75 217H67L70 201L83 188Z M111 202L151 205L159 214L136 221L116 209L107 209Z', ink);
  const sections = joints.map(([x, y, d]) => {
    const layer = surface(),
      c = layer.getContext('2d')!;
    c.clip(path(d));
    c.drawImage(body, 0, 0);
    bg.fill(path(d));
    return { x, y, layer };
  });
  layers.set(img, { body, sections });
  return { body, sections };
}

function clockwork(c: C, x: number, y: number, r: number, angle: number, tint: string) {
  pivot(c, x, y, angle);
  c.scale(r, r);
  oval(c, 0, 0, 1, 1, '', tint, 0.04);
  oval(c, 0, 0, 0.82, 0.82, '', tint, 0.016);
  for (let i = 0; i < 12; i++) {
    art(c, 'M0 -.76V-1.08 M.17 -.92V-.97', '', tint, 0.03);
    c.rotate(PI / 6);
  }
  art(c, 'M-.19 .07 L.53 -.42 L.11 -.03 L.17 .73 L-.02 .14Z', tint);
  c.restore();
}

function partAngle(id: number, i: number, t: number, wind: number, strike: number) {
  if (id === 0) {
    if (i === 6) return 0.085 * wind - 0.09 * strike + 0.025 * sin(t * 4);
    return (i < 3 ? -1 : 1) * (0.098 * sin(t * 4.8 - (i % 3) * 0.7) - 0.16 * wind + 0.18 * strike);
  }
  if (id === 1) {
    if (i < 2) return (i === 0 ? -1 : 1) * (0.065 * sin(4 * t) + 0.13 * wind - 0.17 * strike);
    return (i === 2 || i === 5 ? -1 : 1) * (0.105 * sin(6 * t) - 0.19 * wind + 0.18 * strike);
  }
  if (id === 2) {
    if (i < 2) return (i === 0 ? 1 : -1) * (0.1 * sin(3 * t + i) + 0.68 * wind - 0.27 * strike);
    return (i === 2 ? -1 : 1) * (0.05 * sin(3 * t + i) + 0.12 * wind);
  }
  if (i === 0) return 0.15 * sin(t * 3) + 0.25 * wind - 0.23 * strike;
  return [0, 0.25, -0.05, 0.055, 0.08][i] * (wind - strike) + 0.05 * sin(t * 5 + i);
}
function drawSection(c: C, o: Section, angle: number) {
  pivot(c, o.x, o.y, angle);
  c.drawImage(o.layer, -o.x, -o.y);
  c.restore();
}

export function sentinel(c: C, e: Enemy, img: HTMLImageElement, t: number) {
  const wind = e.aiState === 'telegraph' ? 1 - e.aiTimer / e.telegraphMax : 0;
  const kick = e.aiState === 'attack' ? 1 : 0;
  const id = e.spriteIndex;
  const { body, sections } = cutSprite(img, sentinels[id] || []);
  const scale = (e.radius * 3.12) / 256;
  c.scale(scale * (1 + wind * 0.13), scale * (1 - wind * 0.1));
  c.rotate(id === 4 ? 0.17 * sin(t * 5 + e.id) : -0.11 * wind + 0.17 * kick);
  c.translate(-128, -128);
  c.drawImage(body, 0, 0);
  for (const [i, o] of sections.entries()) {
    const turn =
      id === 1 || id === 3
        ? (i === 0 ? -1 : 1) * (0.18 * sin(10 * t + e.id) - wind * 0.37 + kick * 0.23)
        : 0.38 * wind - 0.34 * kick + 0.04 * sin(4 * t);
    drawSection(c, o, turn);
  }
  if (id === 4) glow(c, 130, 123, 72, wind > 0.5 ? '#ff9058' : '#ff335cb3');
}

// The Archon's base pose is aligned with the collision points from partPositions.
export function guardian(c: C, s: Game, e: Enemy, img: HTMLImageElement, t: number, shatter: number, reduced = false) {
  const a = s.archon,
    id = e.bossSanctumIndex;
  const { body, sections } = cutSprite(img, archons[id]);
  const wind = e.aiState === 'telegraph' ? min(1, max(0, 1 - e.aiTimer / e.telegraphMax)) : 0;
  const strike = e.aiState === 'attack' ? 1 : 0;
  const stage = e.phase > 1 || a.stage > 1;
  const radius = e.radius * 3.65;
  const arrive = reduced ? 1 : min(1, s.chamberElapsed * 2.45);
  const aura = stage ? '#ff635c' : s.sanctum.accent;
  const pulse = 0.6 + 0.15 * sin(t * 5);
  const turn = stage ? -0.6 : 0.3;
  c.save();
  c.globalAlpha *= 1 - shatter;
  const intro = (1 - arrive) ** 3;
  glow(c, 0, 0, radius * 0.68, aura + (wind > 0.55 ? 'ac' : stage ? '5f' : '43'));
  c.save();
  c.globalAlpha *= 0.38 + intro * 0.5;
  clockwork(c, 0, 0, radius * (0.45 + 0.22 * intro + 0.31 * shatter), turn * t, aura);
  if (stage || shatter > 0) {
    c.rotate(t * turn);
    for (let i = 0; i < 8; i++) {
      star(c, 0, -radius * (0.48 + 0.04 * sin(t * 6 + i)), 8, gold);
      c.rotate(PI / 4);
    }
  }
  c.restore();
  const scale = (radius / 384) * (1 - 0.38 * intro);
  c.scale(scale, scale);
  c.translate(-192, -192);
  if (id === 3) {
    art(c, 'M179 213 Q187 274 155 308 L219 296 L244 271 L280 307 L267 243Z', '#4a3651');
  }
  if (id === 3 && stage) clockwork(c, 220, 100, 105, t * 0.9, gold);
  for (const [i, o] of sections.entries()) {
    const broken = a.parts[i]?.hp === 0;
    if (id === 0 && i < 6 && broken) continue;
    const angle = partAngle(id, i, t, wind, strike);
    const side = o.x < 192 ? -1 : 1;
    c.save();
    if ((id === 1 || id === 2) && broken) {
      c.globalAlpha *= 0.66;
    }
    if (shatter) {
      c.translate(side * (54 + i * 23) * shatter, (o.y - 215) * shatter + 85 * shatter ** 2);
    }
    drawSection(c, o, angle + side * shatter * 1.3);
    c.restore();
  }
  c.drawImage(body, 0, 0);
  if (id === 1) {
    clockwork(c, 176, 231, 20, t * 3, '#ffeac5');
    clockwork(c, 275, 217, 19, -t * 3, '#ffdf84');
  }
  if (id === 2) {
    glow(c, 166, 155, 59, '#ff8423');
    star(c, 166, 155, 20 + wind * 18 + 6 * sin(t * 6));
  }
  if (id === 3) {
    pivot(c, 227, 62, t * 2);
    star(c, 0, -56, 8);
    star(c, 0, 56, 6);
    c.restore();
  }
  if (stage || wind || shatter) {
    c.save();
    c.globalAlpha *= max(wind * 0.9, pulse * 0.72);
    const [x, y] = [
      [185, 93],
      [116, 135],
      [163, 95],
      [209, 85],
    ][id];
    glow(c, x, y, 32, '#ff402b');
    star(c, x, y, 13);
    c.restore();
  }
  c.restore();
}

function arc(c: C, r: number, a: number, b: number, color: string, width: number) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(0, 0, r, a * TAU - PI * 0.5, b * TAU - PI * 0.5);
  c.stroke();
}
function tag(c: C, x: number, y: number, label: string, color: string, hot = false) {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = (hot ? '900 14' : 'bold 12') + 'px system-ui';
  const w = c.measureText(label).width / 2 + 9;
  c.translate(min(1258 - w, max(22 + w, x)), min(691, max(110, y)));
  c.fillStyle = hot ? gold : '#0b1229ec';
  c.strokeStyle = hot ? ink : color;
  c.lineWidth = 1.4;
  c.beginPath();
  c.roundRect(-w, -11, w * 2, 22, 5);
  c.fill();
  c.stroke();
  c.fillStyle = hot ? ink : color;
  c.fillText(label, 0, 0.5);
  c.restore();
}
export function dial(c: C, s: Game, t: number) {
  const p = s.player,
    puzzle = s.chamberKind === 'puzzle';
  if (puzzle) return;
  const perfect = p.charge >= 0.66 && p.charge <= 0.9;
  pivot(c, p.x, p.y);
  c.lineCap = 'round';
  if (p.aiming) {
    // Outer arc shows the release window. Inside the dial the sapphire arc is reserve.
    arc(c, 46, 0, 1, '#140e1eae', 8);
    arc(c, 46, 0.66, 0.9, '#eb9427', 7);
    arc(c, 46, 0, p.charge, perfect ? milk : p.powered ? cyan : '#e1eee8', 3.5);
    arc(c, 40, 0.33, 0.67, ink, 4);
    arc(c, 40, 0.33, 0.33 + p.timeMeter * 0.34, '#71ceff', 3.5);
    for (const k of [0.4, 0.66, 0.9, p.charge])
      star(c, 46 * sin(k * TAU), -46 * cos(k * TAU), k === p.charge ? 8 : 5, k === 0.4 ? cyan : milk);
    if (perfect) {
      arc(c, 52, 0, 1, '#fff5dd', 2);
      c.setLineDash([2, 6]);
      arc(c, 56, t * 0.4, t * 0.4 + 1, gold, 2.3);
    }
  } else {
    if (p.sliceCd > 0) {
      arc(c, 43, 0, 1, '#0a0a2285', 3.8);
      arc(c, 43, 0, min(1, p.sliceCd / 0.54), milk, 3);
    }
    if (p.pulseCd > 0) {
      arc(c, 48, 0.27, 0.48, ink, 3.1);
      arc(c, 48, 0.27, 0.27 + min(1, p.pulseCd / 3.2) * 0.21, '#c9a7ff', 2.7);
    }
    if (p.recallCd > 0) {
      arc(c, 48, 0.52, 0.73, ink, 3.1);
      arc(c, 48, 0.52, 0.52 + min(1, p.recallCd / 3) * 0.21, '#9addff', 2.7);
    }
  }
  c.restore();
  if (!p.aiming && !s.slicesRun && s.mode==='standard' && s.runTime<7 && Math.abs(p.x-190)<50) {
    tag(c, p.x,p.y>620?p.y-70:p.y+70,'HOLD TO AIM',gold);
  }
  if (p.aiming) {
    const status = p.sliceCd > 0 ? 'RECOVER' : perfect ? 'RELEASE' : p.exhausted ? 'TIME EMPTY' : p.powered ? 'POWER' : 'CHARGE';
    const extra = Math.abs(p.spin) > 0.05 ? '   ' + (p.spin < 0 ? '↶' : '↷') + Math.round(Math.abs(p.spin) * 100) + '%' : '';
    tag(
      c,
      p.x,
      p.y + (p.y > 625 ? -67 : 67),
      status + extra,
      p.exhausted ? '#ffa580' : p.powered ? gold : cyan,
      perfect && p.sliceCd <= 0,
    );
  }
}

// Keep the reading near the landing gem without obscuring targets or warning labels.
function placeForecast(c: C, s: Game, x: number, y: number, text: string, tint: string) {
  c.font = 'bold 12px system-ui';
  const half = c.measureText(text).width / 2 + 9;
  const side = half + 32;
  const offsets = [
    [0, -39],
    [0, 39],
    [side, 0],
    [-side, 0],
    [side, -52],
    [-side, -52],
    [side, 52],
    [-side, 52],
    [0, -106],
    [0, 106],
    [side + 95, -42],
    [-side - 95, -42],
    [side + 95, 42],
    [-side - 95, 42],
    [0, -175],
    [0, 175],
  ];
  let best = Infinity,
    u = x,
    v = y;
  for (const [dx, dy] of offsets) {
    const a = min(1258 - half, max(22 + half, x + dx)),
      b = min(691, max(110, y + dy));
    const gapToLabel = (px: number, py: number) => hypot(max(0, Math.abs(a - px) - half), max(0, Math.abs(b - py) - 11));
    let score = max(0, 22 - gapToLabel(x, y)) * 10 + max(0, 86 - gapToLabel(s.player.x, s.player.y)) * 4;
    for (const e of s.enemies) if (e.alive) score += max(0, e.radius * (e.isBoss ? 1.68 : 1.38) + 10 - gapToLabel(e.x, e.y));
    for (const m of s.mirrors) score += max(0, 58 - gapToLabel(m.x, m.y + 10));
    for (const p of s.archon.parts) if (p.hp > 0) score += max(0, p.radius + 20 - gapToLabel(p.x, p.y));
    for (const p of s.projectiles) score += max(0, p.radius + 8 - gapToLabel(p.x, p.y));
    if (s.chamberKind === 'defence') score += max(0, 57 - gapToLabel(640, 380));
    if (score < best) {
      best = score;
      u = a;
      v = b;
    }
    if (best === 0) break;
  }
  const start = Math.atan2(v - y, u - x);
  c.strokeStyle = tint + 'a0';
  c.lineWidth = 1.3;
  c.beginPath();
  c.moveTo(x + 16 * cos(start), y + 16 * sin(start));
  c.lineTo(u, v);
  c.stroke();
  tag(c, u, v, text, tint);
}

export function forecast(c: C, s: Game, t: number) {
  const p = s.player,
    f = p.forecast,
    puzzle = s.chamberKind === 'puzzle',
    line = p.previewRay;
  const last = line[line.length - 1];
  if (!last) return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (puzzle && s.puzzleTries >= 3) {
    pivot(c, p.x, p.y, s.puzzleHint);
    c.setLineDash([3, 5]);
    art(c, 'M54 0L161 0', '', milk, 2.2);
    c.setLineDash([]);
    star(c, 161, 0, 11);
    c.restore();
  }
  c.globalAlpha = p.aiming || puzzle ? 1 : 0.42;
  let start = 0;
  const banked = line.findIndex((l) => l.bounced);
  // Continuous paths keep the dotted trajectory intact across the chords of a curved shot.
  for (const end of banked > 0 ? [banked, line.length] : [line.length]) {
    c.beginPath();
    c.moveTo(line[start].x1, line[start].y1);
    for (let i = start; i < end; i++) c.lineTo(line[i].x2, line[i].y2);
    c.strokeStyle = '#071426bd';
    c.lineWidth = p.aiming ? 6 : 3;
    c.stroke();
    c.setLineDash([10, 7]);
    c.lineDashOffset = -t * 57;
    c.lineWidth = p.aiming ? 3.25 : 2;
    c.strokeStyle = line[start].bounced ? gold : cyan;
    c.stroke();
    c.setLineDash([]);
    start = end;
  }
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i];
    const diff = Math.atan2(a.y2 - a.y1, a.x2 - a.x1) - Math.atan2(b.y2 - b.y1, b.x2 - b.x1);
    if ((i === banked || cos(diff) < 0.99) && b.bounced) {
      oval(c, b.x1, b.y1, 5, 5, ink, gold, 2);
      star(c, b.x1, b.y1, 9);
    }
  }
  if (p.aiming || puzzle) {
    const q = f.danger ? '#ff7c69' : cyan;
    pivot(c, last.x2, last.y2);
    const r = 15 + sin(t * 8);
    arc(c, r, 0, 1, ink, 4);
    arc(c, r, 0, 1, q, 2);
    art(c, f.danger ? 'M-7 -7L7 7M7 -7L-7 7' : 'M-7 0L0 -7L7 0L0 7Z', '', q, 2.5);
    c.restore();
    if (f.hits) {
      for (const e of s.enemies) {
        if (!e.alive || e.isBoss || !line.some((l) => gap(e, l) <= e.radius + 28)) continue;
        pivot(c, e.x, e.y);
        for (let i = 0; i < 4; i++) {
          arc(c, e.radius + 10, i * 0.25 + 0.067, i * 0.25 + 0.181, ink, 5);
          arc(c, e.radius + 10, i * 0.25 + 0.067, i * 0.25 + 0.181, cyan, 3);
        }
        c.restore();
      }
    }
    const info = puzzle
      ? f.hits + ' / ' + s.enemies.length + ' TARGETS'
      : f.hits
        ? '≈' + f.damage + ' DMG' + (f.kills ? '  ·  ' + f.kills + ' KO' : '') + (f.slams ? '  ·  ' + f.slams + ' SLAM' : '')
        : 'NO HITS';
    placeForecast(c, s, last.x2, last.y2, (f.danger ? '!  ' : '') + (f.banks ? f.banks + '× BANK   ' : '') + info, q);
  }
  c.restore();
}

export function objectives(c: C, s: Game, t: number) {
  if (s.chamberKind === 'storm') {
    const r = 330 - s.storm * 200;
    pivot(c, 640, 380);
    const g = c.createRadialGradient(0, 0, r - 12, 0, 0, r + 125);
    g.addColorStop(0, '#fd528400');
    g.addColorStop(0.36, '#970f427a');
    g.addColorStop(1, '#451037a5');
    c.fillStyle = g;
    c.fillRect(-670, -390, 1340, 800);
    arc(c, r, 0, 1, '#ffc1be', 2.3);
    c.setLineDash([13, 8]);
    c.lineDashOffset = -t * 32;
    arc(c, r + 5, 0, 1, '#ff5b65', 5);
    c.setLineDash([]);
    c.rotate(t * 0.2);
    for (let i = 0; i < 16; i++) {
      pivot(c, 0, -r - 18);
      art(c, 'M-7 -6L0 3L7 -6 L0 -3Z', '#ffb7a4');
      c.restore();
      c.rotate(PI / 8);
    }
    c.restore();
  } else if (s.chamberKind === 'defence') {
    pivot(c, 640, 380, 0);
    const energy = s.guard > 0;
    if (energy) glow(c, 0, 0, 82, '#ffe994d3');
    c.translate(0, sin(4 * t) * 3);
    c.rotate(0.07 * sin(t * 2));
    arc(c, 43, t * 0.2, t * 0.2 + 1, '#f0dc84a8', 1.5);
    oval(c, 0, -31, 7, 9, '', gold, 3);
    art(c, 'M-17 -19L0 -29L17 -19L21 0L15 21L0 26L-15 21L-21 0Z', energy ? wash(c, '#32eabb', '#144055', 19) : '#343447', ink, 5);
    art(c, 'M-17 -19L0 -29L17 -19L21 0L15 21L0 26L-15 21L-21 0Z M-18 -18H18M-16 18H16 M0 -19L13 0L0 17L-13 0Z', '', gold, 2.1);
    if (energy) {
      glow(c, 0, 0, 31, '#fff0a6');
      star(c, 0, 0, 13 + 1.7 * sin(4 * t));
    } else art(c, 'M-13 -10L9 -2L-4 7L9 15', '', ink, 3);
    c.restore();
    for (let i = 0; i < 5; i++) {
      pivot(c, 615 + i * 12.5, 428, PI / 4);
      c.fillStyle = i < s.guard ? gold : ink;
      c.fillRect(-4, -4, 8, 8);
      c.restore();
    }
  } else if (s.chamberKind === 'puzzle') {
    for(const m of s.mirrors){
      if(m.facet==null) continue;
      pivot(c,m.x,m.y,m.facet);
      c.translate(-m.radius-18,0);
      art(c,'M0 -42 L6 -34 L6 34 L0 42 L-4 34 L-4 -34 Z','#ffdc84',ink,3);
      art(c,'M-2 -36 L-2 36','',milk,2);
      c.restore();
    }
    for (const e of s.enemies) {
      if (!e.alive) continue;
      pivot(c, e.x, e.y);
      c.setLineDash([16, 6]);
      c.lineDashOffset = t * 18;
      arc(c, e.radius + 14, 0, 1, gold, 2.4);
      c.restore();
    }
  }
}

export function projectile(c: C, p: ProjectileEntity) {
  pivot(c, p.x, p.y, Math.atan2(p.vy, p.vx));
  c.scale(p.radius, p.radius);
  if (p.friendly) {
    art(c, 'M2 0 L0 .78 L-1.55 0 L0 -.78Z', p.color, ink, 0.13);
    art(c, 'M1.56 0L0 -.53L-.8 0Z', milk);
  } else {
    art(c, 'M0 -.63L-2.5 0L0 .63Z', '#ff664db3');
    oval(c, 0, 0, 1, 1, '#f42e56', '#3b0717', 0.38);
    oval(c, 0, 0, 1, 1, '', '#ffc4ac', 0.16);
    oval(c, 0.2, -0.05, 0.48, 0.48, '#fff7d7');
  }
  c.restore();
}

export function sanctuary(c: C, s: Game, t: number) {
  const i = s.sanctumIndex;
  c.save();
  // Drifting motes in narrow shafts of morning light and a shadowed vaulted perimeter.
  if (i < 3) {
    for (let k = 0; k < 5; k++) {
      pivot(c, 115 + k * 290 + sin(t * 0.49 + k) * 34, 0, 0.31 - 0.17 * k);
      const g = c.createLinearGradient(-28, 0, 60, 0);
      g.addColorStop(0, '#ffffff00');
      g.addColorStop(0.35, ['#ffdb7b19', '#9fdcff1c', '#ff8b601a'][i]);
      g.addColorStop(1, '#ffffff00');
      art(c, 'M-18 -90L53 -90L130 622L-96 622Z', g);
      c.restore();
    }
  }
  const dim = c.createRadialGradient(640, 394, 287, 640, 394, 685);
  dim.addColorStop(0, '#0f061200');
  dim.addColorStop(0.83, '#0a081934');
  dim.addColorStop(1, '#040616b8');
  c.fillStyle = dim;
  c.fillRect(-20, -20, 1320, 800);
  for (let n = 0; n < 44; n++) {
    const x = (n * 377 + cos(t * 0.31 + n) * 24) % 1280;
    const y = 735 - ((n * 133 + t * (i === 2 ? 35 : 9)) % 729);
    c.globalAlpha = 0.34 + 0.25 * cos(t * 1.35 + n * 9);
    star(c, x, y, (n % 3) + 1.5, i === 2 ? '#ff9669' : milk);
  }
  c.restore();
}
export function scrollwork(c: C, x: number, y: number, dx: number, dy: number) {
  pivot(c, x, y);
  c.scale(dx, dy);
  c.lineJoin = 'round';
  art(c, 'M0 70V0H74 L46 -6 L14 -9 L0 -23 L-14 0 L-6 39Z', '#272337', gold, 1.35);
  art(c, 'M-8 -6L0 -18L8 -6L0 13Z', '#23907d', gold, 1.25);
  art(c, 'M-4 -6 L0 12 L6 -6Z', '#53e6c6');
  art(c, 'M3 63 Q7 14 51 13 Q27 16 18 30 Q8 41 11 55 Q16 62 22 54 Q29 46 21 42 Q16 40 17 47 M6 4H108 M4 10V85', '', gold, 1.25);
  art(c, 'M0 48Q6 11 33 10Q7 7 0 23Z', '#866037', gold, 0.9);
  star(c, 0, 0, 5);
  c.restore();
}
