import { type Passage, buoyY } from './kelong-passage';
import { rites, nudge, spot, price, hurdle } from './kelong-game';
import { coast, tides, moveName, weapons } from './kelong-logbook';
import {
  type Save,
  type Hunt,
  type Point,
  clock,
  prompt,
  open,
  target,
  tight,
  boundLine,
  coaching,
  ray,
  twin,
  radius,
  rippleRadius,
  lockFrames,
  distance,
  floor,
} from './kelong-game';
type C = CanvasRenderingContext2D;
export type Paint = Record<string, HTMLImageElement>;
export const asset = (n: string) => '/kelong/' + n + '.webp';
export async function load() {
  const paint: Paint = {};
  await Promise.all(
    [
      ['crew', 12],
      ['attack', 8],
      ['monster', 8],
      ['sea', 3],
      ['item', 9],
      ['gear', 9],
      ['sail', 9],
      ['day-run', 1],
      ['evening-run', 1],
    ].flatMap(([k, len]) =>
      Array.from({ length: Number(len) }, async (_, i) => {
        const name = String(k) + (Number(len) === 1 ? '' : i),
          image = new Image();
        image.src = asset(name);
        paint[name] = image;
        await image.decode();
      }),
    ),
  );
  return paint;
}
const gold = '#ffcb58',
  white = '#fff3cb',
  sea = '#67ffdc',
  ink = '#072e34',
  red = '#fa5638';
const { PI, cos, sin } = Math,
  tau = PI * 2;
function ellipse(c: C, x: number, y: number, r: number, h: number, fill: string, stroke = '', width = 1) {
  c.beginPath();
  c.ellipse(x, y, Math.max(0, r), Math.max(0, h), 0, 0, tau);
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
function line(c: C, x: number, y: number, x1: number, y1: number, col: string, w = 2) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x1, y1);
  c.stroke();
}
function panel(c: C, x: number, y: number, w: number, h: number, bg = ink + 'eb') {
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(x, y, w, h, 9);
  c.fill();
}
function text(
  c: C,
  msg: string,
  x: number,
  y: number,
  font = 19,
  col = white,
  align: CanvasTextAlign = 'center',
  stroke = false,
) {
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.font = 'bold ' + font + 'px "Trebuchet MS",sans-serif';
  c.fillStyle = col;
  if (stroke) {
    c.lineWidth = 5;
    c.strokeStyle = '#082c33';
    c.strokeText(msg, x, y);
  }
  c.fillText(msg, x, y);
}
function bar(c: C, x: number, y: number, w: number, h: number, ratio: number, color: string) {
  c.fillStyle = '#061d28';
  c.fillRect(x, y, w, h);
  c.fillStyle = color;
  c.fillRect(x, y, w * floor(ratio, 0, 1), h);
  c.fillStyle = '#ffffff4f';
  c.fillRect(x, y, w * floor(ratio, 0, 1), 2);
}
function sprite(c: C, img: HTMLImageElement, x: number, y: number, size: number, flip = false, angle = 0) {
  const r = size / Math.max(img.naturalWidth, img.naturalHeight);
  const w = img.naturalWidth * r,
    h = img.naturalHeight * r;
  c.save();
  c.translate(x, y - h * 0.45);
  c.rotate(angle);
  if (flip) c.scale(-1, 1);
  c.drawImage(img, -w / 2, -h * 0.55, w, h);
  c.restore();
}
function waterline(c: C, img: HTMLImageElement, x: number, y: number, size: number, t: number, flip = false) {
  c.save();
  c.globalAlpha = 0.17;
  // Small reflected strips wobble independently as the current changes.
  const w = size * Math.min(1, img.naturalWidth / img.naturalHeight);
  for (let j = 0; j < 7; j++) {
    const sy = img.naturalHeight * (0.89 - j * 0.108);
    c.save();
    c.translate(x + sin(j + t * 0.06) * j, y + j * size * 0.036);
    c.scale(flip ? -1 : 1, -1);
    c.drawImage(img, 0, sy, img.naturalWidth, img.naturalHeight * 0.105, -w / 2, -size * 0.04, w, size * 0.04);
    c.restore();
  }
  c.restore();
  ellipse(c, x, y - 4, size * 0.41, size * 0.105, '#00253069');
  ellipse(c, x, y - 2, size * 0.47 + sin(t * 0.07) * 3, size * 0.13, '', '#edfff48a', 1.5);
}
function danger(c: C, h: Hunt) {
  const { b } = h,
    m = b.move;
  const locked = b.timer < lockFrames(h),
    r = radius(m);
  const col = locked ? '#ffccc4' : '#ffd89b';
  const fill = locked ? '#ed331b89' : '#f054263e';
  if (b.phase === 'active' && m === 'wave') {
    ellipse(c, b.x, b.y, rippleRadius(h), rippleRadius(h), '', '#a8f7edb0', 32);
    ellipse(c, b.x, b.y, rippleRadius(h) + 14, rippleRadius(h) + 14, '', '#fffddd', 5);
  }
  const shape = (d: Point) => {
    ellipse(c, d.x, d.y, r, r, fill, red, 7);
    ellipse(c, d.x, d.y, r, r, '', col, 2);
    if (b.phase === 'tell') {
      const progress = 1 - b.timer / b.duration;
      ellipse(c, d.x, d.y, r * progress, r * progress, '', '#fffbaa88', 2);
    }
  };
  if (b.phase === 'active' && m === 'twin' && b.duration - b.timer < 21) shape(twin(h));
  if (b.phase !== 'tell') return;
  if (m === 'rush') {
    c.save();
    c.translate(b.x, b.y);
    c.rotate(ray(h));
    c.fillStyle = fill;
    c.strokeStyle = col;
    c.lineWidth = 3;
    c.beginPath();
    c.roundRect(-r, -r, distance(b, b.aim) + 2 * r, 2 * r, r);
    c.fill();
    c.stroke();
    for (let x = 50; x < distance(b, b.aim) + 42; x += 54) {
      line(c, x, -17, x + 20, 0, col, 5);
      line(c, x, 17, x + 20, 0, col, 5);
    }
    c.restore();
  } else if (m === 'pulse') {
    c.fillStyle = fill;
    c.beginPath();
    c.rect(0, 0, 1280, 720);
    c.arc(b.x, b.y, r, 0, tau);
    c.fill('evenodd');
    ellipse(c, b.x, b.y, r, r, '#42ffc525', sea, 5);
  } else if (m === 'spit' || m === 'fury') {
    const n = m === 'spit' ? 5 : 14 + h.tier * 2;
    for (let j = 0; j < n; j++) {
      const a = ray(h) + (n === 5 ? (j - 2) * 0.27 : (j * tau) / n);
      line(c, b.x, b.y, b.x + cos(a) * 740, b.y + sin(a) * 740, fill, 22);
      line(c, b.x, b.y, b.x + cos(a) * 740, b.y + sin(a) * 740, col, 1.5);
    }
  } else if (m === 'twin') {
    shape(b.aim);
    shape(twin(h));
  } else if (m === 'wave') {
    ellipse(c, b.x, b.y, 103, 103, fill, col, 4);
  } else shape(m === 'sweep' ? b : b.aim);
}
function crew(c: C, h: Hunt, a: Paint, friend: boolean) {
  const { t, p, e, b } = h;
  const at = friend ? e : p;
  const run = friend ? e.run : p.walk;
  const leap = friend ? 0 : sin((p.vault / 20) * PI) * 85 + sin((p.aero / 28) * PI) * 43;
  const strike = friend ? h.line.post >= 0 || e.cast > 0 : p.slash > 0 || p.skill > 8 || leap > 0;
  const frame = strike ? 2 : run && run % 18 > 6 ? 1 : 0;
  const img = a['crew' + ((friend ? 3 : p.weapon) * 3 + frame)];
  const size = (friend ? 96 : 115) * (1 + at.y * 0.00009) * (frame === 2 ? 1.16 : 1);
  const flip = at.face < 0;
  waterline(c, img, at.x, at.y, size, t, flip);
  const y = at.y - leap - (run ? Math.abs(sin(run / 5)) * 8 : 1 + sin(t * 0.056) * 1.6);
  const strikeAngle = !friend && p.slash ? sin((PI * p.slash) / (p.weapon === 1 ? 10 : 16)) * 0.26 : 0;
  const lean = friend ? 0.045 * sin(t * 0.05) : p.stun ? 0.21 : p.charge ? -0.21 : p.skill ? 0.14 : strikeAngle;
  c.save();
  if (!friend && p.inv > 0 && h.t % 6 < 3) c.globalAlpha = 0.54;
  if (!friend && p.charge >= 43) {
    c.shadowColor = '#ffcf32';
    c.shadowBlur = 18;
  }
  sprite(c, img, at.x, y, size, flip, lean * at.face);
  c.restore();
  if (friend) return;
  // A carried plate follows the wind-up and vault. The iron wok swings
  // in front to cover Dora for the last few frames of her landing.
  if (h.s.armour >= 0) {
    const guard = h.s.armour === 0 && (p.vault > 0 || p.inv > 0 || p.guard > 0);
    const plateSize = guard ? 71 : h.s.armour === 0 ? 41 : 30;
    const side = guard ? 1 : -1;
    sprite(
      c,
      a['gear' + h.s.armour],
      p.x + side * 29 * p.face,
      y - 13 + sin(t * 0.1) * 3,
      plateSize,
      flip,
      lean + p.face * 0.16,
    );
  }
  if (p.guard > 0 || (h.s.armour === 0 && p.inv > 0)) {
    ellipse(c, p.x, y - 47, 56, 59, '#82ebff33', sea, 4);
  }
  if (p.charge) bar(c, p.x - 34, p.y + 7, 68, 6, p.charge / 43, p.charge >= 43 ? gold : white);
  if (p.slash || p.skill > 13) {
    const d = Math.atan2(b.y - p.y, b.x - p.x);
    if (p.weapon === 2) {
      const len = Math.min(465, distance(p, b));
      line(c, p.x, y - 50, p.x + cos(d) * len, p.y + sin(d) * len - 64, ink, 6);
      line(c, p.x, y - 50, p.x + cos(d) * len, p.y + sin(d) * len - 64, gold, 3);
    } else {
      const wind = 1 - p.slash / (p.weapon === 1 ? 10 : 16);
      c.save();
      c.translate(p.x, y - 39);
      c.rotate(d + (p.combo % 2 ? 1 : -1) * (wind - 0.5) * 1.7);
      for (let k = 0; k < 4; k++) {
        c.beginPath();
        c.arc(0, 0, (p.weapon === 0 ? 145 : 107) + k * 6, -1.13 + k * 0.13, 1.17 - k * 0.17);
        c.strokeStyle = [gold, '#fa7144', white, '#fff0bc72'][k];
        c.lineWidth = k === 2 ? 7 : 3;
        c.stroke();
      }
      c.restore();
    }
  }
  text(c, '▼', p.x, y - 110, 17, '#fffabb', 'center', true);
}
function giant(c: C, h: Hunt, a: Paint) {
  const { b, t } = h;
  const tell = b.phase === 'tell',
    active = b.phase === 'active',
    down = b.phase === 'down';
  const image = a[(active || down ? 'attack' : 'monster') + h.i];
  const scale = (h.i === 7 ? 291 : h.i === 3 ? 218 : 242) * (h.tier === 2 ? 1.1 : 1);
  const flip = b.face > 0;
  const lift = h.i === 3 ? 21 + 12 * sin(t * 0.079) : b.phase === 'stalk' ? 5 * Math.abs(sin(t * 0.13)) : 0;
  const soar = tell && b.move === 'dive' ? sin((1 - b.timer / b.duration) * PI * 0.75) * 138 : 0;
  const surge = active ? sin((1 - b.timer / b.duration) * PI) : 0;
  const top = b.y - lift - soar + 14 * surge;
  waterline(c, image, b.x, b.y, scale, t, flip);
  c.save();
  if (b.hit > 3) c.filter = 'brightness(2.25)';
  if (tell || b.raged || h.tier === 2) {
    c.shadowColor = tell ? red : b.raged ? '#ffb52f' : '#bc75ff';
    c.shadowBlur = 17;
  }
  sprite(
    c,
    image,
    b.x + surge * b.face * 25,
    top + 19 + sin(t * 0.052) * 5,
    scale * (1 + surge * 0.105),
    flip,
    (down ? 0.28 : tell ? -(1 - b.timer / b.duration) * 0.14 : sin(t * 0.051) * 0.041) * b.face,
  );
  c.restore();
  if (b.broken) {
    bar(c, b.x - 50, b.y + 16, 100, 7, b.broken / 295, gold);
    text(c, 'OPEN', b.x, b.y + 37, 14, gold, 'center', true);
  }
  if (h.mode === 'coast') {
    panel(c, b.x - 99, b.y + 19, 198, 45);
    text(c, coast[h.i].name, b.x, b.y + 42, 19);
  }
}
function effects(c: C, h: Hunt) {
  for (const f of h.fx) {
    const r = f.age / f.life;
    c.save();
    c.globalAlpha = Math.min(1, (1 - r) * 3.3);
    if (f.kind === 'splash' && !h.s.quiet) {
      ellipse(c, f.x, f.y, 9 + 65 * r * f.size, 4 + 21 * r * f.size, '', '#d8fff6', 3 * (1 - r));
      for (let j = 0; j < 10; j++) {
        const d = (j * tau) / 10,
          x = f.x + cos(d) * 59 * r * f.size,
          y = f.y + sin(d) * 24 * r * f.size - (32 + (j % 3) * 10) * sin(PI * r) * f.size;
        line(c, x, y, x + cos(d) * 3, y + 7, j % 2 ? '#8ce8db' : '#fffde2', 3);
      }
    } else if (f.kind === 'flash' || f.kind === 'hit') {
      for (let j = 0; j < 10; j++) {
        const d = (j * tau) / 10;
        line(
          c,
          f.x + cos(d) * 34 * r,
          f.y + sin(d) * 34 * r,
          f.x + cos(d) * 72 * r * f.size,
          f.y + sin(d) * 72 * r * f.size,
          j % 2 ? gold : white,
          3,
        );
      }
    }
    if (f.text)
      text(
        c,
        f.text,
        floor(f.x, 110, 1170),
        Math.max(132, f.y - 72 - r * 53),
        f.kind === 'hit' ? Math.round(29 * f.size) : 22,
        f.kind === 'ouch' ? '#ff937c' : f.kind === 'guard' ? sea : gold,
        'center',
        true,
      );
    c.restore();
  }
}
function hud(c: C, h: Hunt, pad: boolean, a: Paint) {
  const { p, b, s } = h,
    info = coast[h.i];
  const key = (a: string, b: string) => (pad ? b : a);
  if (h.mode === 'coast') {
    panel(c, 29, 25, 454, 78);
    text(c, info.ground, 52, 52, 28, white, 'left');
    text(
      c,
      tides[h.tier] +
        '   /   ' +
        (h.tier === 2 ? 'Storm hunt' : s.bottles[h.id] ? 'Log found' : 'Search for a chest'),
      52,
      82,
      17,
      sea,
      'left',
    );
    panel(c, 420, 631, 440, 60);
    text(c, key('E', 'Y') + '   •   ' + prompt(h), 640, 662, 25, gold);
    if (h.i > 0) text(c, '‹  West', 88, 282, 18, white, 'center', true);
    if (h.i < 7 && open(s, h.i + 1)) text(c, 'East  ›', 1190, 344, 18, white, 'center', true);
    return;
  }
  panel(c, 23, 19, 370, 92);
  text(c, 'DORA', 44, 44, 18, gold, 'left');
  text(c, p.health + ' / ' + p.max, 375, 44, 18, white, 'right');
  bar(c, 44, 60, 331, 14, p.health / p.max, p.health < p.max * 0.36 ? red : sea);
  const notch = 44 + price(h) * 3.31;
  bar(c, 44, 82, 331, 8, p.tech / 100, gold);
  line(c, notch, 80, notch, 93, ink);
  if (s.armour !== -1) sprite(c, a['gear' + s.armour], 129, 57, 31);
  if (s.pact !== -1) sprite(c, a['monster' + s.pact], 176, 57, 39);
  panel(c, 424, 19, 497, 92);
  text(c, info.name, 444, 43, 22, white, 'left');
  text(c, b.raged ? 'FURIOUS' : tides[h.tier], 900, 43, 16, b.raged ? '#ff9865' : gold, 'right');
  bar(c, 444, 62, 456, 12, b.hp / b.max, '#eb6744');
  const limit = hurdle(h);
  if (limit > 0) line(c, 444 + 456 * limit, 58, 444 + 456 * limit, 78, white, 2);
  const m =
    b.phase === 'tell'
      ? moveName[b.move] + '   •   ' + (b.timer < lockFrames(h) ? 'LOCKED' : 'watch')
      : b.phase === 'down'
        ? 'Stunned'
        : info.weak;
  text(c, m, 444, 92, 16, b.phase === 'tell' ? gold : white, 'left');
  text(c, clock(h.frames), 900, 92, 17, sea, 'right');
  if (b.phase === 'tell') bar(c, 444, 101, 456, 4, 1 - b.timer / b.duration, gold);
  panel(c, 950, 19, 307, 92);
  const tension = h.line.tension;
  text(c, key('K', 'LT') + '  •  ENZO', 969, 44, 17, gold, 'left');
  text(
    c,
    h.line.wait
      ? 'Reset ' + Math.ceil(h.line.wait / 60) + 's'
      : h.line.post < 0
        ? 'Send line'
        : boundLine(h)
          ? Math.round(tension) + '%'
          : 'Running…',
    1239,
    44,
    17,
    white,
    'right',
  );
  bar(c, 969, 61, 270, 12, 1, '#1b5555');
  c.fillStyle = '#cca348';
  c.fillRect(969 + target(h) * 2.7, 61, (91 - target(h)) * 2.7, 12);
  c.fillStyle = red;
  c.fillRect(1217, 61, 22, 12);
  c.fillStyle = white;
  c.fillRect(968 + 2.7 * tension, 58, 4, 18);
  text(
    c,
    tight(h) ? 'TIGHT  •  ease off' : h.line.post < 0 ? 'Hold to reel' : 'Gold on impact',
    969,
    92,
    16,
    tight(h) ? gold : white,
    'left',
  );
  text(c, h.e.rescues ? '1 rescue' : 'Solo', 1239, 92, 16, sea, 'right');
  if (p.combo >= 3) text(c, p.combo + ' HITS', 45, 144, 24, gold, 'left', true);
  if (h.rite) {
    riteHud(c, h, pad);
    return;
  }
  if (h.logLife || s.tutorial) {
    const help = coaching(h);
    const msg = pad
      ? help
          .replace('Space', 'A')
          .replace(/\bK\b/g, 'LT')
          .replace(/\bJ\b/g, 'X')
          .replace(/\bL\b/g, 'RB')
          .replace(/\bU\b/g, 'B')
      : help;
    panel(c, 333, 594, 614, 39, '#072e34dc');
    text(c, msg, 640, 614, 18, white);
  }
  panel(c, 220, 650, 840, 53);
  text(c, key('J', 'X') + '   ' + weapons[p.weapon].short, 325, 677, 20, white);
  text(c, key('Space', 'A') + '   Vault', 515, 677, 20, p.rest ? '#92aeae' : sea);
  text(c, key('L', 'RB') + '   ' + weapons[p.weapon].skill, 745, 677, 20, p.tech < price(h) ? '#92aeae' : gold);
  sprite(c, a.gear8, 864, 695, 37);
  text(c, key('U', 'B') + '   Lunch ×' + p.meal, 964, 677, 20, white);
}
export function paint(c: C, h: Hunt, a: Paint, pad: boolean) {
  const { p, b, t, e, s } = h;
  const shore = a['sea' + coast[h.i].island];
  c.save();
  const j = s.quiet ? 0 : h.shake * 0.52;
  c.translate(cos(t * 2) * j, sin(t * 3.3) * j);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.drawImage(shore, -7, -7, 1294, 734);
  if (h.tier) {
    c.fillStyle = h.tier === 2 ? '#20113f66' : '#14226937';
    c.fillRect(0, 0, 1280, 720);
  }
  if (!s.quiet) {
    for (let k = 0; k < 175; k++) {
      const x = ((k * 277 + t * 0.31) % 1250) + 16,
        y = 133 + ((k * 83) % 487) + 18 * sin(k + 0.02 * t);
      c.globalAlpha = 0.24 + 0.21 * cos(k + 0.077 * t);
      if (h.tier === 2) {
        const v = (k * 73 + t * 14) % 730;
        line(c, x, v, x - 8, v + 18, '#e2fcff', 1);
      } else line(c, x, y, x + 11 + 9 * sin(k + t * 0.056), y + sin(k + t * 0.1) * 2, '#f4ffe7', 2);
    }
    c.globalAlpha = 1;
  }
  for (const [i, d] of h.posts.entries()) {
    waterline(c, a.item3, d.x, d.y, 78, t);
    sprite(c, a.item3, d.x, d.y, 82);
    if (h.mode === 'coast' && i === 1 && open(s, h.i + (h.tier === 0 ? 8 : 0)))
      text(c, 'Change tide', d.x, d.y - 86, 17, gold, 'center', true);
  }
  if (h.mode === 'coast') {
    sprite(c, a.item6, h.boat.x, h.boat.y, 143);
    text(c, 'Home', h.boat.x, h.boat.y + 20, 18, white, 'center', true);
    if (h.tier < 2 && !s.bottles[h.id]) {
      sprite(c, a.item4, h.chest.x, h.chest.y + 3 * sin(t * 0.046), 90);
      text(c, 'Log', h.chest.x, h.chest.y + 15, 18, gold, 'center', true);
    }
  }
  if (h.net) {
    c.save();
    c.translate(h.net.x, h.net.y);
    c.scale(1, 0.64);
    ellipse(c, 0, 0, 94, 94, '#38ffb735', sea, 4);
    c.clip();
    for (let j = -180; j < 185; j += 26)
      for (const sign of [1, -1]) line(c, j - 92 * sign, -92, j + 92 * sign, 92, '#ffe8aa80', 2);
    c.restore();
  }
  if (h.rite) riteSea(c, h, a);
  else danger(c, h);
  for (const o of h.shots)
    if (o.kind === 'bomb')
      ellipse(c, o.x, o.y, o.r, o.r, o.delay ? '#c5142960' : '#ffe275a0', o.delay ? red : white, 4);
  if (h.line.post !== -1) {
    const start = h.posts[h.line.post],
      col = tight(h) ? gold : white;
    c.save();
    c.beginPath();
    c.moveTo(start.x, start.y - 48);
    c.quadraticCurveTo(
      (start.x + b.x) / 2,
      (start.y + b.y) / 2 - 48 + Math.max(0, 95 - h.line.tension),
      b.x,
      b.y - 67,
    );
    c.lineWidth = 7;
    c.strokeStyle = '#302931';
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = col;
    c.stroke();
    c.restore();
  }
  const jobs = [
    {
      y: b.y,
      run: () => {
        if (h.rite?.kind !== 5) giant(c, h, a);
      },
    },
    { y: p.y + 35, run: () => crew(c, h, a, false) },
    { y: e.y, run: () => crew(c, h, a, true) },
  ];
  jobs.sort((u, v) => u.y - v.y).forEach((q) => q.run());
  for (const o of h.shots)
    if (o.kind !== 'bomb') {
      line(c, o.x - o.dx * 7, o.y - o.dy * 7, o.x, o.y, o.kind === 'ink' ? '#371843' : '#ef5734', 14);
      sprite(c, a.item7, o.x, o.y + 14, 41, false, t * 0.14);
    }
  effects(c, h);
  c.restore();
  hud(c, h, pad, a);
}

// Ritual shows markers calculated by the same functions as hit tests. Every objective
// has a shape or text cue as well as colour, including the disappearing decoy signal.
function riteSea(c: C, h: Hunt, art: Paint) {
  const r = h.rite!,
    t = h.t,
    b = h.b;
  if (r.kind === 1) {
    for (let j = 0; j < 5; j++) {
      if (r.marks[j]) continue;
      const at = spot(h, j);
      ellipse(c, at.x, at.y, 73, 42, '#09546174', gold, 2);
      sprite(c, art['sail' + (6 + (j % 3))], at.x, at.y + 24, 79, false, sin(t * 0.1) * 0.12);
    }
  }
  if (r.kind === 2) {
    const on = r.wait <= 18;
    ellipse(c, h.p.x, h.p.y, 62 + r.wait * 2, 35 + r.wait, '', on ? gold : '#ffd1cb', on ? 11 : 3);
    if (on) text(c, 'VAULT!', h.p.x, Math.max(135, h.p.y - 149), 29, gold, 'center', true);
  }
  if (r.kind === 3) {
    const at = spot(h);
    sprite(c, art.sail5, at.x, at.y, 120);
    ellipse(c, at.x, at.y, 89, 52, '#1c443955', gold, 3);
    ellipse(c, r.aim.x, r.aim.y, 112, 112, r.wait > 30 ? '#fa402940' : '#fa402983', red, 3);
    text(c, r.wait > 30 ? 'Bait' : 'Move!', at.x, at.y + 27, 19, gold, 'center', true);
  }
  if (r.kind === 4) {
    const at = spot(h);
    ellipse(c, at.x, at.y, 102, 84, '#ffc23883', gold, 4);
    sprite(c, art.item5, at.x, at.y - 77, 66);
    for (let i = 0; i < 3; i++)
      if (i !== r.index) text(c, '×', h.posts[i].x, h.posts[i].y - 86, 32, red, 'center', true);
  }
  if (r.kind === 5) {
    for (let j = 0; j < 3; j++) {
      const at = spot(h, j);
      waterline(c, art.monster5, at.x, at.y, 172, t);
      sprite(c, art.monster5, at.x, at.y, 172);
      if (nudge(r) < 52 && j === r.index) text(c, '★', at.x, at.y + 10, 46, gold, 'center', true);
      if (nudge(r) > 119) ellipse(c, at.x, at.y, 88, 43, '#ffd53733', gold, 3);
    }
  }
  if (r.kind === 6) {
    const at = spot(h);
    ellipse(c, at.x, at.y, 78, 48, '#ffcb5855', gold, 3);
    sprite(c, art.item7, r.carry ? h.p.x : at.x, r.carry ? h.p.y - 114 : at.y, 63);
    const ring = nudge(r) * 4.15;
    ellipse(c, b.x, b.y, ring, ring, '', '#a5eded9b', 28);
    ellipse(c, b.x, b.y, ring + 11, ring + 11, '', '#fffeee', 4);
  }
  if (r.kind === 7) {
    for (let j = 1; j <= 3; j++) {
      const a = r.angle + (j * PI) / 2;
      for (const [factor, color] of [
        [1, red + '8e'],
        [0.28, white],
      ] as const) {
        const d = 0.11 * factor;
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(640, 398);
        c.lineTo(640 + 1110 * cos(a - d), 398 + 666 * sin(a - d));
        c.lineTo(640 + 1110 * cos(a + d), 398 + 666 * sin(a + d));
        c.fill();
      }
    }
    const at = spot(h);
    ellipse(c, at.x, at.y, 102, 102, '#ffcf5b80', gold, 5);
    text(c, '★', at.x, at.y, 48, gold, 'center', true);
  }
}
function riteHud(c: C, h: Hunt, pad: boolean) {
  const r = h.rite!,
    q = rites[r.kind];
  const meter = r.kind === 7 ? Math.floor((r.hits / r.count) * 100) + '%' : r.hits + ' / ' + r.count;
  panel(c, 389, 119, 502, 56);
  text(c, q.name, 410, 142, 23, gold, 'left');
  text(c, meter, 864, 142, 23, white, 'right');
  bar(c, 410, 162, 454, 5, (r.duration - r.t) / r.duration, sea);
  let tip = q.hint;
  if (r.kind === 5 && nudge(r) > 119) tip = 'Hold J by the true Admiral!';
  if (r.kind === 4) tip = 'Stand inside the gold light when the meter fills.';
  if (r.kind === 3 && r.wait <= 30) tip = 'Move! The dive is locked.';
  if (r.kind === 6 && r.carry) tip = 'Return the pearl to Pulau.';
  if (r.t < 90) {
    panel(c, 271, 295, 738, 119);
    text(c, 'TIDE TEST   •   ' + q.name.toUpperCase(), 640, 330, 26, gold);
    text(c, pad ? tip.replace(' K', ' LT').replace(' J', ' X') : tip, 640, 380, 21, white);
  }
  panel(c, 245, 634, 790, 70);
  text(c, pad ? tip.replace(' K', ' LT').replace(' J', ' X') : tip, 640, 660, 21, white);
  const ratio = 1 - r.wait / r.beat;
  bar(c, 274, 684, 732, 8, ratio, ratio > 0.84 ? gold : sea);
  if (r.kind === 2) bar(c, 890, 684, 116, 8, ratio > 0.84 ? 1 : 0, gold);
}

function horizon(c: C, art: Paint, p: Passage) {
  const dark = p.id % 8 > 4 || p.id >= 16,
    img = dark ? art['evening-run'] : art['day-run'];
  // Alternately mirrored boundaries meet exactly as the islands pass.
  const flow = (p.scroll * 0.079) % 2560;
  for (let j = 0; j < 3; j++) {
    c.save();
    c.translate(j * 1280 - flow, 0);
    if (j % 2) {
      c.translate(1280, 0);
      c.scale(-1, 1);
    }
    c.drawImage(img, 0, 0, 1281, 720);
    c.restore();
  }
  for (let j = 0; j < 14; j++) {
    const x = ((((j * 651 - p.scroll * 0.68) % 1680) + 1680) % 1680) - 190;
    sprite(c, art.sail3, x, j % 2 ? 764 : 144, 170 + (j % 3) * 30);
  }
  for (let j = 0; j < 62; j++) {
    const x = (((j * 857 - p.scroll) % 1340) + 1340) % 1340;
    const y = 178 + ((j * 93) % 452);
    line(c, x, y, x + 15 + 9 * sin(j + p.frames * 0.06), y, '#fffde673', 2);
  }
}
export function paintPassage(c: C, art: Paint, p: Passage, s: Save, pad: boolean) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  horizon(c, art, p);
  const t = p.frames;
  for (const m of p.markers) {
    const x = m.x - p.scroll,
      y = buoyY(m, t);
    if (m.taken || x < -120 || x > 1410) continue;
    const key =
      m.kind === 'mine'
        ? 1
        : m.kind === 'snag'
          ? 2
          : m.kind === 'eddy'
            ? 4
            : m.kind === 'buoy'
              ? 5
              : m.kind === 'gold'
                ? 7
                : m.y < 345
                  ? 6
                  : 8;
    const size = key === 4 ? 121 : key === 2 ? 142 : key === 1 ? 92 : key === 5 ? 87 : 77;
    const fish = key > 5;
    const tilt = fish ? 0.14 * sin(t * 0.09) : key === 4 ? t * 0.056 : 0.06 * sin(x * 0.01 + t * 0.06);
    ellipse(c, x, y, size * 0.51, size * 0.18, '#08274366', fish ? gold : key === 5 ? sea : '#ff6842', 3);
    sprite(c, art['sail' + key], x, y + size * 0.33 + sin(x * 0.001 + t * 0.06) * 5, size, false, tilt);
  }
  for (const w of p.wake) ellipse(c, w.x, w.y, 38 + w.t * 0.9, 9 + w.t * 0.56, '', '#e4fcff55', 3);
  if (p.net) {
    c.save();
    c.translate(p.x + 40, p.y);
    c.fillStyle = '#cdf6c838';
    c.strokeStyle = gold;
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-92, 0);
    c.lineTo(5, -88);
    c.lineTo(5, 88);
    c.closePath();
    c.stroke();
    c.fill();
    c.clip();
    for (let v = -160; v < 140; v += 16)
      for (const sign of [1, -1]) line(c, -100, v, 20, v + 120 * sign, '#fff2c7ad', 1.6);
    c.restore();
  }
  const y = p.y + 5 * sin(t * 0.077) - sin((PI * p.boost) / 30) * 91;
  c.save();
  if (p.damage && t % 7 < 3) c.globalAlpha = 0.55;
  sprite(c, art[p.net ? 'crew11' : 'crew9'], p.x - 44, y - 4, 84);
  sprite(c, art['crew' + s.weapon * 3], p.x + 34, y - 3, 85);
  sprite(c, art.sail0, p.x, y + 25, 203, false, sin(t * 0.07) * 0.045 + p.vy * 0.024);
  c.restore();
  panel(c, 28, 27, 396, 80);
  text(c, coast[p.id % 8].ground, 50, 55, 24, white, 'left');
  bar(c, 51, 81, 350, 9, p.scroll / p.length, gold);
  panel(c, 855, 27, 394, 80);
  text(c, p.fish + ' fish   •   ' + p.shell + ' shell   •   ×' + p.chain, 1052, 54, 23, gold);
  text(c, p.wait ? 'Vault charging…' : 'Vault ready', 1052, 87, 18, p.wait ? white : sea);
  if (p.life && t > 0)
    text(c, pad ? p.log.replace('Hold K', 'Hold LT') : p.log, 640, 134, 21, white, 'center', true);
  panel(c, 243, 641, 794, 53);
  text(
    c,
    pad
      ? 'Stick   Steer      LT   Net      A   Vault      X   Brake'
      : 'Arrows   Steer      K   Net      Space   Vault      J   Brake',
    640,
    668,
    21,
    white,
  );
  if (t === 0) {
    panel(c, 309, 202, 662, 301);
    text(c, 'THE CROSSING', 640, 246, 18, gold);
    text(c, 'Catch supper on the way', 640, 301, 34, white);
    text(c, 'Cast a wide net for fish. Keep clear of red hazards.', 640, 351, 22, white);
    text(c, 'Every fifth catch earns shell. Buoys reset your vault.', 640, 391, 21, sea);
    text(c, pad ? 'Press Y to launch' : 'Press E to launch', 640, 453, 23, gold);
  }
  c.restore();
}
