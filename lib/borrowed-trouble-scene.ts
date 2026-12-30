import {
  type Run,
  type Vec,
  ink,
  radius,
  tau,
  verbs,
  total,
  districts,
  rivals,
  clauses,
  distance,
} from './borrowed-trouble-game';
type C = CanvasRenderingContext2D;
const dir = '/borrowed-trouble/';
export function assets() {
  const list = [
    ...Array.from({ length: 5 }, (_, i) => 'world' + i),
    ...Array.from({ length: 16 }, (_, i) => 'crew' + i),
    ...Array.from({ length: 16 }, (_, i) => 'mob' + i),
  ];
  return Object.fromEntries(
    list.map((key) => {
      const img = new Image();
      img.src = dir + key + '.webp';
      return [key, img];
    }),
  ) as Record<string, HTMLImageElement>;
}
type Art = ReturnType<typeof assets>;
function ring(c: C, p: Vec, r: number, color: string, w = 2, end = tau) {
  c.beginPath();
  c.arc(p.x, p.y, r, -Math.PI / 2, end - Math.PI / 2);
  c.lineWidth = w;
  c.strokeStyle = color;
  c.stroke();
}
function text(c: C, p: Vec, s: string, color = '#fff', size = 17) {
  c.font = '900 ' + size + 'px monospace';
  c.lineWidth = 4;
  c.lineJoin = 'round';
  c.strokeStyle = '#180f25';
  c.strokeText(s, p.x, p.y);
  c.fillStyle = color;
  c.fillText(s, p.x, p.y);
}
function sprite(c: C, img: HTMLImageElement, p: Vec, h: number, flip = false, flashed = false) {
  if (!img.naturalWidth) return;
  const w = Math.min(h * 1.5, (img.naturalWidth * h) / img.naturalHeight);
  c.save();
  c.translate(p.x, p.y);
  c.scale(flip ? -1 : 1, 1);
  c.fillStyle = '#070218b5';
  c.beginPath();
  c.ellipse(0, h * 0.42, w * 0.42, 8, 0, 0, tau);
  c.fill();
  if (flashed) c.filter = 'brightness(2.3)';
  c.drawImage(img, -w * 0.5, -h * 0.52, w, h);
  c.restore();
}
export function paint(c: C, s: Run, art: Art, reduced: boolean) {
  const p = s.player,
    t = s.t;
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#120a26';
  c.fillRect(0, 0, 1200, 680);
  if (!reduced && s.shake) c.translate(Math.sin(t * 33) * s.shake, Math.cos(t * 7) * s.shake * 0.5);
  const map = art['world' + s.area];
  if (map.naturalWidth) c.drawImage(map, 0, 0, 1200, 680);
  c.filter = 'none';
  c.fillStyle = '#0b001642';
  c.fillRect(0, 0, 1200, 680);
  if (!reduced && s.area < 2) {
    c.strokeStyle = '#c8eeff50';
    c.lineWidth = 1;
    c.beginPath();
    for (let j = 0; j < 90; j++) {
      const x = (12345 + j * 253 - ((t * 1.3) % 1220)) % 1220,
        y = (j * 31 + t * 7) % 687;
      c.moveTo(x, y);
      c.lineTo(x - 2, y + 12);
    }
    c.stroke();
  }
  for (const h of s.hazards) {
    ring(c, h, h.r, '#ff634a', 3);
    ring(c, h, h.r * Math.min(h.t / 80, 1), '#ffae55', 2);
    c.fillStyle = '#f613363b';
    c.fill();
    text(c, h, '!', '#ff8668', 33);
  }
  for (const m of s.debtors) {
    const boss = m.k >= 8,
      h = boss ? 148 : m.r * 2.75,
      col = ink[m.stamp];
    if (m.wind) {
      c.strokeStyle = '#ff5843bb';
      c.lineWidth = 18;
      c.beginPath();
      c.moveTo(m.x, m.y);
      c.lineTo(p.x, p.y);
      c.stroke();
      text(c, { x: m.x, y: m.y - h * 0.72 }, 'CHARGE', '#ff8775');
    }
    if (m.chill || m.mark) ring(c, m, m.r + 7, m.chill ? ink[7] : ink[4], 4);
    sprite(c, art['mob' + m.k], { x: m.x, y: m.y + Math.sin(t * 0.12 + m.id) * 4 }, h, p.x > m.x, m.flash > 1);
    if (!boss) {
      c.fillStyle = '#130d24';
      c.fillRect(m.x - 25, m.y - h * 0.58 - 3, 50, 7);
      c.fillStyle = col;
      c.fillRect(m.x - 24, m.y - h * 0.58 - 2, (48 * m.hp) / m.max, 5);
      if (m.cool < 32) text(c, { x: m.x, y: m.y - h * 0.6 - 14 }, verbs[m.stamp].toUpperCase(), col, 15);
    }
  }
  for (const b of s.shots) {
    const color = b.ice ? ink[7] : b.mark ? ink[4] : b.blast ? ink[5] : b.arrive ? ink[2] : ink[1];
    c.save();
    c.translate(b.x, b.y);
    c.rotate(Math.atan2(b.vy, b.vx));
    c.fillStyle = color + '48';
    c.fillRect(-32, -3, 29, 6);
    c.fillStyle = color;
    c.fillRect(-9, -6, 17, 12);
    c.fillStyle = '#fff';
    c.fillRect(-4, -4, 10, 8);
    c.fillStyle = '#232039';
    c.fillRect(0, -4, 2, 8);
    c.restore();
  }
  const ready = !s.catchCd;
  if (s.grip || ready) {
    c.setLineDash(s.grip ? [] : [5, 8]);
    ring(c, p, radius(s), s.grip ? '#faffab' : '#72fbe288', s.grip ? 5 : 2);
    c.setLineDash([]);
    if (s.grip) {
      c.fillStyle = '#dfff8033';
      c.fill();
    }
  }
  const moving = !!(p.vx || p.vy),
    frame = Math.floor(t / 6) % 4;
  const enzo = { x: p.x - s.face * 48, y: p.y + 20 };
  sprite(c, art['crew' + (s.grip ? 14 : moving ? 8 + frame : 12)], enzo, 56, s.face < 0);
  if (s.dash && !reduced) {
    c.globalAlpha = 0.38;
    sprite(c, art.crew2, { x: p.x - p.vx * 2, y: p.y - p.vy * 2 }, 85, s.face < 0);
    c.globalAlpha = 1;
  }
  if (s.iframes % 8 > 4) c.globalAlpha = 0.65;
  sprite(c, art['crew' + (s.grip ? 5 : s.shake > 3 ? 7 : s.gun > 16 ? 6 : moving ? frame : 4)], p, 81, s.face < 0);
  c.globalAlpha = 1;
  if (s.catchCd) ring(c, p, 47, ink[2], 3, tau * (1 - s.catchCd / 55));
  for (const b of s.bills) {
    const col = ink[b.stamp],
      near = distance(b, p) < radius(s);
    c.fillStyle = '#170720';
    ring(c, b, 13, col, 3);
    c.fill();
    text(c, { x: b.x, y: b.y + 1 }, verbs[b.stamp].slice(0, 2).toUpperCase(), col, 14);
    if (near && ready) ring(c, b, 19, '#fff', 2);
  }
  for (const e of s.events) {
    c.globalAlpha = Math.min(1, e.t / 20);
    if (e.r) ring(c, e, e.r * (1 - e.t / 33), e.color, Math.max(1, e.t / 6));
    if (e.text) text(c, { x: e.x, y: e.y - 28 - 1.4 * (32 - e.t) }, e.text, e.color, 20);
  }
  c.globalAlpha = 1;
  if (s.t < 150) {
    text(c, { x: 600, y: 39 }, clauses[s.stage][1], '#ffefb0', 19);
  }
  const boss = s.debtors.find((m) => m.k >= 8);
  if (boss) {
    c.fillStyle = '#100822';
    c.fillRect(300, 622, 600, 48);
    c.fillStyle = '#ff4980';
    c.fillRect(312, 654, (576 * boss.hp) / boss.max, 7);
    text(
      c,
      { x: 600, y: 638 },
      (boss.k >= 13
        ? rivals[boss.k - 13][0] + ' • Copying ' + verbs[boss.stamp]
        : districts[s.area][1]
      ).toUpperCase() + (s.lock ? ' • STAMP 02 LOCKED' : ''),
      '#fff',
      20,
    );
  } else if (s.batch < total(s) && !s.debtors.length)
    text(c, { x: 600, y: 350 }, 'NEXT CREW  /  ' + Math.ceil((s.next - s.t - 390) / 60), '#fff', 23);
  if (!s.stage && s.t < 600 && s.catches === 0)
    text(c, { x: 600, y: 636 }, 'SPACE  •  Catch a coloured stamp inside your ring', ink[0], 21);
  c.restore();
}
