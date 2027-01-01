// Ink puppets. Bodies are in local coordinates; each paw, ear and prop turns about its joint.
import { cutGrade, isTrial, trialTarget, type SilkspineState as Game, type EnemyEntity as Enemy } from './silkspine-game.js';

type C = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const { sin, cos, min, max, abs, PI } = Math,
  TAU = PI * 2;
const ink = '#281c21',
  ivory = '#fff6de',
  gold = '#ffd879',
  vermilion = '#cc361e';
const paths = new Map<string, Path2D>();
function shape(c: C, d: string, fill: Paint, stroke = ink, w = 1.35) {
  let path = paths.get(d);
  if (!path) {
    path = new Path2D(d);
    paths.set(d, path);
  }
  if (fill) {
    c.fillStyle = fill;
    c.fill(path);
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke(path);
  }
}
function oval(c: C, x: number, y: number, rx: number, ry: number, fill: Paint, stroke: Paint = '', w = 1.3, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, angle, 0, TAU);
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = w;
    c.stroke();
  }
}
function wash(c: C, y: number, h: number, a: string, b: string) {
  const g = c.createLinearGradient(0, y, 2, y + h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}
export function glow(c: C, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,177,37,0)');
  oval(c, x, y, r, r, g);
}
function joint(c: C, x: number, y: number, r: number) {
  c.save();
  c.translate(x, y);
  c.rotate(r);
}

function chin(c: C, t: number, grey: boolean, blink: boolean, braced: boolean) {
  const top = grey ? '#b6b4b3' : '#fffef0',
    bottom = grey ? '#6e6870' : '#d5bc9d';
  const fur = wash(c, -14, 28, top, bottom);
  for (const sign of [-1, 1]) {
    joint(c, sign < 0 ? -10 : 8, -8, 0.43 * sign + sin(t * 5 + sign) * 0.07 + (braced ? -0.2 : 0));
    oval(c, 0, -6, 7.5, 11, fur, ink, 1.55);
    oval(c, 0, -6, 5.3, 8, wash(c, -13, 15, '#fac2a8', '#be7664'), '#9d594a', 0.7);
    shape(c, 'M-3 -2 Q-4 -9 1 -9 Q-1 -8 -3 -2', '#a05d4d', '');
    c.restore();
  }
  shape(
    c,
    'M-16 4 L-19 5 Q-18 2 -15 -3 Q-13 -12 -6 -13 L-9 -16 L-1 -14 L-3 -16 Q11 -15 15 -5 L18 1 Q22 12 8 15 Q-2 17 -10 13 L-9 15 Q-15 13 -18 8 L-15 8Z',
    fur,
    ink,
    1.6,
  );
  shape(c, 'M-13 7 Q-6 11 1 6 Q9 1 17 4 Q19 13 8 14 Q-5 16 -13 7', grey ? '#ddd0ba' : ivory, '');
  for (const [x, y, r] of [
    [-1, 0, 3.3],
    [13, -2, 2.35],
  ]) {
    if (blink) {
      joint(c, x, y, 0);
      shape(c, 'M-3 -1 Q0 2 3 -1', '', ink, 1.7);
      c.restore();
      continue;
    }
    oval(c, x, y, r, r * 1.2, grey ? '#231c22' : '#8e1b20', ink, 1);
    oval(c, x + 0.5, y - 0.6, r * 0.72, r * 0.86, '#221019');
    oval(c, x - 0.68, y - 1.65, 1.07, 1.07, '#fff');
    if (!grey) oval(c, x + 0.8, y + 1.7, 0.64, 0.64, '#ff998a');
  }
  if (braced) shape(c, 'M-5 -6 L1 -4 M11 -6 L14 -8', '', ink, 1.15);
  oval(c, -6, 4, 3.8, 1.8, '#ec9a807f');
  shape(c, 'M6 4 Q8 2 11 4 L9 6Z', '#db8069', '#814e47', 0.8);
  shape(c, 'M9 6 Q8 9 5 8 M9 6 Q10 9 12 7', '', ink, 0.8);
  shape(c, 'M2 6 Q-9 4 -21 2 M2 7 Q-9 7 -18 10 M14 5 L23 2 M14 6 L24 7', '', ink, 0.62);
}

function brush(c: C, charged: boolean) {
  shape(c, 'M-16 -2 L24 -2 L24 2 L-16 2Z', wash(c, -2, 4, '#fead52', '#682619'));
  shape(c, 'M17 -3 H25 V3 H17 Z M-16 -2.5 H-12 V2.5 H-16Z', gold);
  shape(
    c,
    'M25 -3 Q33 -12 42 -5 Q50 1 57 -3 Q48 8 35 7 Q27 6 25 3Z',
    wash(c, -7, 14, charged ? '#fffed3' : '#fde6b3', charged ? '#ffb628' : '#784127'),
  );
  shape(c, 'M33 -6 Q43 -2 57 -3 Q49 8 36 6 Q43 5 45 2 L35 3 L40 1Z', charged ? '#fff4ad' : ink, '');
  shape(c, 'M25 -2 Q31 -8 42 -4 M28 1 Q33 6 44 3', '', ivory, 0.95);
  if (charged) glow(c, 47, 0, 20, '#ffde76bf');
}

function tail(c: C, grey: boolean) {
  shape(
    c,
    'M-2 -1 Q-24 4 -22 -22 L-26 -17 Q-28 -26 -21 -32 Q-23 -41 -16 -47 Q-37 -42 -37 -30 L-39 -35 Q-49 -18 -36 -4 L-41 -5 Q-29 15 -6 10Z',
    wash(c, -36, 46, grey ? '#918d90' : '#fffbeb', grey ? '#574e58' : '#cfb69e'),
    ink,
    1.7,
  );
  shape(c, 'M-19 -43 Q-40 -32 -31 -14 Q-34 -25 -19 -43 M-40 -23 Q-39 -3 -16 5 Q-31 -5 -40 -23', '#fffcee60', '');
}

export class SilkDuo {
  private x = 0;
  private y = 0;
  private face = 1;
  private scene = -1;
  private lean = 0;
  draw(c: C, s: Game, t: number, dt: number) {
    const p = s.player,
      cut = p.cleaveTimer > 0,
      taut = p.tetherActive;
    const speed = min(1, Math.hypot(p.vx, p.vy) / 650);
    const heading = cut ? p.angle : taut ? p.launchAngle : Math.atan2(p.vy, p.vx);
    if (abs(cos(heading)) > 0.28 && (speed > 0.1 || taut)) this.face = cos(heading) > 0 ? 1 : -1;
    const f = this.face;
    const lean = (cut ? 0.2 : taut ? -0.12 : 0) + Math.atan2(p.vy, abs(p.vx) + 225) * 0.44;
    const snap = this.scene !== s.sceneVersion;
    this.scene = s.sceneVersion;
    this.lean += (lean - this.lean) * (snap ? 1 : 1 - Math.exp(-dt * 14));

    // Enzo rides a separate spring-followed lantern, travelling to the fastened end of the silk.
    const destX = taut ? p.tetherX - f * 35 : p.x - f * (59 + speed * 24);
    const destY = taut ? p.tetherY + 33 : p.y - 16 + sin(t * 3.8) * 8;
    const response = snap ? 1 : 1 - Math.exp(-dt * (taut ? 11 : 8));
    this.x += (max(26, min(1250, destX)) - this.x) * response;
    this.y += (max(98, min(637, destY)) - this.y) * response;
    c.save();
    c.lineJoin = 'round';
    c.lineCap = 'round';
    const d = Math.hypot(this.x - p.x, this.y - p.y);
    c.globalAlpha = d < 58 ? 0.42 : 1;
    if (taut) {
      c.beginPath();
      c.moveTo(this.x, this.y);
      c.quadraticCurveTo(this.x + 12 * f, this.y + 9, p.tetherX, p.tetherY);
      c.strokeStyle = '#ff9168';
      c.lineWidth = 2;
      c.stroke();
    }
    joint(c, this.x, this.y, 0.08 * sin(t * 5) + max(-0.4, min(0.4, (destX - this.x) * 0.005)));
    glow(c, 0, 7, 36, '#ffa833ac');
    joint(c, 0, 17, sin(t * 8) * 0.33);
    shape(c, 'M-1 0 H1 L3 13 L-3 13Z', vermilion);
    oval(c, 0, 4, 2.5, 2.5, gold, ink, 0.7);
    c.restore();
    oval(c, 0, 7, 14, 12, wash(c, -6, 20, '#ffad3c', '#b1281d'), ink, 1.7);
    glow(c, 0, 5, 14, '#ffff96');
    shape(c, 'M-6 -3 C-10 3 -10 12 -5 18 M5 -3 C10 4 10 14 5 18 M0 -3 V17', '', '#873723', 0.75);
    for (const y of [-4, 18]) oval(c, 0, y, 7, 2, '#8a4b25', ink);
    c.translate(0, -10);
    c.scale((p.x < this.x ? -1 : 1) * 0.63, 0.63);
    joint(c, -8, 2, 0.24 * sin(t * 6));
    c.scale(0.68, 0.68);
    tail(c, true);
    c.restore();
    oval(c, -3, -2, 16, 12, '#7d7778', ink, 1.9);
    shape(c, 'M-12 -6 Q0 4 15 -5 L11 1 Q0 5 -12 0Z', '#16425a', '#0f2224');
    joint(c, 2, -14, sin(t * 3) * 0.14);
    chin(c, t + 0.8, true, (t + 0.9) % 3.8 < 0.12, taut);
    c.restore();
    oval(c, -8, 8, 4, 3, '#deae99', ink);
    oval(c, 11, 6, 4, 3, '#deae99', ink);
    c.restore();
    c.restore();

    joint(c, p.x, p.y, 0);
    c.scale(f, 1);
    c.rotate(this.lean);
    if (cut || taut || p.focusActive)
      glow(c, 0, 0, 62, p.focusActive ? '#b4e3fecc' : p.cleaveCharge >= 0.74 || cut ? '#ffe16bd9' : '#ff7957b2');
    if (p.hitFlash > 0) c.globalAlpha = 0.72 + 0.25 * cos(t * 44);
    const trot = p.onFloor ? sin(t * 19) * speed : 0.1 * sin(t * 7);
    joint(c, -9, 8, sin(t * 6) * 0.16 - speed * 0.6);
    c.scale(0.89, 0.79);
    tail(c, false);
    c.restore();
    for (const i of [-1, 1]) {
      joint(c, -4 + 8 * i, 10, 0.1 + speed * 0.83 + i * (0.27 + trot));
      oval(c, 0, 6, 5, 10, '#efdfca', ink);
      oval(c, 2, 15, 6, 2.6, '#e0ac93', ink, 1.2, -0.35);
      c.restore();
    }
    oval(c, -3, 4, 17, 16, wash(c, -10, 31, '#b8a58f', ivory), ink, 1.8, -0.39);
    // Printed haori, wrap collar and knot.
    shape(c, 'M-12 -10 L11 -6 L16 9 Q7 7 1 11 L-16 17 L-23 9 Q-22 -4 -12 -10Z', wash(c, -11, 26, '#e75628', '#8c1916'), ink, 1.5);
    shape(c, 'M-22 7 L-15 14 L-7 10 M-11 -4 Q4 8 10 -3', '', gold, 1.2);
    for (let j = 0; j < 5; j++) oval(c, -13 + cos(j * 1.257) * 2.5, 3 + sin(j * 1.257) * 2.5, 1.1, 1.6, gold, '', 0, j * 1.25);
    joint(c, -9, -9, sin(t * 7) * 0.17 + speed * 0.3);
    c.beginPath();
    c.moveTo(1, -3);
    c.bezierCurveTo(-24, 1, -30, -25 + sin(t * 11) * 8, -54, -15 + cos(t * 9) * 8);
    c.lineTo(-43, -9 + cos(t * 9) * 7);
    c.bezierCurveTo(-28, -20 + sin(t * 11) * 8, -20, 10, 0, 3);
    c.closePath();
    c.fillStyle = vermilion;
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 1.2;
    c.stroke();
    c.restore();
    joint(c, 3, -17, -this.lean * 0.72 + sin(t * 4) * 0.04);
    chin(c, t, false, t % 4.3 < 0.11 || p.hitFlash > 0.17, cut || taut);
    c.restore();
    shape(c, 'M-14 -9 Q-3 -1 15 -7 L12 -2 Q-7 3 -17 -5Z', vermilion, ink, 1.2);
    const swing = cut ? -0.04 - 0.55 * sin(min(PI, p.cleaveTimer * 10)) : taut ? -1.2 + p.cleaveCharge * 0.75 : -0.8 + 0.08 * sin(t * 5);
    joint(c, 19, 4, swing);
    brush(c, cut || p.cleaveCharge > 0.73);
    c.restore();
    joint(c, 1, 3, cut ? -0.32 : 0.08);
    shape(c, 'M0 -4 L12 -5 L15 6 Q11 10 1 8Z', '#ca361d', ink);
    shape(c, 'M10 -4 L12 7', '', gold, 1.7);
    oval(c, 17, 0, 4.7, 3.8, '#ffe7ce', ink);
    c.restore();
    c.restore();
  }
}

// Separate the limbs of the original illustrations at their real hinges. A narrow overdraw
// at the joint keeps the line art continuous at full extension.
type Hinge = [x: number, y: number, outline: string];
const rigs: Hinge[][] = [
  [
    [112, 161, 'M0 150 L72 147 L122 157 L113 196 L86 185 L80 380 H0Z'],
    [142, 140, 'M0 0 H133 L147 151 L119 158 L95 134 L79 162 L65 146 L0 144Z'],
    [218, 205, 'M206 184 L226 185 L251 237 L232 247 L281 384 H154 L159 273 L195 245Z'],
    [255, 193, 'M228 181 L266 168 L312 218 L340 361 H277 L245 228 L236 202Z'],
    [302, 153, 'M288 139 L351 142 L384 103 V325 L334 297 L320 227 L303 184Z'],
    [153, 229, 'M112 269 L134 225 L158 221 L157 270 L154 315 H111Z'],
  ],
  [
    [203, 281, 'M66 232 L138 236 L174 268 L186 273 L162 284 L157 311 L118 343 L72 362 L116 294 L118 274Z'],
    [181, 163, 'M169 160 L179 144 L238 187 L245 232 L193 224Z'],
    [284, 216, 'M276 233 L299 230 L304 245 L301 290 L276 288 L272 258Z'],
  ],
  [
    [107, 156, 'M0 0 H103 L108 152 L124 166 L89 211 L26 245 H0Z'],
    [252, 157, 'M230 0 H385 V253 L306 243 L296 208 L283 191 L254 162Z'],
    [224, 191, 'M214 182 L248 162 L267 167 L288 253 L239 233Z'],
  ],
  [
    [120, 156, 'M0 0 H112 L121 94 L139 137 L125 155 L74 177 L12 133 H0Z'],
    [247, 144, 'M244 0 H385 V155 L273 186 L262 165 L232 149 L227 120 L250 78Z'],
    [268, 235, 'M252 230 L275 222 L290 195 L302 202 L278 238 L268 244 L267 259 L256 255 Q185 354 148 351 Q208 304 248 246 L246 241Z'],
    [108, 185, 'M0 148 L46 142 L74 157 L85 181 L112 187 L118 205 L101 221 L119 234 L91 268 L37 276 H0Z'],
  ],
];
// Path2D exists only in the browser. Keep importing the module safe on the server.
function makeRig() {
  const masks = rigs.map((rig) => rig.map(([, , d]) => new Path2D(d)));
  const trunks = masks.map((parts, act) => {
    const trunk = new Path2D();
    trunk.rect(0, 0, 384, 384);
    parts.forEach((part, i) =>
      trunk.addPath(
        act === 3 && i === 2
          ? new Path2D(
              'M252 230 L273 220 L287 194 L307 202 L278 238 L268 244 L267 259 L256 253 Q194 359 148 351 Q199 306 248 246 L246 241Z',
            )
          : part,
      ),
    );
    return trunk;
  });
  return { masks, trunks };
}
let guardianRig: ReturnType<typeof makeRig> | undefined;
function hingeAngle(act: number, i: number, t: number, prep: number, attack: number) {
  switch (act) {
    case 0:
      return i === 5 ? 0.1 * sin(t * 5) : 0.043 * sin(t * 5 + i * 1.8) + (i < 2 ? -1 : 1) * (0.05 * prep - 0.08 * attack);
    case 1:
      return i === 0 ? 0.09 * sin(t * 5) + 0.065 * prep - 0.11 * attack : 0.05 * sin(t * 6 + i) - 0.07 * prep;
    case 2:
      return i === 2 ? 0.095 * sin(t * 7) + 0.13 * attack : (i === 0 ? 1 : -1) * (0.15 * sin(t * 5.2) + 0.18 * prep - 0.23 * attack);
    default:
      return i < 2
        ? (i === 0 ? 1 : -1) * (0.14 * sin(t * 3.7) + 0.14 * prep - 0.18 * attack)
        : i === 2
          ? 0.04 * sin(t * 4) + 0.59 * prep - 0.42 * attack
          : 0.042 * cos(t * 3.8) + 0.13 * prep - 0.17 * attack;
  }
}

export function guardian(c: C, img: HTMLImageElement, e: Enemy, size: number, t: number) {
  const { masks, trunks } = (guardianRig ??= makeRig());
  const act = e.bossActIndex;
  const wind = e.aiState === 'telegraph' ? 1 - e.aiTimer / max(0.05, e.telegraphMax) : 0;
  const prep = max(0, min(1, wind)),
    attack = e.aiState === 'attack' ? sin(PI * min(1, e.aiTimer / 0.68)) : 0;
  const heat = prep * 0.6 + attack + Number(e.phase >= 2) * 0.34;
  const angle =
    act === 1 ? 0.13 * sin(t * 2.4) + 0.12 * prep - 0.27 * attack : act === 0 ? 0.04 * cos(t * 3) : -0.09 * prep + 0.17 * attack;
  c.save();
  c.rotate(angle + sin(t * 65) * min(0.025, e.hitFlash * 0.4));
  c.scale(size / 384, size / 384);
  c.translate(-192, -192);
  const key = act === 1 ? '#afefff' : act === 3 ? '#fffcc3' : '#ffa048';
  if (act === 0) {
    c.strokeStyle = '#ead6acbc';
    c.lineWidth = 1.8;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(234 + side * 48, 70);
      c.lineTo(234 + side * 270, -1250);
      c.stroke();
    }
  }
  if (act === 1) {
    for (let i = 0; i < 8; i++) {
      const f = (i / 8 + t * 0.46) % 1;
      oval(c, 278 + f * 55 + sin(i * 13) * 41, 220 - f * 200, 2 + (i % 4), 2 + (i % 4), '#9bddf460', '#efffff', 1);
    }
  }
  // Cast the outer limbs behind the torso so they can rotate in and out of silhouette.
  const paint = (i: number) => {
    const [x, y] = rigs[act][i];
    joint(c, x, y, hingeAngle(act, i, t, prep, attack));
    c.scale(1.015, 1.015);
    c.translate(-x, -y);
    c.clip(masks[act][i]);
    c.drawImage(img, 0, 0, 384, 384);
    c.restore();
  };
  // Underpaint surfaces that were covered in the original pose.
  if (act === 0) {
    for (const [x, y] of [
      [102, 165],
      [140, 144],
      [220, 195],
      [248, 182],
      [299, 150],
      [150, 227],
    ])
      oval(c, x, y, 9, 10, '#361f17', '#77532c');
  } else if (act === 1) {
    shape(
      c,
      'M72 319 Q110 296 172 278 L189 302 Q132 340 72 319Z M163 160 Q192 170 224 139 L274 200 L301 235 L282 266 L254 244 L220 184 L174 188Z',
      wash(c, 136, 178, '#9aa7ba', '#324663'),
      '',
    );
  } else if (act === 3) {
    shape(c, 'M197 279 L234 232 L264 250 L241 285 L232 299 L212 301Z', wash(c, 250, 46, '#343538', '#5d4f3d'), '');
    shape(c, 'M202 298 L241 253 L253 254 L223 296Z', '#3c3634', '#877455', 1.6);
    oval(c, 231, 294, 12, 11, '#678076', '#473821');
    shape(c, 'M110 187 L132 182 L122 209 L88 213Z', '#427362', '#1f2221');
    oval(c, 263, 234, 10, 10, '#698472', ink);
  }
  const cut = act >= 2 ? 2 : rigs[act].length;
  for (let i = 0; i < cut; i++) paint(i);
  c.save();
  c.clip(trunks[act], 'evenodd');
  c.drawImage(img, 0, 0, 384, 384);
  c.restore();
  for (let i = cut; i < rigs[act].length; i++) paint(i);
  c.globalAlpha *= 0.82;
  if (act === 0) {
    for (const [x, y] of [
      [130, 179],
      [157, 177],
      [143, 192],
      [175, 174],
    ])
      glow(c, x, y, 7 + heat * 9, '#ffb935');
    for (const [x, y] of [
      [47, 253],
      [127, 265],
      [181, 278],
      [274, 232],
    ]) {
      if (heat > 0.2) glow(c, x, y, 11 + 18 * heat, '#ffd760ae');
    }
  } else if (act === 1) {
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(57, 166);
      c.bezierCurveTo(7, 149, -25, 206, -45, 174 + 17 * sin(t * 5 + side));
      c.bezierCurveTo(-68, 125 + side * 40, -4, 114 + side * 26, -19, 110 + side * 36);
      c.lineCap = 'round';
      c.strokeStyle = '#273d58';
      c.lineWidth = 3.5;
      c.stroke();
      c.strokeStyle = '#fff6de';
      c.lineWidth = 1.75;
      c.stroke();
    }
    glow(c, 96, 143, 9 + heat * 18, key);
  } else if (act === 2) {
    glow(c, 155, 238, 45 + 26 * heat + 6 * sin(t * 10), '#ff7f27');
    for (const x of [139, 183]) glow(c, x, 139, 14 + heat * 15, '#ff9432');
    for (let i = 0; i < 4; i++) {
      const f = (i / 4 + t * 0.53) % 1;
      c.globalAlpha = 0.38 * (1 - f);
      oval(c, 252 + f * 41 + sin(t * 6 + i) * 10, 90 - f * 90, 9 + f * 18, 8 + f * 16, ivory);
    }
  } else {
    glow(c, 174, 128, 14 + heat * 20, '#fffda7');
    if (e.phase > 1) {
      c.strokeStyle = '#fbdb7fbf';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(199, 101, 88, -1, (t * 3) % TAU);
      c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * PI) / 4 + t * 0.75;
        glow(c, 199 + cos(a) * 85, 101 + sin(a) * 85, 8, key);
      }
    }
  }
  c.restore();
}

function diamond(c: C, x: number, y: number, size: number, col: string) {
  joint(c, x, y, PI / 4);
  c.fillStyle = col;
  c.strokeStyle = ink;
  c.lineWidth = 1.3;
  c.fillRect(-size / 2, -size / 2, size, size);
  c.strokeRect(-size / 2, -size / 2, size, size);
  c.restore();
}
function dashedArc(c: C, x: number, y: number, r: number, t: number, color: string) {
  c.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (PI / 2) * i + t;
    c.moveTo(x + r * cos(a), y + r * sin(a));
    c.arc(x, y, r, a, a + 0.84);
  }
  c.strokeStyle = '#191324cb';
  c.lineWidth = 5.1;
  c.stroke();
  c.strokeStyle = color;
  c.lineWidth = 2.4;
  c.stroke();
}

export function guides(c: C, s: Game, t: number) {
  const p = s.player;
  if (s.phase !== 'playing') return;
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  if (isTrial(s)) {
    const target = trialTarget(s);
    dashedArc(c, target.x, target.y, 48 + 3 * sin(t * 5), t * 1.6, '#ffef91');
    diamond(c, target.x, target.y - 56, 20, '#fff1a7');
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.font = 'bold 14px system-ui';
    c.fillText(String(s.trialStep + 1), target.x, target.y - 51);
  }
  if (p.preview && (p.transferCd <= 0 || !p.tetherActive)) {
    const { x, y } = p.preview;
    c.globalAlpha = p.tetherActive ? 0.75 : 1;
    dashedArc(c, x, y, 35 + 1.6 * cos(t * 6), -t * 1.3, '#9cffff');
    if (!p.tetherActive) {
      c.setLineDash([2, 8]);
      c.beginPath();
      c.moveTo(p.x, p.y);
      c.lineTo(x, y);
      c.strokeStyle = '#15162bab';
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = '#b1f6ffc9';
      c.lineWidth = 1.7;
      c.stroke();
      c.setLineDash([]);
    }
    c.globalAlpha = 1;
  }
  if (p.tetherActive || p.focusActive) {
    const tier = p.tetherActive ? cutGrade(p.cleaveCharge) : 1;
    const active = tier === 2;
    const color = active ? '#ffe973' : tier === 1 ? '#fff8d5' : '#ffb29a';
    // A near-term release vector. Short strokes stay short on purpose; terrain can deflect longer arcs.
    const len = active ? 237 : tier === 1 ? 179 : 90;
    joint(c, p.x, p.y, p.launchAngle);
    c.beginPath();
    c.moveTo(44, 0);
    c.lineTo(len - 9, 0);
    c.lineWidth = 5.2;
    c.strokeStyle = '#24111bb8';
    c.stroke();
    c.setLineDash(active ? [8, 6] : [3, 7]);
    c.lineDashOffset = -t * 42;
    c.strokeStyle = color;
    c.lineWidth = active ? 3.25 : 2.3;
    c.stroke();
    c.setLineDash([]);
    c.translate(len, 0);
    shape(c, 'M-16 -7 L4 0 L-16 7 L-12 0Z', color, ink, 1.5);
    c.restore();
  }
  c.restore();
}

export function timing(c: C, s: Game, t: number) {
  const p = s.player;
  if (!p.tetherActive) return;
  const tier = cutGrade(p.cleaveCharge);
  const active = tier === 2;
  c.save();
  c.translate(p.x, p.y);
  const arc = (r: number, a: number, b: number, lineWidth: number, color: string) => {
    c.strokeStyle = color;
    c.lineWidth = lineWidth;
    c.beginPath();
    c.arc(0, 0, r, TAU * a - PI * 0.5, TAU * b - PI * 0.5);
    c.stroke();
  };
  arc(47, 0, 1, 6, '#1e171b9c');
  arc(47, 0.74, 1, 4, '#ffca57');
  arc(47, 0, p.cleaveCharge, 4, active ? '#fff9ae' : tier ? '#fff9ea' : '#ff8965');
  for (const f of [0, 0.49, 0.74]) diamond(c, sin(f * TAU) * 47, -cos(f * TAU) * 47, f === 0.74 ? 7 : 4, f === 0.74 ? gold : ivory);
  if (active) {
    arc(52, 0, 1, 2, '#ffe273');
    arc(55, 0, 1, 1, '#ffe273c5');
    const offsetX = max(0, 64 - p.x) - max(0, p.x - 1216);
    const offsetY = p.y > 590 ? -69 : 69;
    joint(c, offsetX, offsetY, -0.03);
    c.scale(1 + 0.035 * sin(t * 35), 1 + 0.035 * sin(t * 35));
    shape(c, 'M-52 -13 L51 -13 L47 0 L52 13 H-53 L-48 1Z', '#ffe68a', '#241717', 2);
    c.font = '900 14px system-ui';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#28181b';
    c.fillText('RELEASE', 0, 0);
    c.restore();
  }
  c.restore();
}

export function atmosphere(c: C, s: Game, t: number) {
  const steam = s.actIndex === 2;
  c.save();
  // Clouds in front of the distant architecture use different speeds and parallax.
  for (let i = 0; i < 5; i++) {
    const x = ((i * 603 + t * (10 + i * 4)) % 2060) - 390 - s.player.x * 0.037;
    const y = 320 + sin(i * 4 + t * 0.29) * 195;
    joint(c, x, y, 0.02 * sin(i));
    c.scale(1, 0.12);
    const r = 420 - 22 * i;
    const mist = c.createRadialGradient(0, 0, 0, 0, 0, r);
    mist.addColorStop(0, steam ? '#ffb07835' : '#fff1d72c');
    mist.addColorStop(1, '#eaeafb00');
    oval(c, 0, 0, r, r, mist);
    c.restore();
  }
  // Brass spangles, ink ashes, and petals are spread over the whole frame from time zero.
  for (let i = 0; i < 53; i++) {
    const back = i % 3 === 0;
    const x = ((i * 467 + sin(i + t * 1.45) * 19 + ((t * (back ? 11 : 37)) % 1420)) % 1420) - 67 - s.player.x * 0.018;
    const y = ((i * 793 + sin(x * 0.023) * 14 + t * (back ? 15 : 41)) % 780) - 52;
    c.globalAlpha = (back ? 0.22 : 0.52) + 0.17 * sin(i + t * 2.2);
    oval(
      c,
      x,
      steam ? 679 - y : y,
      back ? 1.1 : 2.9,
      0.35 + abs(1.12 * cos(t * 2 + i)),
      steam ? '#ffd367' : s.actIndex === 1 ? '#dcffff' : s.actIndex === 3 ? '#fff29b' : '#ffcfb3',
      '',
      0,
      i + t * 2.6,
    );
  }
  c.restore();
  if (s.actIndex !== 0) return;
  // Bamboo in the near margins. Darken the corners while leaving the arena centre open.
  for (const side of [-1, 1]) {
    joint(c, (side < 0 ? 1283 : -3) - s.player.x * 0.012, 680, 0.058 * side + sin(t * 0.84 + side) * 0.02);
    c.scale(side, 1);
    c.globalAlpha = 0.61;
    for (let n = 0; n < 6; n++) {
      c.fillStyle = '#101a20';
      c.fillRect(-9, 0, 16, -112);
      c.fillStyle = '#2c3532';
      c.fillRect(3, 0, 2, -112);
      c.fillStyle = '#101a20';
      c.fillRect(-10, -115, 19, 3);
      joint(c, 1, -112, -0.25 + sin(t * 1.4 + n) * 0.07);
      shape(
        c,
        'M0 0 Q35 -48 68 -44 Q48 -45 32 -36 L52 -30 Q22 -33 0 0 M16 -18 Q38 -28 87 4 Q39 -21 16 -18 M30 -32 Q31 -65 61 -74 Q44 -60 30 -32',
        '#111724',
        '',
      );
      c.restore();
      c.translate(0, -116);
    }
    c.restore();
  }
}
export function eaves(c: C, s: Game) {
  c.save();
  c.translate(0, 678);
  c.fillStyle = wash(c, 0, 96, s.act.deckTop, '#100f16');
  c.fillRect(-24, -5, 1328, 118);
  const oak = wash(c, -2, 22, '#814330', '#331919');
  const brass = wash(c, 0, 22, '#ffe4a2', '#824023');
  const roof = wash(c, 15, 35, '#494349', '#15111a');
  for (let i = -1; i <= 29; i++) {
    c.save();
    c.translate(i * 46, 0);
    shape(c, 'M-18 35 L-12 10 H12 L18 35 V82 H-18Z', oak, '#120f16', 2);
    shape(c, 'M-24 31 L-19 9 H20 L24 31 Q0 46 -24 31', roof, '#15101b', 1.6);
    oval(c, 21, 29, 8, 8, '#31212a', brass, 1.3);
    oval(c, 21, 29, 3, 3, brass);
    c.restore();
  }
  c.fillStyle = s.act.deckTrim;
  c.fillRect(-12, 0, 1310, 7);
  c.fillStyle = brass;
  c.fillRect(-12, 0, 1310, 2);
  c.fillRect(-12, 7, 1310, 2);
  c.fillStyle = wash(c, 8, 49, '#00000024', '#0a0f19c8');
  c.fillRect(-12, 8, 1310, 92);
  c.restore();
}
export function inkTrail(c: C, trail: { x: number; y: number; focus: boolean; cleaving: boolean }[]) {
  if (trail.length < 3) return;
  c.save();
  c.lineJoin = 'round';
  // Continuous tapered brush bands avoid a string of dots at high launch speeds.
  const n = trail.length;
  const rows = trail.map((q, i) => {
    const a = trail[max(0, i - 1)],
      b = trail[min(n - 1, i + 1)];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const w = (1 - i / n) * (q.cleaving ? 15 : 6);
    return { x: q.x, y: q.y, nx: ((b.y - a.y) / d) * w, ny: ((a.x - b.x) / d) * w };
  });
  const fill = (lo: number, hi: number, col: string) => {
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rows[i];
      c.lineTo(a.x + a.nx * lo, a.y + a.ny * lo);
    }
    for (let i = n - 1; i >= 0; i--) {
      const a = rows[i];
      c.lineTo(a.x + a.nx * hi, a.y + a.ny * hi);
    }
    c.closePath();
    c.fillStyle = col;
    c.fill();
  };
  fill(-0.84, 0.94, '#160f19a9');
  fill(-0.61, 0.24, trail[0].cleaving ? '#f4b83cbd' : trail[0].focus ? '#8ecde5c9' : '#de493fce');
  fill(0.57, 0.66, '#ffebadae');
  fill(-1.12, -1.06, '#1a101dcc');
  if (trail[0].cleaving) {
    fill(-0.49, -0.29, '#fff8cbf6');
    fill(1.03, 1.14, '#ffd964c9');
  }
  c.restore();
}

export function projectile(c: C, kind: string, r: number, color: string, t: number) {
  if (kind === 'crane') {
    const flap = sin(t * 17);
    c.scale(r * 0.112, r * 0.112);
    c.save();
    c.scale(1, 0.78 + flap * 0.36);
    shape(c, 'M-11 5 L-16 -15 L2 1 L1 6Z', color, ink, 1);
    shape(c, 'M-8 1 L-6 -17 L2 3Z', ivory, ink, 1);
    c.restore();
    shape(c, 'M-20 -1 L-4 1 L8 -1 L12 -7 L19 -3 L13 -4 L8 5 L-1 7Z', color, ink, 1.2);
    shape(c, 'M-6 3 L4 0 L-5 11Z', ivory, ink, 0.75);
  } else if (kind === 'wave') {
    c.scale(r / 21, r / 21);
    shape(c, 'M-14 -20 Q22 -24 21 -5 Q25 16 -9 25 Q7 16 9 3 Q10 -12 -14 -20', color, ink);
    shape(c, 'M-15 -19 Q0 -20 -7 -13 Q2 -18 3 -9 Q5 -16 11 -6 Q12 -12 18 -9 Q10 -26 -15 -19 M14 -5 Q22 8 4 17 Q17 6 14 -5', ivory, '');
  } else if (kind === 'enemy_orb') {
    c.scale(r / 10, r / 10);
    shape(c, 'M-18 -3 Q-10 -8 -2 -7 Q9 -11 10 0 Q7 13 -3 8 L-13 4 L-7 1Z', '#ff4934', '#340c18', 2);
    oval(c, 1, 0, 6, 6, '#ffbb57', ivory, 1.8);
    oval(c, 2, -1, 3, 3, '#fffcea');
  } else {
    c.scale(r / 8, r / 8);
    shape(c, 'M16 0 L-9 -6 L-3 0 L-9 6Z', color, ivory, 1.3);
  }
}

export function encounter(c: C, s: Game, t: number) {
  if (s.chamberKind === 'rescue') {
    const a = s.anchors[5],
      hp = s.lanternGuard;
    c.save();
    c.translate(a.x, a.y);
    const color = hp > 1 ? '#ffdf69' : '#ff8260';
    if (hp) {
      glow(c, 0, 0, 75, '#ffdc6c8a');
      dashedArc(c, 0, 0, 42 + sin(t * 4), t * 0.57, color);
    }
    c.fillStyle = '#180e17ec';
    c.beginPath();
    c.roundRect(-44, 44, 88, 21, 9);
    c.fill();
    c.fillStyle = color;
    c.textAlign = 'center';
    c.font = 'bold 13px system-ui';
    c.fillText(hp ? 'Guard ' + hp + ' / 5' : 'Unlit', 0, 59);
    c.restore();
  }
  if (s.chamberKind !== 'storm' || s.player.focusActive) return;
  const p = s.player;
  c.save();
  // Two moving washes leave a breathing aperture. The launch path and projectiles
  // stay above the wash so the player can always read the threats immediately ahead.
  const x = p.x + 22 * sin(t * 1.7),
    y = p.y + 16 * cos(t * 1.9);
  const radius = 526 + 46 * sin(t * 1.25);
  const dark = c.createRadialGradient(x, y, 165, x, y, radius);
  dark.addColorStop(0, '#0c0e1700');
  dark.addColorStop(0.58, '#090d1ccf');
  dark.addColorStop(1, '#060819ef');
  c.fillStyle = dark;
  c.fillRect(-24, 0, 1330, 679);
  for (let i = 0; i < 9; i++) {
    const a = (i * TAU) / 9 + t * 0.26,
      r = 410 + sin(t * 2 + i * 2.4) * 60;
    const cx = x + r * cos(a),
      cy = y + r * sin(a);
    const fog = c.createRadialGradient(cx, cy, 0, cx, cy, 176);
    fog.addColorStop(0, '#261f3992');
    fog.addColorStop(0.7, '#12112673');
    fog.addColorStop(1, '#050b1d00');
    oval(c, cx, cy, 176, 176, fog);
  }
  c.restore();
}
