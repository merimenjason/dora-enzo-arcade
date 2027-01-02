import type { WindowPrint, Replay } from './prismkeep-game';
import { shardById, SPECTRUM_META } from './prismkeep-data.js';
type C = CanvasRenderingContext2D;
const tau = Math.PI * 2,
  gold = '#eac082',
  lead = '#05131d';
const load = async (name: string) => {
  const im = new Image();
  im.src = '/art/prismkeep/' + name + '.webp';
  try {
    await im.decode();
    return im;
  } catch {
    return null;
  }
};
function ring(c: C, r: number, color: string, width = 1) {
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
function jewel(c: C, x: number, y: number, w: number, h: number, fill: string) {
  c.beginPath();
  c.moveTo(x - w, y);
  c.lineTo(x, y - h);
  c.lineTo(x + w, y);
  c.lineTo(x, y + h);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  c.strokeStyle = gold;
  c.lineWidth = 1;
  c.stroke();
}
function dial(c: C, r: number) {
  ring(c, r, gold, 2);
  ring(c, r - 12, gold);
  ring(c, r - 17, gold);
  c.save();
  for (let n = 0; n < 120; n++) {
    c.rotate(tau / 120);
    c.fillStyle = gold;
    c.fillRect(-0.7, r - 10, 1.4, n % 5 ? 4 : 8);
    if (n % 10 === 0) jewel(c, 0, r - 14, 4, 7, '#67efda');
  }
  c.restore();
}

// Rotate the run's own slice paths into twelve pieces of leaded glass.
function rose(c: C, print: WindowPrint, portraits: (HTMLImageElement | null)[]) {
  const colours = print.shards.map((id) => SPECTRUM_META[shardById(id)!.spectrum].color);
  if (!colours.length) colours.push('#72eac1', '#7196fc');
  const fill = (i: number) => colours[(i + print.seed) % colours.length];
  const offset = print.paths.reduce((v, p) => v + p.banks + p.hits, 0);
  c.save();
  c.rotate(((print.seed % 24) * tau) / 144);
  for (let i = 0; i < 12; i++) {
    c.rotate(tau / 12);
    c.save();
    const tint = fill(i),
      hue = fill(i + 1 + offset);
    const pane = new Path2D('M 0 0 L -75 -264 Q -80 -407 0 -454 Q 80 -407 75 -264 Z');
    c.fillStyle = tint;
    c.fill(pane);
    c.strokeStyle = lead;
    c.lineWidth = 5;
    c.stroke(pane);
    c.clip(pane);
    for (let j = 0; j < 7; j++) {
      const y = -90 - j * 60,
        w = (j + 1) * 14;
      c.beginPath();
      c.moveTo(-w, y);
      c.lineTo(0, y - 60);
      c.lineTo(w, y);
      c.lineTo(0, y + 60);
      c.closePath();
      c.fillStyle = j % 2 ? hue : tint;
      c.fill();
      c.strokeStyle = lead;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = j % 2 ? '#06154877' : '#fffbda33';
      c.fill();
      c.beginPath();
      c.moveTo(0, y - 60);
      c.lineTo(w, y);
      c.lineTo(0, y + 60);
      c.closePath();
      c.fillStyle = '#02284459';
      c.fill();
      c.stroke();
    }
    c.save();
    c.translate(-100, -402);
    c.scale(200 / 1280, 338 / 760);
    for (const [j, shot] of print.paths.entries()) {
      if (j % 4 !== i % 4) continue;
      c.beginPath();
      for (const seg of shot.segments) {
        c.moveTo(seg.x1, seg.y1);
        c.lineTo(seg.x2, seg.y2);
      }
      c.strokeStyle = lead;
      c.lineWidth = 12;
      c.stroke();
      c.strokeStyle = shot.perfect ? '#fff5aa' : fill(j);
      c.lineWidth = 5;
      c.stroke();
    }
    c.restore();
    const glow = c.createRadialGradient(0, -330, 3, 0, -320, 174);
    glow.addColorStop(0, '#fffacb99');
    glow.addColorStop(0.39, '#ffffee05');
    glow.addColorStop(1, '#00102a80');
    c.fillStyle = glow;
    c.fill(pane);
    c.lineWidth = 10;
    c.strokeStyle = lead;
    c.stroke(pane);
    c.lineWidth = 4;
    c.strokeStyle = gold;
    c.stroke(pane);
    c.restore();
    c.save();
    c.rotate(tau / 24);
    const point = new Path2D('M0 -160 Q55 -331 0 -442 Q-55 -331 0 -160');
    c.fillStyle = '#132339';
    c.fill(point);
    c.strokeStyle = gold;
    c.lineWidth = 2;
    c.stroke(point);
    jewel(c, 0, -374, 14, 52, hue);
    jewel(c, 0, -290, 8, 22, tint);
    c.restore();
  }
  c.restore();
  dial(c, 480);
  ring(c, 488, gold, 4);
  for (let i = 0; i < 4; i++) {
    const boss = portraits[i],
      a = (tau * i) / 4;
    c.save();
    c.translate(Math.cos(a) * 336, Math.sin(a) * 336);
    if (boss) {
      c.fillStyle = '#10293f';
      ring(c, 75, gold, 3);
      c.fill();
      ring(c, 69, gold);
      c.clip();
      c.drawImage(boss, -68, -68, 136, 136);
    } else jewel(c, 0, 0, 17, 27, fill(i + offset));
    c.restore();
  }
  c.fillStyle = '#091c2f';
  ring(c, 118, gold, 4);
  c.fill();
  dial(c, 112);
  for (let j = 0; j < 8; j++) {
    c.rotate(tau / 8);
    jewel(c, 0, 51, 14, 39, fill(j));
  }
  jewel(c, 0, 0, 16, 21, '#fff5cb');
}

// A different setting and outer lattice for each earned workshop honour.
export const finishes: Record<string, [string, string, string, string, number]> = {
  classic: ['Cathedral', '#123446', '#020818', '#207173', 32],
  perfect: ['Sunfire', '#754228', '#210e18', '#ffca62', 24],
  prism: ['Aurora', '#31515c', '#071638', '#31eda7', 18],
  master: ['Imperial', '#562755', '#1a0d31', '#eda8ff', 12],
  clean: ['Porcelain', '#718e92', '#122743', '#fcf4db', 48],
  line: ['Daybreak', '#ae654c', '#241b45', '#ffa3bc', 16],
  echo: ['Moonrise', '#244373', '#030a25', '#89cfff', 28],
};
export async function drawWindow(canvas: HTMLCanvasElement, print: WindowPrint, finish = 'classic') {
  const imgs = await Promise.all([0, 1, 2, 3].map((i) => (print.bosses.includes(i) ? load('boss-' + i) : Promise.resolve(null))));
  if (!canvas.isConnected) return;
  canvas.width = 2560;
  canvas.height = 1440;
  const c = canvas.getContext('2d')!;
  c.scale(1.25, 1.25);
  c.translate(1024, 576);
  const bg = c.createRadialGradient(0, 0, 0, 0, 0, 1150);
  const [, wash, base, gem, spokes] = finishes[finish];
  bg.addColorStop(0, '#6d6250');
  bg.addColorStop(0.45, wash);
  bg.addColorStop(1, base);
  c.fillStyle = bg;
  c.fillRect(-1024, -576, 2048, 1152);
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(1024, 0);
    dial(c, 480);
    dial(c, 435);
    dial(c, 335);
    dial(c, 325);
    for (let i = 0; i < spokes; i++) {
      c.rotate(tau / spokes);
      c.beginPath();
      c.moveTo(0, 145);
      c.bezierCurveTo(-70, 276, -15, 351, 0, 426);
      c.bezierCurveTo(15, 351, 70, 276, 0, 145);
      c.fillStyle = gem + (i % 2 ? '12' : '25');
      c.fill();
      c.strokeStyle = '#efc48488';
      c.lineWidth = 2;
      c.stroke();
      jewel(c, 0, 374, 7, 19, gem);
      if (i % 2 === 0) jewel(c, 0, 290, 5, 9, gold);
    }
    c.restore();
  }
  c.strokeStyle = gold;
  c.lineWidth = 2;
  c.strokeRect(-1004, -556, 2008, 1112);
  c.strokeRect(-996, -548, 1992, 1096);
  rose(c, print, imgs);
  c.fillStyle = '#ffdfa4';
  c.textAlign = 'center';
  c.font = '23px Georgia';
  c.fillText(
    'P R I S M K E E P    ✧    ' + print.label.toUpperCase() + '    ✧    ' + print.score.toLocaleString('en-US'),
    0,
    532,
  );
}

// Tactical replay, using the actual mirrors, targets and curve chords at release.
export async function replay(canvas: HTMLCanvasElement, shot: Replay, signal: AbortSignal) {
  const [bg, dora, ...sprites] = await Promise.all([
    load('sanctum-' + shot.act),
    load('cast-0'),
    ...shot.enemies.map((e) => load((e.isBoss ? 'boss-' : 'cast-') + e.spriteIndex)),
  ]);
  if (signal.aborted || !shot.segments.length) return;
  canvas.width = 1280;
  canvas.height = 760;
  const c = canvas.getContext('2d')!;
  const length = (seg: Replay['segments'][number]) => Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1);
  const sum = shot.segments.reduce((n, l) => n + length(l), 0);
  const start = performance.now();
  const frame = (t: number) => {
    if (signal.aborted) return;
    const progress = Math.min(1, Math.max(0, (((t - start) % 4200) - 550) / 2350));
    c.globalAlpha = 1;
    c.fillStyle = lead;
    c.fillRect(0, 0, 1280, 760);
    c.globalAlpha = 0.4;
    if (bg) c.drawImage(bg, 0, 0, 1280, 760);
    c.globalAlpha = 1;
    for (const m of shot.mirrors) {
      c.save();
      c.translate(m.x, m.y);
      ring(c, m.radius + 8, gold, 3);
      jewel(c, 0, 0, 16, 26, '#75ffe2');
      c.restore();
    }
    let left = progress * sum,
      x = shot.segments[0].x1,
      y = shot.segments[0].y1;
    const hits = new Set<number>();
    for (const l of shot.segments) {
      const d = length(l) || 1,
        u = Math.min(1, left / d);
      x = l.x1 + (l.x2 - l.x1) * u;
      y = l.y1 + (l.y2 - l.y1) * u;
      c.beginPath();
      c.moveTo(l.x1, l.y1);
      c.lineTo(x, y);
      c.lineCap = 'round';
      c.strokeStyle = shot.perfect ? '#ffce5d' : '#58ffd1';
      c.lineWidth = 11;
      c.stroke();
      c.strokeStyle = '#fffdec';
      c.lineWidth = 3;
      c.stroke();
      for (const e of shot.enemies) {
        const dx = l.x2 - l.x1,
          dy = l.y2 - l.y1;
        const k = Math.min(u, Math.max(0, ((e.x - l.x1) * dx + (e.y - l.y1) * dy) / (d * d)));
        if (Math.hypot(e.x - l.x1 - dx * k, e.y - l.y1 - dy * k) <= e.radius + 28 && shot.struck.includes(e.id)) hits.add(e.id);
      }
      left -= d;
      if (left <= 0) break;
    }
    shot.enemies.forEach((e, i) => {
      const im = sprites[i],
        r = e.radius * 1.45;
      if (im) c.drawImage(im, e.x - r, e.y - r, 2 * r, 2 * r);
      if (hits.has(e.id)) {
        c.save();
        c.translate(e.x, e.y);
        ring(c, r + 4, '#ffdc75', 5);
        c.restore();
      }
    });
    if (dora) c.drawImage(dora, x - 55, y - 55, 110, 110);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
