import { WORLD_W as W, WORLD_H as H, SURFACE_Y } from './goldvein-game.js';
import type { BiomeSpec } from './goldvein-data.js';
import { art, glow, layer, oval, stroke, TAU, wash, type Ink } from './goldvein-art.js';

// Scenery has its own seed and never advances the encounter RNG.
export function painter(seed: number) {
  return (span = 1) => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0;
    return ((seed >>> 0) * span) / 4294967296;
  };
}
type Rand = ReturnType<typeof painter>;

let tooth: HTMLCanvasElement | undefined;
function grain(c: Ink) {
  if (!tooth) {
    const brush = layer(240, 240),
      rng = painter(47),
      p = brush.createImageData(240, 240);
    for (let i = 0; i < p.data.length; i += 4) {
      p.data[i] = p.data[i + 1] = p.data[i + 2] = rng() > 0.48 ? 240 : 0;
      p.data[i + 3] = rng(17);
    }
    brush.putImageData(p, 0, 0);
    tooth = brush.canvas;
  }
  c.fillStyle = c.createPattern(tooth, 'repeat')!;
  c.fillRect(0, 0, W + 50, H);
}

function gear(c: Ink, x: number, y: number, r: number, a: number) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.scale(r / 100, r / 100);
  const rim = wash(c, -100, 100, '#724649', '#cd8558', '#512e3c');
  const hub = '#29162c';
  for (let i = 0; i < 20; i++) {
    c.rotate(TAU / 20);
    art(c, 'M-11 -80 L-7 -100 L7 -100 L11 -80Z', rim, hub, 3);
  }
  for (let i = 0; i < 8; i++) {
    c.rotate(TAU / 8);
    stroke(c, hub, 17, 0, 0, 0, -72);
    stroke(c, rim, 11, 0, 0, 0, -72);
  }
  c.beginPath();
  c.arc(0, 0, 77, 0, TAU);
  c.strokeStyle = hub;
  c.lineWidth = 24;
  c.stroke();
  c.strokeStyle = rim;
  c.lineWidth = 17;
  c.stroke();
  c.strokeStyle = '#ffa253';
  c.lineWidth = 1.8;
  c.stroke();
  oval(c, 0, 0, 25, 25, rim, hub, 4);
  oval(c, 0, 0, 12, 12, hub);
  c.restore();
}

function city(c: Ink, rng: Rand) {
  for (let row = 0; row < 3; row++) {
    const base = ['#744052', '#4d2c41', '#2a192d'][row];
    const y0 = 36 + row * 86;
    for (let x = -30; x < W + 80;) {
      const y = y0 + rng(95) - 35;
      const w = 20 + rng(50) + row * 9;
      const windows = Math.floor(w / 11);
      c.fillStyle = base;
      c.fillRect(x, y, w, 380);
      c.fillRect(x - 3, y - 4, w + 6, 6);
      c.fillRect(x + w * 0.2, y - 14, w * 0.6, 12);
      c.fillRect(x + w * 0.65, y - 46, 3, 42);
      if (rng() < 0.42) oval(c, x + w / 2, y - 11, w * 0.32, w * 0.33, base);
      c.fillStyle = '#ffb56838';
      c.fillRect(x + w - 3, y, 3, 320);
      for (let yy = y + 6; yy < 320; yy += 15) {
        for (let j = 0; j < windows; j++) {
          c.fillStyle = rng() > 0.6 ? '#ffae55a1' : '#200d2f55';
          c.fillRect(x + 5 + j * 11, yy, 4, 8);
        }
      }
      x += w + rng(21);
    }
    if (row === 0) {
      glow(c, 740, 164, 330, '#ff813c', 0.85);
      for (let j = 0; j < 7; j++) {
        c.fillStyle = '#ffd58512';
        c.fillRect(0, rng(230), W + 50, 4 + rng(25));
      }
    }
  }
  c.fillStyle = '#241832';
  c.fillRect(0, 163, W + 50, 15);
  for (let x = 0; x < W + 120; x += 130) {
    stroke(c, '#201432', 10, x, 310, x, 174, x + 65, 235, x + 130, 174);
    stroke(c, '#c77949', 2, x, 163, x + 130, 163);
    oval(c, x, 171, 3, 3, '#ffd37b');
    glow(c, x, 171, 21, '#ffa856', 0.55);
  }
}

function kelp(c: Ink, rng: Rand, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  for (let i = 0; i < 6; i++) {
    c.rotate(rng(0.3) - 0.16);
    const p = new Path2D();
    p.moveTo(0, 0);
    p.bezierCurveTo(rng(60) - 30, -24, rng(70) - 35, -40, rng(110) - 55, -58 - rng(45));
    art(c, p, null, i % 2 ? '#13658d' : '#0b3864', 3);
    for (let j = 0; j < 4; j++) {
      oval(c, rng(33) - 18, -rng(45) - 12, 1.4, 1.7, '#64cdce77');
    }
  }
  c.restore();
}

function trench(c: Ink, rng: Rand) {
  glow(c, 702, 36, 445, '#29d5ff', 0.54);
  for (let i = 0; i < 42; i++) {
    const x = rng(W + 80),
      w = rng(130) + 30,
      y = rng(220) + 65;
    c.fillStyle = wash(c, y, 330, '#0820478a', '#0a1438');
    c.fillRect(x, y, w, 350 - y);
    oval(c, x + w * 0.5, y, w * 0.5, w * 0.23, '#0a295460');
  }
  for (let i = 0; i < 60; i++) kelp(c, rng, rng(W + 50), 336, 0.3 + rng(1.2));
  for (let i = 0; i < 6; i++) {
    const x = rng(W + 40),
      y = 70 + rng(130),
      scale = 0.4 + rng(1.2);
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    glow(c, 0, 0, 90, '#1598dd', 0.58);
    for (let j = 0; j < 6; j++) {
      const p = new Path2D();
      p.moveTo(6 * j - 16, 0);
      p.bezierCurveTo(6 * j + 1, 20, 6 * j - 29, 35, 6 * j - 7, rng(60) + 40);
      art(c, p, null, '#61e8ff55', 1.25);
    }
    art(
      c,
      'M-22 0 C-23 -35 27 -28 22 0 Q0 10 -22 0Z',
      wash(c, -20, 0, '#63dde5ba', '#5471bb67'),
      '#8dffffa3',
      1.3
    );
    oval(c, 0, 0, 21, 4, '#dbaafe67');
    glow(c, 0, 0, 22, '#83ffff', 0.59);
    c.restore();
  }
}

export function crystal(c: Ink, x: number, y: number, r: number, angle: number, main: string, side: string) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(r, r);
  art(c, 'M-7 0 L-8 -21 L0 -33 L8 -22 L7 -2 L1 3Z', main, '#19132c', 1.6);
  art(c, 'M-7 0 L-8 -21 L-2 -18 L1 3Z M0 -33 L8 -22 L-2 -18Z', side);
  art(c, 'M-8 -21 L0 -33 L-2 -18Z', '#fffae7cb');
  art(c, 'M-2 -18 L8 -22 L0 -3Z', '#fffac685');
  art(c, 'M-6 -16 L-5 -8 M-2 -17 L0 -4', null, '#fffcea9e', 0.85);
  c.restore();
}

function atrium(c: Ink, rng: Rand) {
  for (let i = 0; i < 42; i++) {
    const x = rng(W + 50);
    crystal(c, x, 359, 4 + rng(6), rng(0.7) - 0.35, '#882870', '#491859');
    crystal(c, x, -30, 2 + rng(4), Math.PI + rng(0.5) - 0.25, '#671056', '#b14478');
  }
  glow(c, 660, 184, 520, '#431153', 0.88);
  for (let i = 0; i < 9; i++) {
    const x = rng(W + 50);
    crystal(c, x, 356, 2 + rng(3), rng(0.7) - 0.35, '#f95587', '#aa3882');
    glow(c, x, 247, 125, '#fa497a', 0.47);
  }
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(657, 140, 114 + i * 13, 0, TAU);
    c.lineWidth = i === 1 ? 4 : 1;
    c.strokeStyle = '#f577ac99';
    c.setLineDash(i === 1 ? [2, 7] : []);
    c.stroke();
  }
  c.setLineDash([]);
  glow(c, 657, 140, 190, '#f75576', 0.71);
  c.save();
  c.translate(657, 140);
  art(
    c,
    'M0 -88 L52 -13 L30 49 L0 87 L-45 23 L-52 -10Z',
    wash(c, -80, 90, '#f8baae', '#cf246e', '#59204e'),
    '#ffa97e',
    2
  );
  art(c, 'M0 -88 L-14 -12 L-52 -10Z M-14 -12 L52 -13 L0 87Z', '#fff8b67e');
  art(c, 'M0 -88 L18 -3 L30 49 L-9 7Z', '#ff74979c');
  c.restore();
}

export function paintSky(c: Ink, b: BiomeSpec, source?: HTMLImageElement) {
  const rng = painter(b.index * 1405 + 14);
  c.fillStyle = wash(c, 0, 345, b.skyTop, b.skyBottom);
  c.fillRect(0, 0, W + 50, 370);
  if (source && source.naturalWidth > 0) {
    const h = [760, 680, 720, 665][b.index];
    c.drawImage(source, 0, [-164, -96, -185, -145][b.index], W + 50, h);
    c.fillStyle = wash(c, 0, 330, '#140c2770', '#1a142c20', '#1d0c2177');
    c.fillRect(0, 0, W + 50, 355);
  } else if (b.id === 'trench') trench(c, rng);
  else if (b.id === 'foundry') city(c, rng);
  else if (b.id === 'heart') atrium(c, rng);
  if (b.index >= 4) {
    c.fillStyle = wash(c, 0, 330, '#1a0c27a3', '#150e2c2e', '#1507268a');
    c.fillRect(0, 0, W + 50, 355);
  }
  grain(c);
}

export function skyLife(c: Ink, b: BiomeSpec, t: number) {
  if (b.id === 'foundry') {
    gear(c, 88, 87, 121, -t * 0.16);
    gear(c, 1213, 184, 169, t * 0.11);
    gear(c, 1093, 35, 40, -t * 0.45);
  }
  if (b.id === 'heart') glow(c, 657, 133, 150, '#ffc875', 0.52 + Math.sin(t * 4) * 0.17);
  if (b.id === 'trench') {
    for (let i = 0; i < 23; i++) {
      c.save();
      c.translate(W + 48 - ((t * 31 + i * 31) % (W + 135)), 90 + Math.sin(i * 3) * 31 + Math.sin(t * 2 + i) * 6);
      c.scale(1, 0.85 + Math.sin(t * 7 + i) * 0.3);
      art(c, 'M-9 0 Q-4 -6 4 -1 L9 -4 L9 4 L4 1 Q-4 5 -9 0Z', '#07254fac');
      c.restore();
    }
  }
  c.save();
  c.globalCompositeOperation = 'screen';
  const beam = [0, 4].includes(b.index);
  if (beam) {
    c.fillStyle = wash(c, 0, 305, '#feefb328', '#feefb300');
    for (let i = 0; i < 8; i++) {
      c.save();
      c.translate(567 + i * 47 + Math.sin(t * 0.4 + i) * 38, 0);
      c.transform(0.3 + (i % 3) * 0.45, 0, b.id === 'trench' ? -0.37 : -0.64, 1, 0, 0);
      art(c, 'M0 0 H49 L98 313 H-61Z', c.fillStyle);
      c.restore();
    }
  }
  for (let i = 0; i < 52; i++) {
    const x = (i * 131.7 + Math.sin(t * 1.1 + i) * 12 + 35) % (W + 47);
    const y = 353 - ((i * 81 + t * (11 + (i % 22))) % 360);
    const r = 0.96 + 0.66 * Math.sin(i + t * 2);
    if (i % 4 === 0) glow(c, x, y, r * 8, b.accent, 0.5);
    oval(c, x, y, r, r, beam ? '#adfbf4c1' : '#ffce8799');
  }
  c.restore();
}

// Lost architecture, mineral layers and details buried under the playfield.
function relics(c: Ink, b: BiomeSpec, rng: Rand) {
  c.save();
  c.globalAlpha = 0.32;
  if (b.id === 'foundry') {
    for (let i = 0; i < 10; i++) gear(c, rng(W), 355 + rng(400), 24 + rng(59), rng(TAU));
  } else if (b.id === 'cistern' || b.id === 'dragon') {
    for (let i = 0; i < 12; i++) {
      c.save();
      c.translate(rng(W), 340 + rng(360));
      c.rotate(rng(2) - 1);
      const n = b.id === 'dragon' ? 5 : 3;
      for (let j = 0; j < 14; j++) {
        const x = (j % n) * 38 + (Math.floor(j / n) % 2) * 4,
          y = Math.floor(j / n) * (n === 5 ? 19 : 38);
        c.fillStyle = '#090b27';
        c.fillRect(x, y, 36, n === 5 ? 17 : 36);
        stroke(c, b.soilStroke, 2, x, y + 1, x + 36, y + 1);
        if (n === 3) {
          c.save();
          c.translate(x + 18, y + 18);
          for (let k = 0; k < 4; k++) {
            c.rotate(TAU / 4);
            art(c, 'M0 0 Q-8 -7 0 -15 Q8 -7 0 0Z', b.soilStroke);
          }
          c.restore();
        }
      }
      c.restore();
    }
  } else if (b.id === 'amber') {
    for (let i = 0; i < 10; i++) {
      const x = rng(W),
        y = 315 + rng(430);
      for (let j = 0; j < 22; j++) {
        c.save();
        c.translate(x + (j % 5) * 26 + (j % 10 < 5 ? 13 : 0), y + Math.floor(j / 5) * 22);
        art(c, 'M0 -13 L11 -6 L11 6 L0 13 L-11 6 L-11 -6Z', '#371632', b.soilStroke, 1.4);
        c.restore();
      }
    }
  } else if (b.id === 'heart') {
    for (let i = 0; i < 34; i++) crystal(c, rng(W), 330 + rng(440), 1 + rng(2), rng(6), '#c3448d', '#4f2962');
  } else if (b.id === 'trench') {
    for (let i = 0; i < 50; i++) kelp(c, rng, rng(W), 390 + rng(410), rng(1.4) + 0.5);
  }
  for (let i = 0; i < 7; i++) {
    c.save();
    c.translate(rng(W), 390 + rng(365));
    c.rotate(rng(TAU));
    c.scale(0.84, 0.84);
    art(
      c,
      'M0 0 C-5 0 -6 -9 0 -10 C20 -11 20 13 4 16 C-27 25 -36 -26 -7 -34 C17 -45 47 -18 37 10 L14 4',
      null,
      '#150f24',
      7
    );
    art(
      c,
      'M0 0 C-5 0 -6 -9 0 -10 C20 -11 20 13 4 16 C-27 25 -36 -26 -7 -34 C17 -45 47 -18 37 10 L14 4',
      null,
      '#ffe1a6',
      3.6
    );
    for (let j = 0; j < 15; j++) {
      c.rotate(-0.34);
      stroke(c, '#f6c497', 2, 13, 0, 35 - j * 1.42, 0);
    }
    c.restore();
  }
  c.restore();
}

function root(c: Ink, x: number, y: number, w: number, angle: number, rng: Rand) {
  const points = [{ x, y, w }];
  for (let i = 0; i < 18 && w > 1; i++) {
    x += Math.sin(angle) * 17;
    y += Math.cos(angle) * 17;
    points.push({ x, y, w });
    if (w > 5 && rng() < 0.19) root(c, x, y, w * 0.49, angle + (rng() < 0.5 ? -1 : 1), rng);
    w *= 0.9;
    angle += rng(0.86) - 0.43;
  }
  for (let j = 0; j < 4; j++) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const dx = j >= 2 ? -0.21 : 0,
        dy = j === 0 ? 4 : 0;
      const width = [a.w + 4, a.w, a.w * 0.54, a.w * 0.1][j];
      stroke(
        c,
        ['#190f1a70', '#452029', '#9a5937', '#d18d53'][j],
        width,
        a.x + dx * a.w,
        a.y + dy,
        b.x + dx * b.w,
        b.y + dy
      );
    }
  }
}

function bedrock(c: Ink, b: BiomeSpec, rng: Rand) {
  // Broken planes of sediment, with a chipped lit top and deep underside.
  for (let i = 0; i < 2500; i++) {
    const x = rng(W + 40) - 20,
      y = 222 + rng(555);
    const r = i < 420 ? 10 + rng(58) : 1 + rng(12);
    const h = r * (0.24 + rng(0.64));
    c.save();
    c.translate(x, y);
    c.rotate(Math.sin(0.017 * x + 0.011 * y) * 0.32 + rng(0.5) - 0.25);
    c.scale(r, h);
    art(
      c,
      'M-1 0 L-.75 -.54 L-.33 -.68 L.71 -.48 L1 .04 L.46 .72 L-.4 .67Z',
      rng() > 0.4 ? '#100b2128' : '#fff4c00b'
    );
    art(c, 'M-1 0 L-.75 -.54 L-.33 -.68 L.71 -.48 L-.12 -.39Z', b.soilStroke + '29');
    if (r > 13) art(c, 'M1 .04 L.46 .72 L-.4 .67 L.26 .35Z', '#0000161a');
    c.restore();
  }
}

export function paintEarth(c: Ink, b: BiomeSpec, seed: number, horizon: Path2D, top: Float32Array) {
  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';
  const rng = painter(seed);
  c.clip(horizon);
  c.fillStyle = wash(c, 240, H, b.soilTop, b.soilMid, b.soilDeep);
  c.fillRect(0, 192, W, H);
  for (let i = 0; i < 48; i++) {
    const p = new Path2D();
    const offset = rng(400),
      y = 245 + i * 11;
    let x = -38;
    p.moveTo(x, y);
    while (x < W + 60) {
      x += 24 + rng(64);
      p.lineTo(x, y + Math.sin(x * 0.016 + offset) * 17 + rng(11));
    }
    art(c, p, null, i % 2 ? '#250b2526' : '#ffd19a11', 1 + rng(22));
  }
  relics(c, b, rng);
  if (b.id === 'banyan') {
    for (let i = 0; i < 21; i++) {
      const x = rng(W);
      root(c, x, top[Math.floor(x / 10)] - 10, 9 + rng(16), rng(1.6) - 0.8, rng);
    }
  }
  bedrock(c, b, rng);
  c.fillStyle = wash(c, 290, H, '#12091800', '#10051c3b');
  c.fillRect(0, 220, W, H);
  grain(c);
  c.restore();
  const moss = b.id === 'banyan';
  const main = moss ? '#61964a' : b.soilStroke;
  const light = moss ? '#dcf282' : b.accent;
  art(c, horizon, null, '#160d22b3', 22);
  art(c, horizon, null, moss ? '#394428' : b.soilMid, 16);
  art(c, horizon, null, main, 10);
  art(c, horizon, null, light, 2);
  for (let i = 0; i < 540; i++) {
    const x = rng(W),
      j = Math.floor(x / 10);
    const y = top[j] + rng(9) - 5;
    c.save();
    c.translate(x, y);
    c.rotate(rng(1.4) - 0.7);
    if (moss) {
      c.scale(0.57 + rng(1.6), 0.54 + rng(1.24));
      art(c, 'M-3 0 Q-6 -4 -6 -9 L0 -3 Q0 -7 4 -13 Q6 -4 3 0Z', rng() > 0.6 ? '#8fbf48' : '#477733');
      art(c, 'M-1 -1 L3 -10 L1 -3Z', light);
      if (rng() < 0.065) {
        oval(c, 0, -8, 4, 3, '#fff4d3');
        oval(c, 0, -8, 2, 2, '#feb62d');
      }
    } else {
      oval(c, 0, 0, 2 + rng(6), 2 + rng(3), i % 3 ? main : b.soilMid);
      if (i % 11 === 0) crystal(c, 0, 3, 0.38 + rng(0.4), 0, main, b.soilMid);
    }
    c.restore();
  }
}

export function paintTunnels(c: Ink, b: BiomeSpec, seed: number, horizon: Path2D) {
  const rng = painter(seed + 155);
  c.save();
  c.clip(horizon);
  c.fillStyle = wash(c, SURFACE_Y - 45, H, b.soilDeep, '#181025', '#08091a');
  c.fillRect(0, 180, W, H);
  for (let i = 0; i < 28; i++) {
    glow(c, rng(W), 320 + rng(460), 40 + rng(190), b.index < 2 ? '#279290' : b.soilStroke, 0.29);
  }
  for (let i = 0; i < 135; i++) {
    const x = rng(W),
      y = 240 + rng(H - 240);
    c.save();
    c.translate(x, y);
    c.scale(0.4 + rng(2), 0.7 + rng(2));
    art(c, 'M-15 51 L-6 -2 L5 -26 L13 16 L29 49Z', '#110c2280');
    art(c, 'M-15 51 L-6 -2 L5 -26 L-5 46Z', '#70436e26');
    if (i % 4 === 1) oval(c, 1, 15, 1, 1, b.accent + '94');
    c.restore();
  }
  grain(c);
  c.restore();
}
