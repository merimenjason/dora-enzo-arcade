// Kallang sports broadcast. No mutation of the simulation.
import {
  brakeRange,
  braceWindow,
  clamp,
  defWidth,
  drills,
  handRange,
  occupied,
  prompt,
  rushSize,
  skaters,
  teams,
  throwLength,
  type Run,
} from './last-jam-game';
export type Art = Record<string, HTMLImageElement>;
export const sprite = (who: number, frame = 0) => '/last-jam/' + who + '-' + frame + '.webp';
export async function prepare() {
  const art: Art = {};
  const names = ['stadium', 'seaside'];
  for (let i = 0; i < skaters.length; i++) for (let j = 0; j < (i < 2 ? 6 : 2); j++) names.push(i + '-' + j);
  await Promise.all(
    names.map(async (name) => {
      const img = new Image();
      img.src = '/last-jam/' + name + '.webp';
      await img.decode();
      art[name] = img;
    }),
  );
  return art;
}
type C = CanvasRenderingContext2D;
type Colour = string | CanvasGradient;
const W = 1440,
  H = 810,
  top = 269,
  floor = 674,
  step = (floor - top) / 6,
  U = 26;
const ink = '#101038',
  white = '#fff9ec',
  gold = '#ffdc4d',
  aqua = '#58ffed',
  pink = '#ff537e';
function rect(c: C, x: number, y: number, w: number, h: number, col: Colour) {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
}
function poly(c: C, col: Colour, ...a: number[]) {
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(a[0], a[1]);
  for (let i = 2; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]);
  c.closePath();
  c.fill();
}
function slab(c: C, x: number, y: number, w: number, h: number, col: Colour, d = 13) {
  poly(c, col, x + d, y, x + w, y, x + w - d, y + h, x, y + h);
}
function line(c: C, col: Colour, w: number, x: number, y: number, xx: number, yy: number) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(xx, yy);
  c.strokeStyle = col;
  c.lineWidth = w;
  c.stroke();
}
function text(
  c: C,
  t: string,
  x: number,
  y: number,
  size: number,
  color = white,
  align: CanvasTextAlign = 'center',
  bold = true,
  outline = false,
) {
  c.fillStyle = color;
  c.font = (bold ? 'italic 1000 ' : '700 ') + size + 'px "Arial Black","Helvetica Neue",Arial,sans-serif';
  c.textAlign = align;
  c.textBaseline = 'middle';
  if (outline) {
    c.strokeStyle = ink;
    c.lineJoin = 'round';
    c.lineWidth = 7;
    c.strokeText(t, x, y);
  }
  c.fillText(t, x, y);
}
function star(c: C, x: number, y: number, r: number, col: string) {
  const points = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 5 - 0.5) * Math.PI,
      w = i % 2 ? r * 0.47 : r;
    points.push(x + w * Math.cos(a), y + w * Math.sin(a));
  }
  poly(c, col, ...points);
}
function fade(c: C, y: number, h: number, ...cols: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  cols.forEach((s, i) => g.addColorStop(i / (cols.length - 1), s));
  return g;
}
const colors = [
  ['#4b2f75', '#352051', '#e59579'],
  ['#414287', '#28274d', '#cc87cb'],
  ['#176774', '#173256', '#dda667'],
  ['#563478', '#32224f', '#fd9e64'],
  ['#713660', '#46254f', '#ffb97f'],
  ['#29497b', '#212244', '#b795ed'],
  ['#814074', '#302045', '#fea888'],
];
const sponsors = ['KALLANG  •  88', 'AH MA’S OILS', 'VOLTAGE', 'NO BRAKES', 'GO  •  GO  •  GO'];
function arena(c: C, g: Run, art: Art, motion: boolean) {
  const coast = g.id === 1 || g.id === 4,
    skies = art[coast ? 'seaside' : 'stadium'];
  const time = motion ? g.t : 1;
  const [far, dark, shine] = colors[g.id];
  const track = g.distance,
    scroll = track * (motion ? 3 : 0.4);
  // Repeat spectator stands in rows. Each terrace bobs independently when the team scores.
  rect(c, 0, 0, W, top, ink);
  const change = g.events[g.events.length - 1];
  const roar = change && ['point', 'stop', 'check'].includes(change.kind) && g.t - change.at < 80 ? 1 : 0;
  const h = coast ? 445 : 314,
    offset = coast ? -181 : -79,
    span = (skies.width * h) / skies.height;
  for (let a = 0; a < 4; a++) {
    const sy = [0, 119, 157, 189, 226];
    c.save();
    c.beginPath();
    c.rect(0, sy[a], W, sy[a + 1] - sy[a] + 1);
    c.clip();
    const shift = scroll % span;
    for (let j = 0; j <= W / span + 1; j++) {
      const x = j * span - shift;
      const bump = motion ? Math.sin(time * 0.109 + a * 2) * (1 + a * 0.75 + roar * 4) : 0;
      c.drawImage(skies, Math.floor(x), offset + bump, Math.ceil(span) + 1, h);
    }
    c.restore();
  }
  rect(c, 0, 74, W, 146, fade(c, 74, 146, ink + '5a', dark + '26', '#14114088'));
  for (let j = 0; j < 8; j++) {
    const x = 156 + j * 211 - ((scroll * 1.7) % 211);
    const h = 41 + 22 * Math.cos(time * 0.06 + j);
    poly(c, j % 2 ? '#7ff9ff13' : '#ffd6c619', x, 75, x + 25, 75, x + h + 70, 220, x + h - 80, 220);
    if (j % 2) star(c, x, 123 + 35 * Math.cos(time * 0.045 + j), 5 + 4 * Math.sin(time * 0.04 + j * 3), '#ffffe2');
  }
  // Advertising boards
  rect(c, 0, 216, W, top - 215, ink);
  const stride = 290,
    ad = track * 14;
  for (let j = 0; j < 7; j++) {
    const x = j * stride - (ad % stride),
      k = (j + Math.floor(ad / stride)) % 5;
    const bg = ['#ed335b', '#4f3587', '#ffd348', '#187995', '#932b78'][k];
    slab(c, x - 10, 219, stride + 9, 44, bg);
    text(c, sponsors[k], x + 140, 243, 24, k === 2 ? ink : white);
  }
  rect(c, 0, 215, W, 4, white);
  rect(c, 0, 265, W, 8, aqua);
  // Polished lacquered boards and moving light reflections
  rect(c, 0, top, W, floor - top, fade(c, top, floor - top, far, dark, '#30234d', far));
  c.save();
  c.beginPath();
  c.rect(0, top, W, floor - top);
  c.clip();
  const tile = 96;
  for (let n = 0; n < 17; n++) {
    const x = n * tile - ((track * U) % tile);
    line(c, '#ffe9c627', 2, x, top, x - 160, floor);
    if ((n + Math.floor((track * U) / tile)) % 5 === 0) {
      poly(c, '#ffc29614', x, top, x + 38, top, x - 128, floor, x - 160, floor);
    }
  }
  for (let j = 0; j < 6; j++) {
    const xx = j * 366 - ((scroll * 1.6) % 366);
    poly(
      c,
      fade(c, top, floor - top, '#ffe7bb47', '#fc92de10', aqua + '25'),
      xx,
      top,
      xx + 108,
      top,
      xx + 48,
      floor,
      xx - 123,
      floor,
    );
  }
  for (let k = 1; k < 6; k++) {
    const y = top + step * k;
    if (k % 2 === 1) rect(c, 0, y, W, step, '#ffffff08');
    line(c, '#b9d2ee6b', 2, 0, y, W, y);
    for (let j = 0; j < 11; j++) {
      const x = j * 150 - ((track * U) % 150);
      line(c, '#fffefb5c', 3, x, y, x + 54, y);
    }
  }
  const lane = top + g.lane * step;
  rect(c, 0, lane - step * 0.45, W, step * 0.9, '#2af3e22e');
  line(c, aqua + '8c', 3, 0, lane, W, lane);
  for (let k = 0; k < 6; k++) {
    const y = top + (k + 0.5) * step;
    text(c, String(k + 1), 27, y, 24, '#efeff78e');
  }
  for (let n = 0; n < 32; n++) {
    const a = Math.sin(n * 845) * 2438;
    const x = 1450 - ((track * U + a + 4500) % 1520);
    const y = top + ((n * 771.1) % (floor - top));
    line(c, shine + '3d', 1, x, y, x + 23, y);
  }
  c.restore();
  rect(c, 0, floor - 4, W, 6, shine);
  rect(c, 0, top, W, 4, '#fffbc2');
}
type Rider = {
  who: number;
  x: number;
  lane: number;
  pose: number;
  team: 'ours' | 'theirs' | 'lead';
  tilt?: number;
  flip?: boolean;
  sash?: boolean;
};
function skater(c: C, art: Art, g: Run, s: Rider, animate: boolean) {
  const { x, who, pose } = s;
  if (x < -150 || x > 1590) return;
  const vertical = top + step * s.lane;
  const h = (s.team === 'lead' ? 139 : 121) + s.lane * 7;
  const f = who + '-' + pose,
    source = art[f];
  const w = (source.width * h) / source.height;
  const t = animate ? g.t : 0;
  const bounce = Math.abs(Math.sin((t + who * 8) * 0.15)) * 4;
  const base = Math.min(vertical + 7, floor - 1);
  const col = s.team === 'lead' ? gold : s.team === 'theirs' ? pink : aqua;
  c.save();
  c.beginPath();
  c.ellipse(x, base, w * 0.59, 13, 0, 0, Math.PI * 2);
  c.fillStyle = '#0e0b39b0';
  c.fill();
  c.lineWidth = s.team === 'lead' ? 5 : 3;
  c.strokeStyle = col;
  c.stroke();
  c.save();
  c.globalAlpha = 0.09;
  c.translate(x, base);
  c.scale(1, -0.32);
  c.drawImage(source, -w * 0.5, -h, w, h);
  c.restore();
  c.translate(x, base - bounce);
  c.rotate((s.tilt || 0) + Math.sin((who + t) * 0.13) * 0.014);
  if (s.flip) c.scale(-1, 1);
  if (s.sash) {
    const flutter = Math.sin(t * 0.3) * 7;
    poly(
      c,
      gold,
      0,
      -h * 0.56,
      -w * 0.64,
      -h * 0.44 + flutter,
      -w * 0.89,
      -h * 0.58,
      -w * 0.76,
      -h * 0.43,
      -w * 0.85,
      -h * 0.38,
      -w * 0.52,
      -h * 0.34,
      0,
      -h * 0.47,
    );
  }
  if (s.team === 'lead' && (g.shield || g.flame || g.pop)) {
    c.globalAlpha = 0.22;
    c.drawImage(source, -w * 0.5 - 43, -h - 12, w, h);
    c.globalAlpha = 0.4;
    c.drawImage(source, -w * 0.5 - 20, -h - 6, w, h);
    c.globalAlpha = 1;
    for (let i = 0; i < 6; i++)
      line(
        c,
        i % 2 ? aqua : gold,
        3 + (i % 3),
        -w * 0.5 - 50 - i * 17,
        -h * 0.72 + i * 13,
        -w * 0.2,
        -h * 0.72 + i * 13,
      );
  }
  c.drawImage(source, -w * 0.5, -h, w, h);
  c.restore();
  if (s.team === 'lead') {
    const y = base - h - 30;
    star(c, x, y, 24, ink);
    star(c, x, y, 17, gold);
  }
}
function attack(c: C, g: Run, art: Art, motion: boolean) {
  const x = 376,
    y = top + step * g.lane,
    t = motion ? g.t : 0,
    people: Rider[] = [];
  const mate = 1 - g.carrier;
  const dx = g.charge ? 112 : handRange(g) * U;
  const partnerX = x + dx;
  const partnerY = top + step * g.mate;
  const stride = Math.floor(t / 7) % 4;
  const frame = [0, 1, 2, 1][stride];
  const current = g.knock ? 5 : g.charge || g.reach ? 4 : g.shield || g.flame || g.pop ? 3 : frame;
  people.push({
    who: g.carrier,
    x,
    lane: g.lane,
    pose: current,
    team: 'lead',
    sash: true,
    tilt: g.knock ? -0.21 : -g.side * 0.025,
  });
  people.push({
    who: mate,
    x: partnerX,
    lane: g.mate,
    pose: g.charge ? 4 : g.reach ? 3 : [2, 1, 0, 1][stride],
    team: 'ours',
    tilt: g.charge ? -0.15 : 0.05,
  });
  if (g.charge) {
    const colour = g.charge >= throwLength(g) ? gold : aqua;
    line(c, ink, 11, x, y - 70, partnerX, partnerY - 70);
    line(c, colour, 6, x, y - 70, partnerX, partnerY - 70);
  }
  // In attack your two recruited blockers trail the skaters as the drive crew.
  for (let j = 0; j < 2; j++)
    people.push({
      who: g.people[2 + j],
      x: 97 + j * 84,
      lane: laneClamp(g.lane + (j ? 1.64 : -1.64)),
      pose: g.pop ? 1 : 0,
      team: 'ours',
      tilt: Math.sin(t * 0.12 + j) * 0.05,
    });
  for (const w of g.walls) {
    const xx = x + (w.x - g.distance) * U;
    if (xx > W + 190) continue;
    const hot = occupied(g, w) >= 0;
    const a = w.x - g.distance;
    w.lanes.forEach((v, j) => {
      const yy = top + v * step;
      const rate = clamp(1 - a / 30, 0.1, 0.95);
      const left = Math.max(x, xx - 620);
      const ready = hot && a <= brakeRange(g) && !g.hitCd && !g.charge && !g.shield && !g.knock;
      const tint = ready ? gold : hot ? '#ff326b' : '#ff7082';
      if (ready) {
        slab(c, xx - 88, yy - 9, 176, 27, gold);
        text(c, '×', xx, yy + 4, 24, ink);
      }
      if (left < xx) {
        const zone = c.createLinearGradient(left, yy, xx, yy);
        zone.addColorStop(0, tint + '11');
        zone.addColorStop(1, tint + '7a');
        rect(c, left, yy - step * 0.49, xx - left, step * 0.98, zone);
      }
      line(c, tint, 5, xx, yy - step * 0.51, xx, yy + step * 0.51);
      if (a > 5)
        for (let q = 0; q < 3; q++) {
          const lead = xx - 95 - q * 27;
          if (lead < x) break;
          line(c, tint, 4, lead + 8, yy - 10, lead, yy);
          line(c, tint, 4, lead, yy, lead + 8, yy + 10);
        }
      const delta = (j - (w.lanes.length - 1) * 0.5) * 61;
      people.push({
        who: w.riders[j],
        x: xx + delta,
        lane: v,
        pose: rate > 0.28 ? 1 : 0,
        team: 'theirs',
        tilt: -0.07,
      });
    });
  }
  g.fallen.forEach((b) =>
    people.push({
      who: b.who,
      x: x + (b.x - g.distance) * U - Math.abs(b.age > 0 ? b.age * 5 : 0),
      lane: b.y,
      pose: 1,
      team: 'theirs',
      tilt: b.age > 0 ? -0.16 - b.age * 0.017 : 0,
    }),
  );
  people.sort((a, b) => a.lane - b.lane);
  // Keep the player unobscured as paths cross.
  for (const s of people) if (s.team !== 'lead') skater(c, art, g, s, motion);
  skater(
    c,
    art,
    g,
    people.find((s) => s.team === 'lead')!,
    motion,
  );
  if (g.charge) {
    const len = throwLength(g);
    const sx = x - 64,
      yy = Math.max(130, y - 220);
    rect(c, sx - 4, yy - 4, 136, 20, ink);
    rect(c, sx + (128 * len) / (len + 36), yy, (128 * 36) / (len + 36), 12, '#cca24c');
    rect(c, sx, yy, (128 * g.charge) / (len + 36), 12, g.charge >= len ? gold : aqua);
  }
}
function laneClamp(v: number) {
  return clamp(v, 0.5, 5.5);
}
function defence(c: C, g: Run, art: Art, motion: boolean) {
  const r = g.rush,
    t = motion ? g.t : 0,
    x = 1050,
    delta = r.remaining / r.duration;
  const leadX = x - 1025 * delta,
    leadY = top + step * r.lane;
  const y = top + step * g.lane;
  const len = (g.brace ? defWidth(g) + 0.55 : defWidth(g)) * step;
  rect(c, leadX, leadY - step * 0.49, x - leadX, step * 0.98, '#ff47804f');
  line(c, pink, 4, leadX, leadY, x, leadY);
  rect(c, x - 86, y - len, 128, len * 2, '#92ffdb33');
  line(c, g.brace ? gold : aqua, 9, x, y - len, x, y + len);
  const zone = (1025 * braceWindow(g)) / r.duration;
  line(c, gold, 3, x - zone, y - len, x - zone, y + len);
  for (let j = 0; j < 7; j++)
    line(c, gold, 3, x - zone, y - len + (len * j) / 3, x - zone + 11, y - len + (len * j) / 3);
  const team: Rider[] = [];
  team.push({
    who: g.captain,
    x: leadX,
    lane: r.lane,
    pose: 0,
    team: 'theirs',
    tilt: 0.08 + Math.sin(t * 0.14) * 0.065,
    sash: true,
  });
  for (let j = 0; j < 4; j++) {
    const id = (g.carrier + j) % 4,
      who = g.people[id];
    const yy = laneClamp(g.lane + [0, -1.72, 1.72, g.lane >= 3 ? -3.4 : 3.4][j]);
    const xx = x + [0, 130, 146, 310][j];
    team.push({
      who,
      x: xx,
      lane: yy,
      pose: who < 2 ? 4 : 1,
      team: j === 0 ? 'lead' : 'ours',
      tilt: g.brace ? -0.25 : 0.01,
    });
    if (j === 1 || j === 2) line(c, g.brace ? gold : aqua, 7, x, y - 76, xx, top + step * yy - 72);
  }
  team.sort((a, b) => a.lane - b.lane);
  for (const s of team) skater(c, art, g, s, motion);
  const ready = r.remaining <= braceWindow(g);
  rect(c, x - 145, 166, 290, 41, ink);
  rect(c, x - 140, 197, 280, 6, '#473769');
  rect(c, x - 140, 197, 280 * (1 - delta), 6, ready ? gold : aqua);
  text(c, g.brace ? 'BRACED' : ready ? 'NOW!' : 'MATCH  •  BRACE', x, 183, 20, ready ? gold : white);
  if (r.from !== r.intent && r.duration - r.remaining < r.shift && r.duration - r.remaining > r.shift - 22) {
    text(c, '!', leadX, leadY - 170, 41, gold, 'center', true, true);
  }
}
function controls(c: C, g: Run) {
  const guard = g.kind === 'guard',
    actor = g.people[g.carrier],
    skin = skaters[actor];
  rect(c, 0, 678, W, 132, ink);
  rect(c, 0, 678, W, 4, aqua);
  slab(c, -20, 683, 370, 128, '#272458', 35);
  text(c, skin.name.toUpperCase(), 26, 723, 38, gold, 'left');
  text(c, guard ? 'ACTIVE BLOCKER' : 'SCORING SASH', 28, 761, 18, aqua, 'left', false);
  if (!guard) {
    rect(c, 27, 781, 273, 9, '#1b153d');
    rect(c, 27, 781, g.energy[g.carrier] * 2.73, 9, g.energy[g.carrier] > 30 ? aqua : pink);
  }
  if (guard) {
    text(c, '↑ ↓   Line up with the pink trail', 395, 727, 26, white, 'left');
    text(c, 'SPACE   Brace as their wheels reach you', 395, 768, 25, gold, 'left');
    text(c, 'RUSH', 1265, 715, 18, aqua);
    text(c, Math.min(g.rush.number + 1, rushSize(g)) + ' / ' + rushSize(g), 1265, 760, 42);
  } else {
    const actions: [string, string, number][] = [
      ['SPACE', g.charge ? (g.charge >= throwLength(g) ? 'RELEASE' : 'HOLD…') : 'WHIP', g.throwCd],
      ['X', 'CHECK', g.hitCd],
      ['C', 'PASS', g.passCd],
    ];
    actions.forEach(([key, action, cd], j) => {
      const x = 382 + 210 * j;
      text(c, key, x, 720, 21, cd ? '#b2a1d1' : aqua, 'left', false);
      text(c, cd ? Math.ceil(cd / 60) + 's' : action, x, 760, 29, cd ? '#b2a1d1' : white, 'left');
    });
    text(c, g.flame ? 'THUNDER LAP' : 'VOLTAGE', 1130, 718, 18, g.flame ? gold : white);
    for (let j = 0; j < 3; j++) slab(c, 1045 + j * 57, 741, 56, 26, g.flame || j < g.heat ? gold : '#463c78');
    text(c, 'CHAIN', 1332, 718, 18, aqua);
    text(c, '×' + g.streak, 1332, 760, 39, white);
  }
}
function overlay(c: C, g: Run) {
  rect(c, 0, 0, W, 83, '#0e0e2ced');
  const title =
    g.mode === 'drill'
      ? 'TRAINING  •  ' + (g.drill + 1)
      : g.tie
        ? 'EXTRA TIME'
        : g.mode === 'friendly'
          ? 'EXHIBITION'
          : g.stage >= 14
            ? 'PLAYOFFS'
            : 'WEEK ' + (g.stage + 1);
  text(c, title, 27, 39, 23, gold, 'left', false);
  slab(c, 288, 9, 306, 62, '#0a828e');
  slab(c, 837, 9, 310, 62, '#bb2354');
  text(c, 'VOLTAGE', 398, 41, 29);
  text(c, String(g.score), 538, 42, 42);
  text(c, teams[g.id].code, 1016, 42, 30);
  text(c, String(g.them), 899, 42, 42);
  const left = Math.ceil(g.clock / 60);
  text(c, Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'), 719, 38, 45, left < 10 ? pink : white);
  text(c, g.kind === 'guard' ? 'DEFEND' : 'ATTACK', 1404, 41, 25, g.kind === 'guard' ? pink : aqua, 'right');
  const message = prompt(g),
    ev = g.events[g.events.length - 1];
  if (message) {
    const ww = Math.max(193, message.length * 16 + 53);
    slab(c, W / 2 - ww / 2, 108, ww, 47, ink);
    text(c, message, W / 2, 134, 24, gold);
  }
  if (ev && g.t - ev.at < 65) {
    const ww = clamp(ev.text.length * 15 + 64, 178, 542);
    const col = ['fail', 'hit', 'warning'].includes(ev.kind) ? pink : gold;
    slab(c, 22, 111, ww, 52, ink);
    slab(c, 26, 105, ww, 52, col);
    text(c, ev.text, 26 + ww * 0.5, 133, 25, ink);
  }
  if (g.mode === 'drill') {
    slab(c, 144, 608, 1150, 54, '#100d36ed');
    text(c, drills[g.drill].line, 719, 637, 24, white);
  }
}
export function render(c: C, g: Run, art: Art, motion = true) {
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'medium';
  c.clearRect(0, 0, W, H);
  const last = g.events[g.events.length - 1];
  const age = last ? g.t - last.at : 200;
  if (motion && age < 9 && ['hit', 'stop', 'check'].includes(last.kind))
    c.translate(Math.sin(age * 2.2) * (9 - age) * 0.8, Math.cos(age * 3) * (9 - age) * 0.32);
  arena(c, g, art, motion);
  if (g.kind === 'attack') attack(c, g, art, motion);
  else defence(c, g, art, motion);
  if (motion && age < 28 && ['check', 'stop', 'point', 'cut', 'whip'].includes(last.kind)) {
    const x = g.kind === 'guard' ? 1000 : 392,
      y = top + step * g.lane - 60;
    for (let j = 0; j < 22; j++) {
      const a = j * 3.416;
      const r = 54 + age * ((j % 6) + 2);
      star(c, x + Math.cos(a) * r, y + Math.sin(a) * r - 0.03 * age * age, (28 - age) * 0.4, j % 2 ? gold : aqua);
    }
  }
  controls(c, g);
  overlay(c, g);
  c.restore();
}
