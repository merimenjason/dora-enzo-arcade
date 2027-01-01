// Procedural high-resolution Canvas2D textures for all 7 handcrafted diorama bowls and props.
// Gives every arena authentic wood-grain, Peranakan glaze, hammered bronze, kiln crackle and void-deck mosaic detail.

import * as THREE from 'three';
import type { ArenaHazardKind, CrownId } from './gasing-data.js';

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createBowlTexture(hazard: ArenaHazardKind): THREE.CanvasTexture {
  const size = 1024;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size * 0.5;

  if (hazard === 'coasters') {
    // Rich hand-turned Burmese teakwood concentric bowl grain
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, maxR);
    grad.addColorStop(0, '#78411f');
    grad.addColorStop(0.42, '#9a582b');
    grad.addColorStop(0.78, '#7e431e');
    grad.addColorStop(1, '#592b12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Concentric lathe grain rings
    for (let r = 16; r < maxR; r += 6) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = r % 18 === 0 ? 'rgba(42, 18, 6, 0.28)' : 'rgba(235, 175, 102, 0.12)';
      ctx.lineWidth = r % 24 === 0 ? 3.2 : 1.4;
      ctx.stroke();
    }
    // Fine radial wood pores
    for (let i = 0; i < 160; i++) {
      const a = (i / 160) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 35, cy + Math.sin(a) * 35);
      ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(35,14,5,0.1)' : 'rgba(255,212,145,0.06)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    // Brass inlay center ring & outer band
    for (const r of [90, 290, 445]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(236, 185, 86, 0.72)';
      ctx.lineWidth = r === 445 ? 7 : 4;
      ctx.stroke();
    }
  } else if (hazard === 'whirlpool') {
    // Peranakan cobalt-and-ivory porcelain saucer
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR);
    grad.addColorStop(0, '#fbf8ef');
    grad.addColorStop(0.5, '#f0ece1');
    grad.addColorStop(0.86, '#dce4ee');
    grad.addColorStop(1, '#265399');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Painted blue lotus petals radiating from center
    ctx.save();
    ctx.translate(cx, cy);
    for (let ring = 0; ring < 3; ring++) {
      const count = ring === 0 ? 10 : ring === 1 ? 16 : 24;
      const dist = ring === 0 ? 85 : ring === 1 ? 215 : 375;
      const pr = ring === 0 ? 48 : ring === 1 ? 60 : 54;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(dist, 0, pr, pr * 0.42, 0, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(30, 82, 165, 0.55)';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.fillStyle = 'rgba(54, 128, 214, 0.14)';
        ctx.fill();
        ctx.restore();
      }
    }
    // Delicate cobalt spiral guides showing whirlpool direction
    for (let arm = 0; arm < 4; arm++) {
      ctx.beginPath();
      for (let t = 0; t <= 1; t += 0.02) {
        const ang = arm * (Math.PI / 2) + t * Math.PI * 1.45;
        const rad = 55 + t * 380;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (t === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = 'rgba(32, 95, 185, 0.36)';
      ctx.lineWidth = 5;
      ctx.stroke();
    }
    ctx.restore();
    for (const r of [140, 315, 452]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#1f4f9c';
      ctx.lineWidth = r === 452 ? 12 : 4;
      ctx.stroke();
    }
  } else if (hazard === 'monsoon') {
    // Weathered kampong slate tiles with rainwater sheen
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR);
    grad.addColorStop(0, '#364d59');
    grad.addColorStop(0.65, '#293d47');
    grad.addColorStop(1, '#1d2b33');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Slate stone slabs & weathered mortar lines
    ctx.strokeStyle = 'rgba(130, 195, 212, 0.2)';
    ctx.lineWidth = 3;
    for (let r = 80; r < maxR; r += 85) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
      const segs = Math.max(8, Math.round(r / 28));
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2 + r * 0.01;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 85), cy + Math.sin(a) * (r - 85));
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        ctx.stroke();
      }
    }
    // Copper rain-drain center medallion
    ctx.beginPath();
    ctx.arc(cx, cy, 74, 0, Math.PI * 2);
    ctx.fillStyle = '#4e776f';
    ctx.fill();
    ctx.strokeStyle = '#cf8c55';
    ctx.lineWidth = 6;
    ctx.stroke();
  } else if (hazard === 'astrolabe') {
    // Deep indigo lacquer with engraved golden celestial degree rings
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR);
    grad.addColorStop(0, '#182442');
    grad.addColorStop(0.55, '#1f2e54');
    grad.addColorStop(1, '#131b33');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Highlight rotating brass track zone (r = 2.3..6.2 / 9.8 => 0.23..0.63)
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 0.63, 0, Math.PI * 2);
    ctx.arc(cx, cy, maxR * 0.235, 0, Math.PI * 2, true);
    ctx.fillStyle = 'rgba(214, 165, 68, 0.22)';
    ctx.fill();

    // Engraved degree ticks & constellations
    ctx.strokeStyle = 'rgba(246, 206, 104, 0.68)';
    for (const r of [maxR * 0.235, maxR * 0.44, maxR * 0.63, maxR * 0.88]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.lineWidth = r > maxR * 0.8 ? 6 : 3.5;
      ctx.stroke();
    }
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const inner = i % 6 === 0 ? maxR * 0.235 : maxR * 0.56;
      const outer = i % 6 === 0 ? maxR * 0.88 : maxR * 0.63;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
      ctx.lineWidth = i % 6 === 0 ? 2.4 : 1.3;
      ctx.strokeStyle = i % 6 === 0 ? 'rgba(246,206,104,0.48)' : 'rgba(246,206,104,0.28)';
      ctx.stroke();
    }
  } else if (hazard === 'kiln') {
    // Crackle-glazed terracotta & glowing molten gold veins
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR);
    grad.addColorStop(0, '#66281c');
    grad.addColorStop(0.55, '#4b1e16');
    grad.addColorStop(1, '#2b110d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Kintsugi / kiln ember cracks
    for (let i = 0; i < 28; i++) {
      const a0 = (i / 28) * Math.PI * 2;
      ctx.beginPath();
      let r = 35;
      let a = a0;
      ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      for (let s = 0; s < 8; s++) {
        r += 56;
        a += (((i * 7 + s * 13) % 5) - 2) * 0.08;
        ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(255, 148, 48, 0.55)' : 'rgba(255, 200, 96, 0.25)';
      ctx.lineWidth = i % 3 === 0 ? 3.2 : 1.5;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, 240, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 134, 52, 0.42)';
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (hazard === 'voiddeck') {
    // Classic Singapore HDB void-deck mosaic tile court with chalk battle circle
    ctx.fillStyle = '#3f524c';
    ctx.fillRect(0, 0, size, size);
    const tile = 32;
    for (let y = 0; y < size; y += tile) {
      for (let x = 0; x < size; x += tile) {
        const checker = (x / tile + y / tile) % 2 === 0;
        const hash = ((x * 37 + y * 17) % 19) / 19;
        ctx.fillStyle = checker
          ? `rgb(${62 + Math.round(hash * 14)}, ${82 + Math.round(hash * 14)}, ${75 + Math.round(hash * 12)})`
          : `rgb(${54 + Math.round(hash * 12)}, ${70 + Math.round(hash * 12)}, ${65 + Math.round(hash * 12)})`;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    // Hand-drawn white/coral chalk battle rings
    ctx.setLineDash([18, 12]);
    ctx.beginPath();
    ctx.arc(cx, cy, 340, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 246, 224, 0.72)';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(cx, cy, 135, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 134, 108, 0.65)';
    ctx.lineWidth = 6;
    ctx.stroke();
  } else {
    // Arena 7: Hammered Imperial Antique Bronze Temple Gong!
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, maxR);
    grad.addColorStop(0, '#f2c45a');
    grad.addColorStop(0.18, '#b57f2c');
    grad.addColorStop(0.52, '#7d5622');
    grad.addColorStop(0.84, '#593b18');
    grad.addColorStop(1, '#3b2510');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Hammered dimples across the bronze face
    for (let ring = 45; ring < maxR - 20; ring += 24) {
      const count = Math.round((Math.PI * 2 * ring) / 26);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + ring * 0.03;
        const x = cx + Math.cos(a) * ring;
        const y = cy + Math.sin(a) * ring;
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 225, 130, 0.14)' : 'rgba(38, 20, 6, 0.14)';
        ctx.fill();
      }
    }
    // Ornate temple gong concentric rings & cloud motifs
    for (const r of [98, 210, 345, 448]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = r === 98 ? 'rgba(255, 234, 152, 0.88)' : 'rgba(246, 198, 86, 0.65)';
      ctx.lineWidth = r === 98 ? 8 : 5;
      ctx.stroke();
    }
  }

  // A distinct chased border and sunburst medallion. Texture stays on the
  // lathe while the live hazard and collision marks are composited above it.
  const gilding = hazard === 'whirlpool' ? '#194f8f' : hazard === 'monsoon' ? '#99ded8' : '#ffcf78';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.strokeStyle = gilding;
  ctx.fillStyle = gilding;
  ctx.globalAlpha = 0.56;
  for (let i = 0; i < 48; i++) {
    ctx.rotate(Math.PI / 24);
    ctx.beginPath();
    ctx.moveTo(452, 0);
    ctx.lineTo(475, 17);
    ctx.lineTo(496, 0);
    ctx.lineTo(475, -17);
    ctx.closePath();
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(475, 0, 10, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (i % 2 === 0) {
      ctx.beginPath();
      ctx.moveTo(21, 0);
      ctx.quadraticCurveTo(39, -8, 72, 0);
      ctx.quadraticCurveTo(39, 8, 21, 0);
      ctx.fill();
    }
  }
  for (const r of [16, 82, 435, 450, 498]) {
    ctx.lineWidth = r === 498 ? 7 : 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (hazard === 'coasters' || hazard === 'gong') {
    ctx.lineWidth = 2.1;
    for (let i = 0; i < 20; i++) {
      ctx.rotate(Math.PI * 0.1);
      ctx.beginPath();
      ctx.moveTo(438, -68);
      ctx.bezierCurveTo(329, -42, 344, 42, 394, 34);
      ctx.bezierCurveTo(435, 25, 392, -25, 380, 4);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(411, -26, 24, 7, 0.71, 0, Math.PI * 2);
      ctx.fill();
    }
    // Irregular, broken dark/light striations signal real turned wood.
    for (let i = 0; i < 440; i++) {
      const r = 7 + ((i * 73) % 498);
      ctx.rotate(1.39);
      ctx.strokeStyle = i % 3 === 0 ? '#ffde9d' : '#351620';
      ctx.lineWidth = 0.56 + (i % 9) * 0.33;
      ctx.globalAlpha = 0.105;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.992, 0.48, 0, (i % 8) * 0.251);
      ctx.stroke();
    }
  }
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodTopTexture(primaryHex: number, trimHex: number, crown: CrownId): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  const col = new THREE.Color(primaryHex);
  const trim = new THREE.Color(trimHex);
  ctx.fillStyle = `#${col.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  // Grain wraps continuously at the seam. Keep contrast low enough that
  // the spinning wood never strobes against the metal fittings.
  if (crown === 'teak' || crown === 'ironwood') {
    for (let i = -3; i < 90; i++) {
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 2) {
        const a = (Math.PI * x) / 128;
        const y = 3 * i + 3.8 * Math.sin(2 * a + i * 0.27) + 1.7 * Math.sin(5 * a - i * 0.13);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = i % 3 ? '#39160435' : '#ffd79126';
      ctx.lineWidth = i % 4 ? 0.85 : 2;
      ctx.stroke();
    }
  }
  const shadow = ctx.createLinearGradient(0, 0, 0, 256);
  shadow.addColorStop(0, '#250c0788');
  shadow.addColorStop(0.28, '#ffffff00');
  shadow.addColorStop(0.53, '#23090342');
  shadow.addColorStop(0.69, '#23090300');
  shadow.addColorStop(1, '#270a0880');
  ctx.fillStyle = shadow;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = trim.getStyle();
  ctx.lineWidth = 1.25;
  // The enamel and kiln pieces share a repeating hand-painted vine.
  if (crown === 'porcelain' || crown === 'dragon') {
    for (let x = 0; x < 256; x += 32) {
      for (const y of [59, 183]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + 12, y - 38, x + 30, y - 11, x + 19, y);
        ctx.bezierCurveTo(x + 12, y + 7, x + 6, y - 10, x + 16, y - 11);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(x + 24, y + 6, 7, 2, -0.88, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
  ctx.fillStyle = trim.getStyle();
  for (const y of [28, 36, 88, 166, 187, 193, 220]) ctx.fillRect(0, y, 256, 1.5);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function hazardStamp(kind: 'kopi' | 'vent' | 'water') {
  const [canvas, g] = makeCanvas(256);
  g.translate(128, 128);
  const ring = (r: number, fill: string, line: string, w: number) => {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = line;
    g.lineWidth = w;
    g.stroke();
  };
  if (kind === 'kopi') {
    ring(124, '#47302a', '#ffda72', 6);
    ring(108, '#d98529', '#ffedbc', 4);
    ring(90, '#7c3516', '#743420', 4);
    for (let i = 0; i < 24; i++) {
      g.rotate(Math.PI / 12);
      g.fillStyle = '#ffdf85';
      g.fillRect(94, -4, 10, 8);
    }
    g.strokeStyle = '#fff3a0';
    g.fillStyle = '#fff3a0';
    g.lineWidth = 10;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(38, 7, 21, -Math.PI * 0.51, Math.PI * 0.56);
    g.stroke();
    g.beginPath();
    g.moveTo(-51, -18);
    g.lineTo(41, -18);
    g.quadraticCurveTo(39, 37, -5, 39);
    g.quadraticCurveTo(-49, 37, -51, -18);
    g.fill();
    g.fillRect(-54, 47, 101, 9);
    for (let i = -1; i <= 1; i++) {
      g.beginPath();
      g.moveTo(-4 + 24 * i, -65);
      g.bezierCurveTo(-17 + 24 * i, -51, 6 + 24 * i, -46, -4 + 24 * i, -33);
      g.stroke();
    }
  } else if (kind === 'vent') {
    ring(123, '#28121a', '#f66c22', 8);
    ring(100, '#fb5622', '#905442', 6);
    for (let i = 0; i < 12; i++) {
      g.rotate(Math.PI / 6);
      g.fillStyle = '#431623';
      g.fillRect(-10, 37, 20, 66);
      g.fillStyle = '#ffc046';
      g.fillRect(-5, 106, 10, 10);
    }
    ring(48, '#fff0b8', '#431623', 6);
  } else {
    ring(122, '#4dabc27a', '#86ebf7', 3);
    g.strokeStyle = '#d0fffd';
    g.lineWidth = 6;
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI * 0.39);
      g.beginPath();
      g.arc(0, 0, 111 - i * 6, 0.1, 0.84);
      g.stroke();
    }
    ring(51, 'transparent', '#8ecae1', 2);
    ring(37, 'transparent', '#8ecae1', 2);
  }
  const stamp = new THREE.CanvasTexture(canvas);
  stamp.colorSpace = THREE.SRGBColorSpace;
  return stamp;
}

export function softDisc() {
  const [canvas, g] = makeCanvas(64);
  const falloff = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, '#fff');
  falloff.addColorStop(0.19, '#ffffffce');
  falloff.addColorStop(0.53, '#ffffff5d');
  falloff.addColorStop(1, '#ffffff00');
  g.fillStyle = falloff;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

export function trailStamp() {
  const [canvas, g] = makeCanvas(128);
  const fade = g.createLinearGradient(0, 0, 128, 0);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(0.32, '#ffffffb8');
  fade.addColorStop(1, '#ffffff00');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const glow = g.createLinearGradient(0, 0, 0, 128);
  glow.addColorStop(0, '#ffffff00');
  glow.addColorStop(0.185, '#fff');
  glow.addColorStop(0.24, '#ffffff3d');
  glow.addColorStop(0.5, '#ffffff93');
  glow.addColorStop(0.76, '#ffffff3d');
  glow.addColorStop(0.815, '#fff');
  glow.addColorStop(1, '#ffffff00');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = glow;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
