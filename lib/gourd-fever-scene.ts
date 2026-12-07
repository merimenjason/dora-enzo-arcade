/**
 * Gourd Fever — Brass-and-Velvet Clockwork Cabinet 60 FPS Canvas Renderer
 * Renders 3D-lit glossy weighted orbs, spinning toothed brass gears, glowing amber
 * Fever Pegs, cyan ×2 Mult crystal pegs, paired warp portals, gliding Free-Ball
 * Catch Bucket, trajectory preview, dramatic slow-mo Fever Zoom, rainbow FEVER TIME!,
 * and Balatro-style animated Chips × Mult popups.
 */

import {
  BOARD_H,
  BOARD_W,
  BUCKET_H,
  BUCKET_RIM_R,
  BUCKET_Y,
  FLOOR_Y,
  LAUNCHER_BARREL,
  LAUNCHER_X,
  LAUNCHER_Y,
  ORB_DEFS,
  WALL_LEFT,
  WALL_RIGHT,
  WALL_TOP,
  computeTrajectoryPreview,
  hasRelic,
  type GearWheel,
  type GourdFeverGame,
  type LiveOrb,
  type PortalPair,
} from './gourd-fever-game';

function drawClockworkBackground(
  ctx: CanvasRenderingContext2D,
  g: GourdFeverGame,
): void {
  // Deep burgundy-obsidian velvet cabinet felt
  const bg = ctx.createRadialGradient(
    BOARD_W * 0.5,
    BOARD_H * 0.38,
    40,
    BOARD_W * 0.5,
    BOARD_H * 0.45,
    BOARD_H * 0.72,
  );
  bg.addColorStop(0, '#2d1527');
  bg.addColorStop(0.52, '#1a0c19');
  bg.addColorStop(1, '#0d060f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, BOARD_W, BOARD_H);

  // Subtle brass astrolabe rings engraved in the velvet backdrop
  ctx.save();
  ctx.translate(BOARD_W * 0.5, BOARD_H * 0.5);
  ctx.strokeStyle = 'rgba(232, 185, 84, 0.08)';
  ctx.lineWidth = 1.5;

  for (const r of [120, 200, 275]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Slowly turning decorative clock ticks
  ctx.rotate(g.time * 0.08);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const inner = i % 2 === 0 ? 190 : 196;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * 204, Math.sin(a) * 204);
    ctx.stroke();
  }

  // Engraved Twin-Chinchilla & Golden Gourd Royal Crest in center felt
  ctx.rotate(-g.time * 0.08);
  ctx.fillStyle = 'rgba(232, 185, 84, 0.055)';
  ctx.strokeStyle = 'rgba(232, 185, 84, 0.09)';
  ctx.lineWidth = 1.6;
  // Center Golden Gourd silhouette
  ctx.beginPath();
  ctx.arc(0, 22, 34, 0, Math.PI * 2);
  ctx.arc(0, -14, 20, 0, Math.PI * 2);
  ctx.fill();
  // Flanking Dora (left) & Enzo (right) chinchilla crests
  for (const sx of [-1, 1]) {
    ctx.save();
    ctx.translate(sx * 74, 8);
    // Round chinchilla head & big velvety ears silhouette
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-15, -20, 12, 14, -0.3, 0, Math.PI * 2);
    ctx.ellipse(15, -20, 12, 14, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Subtle gold crest ring around each silhouette
    ctx.beginPath();
    ctx.arc(0, -4, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();

  // Rainbow FEVER TIME! background celebration rays
  if (g.feverTimeActive) {
    ctx.save();
    ctx.translate(BOARD_W * 0.5, BOARD_H * 0.46);
    const rays = 16;
    for (let i = 0; i < rays; i++) {
      const a0 = (i / rays) * Math.PI * 2 + g.time * 0.8;
      const a1 = a0 + Math.PI / rays;
      const hue = (i * 36 + g.time * 160) % 360;
      ctx.fillStyle = `hsla(${hue}, 95%, 62%, 0.13)`;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 560, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawCabinetFrame(
  ctx: CanvasRenderingContext2D,
  g: GourdFeverGame,
): void {
  // Left, right, top burnished brass bevel rails
  const leftGrad = ctx.createLinearGradient(0, 0, WALL_LEFT, 0);
  leftGrad.addColorStop(0, '#3a230b');
  leftGrad.addColorStop(0.55, '#b88430');
  leftGrad.addColorStop(0.85, '#f2cf78');
  leftGrad.addColorStop(1, '#5e3b10');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, WALL_LEFT, BOARD_H);

  const rightGrad = ctx.createLinearGradient(WALL_RIGHT, 0, BOARD_W, 0);
  rightGrad.addColorStop(0, '#5e3b10');
  rightGrad.addColorStop(0.15, '#f2cf78');
  rightGrad.addColorStop(0.45, '#b88430');
  rightGrad.addColorStop(1, '#3a230b');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(WALL_RIGHT, 0, BOARD_W - WALL_RIGHT, BOARD_H);

  const topGrad = ctx.createLinearGradient(0, 0, 0, WALL_TOP);
  topGrad.addColorStop(0, '#3a230b');
  topGrad.addColorStop(0.55, '#c99338');
  topGrad.addColorStop(0.85, '#f6d889');
  topGrad.addColorStop(1, '#5e3b10');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, BOARD_W, WALL_TOP);

  // Brass rivets along side rails
  for (let y = 58; y < BOARD_H - 20; y += 54) {
    for (const rx of [14, BOARD_W - 14]) {
      ctx.beginPath();
      ctx.arc(rx, y, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = '#4f2f0a';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(rx - 1, y - 1, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe599';
      ctx.fill();
    }
  }

  // Ornate brass Chinchilla Medallions at top-left & top-right cabinet corners
  for (const cx of [14, BOARD_W - 14]) {
    ctx.save();
    ctx.translate(cx, 13);
    ctx.fillStyle = '#5c370b';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8dd8c';
    ctx.beginPath();
    ctx.arc(0, 1.5, 5.2, 0, Math.PI * 2);
    ctx.arc(-4.2, -4.5, 3.2, 0, Math.PI * 2);
    ctx.arc(4.2, -4.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Bottom velvet gutter shadow
  const gutter = ctx.createLinearGradient(0, FLOOR_Y - 36, 0, BOARD_H);
  gutter.addColorStop(0, 'rgba(8, 3, 10, 0)');
  gutter.addColorStop(1, 'rgba(6, 2, 8, 0.85)');
  ctx.fillStyle = gutter;
  ctx.fillRect(
    WALL_LEFT,
    FLOOR_Y - 36,
    WALL_RIGHT - WALL_LEFT,
    BOARD_H - (FLOOR_Y - 36),
  );

  // Subtle Fever-progress rim glow along inner walls
  const ratio =
    g.feverTotal > 0 ? (g.feverTotal - g.feverRemaining) / g.feverTotal : 0;
  if (ratio > 0) {
    ctx.save();
    ctx.strokeStyle = g.feverTimeActive
      ? `hsla(${(g.time * 240) % 360}, 95%, 65%, 0.85)`
      : `rgba(255, 174, 48, ${0.18 + ratio * 0.45})`;
    ctx.lineWidth = g.feverTimeActive ? 4 : 2.5;
    ctx.strokeRect(
      WALL_LEFT + 1,
      WALL_TOP + 1,
      WALL_RIGHT - WALL_LEFT - 2,
      BOARD_H - WALL_TOP - 2,
    );
    ctx.restore();
  }
}

function drawPortals(
  ctx: CanvasRenderingContext2D,
  portals: PortalPair[],
  time: number,
): void {
  for (const pt of portals) {
    // Faint dashed tether between linked portals
    ctx.save();
    ctx.strokeStyle = pt.color;
    ctx.globalAlpha = 0.14 + pt.pulse * 0.28;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(pt.ax, pt.ay);
    ctx.lineTo(pt.bx, pt.by);
    ctx.stroke();
    ctx.restore();

    for (const [px, py, dir] of [
      [pt.ax, pt.ay, 1],
      [pt.bx, pt.by, -1],
    ] as const) {
      const r = pt.r + pt.pulse * 5;
      ctx.save();
      ctx.translate(px, py);

      // Outer portal aura
      const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.65);
      aura.addColorStop(0, '#ffffff');
      aura.addColorStop(0.4, pt.color);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // Dark vortex center
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0e071a';
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
      ctx.fill();

      // Swirling arcs
      ctx.rotate(time * 2.8 * dir);
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        const a0 = (i / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.92, a0, a0 + 1.2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.45, 0, Math.PI * 1.3);
      ctx.stroke();

      ctx.restore();
    }
  }
}

function drawGears(ctx: CanvasRenderingContext2D, gears: GearWheel[]): void {
  for (const gear of gears) {
    ctx.save();
    ctx.translate(gear.x, gear.y);
    ctx.rotate(gear.angle);

    // Glow halo when hit
    if (gear.flash > 0.02) {
      const glow = ctx.createRadialGradient(
        0,
        0,
        gear.r * 0.5,
        0,
        0,
        gear.r * 1.7,
      );
      glow.addColorStop(0, `rgba(255, 224, 102, ${gear.flash * 0.75})`);
      glow.addColorStop(1, 'rgba(255, 224, 102, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, gear.r * 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gear teeth silhouette
    const teeth = gear.teeth;
    const outerR = gear.r + 5;
    const innerR = gear.r - 2;
    ctx.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a0 = (i / teeth) * Math.PI * 2;
      const a1 = ((i + 0.25) / teeth) * Math.PI * 2;
      const a2 = ((i + 0.55) / teeth) * Math.PI * 2;
      const a3 = ((i + 0.8) / teeth) * Math.PI * 2;
      if (i === 0) {
        ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      } else {
        ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
      }
      ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
      ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
      ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
    }
    ctx.closePath();

    const bodyGrad = ctx.createRadialGradient(
      -gear.r * 0.25,
      -gear.r * 0.25,
      4,
      0,
      0,
      outerR,
    );
    bodyGrad.addColorStop(0, gear.flash > 0.1 ? '#fff7cc' : '#f7d882');
    bodyGrad.addColorStop(0.55, '#c48a2b');
    bodyGrad.addColorStop(1, '#6e4510');
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = '#3b2106';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Inner recessed ring & spokes
    ctx.fillStyle = '#24121d';
    ctx.beginPath();
    ctx.arc(0, 0, gear.r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#d9a441';
    ctx.lineWidth = 4.2;
    for (let s = 0; s < 4; s++) {
      const sa = (s / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(sa) * gear.r * 0.64, Math.sin(sa) * gear.r * 0.64);
      ctx.stroke();
    }

    // Center brass hub rivet
    const hub = ctx.createRadialGradient(-3, -3, 1, 0, 0, gear.r * 0.26);
    hub.addColorStop(0, '#fff4bf');
    hub.addColorStop(0.6, '#d69c35');
    hub.addColorStop(1, '#59360b');
    ctx.fillStyle = hub;
    ctx.beginPath();
    ctx.arc(0, 0, gear.r * 0.26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2e1a05';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }
}

function drawPegs(ctx: CanvasRenderingContext2D, g: GourdFeverGame): void {
  const monocle = hasRelic(g, 'glass-monocle');
  const pulseSin = 0.5 + 0.5 * Math.sin(g.time * 4.5);

  for (const peg of g.pegs) {
    if (peg.cleared) continue;

    const r = peg.r + peg.pulse * 3.2;

    // Color palette per peg kind
    let cLight = '#fff0b8';
    let cMid = '#c79338';
    let cDark = '#5c3c0e';
    let glow = 'rgba(245, 200, 96, 0.4)';

    if (peg.kind === 'fever') {
      cLight = '#fff5b8';
      cMid = '#ff7d1a';
      cDark = '#8f2500';
      glow = 'rgba(255, 145, 32, 0.72)';
    } else if (peg.kind === 'mult') {
      cLight = '#d6fcff';
      cMid = '#1ec8f0';
      cDark = '#094c6b';
      glow = 'rgba(77, 228, 255, 0.75)';
    } else if (peg.kind === 'coin') {
      cLight = '#fff9c4';
      cMid = '#f5c418';
      cDark = '#825500';
      glow = 'rgba(255, 222, 74, 0.72)';
    } else if (peg.kind === 'bomb') {
      cLight = '#d1ffdf';
      cMid = '#22cf72';
      cDark = '#08522b';
      glow = 'rgba(63, 232, 153, 0.75)';
    }

    // Ambient glow halo for special or lit pegs
    if (peg.hit || peg.kind !== 'standard') {
      const auraR = r * (peg.hit ? 2.15 : 1.55 + pulseSin * 0.18);
      const aura = ctx.createRadialGradient(
        peg.x,
        peg.y,
        r * 0.4,
        peg.x,
        peg.y,
        auraR,
      );
      aura.addColorStop(0, peg.hit ? 'rgba(255, 245, 185, 0.85)' : glow);
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(peg.x, peg.y, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3D glossy sphere fill
    const grad = ctx.createRadialGradient(
      peg.x - r * 0.32,
      peg.y - r * 0.34,
      r * 0.12,
      peg.x,
      peg.y,
      r,
    );
    if (peg.hit) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.55, cLight);
      grad.addColorStop(1, cMid);
    } else {
      grad.addColorStop(0, cLight);
      grad.addColorStop(0.52, cMid);
      grad.addColorStop(1, cDark);
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y, r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp dark rim
    ctx.strokeStyle = peg.hit ? '#fff7d6' : 'rgba(18, 8, 12, 0.72)';
    ctx.lineWidth = peg.hit ? 2 : 1.4;
    ctx.stroke();

    // Specular shine dot
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(
      peg.x - r * 0.32,
      peg.y - r * 0.34,
      r * 0.26,
      r * 0.16,
      -0.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Crisp symbol badges on special pegs (Chinchilla Paw-Coins & Rosehip/Acorn Fever Treats!)
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (peg.kind === 'mult') {
      ctx.fillStyle = '#041f2e';
      ctx.font = '900 10px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(monocle ? '×2.5' : '×2', peg.x, peg.y + 0.5);
    } else if (peg.kind === 'coin') {
      // Cute 3-toe chinchilla paw-coin stamp!
      ctx.fillStyle = '#5c3400';
      ctx.beginPath();
      ctx.ellipse(peg.x, peg.y + 2.2, 3.8, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();
      for (const [tx, ty] of [
        [-3.4, -2.2],
        [0, -3.5],
        [3.4, -2.2],
      ]) {
        ctx.beginPath();
        ctx.arc(peg.x + tx, peg.y + ty, 1.65, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (peg.kind === 'bomb') {
      ctx.fillStyle = '#042e18';
      ctx.font = '900 11px ui-sans-serif, system-ui, sans-serif';
      ctx.fillText('✹', peg.x, peg.y + 0.5);
    } else if (peg.kind === 'fever') {
      // Sculpted golden-acorn cap & tiny stem (Dora & Enzo's favorite glowing treat!)
      ctx.fillStyle = peg.hit ? '#ffe599' : '#6e2806';
      ctx.beginPath();
      ctx.arc(
        peg.x,
        peg.y - r * 0.18,
        r * 0.88,
        Math.PI * 1.12,
        Math.PI * 1.88,
      );
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = peg.hit ? '#fff7d6' : '#f7b249';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.strokeStyle = '#5c2205';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(peg.x, peg.y - r * 0.92);
      ctx.lineTo(peg.x + 1.5, peg.y - r * 1.22);
      ctx.stroke();
    }
  }
}

function drawBucket(ctx: CanvasRenderingContext2D, g: GourdFeverGame): void {
  const halfW = g.bucketW * 0.5;
  const left = g.bucketX - halfW;
  const right = g.bucketX + halfW;
  const top = BUCKET_Y;
  const bot = BUCKET_Y + BUCKET_H;
  const golden = hasRelic(g, 'golden-bucket');

  ctx.save();

  // Golden flash aura on catch
  if (g.bucketFlash > 0.02) {
    const aura = ctx.createRadialGradient(
      g.bucketX,
      top + 4,
      10,
      g.bucketX,
      top + 4,
      halfW * 1.4,
    );
    aura.addColorStop(0, `rgba(255, 230, 102, ${g.bucketFlash * 0.85})`);
    aura.addColorStop(1, 'rgba(255, 230, 102, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(g.bucketX, top + 4, halfW * 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Enzo the Vaultkeeper peeking out behind the gliding Catch Cart!
  const catchBounce =
    g.bucketFlash > 0.05 ? Math.sin(g.bucketFlash * Math.PI) * 9 : 0;
  const earTilt = -Math.sign(g.bucketVx) * 0.14;
  const feverHop = g.feverTimeActive ? Math.abs(Math.sin(g.time * 10)) * 5 : 0;
  const enzoY = top - 11 - catchBounce - feverHop;

  ctx.save();
  ctx.translate(g.bucketX, enzoY);

  // Big velvety charcoal-silver chinchilla ears bobbing with cart velocity
  for (const sx of [-1, 1]) {
    ctx.save();
    ctx.translate(sx * 13, -11);
    ctx.rotate(sx * 0.36 + earTilt);
    ctx.fillStyle = '#6c7282';
    ctx.strokeStyle = '#1f2330';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.2, 10.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b494a4';
    ctx.beginPath();
    ctx.ellipse(0, 0.8, 4.8, 6.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Round fluffy silver-charcoal chinchilla head
  const enzoHead = ctx.createRadialGradient(-4, -5, 2, 0, 0, 17);
  enzoHead.addColorStop(0, '#cfd4de');
  enzoHead.addColorStop(0.55, '#7c8292');
  enzoHead.addColorStop(1, '#434754');
  ctx.fillStyle = enzoHead;
  ctx.strokeStyle = '#1d202b';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 0, 16.5, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cream belly-muzzle puff & cute pink nose
  ctx.fillStyle = '#e5e7ef';
  ctx.beginPath();
  ctx.ellipse(0, 4.5, 9.5, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e690a4';
  ctx.beginPath();
  ctx.ellipse(0, 2.2, 2.8, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes tracking incoming falling orbs (happy arcs on catch!)
  let lookX = 0;
  let lookY = -1.2;
  const activeOrb = g.orbs.find((o) => o.alive);
  if (activeOrb) {
    const dx = activeOrb.x - g.bucketX;
    const dy = activeOrb.y - enzoY;
    const d = Math.max(1, Math.hypot(dx, dy));
    lookX = (dx / d) * 1.8;
    lookY = (dy / d) * 1.6;
  }

  if (g.bucketFlash > 0.15 || g.feverTimeActive) {
    ctx.strokeStyle = '#11131c';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * 5.8, -1.5, 3.2, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else {
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#0f1320';
      ctx.beginPath();
      ctx.arc(sx * 5.8 + lookX * 0.4, -2 + lookY * 0.4, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(
        sx * 5.8 + lookX * 0.6 - 0.8,
        -3 + lookY * 0.4,
        1.0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  // Enzo's signature brass monocle on his right eye!
  ctx.strokeStyle = '#ffd970';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(5.8, -2, 4.9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(125, 249, 255, 0.22)';
  ctx.fill();

  // Tiny ruby velvet bowtie & paws gripping the bucket rim
  ctx.fillStyle = '#d92662';
  ctx.strokeStyle = '#ffd970';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(-7, 7);
  ctx.lineTo(-7, 13);
  ctx.closePath();
  ctx.moveTo(0, 10);
  ctx.lineTo(7, 7);
  ctx.lineTo(7, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (g.bucketFlash > 0.15 || g.feverTimeActive) {
    // Cheering raised chinchilla paws!
    ctx.fillStyle = '#c5cbd8';
    ctx.strokeStyle = '#232633';
    ctx.lineWidth = 1.3;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * 21, -5 - catchBounce * 0.4, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // Bucket trapezoid body
  const bodyGrad = ctx.createLinearGradient(left, top, left, bot);
  if (golden) {
    bodyGrad.addColorStop(0, '#ffe67a');
    bodyGrad.addColorStop(0.5, '#d99a1e');
    bodyGrad.addColorStop(1, '#6e4506');
  } else {
    bodyGrad.addColorStop(0, '#8f2247');
    bodyGrad.addColorStop(0.5, '#59112b');
    bodyGrad.addColorStop(1, '#2b0715');
  }
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(left + 4, top);
  ctx.lineTo(right - 4, top);
  ctx.lineTo(right - 14, bot);
  ctx.lineTo(left + 14, bot);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = golden ? '#fff4b8' : '#e8b954';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Little paws gripping top edge of cart when cruising
  if (g.bucketFlash <= 0.15 && !g.feverTimeActive) {
    ctx.fillStyle = '#c5cbd8';
    ctx.strokeStyle = '#232633';
    ctx.lineWidth = 1.2;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(g.bucketX + sx * 19, top + 1, 4.4, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Label inside bucket
  ctx.fillStyle = golden ? '#382000' : '#ffe699';
  ctx.font = '800 10px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    golden ? 'ENZO · +1 ORB +6M' : 'ENZO · +1 ORB +2M',
    g.bucketX,
    top + BUCKET_H * 0.58,
  );

  // Left & Right elastic brass rim bumpers
  for (const rx of [left, right]) {
    const rimGrad = ctx.createRadialGradient(
      rx - 2,
      top - 2,
      1,
      rx,
      top,
      BUCKET_RIM_R,
    );
    rimGrad.addColorStop(0, '#fff6cc');
    rimGrad.addColorStop(0.55, '#e0a938');
    rimGrad.addColorStop(1, '#66400a');
    ctx.fillStyle = rimGrad;
    ctx.beginPath();
    ctx.arc(rx, top, BUCKET_RIM_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2e1a05';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.restore();
}

function drawLauncherAndPreview(
  ctx: CanvasRenderingContext2D,
  g: GourdFeverGame,
): void {
  const orbDef = ORB_DEFS[g.selectedOrb];

  // Dotted trajectory aim preview when aiming
  if (g.state === 'AIMING' || g.state === 'TITLE') {
    const pts = computeTrajectoryPreview(g, 38);
    ctx.save();
    for (let i = 1; i < pts.length; i++) {
      const alpha = Math.max(0.12, 1 - i / pts.length);
      const rad = i === pts.length - 1 ? 4.4 : 2.6;
      ctx.fillStyle = orbDef.glowColor;
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Brass Clockwork Cannon Turret
  ctx.save();
  ctx.translate(LAUNCHER_X, LAUNCHER_Y);

  // Barrel
  ctx.save();
  ctx.rotate(g.aimAngle);
  const barrelGrad = ctx.createLinearGradient(0, -11, 0, 11);
  barrelGrad.addColorStop(0, '#69400e');
  barrelGrad.addColorStop(0.35, '#f5d682');
  barrelGrad.addColorStop(0.7, '#b57e24');
  barrelGrad.addColorStop(1, '#472806');
  ctx.fillStyle = barrelGrad;
  ctx.beginPath();
  ctx.roundRect(0, -11, LAUNCHER_BARREL + 4, 22, 6);
  ctx.fill();
  ctx.strokeStyle = '#291504';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Muzzle collar ring
  ctx.fillStyle = '#ffe599';
  ctx.fillRect(LAUNCHER_BARREL - 3, -13, 6, 26);
  ctx.strokeRect(LAUNCHER_BARREL - 3, -13, 6, 26);
  ctx.restore();

  // Sculpted brass Chinchilla Ears crowning the Clockwork Cannon Dome!
  for (const sx of [-1, 1]) {
    ctx.save();
    ctx.translate(sx * 19, -18);
    ctx.rotate(sx * 0.42);
    ctx.fillStyle = '#c99338';
    ctx.strokeStyle = '#2b1605';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe599';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, 4.2, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Turret dome housing
  const domeGrad = ctx.createRadialGradient(-8, -10, 4, 0, 0, 28);
  domeGrad.addColorStop(0, '#ffe89e');
  domeGrad.addColorStop(0.55, '#bd8528');
  domeGrad.addColorStop(1, '#4f2f08');
  ctx.fillStyle = domeGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#2b1605';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Loaded specialty orb gleaming inside turret window
  const orbGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 12);
  orbGrad.addColorStop(0, '#ffffff');
  orbGrad.addColorStop(0.45, orbDef.color);
  orbGrad.addColorStop(1, orbDef.rimColor);
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();

  // Dora the Clockwork Cannoneer perched right beside the turret!
  drawDoraCannoneer(ctx, g);
}

function drawDoraCannoneer(
  ctx: CanvasRenderingContext2D,
  g: GourdFeverGame,
): void {
  const bx = LAUNCHER_X - 66;
  const excitedHop = g.feverTimeActive
    ? Math.abs(Math.sin(g.time * 11)) * 6
    : g.shotMult >= 4
      ? Math.abs(Math.sin(g.time * 8)) * 3
      : Math.sin(g.time * 3.2) * 1.4;
  const by = LAUNCHER_Y - 2 - excitedHop;

  ctx.save();
  ctx.translate(bx, by);

  // Brass-and-velvet gunner balcony pod
  const podGrad = ctx.createLinearGradient(0, 6, 0, 22);
  podGrad.addColorStop(0, '#9e2850');
  podGrad.addColorStop(1, '#3b0c20');
  ctx.fillStyle = podGrad;
  ctx.strokeStyle = '#e8b954';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-24, 8, 48, 14, 7);
  ctx.fill();
  ctx.stroke();

  // Tiny brass cannon aiming lever on Dora's right side
  const leverTilt = (g.aimAngle - Math.PI * 0.5) * 0.45;
  ctx.save();
  ctx.translate(18, 10);
  ctx.rotate(leverTilt);
  ctx.strokeStyle = '#f5d682';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(6, -13);
  ctx.stroke();
  ctx.fillStyle = '#ff6e42';
  ctx.beginPath();
  ctx.arc(6, -14, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dora's plush velvety cream-white chinchilla ears!
  for (const sx of [-1, 1]) {
    ctx.save();
    ctx.translate(sx * 14, -14);
    ctx.rotate(
      sx * 0.34 + (g.feverTimeActive ? Math.sin(g.time * 18) * 0.14 : 0),
    );
    ctx.fillStyle = '#f7efe3';
    ctx.strokeStyle = '#4a2e22';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8.8, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f7a6ba';
    ctx.beginPath();
    ctx.ellipse(0, 1, 5.2, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dora's round creamy chinchilla head
  const headGrad = ctx.createRadialGradient(-4, -5, 2, 0, 0, 18);
  headGrad.addColorStop(0, '#fffdf9');
  headGrad.addColorStop(0.65, '#f2e5d5');
  headGrad.addColorStop(1, '#c9b29b');
  ctx.fillStyle = headGrad;
  ctx.strokeStyle = '#3b2419';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, -1, 17, 14.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Rosy chinchilla cheeks + tiny whiskers
  ctx.fillStyle = 'rgba(255, 130, 165, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-9.5, 3, 3.6, 2.2, 0, 0, Math.PI * 2);
  ctx.ellipse(9.5, 3, 3.6, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#f2859d';
  ctx.beginPath();
  ctx.ellipse(0, 2, 2.7, 1.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye tracking: watches live orb during flight or tracks aim direction!
  let lx = Math.cos(g.aimAngle) * 2.1;
  let ly = Math.sin(g.aimAngle) * 1.8;
  const liveOrb = g.orbs.find((o) => o.alive);
  if (liveOrb) {
    const dx = liveOrb.x - bx;
    const dy = liveOrb.y - by;
    const d = Math.max(1, Math.hypot(dx, dy));
    lx = (dx / d) * 2.2;
    ly = (dy / d) * 2.0;
  }

  if (g.feverTimeActive) {
    // Sparkling star-happy eyes during Fever Time!
    ctx.fillStyle = '#ffe066';
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * 5.8, -1.5, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (const sx of [-1, 1]) {
      ctx.fillStyle = '#24101c';
      ctx.beginPath();
      ctx.arc(sx * 5.8 + lx * 0.45, -1.8 + ly * 0.4, 3.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(
        sx * 5.8 + lx * 0.65 - 0.9,
        -2.8 + ly * 0.4,
        1.15,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  // Cute brass steampunk aviator goggles perched on Dora's brow!
  ctx.strokeStyle = '#6e400b';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-15, -10);
  ctx.lineTo(15, -10);
  ctx.stroke();

  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#ffd970';
    ctx.strokeStyle = '#4a2805';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx * 6.5, -10.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = g.zoomAmount > 0.15 ? '#ffaa2b' : '#4de4ff';
    ctx.beginPath();
    ctx.arc(sx * 6.5, -10.5, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.arc(sx * 6.5 - 1, -11.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cheer paws up during Fever Time or high Mult!
  if (g.feverTimeActive || g.shotMult >= 4) {
    ctx.fillStyle = '#fff5e8';
    ctx.strokeStyle = '#4a2e22';
    ctx.lineWidth = 1.3;
    for (const sx of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * 19, 1 - excitedHop * 0.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Live Peggle-Master reaction speech pill from Dora!
  let cheerText: string | null = null;
  if (g.feverTimeActive) {
    cheerText = 'FEVER!!';
  } else if (g.zoomAmount > 0.2) {
    cheerText = 'SO CLOSE!';
  } else if (g.shotMult >= 4 && g.state === 'FIRING') {
    cheerText = `×${g.shotMult} COMBO!`;
  }
  if (cheerText) {
    ctx.fillStyle = 'rgba(22, 8, 28, 0.9)';
    ctx.strokeStyle = '#ffe066';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-94, -14, 68, 20, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe482';
    ctx.font = '900 10px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cheerText, -60, -4);
  }

  ctx.restore();
}

function drawOrbs(ctx: CanvasRenderingContext2D, orbs: LiveOrb[]): void {
  for (const orb of orbs) {
    if (!orb.alive) continue;
    const def = ORB_DEFS[orb.type];

    // Luminous comet trail
    if (orb.trail.length > 1) {
      for (let i = 1; i < orb.trail.length; i++) {
        const frac = i / orb.trail.length;
        ctx.beginPath();
        ctx.arc(
          orb.trail[i].x,
          orb.trail[i].y,
          orb.r * frac * 0.78,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = def.glowColor;
        ctx.globalAlpha = frac * (orb.type === 'ghost-orb' ? 0.36 : 0.28);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(orb.x, orb.y);

    // Outer glow aura
    const aura = ctx.createRadialGradient(0, 0, orb.r * 0.3, 0, 0, orb.r * 1.9);
    aura.addColorStop(0, def.glowColor);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(0, 0, orb.r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = orb.type === 'ghost-orb' ? 0.88 : 1;

    // 3D glossy weighted orb sphere
    const grad = ctx.createRadialGradient(
      -orb.r * 0.34,
      -orb.r * 0.36,
      orb.r * 0.1,
      0,
      0,
      orb.r,
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.35, def.glowColor);
    grad.addColorStop(0.7, def.color);
    grad.addColorStop(1, def.rimColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
    ctx.fill();

    // Rotating equatorial brass engraving line (or cute chinchilla spirit ears inside Dora's Ghost Orb!)
    ctx.save();
    if (orb.type === 'ghost-orb') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.arc(-orb.r * 0.34, -orb.r * 0.38, orb.r * 0.24, 0, Math.PI * 2);
      ctx.arc(orb.r * 0.34, -orb.r * 0.38, orb.r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.rotate(orb.angle);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, orb.r * 0.65, 0.2, Math.PI - 0.2);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#1f0f08';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, orb.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}

function drawEffectsAndPopups(
  ctx: CanvasRenderingContext2D,
  g: GourdFeverGame,
): void {
  // Expanding blast rings
  for (const ring of g.rings) {
    const alpha = Math.max(0, ring.life / ring.maxLife);
    ctx.save();
    ctx.strokeStyle = ring.color;
    ctx.globalAlpha = alpha * 0.85;
    ctx.lineWidth = 4 * alpha + 1;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Jagged Volt lightning arcs
  for (const arc of g.arcs) {
    const alpha = Math.max(0, arc.life / arc.maxLife);
    ctx.save();
    ctx.strokeStyle = arc.color;
    ctx.lineWidth = 3;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.moveTo(arc.x1, arc.y1);
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const mx = arc.x1 + (arc.x2 - arc.x1) * t;
      const my = arc.y1 + (arc.y2 - arc.y1) * t;
      const jitter = Math.sin(g.time * 40 + i * 3.1) * 11;
      ctx.lineTo(mx + jitter, my - jitter * 0.6);
    }
    ctx.lineTo(arc.x2, arc.y2);
    ctx.stroke();
    ctx.restore();
  }

  // Sparks
  for (const sp of g.sparks) {
    const alpha = Math.max(0, sp.life / sp.maxLife);
    ctx.fillStyle = sp.color;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, sp.r * alpha + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Balatro-style crisp animated popups
  for (const pop of g.popups) {
    const alpha = Math.min(1, (pop.life / pop.maxLife) * 1.6);
    const popScale =
      pop.scale * (1 + Math.max(0, (pop.life / pop.maxLife - 0.72) * 1.1));
    ctx.save();
    ctx.translate(pop.x, pop.y);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = alpha;
    ctx.font = '900 15px ui-sans-serif, system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(12, 4, 16, 0.92)';
    ctx.strokeText(pop.text, 0, 0);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }
}

function drawSlowMoOverlay(
  ctx: CanvasRenderingContext2D,
  g: GourdFeverGame,
): void {
  if (g.zoomAmount <= 0.02) return;
  ctx.save();
  // Dramatic vignette spotlight
  const vig = ctx.createRadialGradient(
    BOARD_W * 0.5,
    BOARD_H * 0.5,
    110,
    BOARD_W * 0.5,
    BOARD_H * 0.5,
    430,
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, `rgba(14, 3, 22, ${g.zoomAmount * 0.62})`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, BOARD_W, BOARD_H);

  // Subtle top tension pill
  ctx.globalAlpha = g.zoomAmount;
  ctx.fillStyle = 'rgba(22, 8, 28, 0.82)';
  ctx.beginPath();
  ctx.roundRect(BOARD_W * 0.5 - 108, 36, 216, 28, 14);
  ctx.fill();
  ctx.strokeStyle = '#ffaa2b';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.fillStyle = '#ffe28a';
  ctx.font = '900 12px ui-monospace, SFMono-Regular, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINAL FEVER PEG!', BOARD_W * 0.5, 50);
  ctx.restore();
}

function drawFeverBanner(
  ctx: CanvasRenderingContext2D,
  g: GourdFeverGame,
): void {
  if (!g.feverTimeActive) return;
  ctx.save();
  const pulse = 1 + Math.sin(g.time * 12) * 0.05;
  ctx.translate(BOARD_W * 0.5, 118);
  ctx.scale(pulse, pulse);

  const hue = (g.time * 180) % 360;
  ctx.font = '900 32px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#1b071c';
  ctx.strokeText('FEVER TIME! ×3', 0, 0);
  ctx.fillStyle = `hsl(${hue}, 96%, 68%)`;
  ctx.fillText('FEVER TIME! ×3', 0, 0);
  ctx.restore();
}

export class GourdFeverScene {
  render(ctx: CanvasRenderingContext2D, g: GourdFeverGame): void {
    ctx.save();

    // Camera transform: screen shake + smooth Slow-Mo Fever Zoom!
    const zoom = 1 + g.zoomAmount * 0.54;
    const shakeX =
      g.screenShake > 0.2 ? Math.sin(g.time * 62) * g.screenShake * 0.55 : 0;
    const shakeY =
      g.screenShake > 0.2 ? Math.cos(g.time * 74) * g.screenShake * 0.55 : 0;

    if (zoom > 1.001 || g.screenShake > 0.2) {
      const focusX =
        BOARD_W * 0.5 + (g.zoomTarget.x - BOARD_W * 0.5) * g.zoomAmount;
      const focusY =
        BOARD_H * 0.5 + (g.zoomTarget.y - BOARD_H * 0.5) * g.zoomAmount;
      ctx.translate(BOARD_W * 0.5 + shakeX, BOARD_H * 0.5 + shakeY);
      ctx.scale(zoom, zoom);
      ctx.translate(-focusX, -focusY);
    }

    drawClockworkBackground(ctx, g);
    drawPortals(ctx, g.portals, g.time);
    drawGears(ctx, g.gears);
    drawPegs(ctx, g);
    drawBucket(ctx, g);
    drawLauncherAndPreview(ctx, g);
    drawOrbs(ctx, g.orbs);
    drawEffectsAndPopups(ctx, g);
    drawCabinetFrame(ctx, g);

    ctx.restore();

    // Screen-space overlays (unaffected by zoom)
    drawSlowMoOverlay(ctx, g);
    drawFeverBanner(ctx, g);
  }
}
