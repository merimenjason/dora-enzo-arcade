// Lush 60 FPS Hand-Painted Canvas 2D Renderer for GOLDVEIN (Game 162).
// Weaves bespoke Studio Ghibli gouache biome backdrops, alpha-matted live hero/enemy/boss sprites,
// real-time destructible painted soil carving, glowing ribbon trails, lightning arcs, and debris FX.

import {
  CELL_AIR,
  CELL_AMBER,
  CELL_JADE,
  CELL_SIZE,
  GRID_H,
  GRID_W,
  GoldveinState,
  SURFACE_Y,
  WORLD_H,
  WORLD_W,
} from './goldvein-game.js';

interface Debris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  age: number;
  maxAge: number;
  rot: number;
  vrot: number;
}

export class GoldveinRenderer {
  private ctx: CanvasRenderingContext2D;
  private terrainCanvas: HTMLCanvasElement;
  private terrainCtx: CanvasRenderingContext2D;
  private tunnelCanvas: HTMLCanvasElement;
  private tunnelCtx: CanvasRenderingContext2D;
  private builtTerrainVersion = -1;

  private biomeImgs: HTMLImageElement[] = [];
  private castImgs: HTMLImageElement[] = [];
  private bossImgs: HTMLImageElement[] = [];

  private trail: { x: number; y: number; inSoil: boolean; hot: boolean }[] = [];
  private debris: Debris[] = [];
  private time = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.terrainCanvas = document.createElement('canvas');
    this.terrainCanvas.width = WORLD_W;
    this.terrainCanvas.height = WORLD_H;
    this.terrainCtx = this.terrainCanvas.getContext('2d')!;

    this.tunnelCanvas = document.createElement('canvas');
    this.tunnelCanvas.width = WORLD_W;
    this.tunnelCanvas.height = WORLD_H;
    this.tunnelCtx = this.tunnelCanvas.getContext('2d')!;

    for (let i = 0; i < 4; i++) {
      const im = new Image();
      im.src = `/art/goldvein/biome-${i}.webp`;
      this.biomeImgs.push(im);
    }
    for (let i = 0; i < 9; i++) {
      const im = new Image();
      im.src = `/art/goldvein/cast-${i}.webp`;
      this.castImgs.push(im);
    }
    for (let i = 0; i < 4; i++) {
      const im = new Image();
      im.src = `/art/goldvein/boss-${i}.webp`;
      this.bossImgs.push(im);
    }
  }

  public allSpritesLoaded(): boolean {
    const check = (arr: HTMLImageElement[]) => arr.every((im) => im.complete && im.naturalWidth > 32);
    return check(this.biomeImgs) && check(this.castImgs) && check(this.bossImgs);
  }

  private rebuildTerrainBitmaps(state: GoldveinState): void {
    const biome = state.biome;
    const tCtx = this.terrainCtx;
    const bgCtx = this.tunnelCtx;

    // 1. Paint deep excavated subterranean backdrop (visible inside carved tunnels!)
    bgCtx.clearRect(0, 0, WORLD_W, WORLD_H);
    const bgGrad = bgCtx.createLinearGradient(0, SURFACE_Y - 20, 0, WORLD_H);
    bgGrad.addColorStop(0, biome.soilMid);
    bgGrad.addColorStop(0.5, biome.soilDeep);
    bgGrad.addColorStop(1, '#120805');
    bgCtx.fillStyle = bgGrad;
    bgCtx.fillRect(0, SURFACE_Y - 30, WORLD_W, WORLD_H - SURFACE_Y + 30);

    // Painted subterranean strata bands & faint hanging roots inside carved cavern backdrop
    bgCtx.strokeStyle = 'rgba(0,0,0,0.28)';
    bgCtx.lineWidth = 6;
    for (let y = SURFACE_Y + 40; y < WORLD_H; y += 54) {
      bgCtx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 64) {
        const yy = y + Math.sin(x * 0.015 + y) * 9;
        if (x === 0) bgCtx.moveTo(x, yy);
        else bgCtx.lineTo(x, yy);
      }
      bgCtx.stroke();
    }

    // 2. Paint rich solid foreground gouache earth onto terrainCanvas using smooth organic curves!
    tCtx.clearRect(0, 0, WORLD_W, WORLD_H);
    const soilGrad = tCtx.createLinearGradient(0, SURFACE_Y - 25, 0, WORLD_H);
    soilGrad.addColorStop(0, biome.soilTop);
    soilGrad.addColorStop(0.45, biome.soilMid);
    soilGrad.addColorStop(1, biome.soilDeep);

    // Find top surface contour per column so the horizon is a lush smooth bezier hill (never stair-stepped!)
    const surfY = new Float32Array(GRID_W);
    for (let gx = 0; gx < GRID_W; gx++) {
      let topGy = Math.round(SURFACE_Y / CELL_SIZE);
      for (let gy = 0; gy < GRID_H; gy++) {
        if (state.terrain[gy * GRID_W + gx] !== CELL_AIR) {
          topGy = gy;
          break;
        }
      }
      surfY[gx] = topGy * CELL_SIZE;
    }
    // Smooth moving average over surface contour
    const smoothSurf = new Float32Array(GRID_W);
    for (let gx = 0; gx < GRID_W; gx++) {
      let sum = 0;
      let cnt = 0;
      for (let k = -2; k <= 2; k++) {
        const ix = Math.max(0, Math.min(GRID_W - 1, gx + k));
        sum += surfY[ix];
        cnt++;
      }
      smoothSurf[gx] = sum / cnt;
    }

    tCtx.fillStyle = soilGrad;
    tCtx.beginPath();
    tCtx.moveTo(0, WORLD_H);
    tCtx.lineTo(0, smoothSurf[0]);
    for (let gx = 1; gx < GRID_W; gx++) {
      const prevX = (gx - 1) * CELL_SIZE + 5;
      const curX = gx * CELL_SIZE + 5;
      const midX = (prevX + curX) * 0.5;
      const midY = (smoothSurf[gx - 1] + smoothSurf[gx]) * 0.5;
      tCtx.quadraticCurveTo(prevX, smoothSurf[gx - 1], midX, midY);
    }
    tCtx.lineTo(WORLD_W, smoothSurf[GRID_W - 1]);
    tCtx.lineTo(WORLD_W, WORLD_H);
    tCtx.closePath();
    tCtx.fill();

    // Carve natural underground grotto cavities smoothly where interior cells are CELL_AIR
    tCtx.save();
    tCtx.globalCompositeOperation = 'destination-out';
    for (let gy = 0; gy < GRID_H; gy++) {
      for (let gx = 0; gx < GRID_W; gx++) {
        const py = gy * CELL_SIZE + 5;
        if (py > smoothSurf[gx] + 12 && state.terrain[gy * GRID_W + gx] === CELL_AIR) {
          tCtx.beginPath();
          tCtx.arc(gx * CELL_SIZE + 5, py, CELL_SIZE * 0.96, 0, Math.PI * 2);
          tCtx.fill();
        }
      }
    }
    tCtx.restore();

    // Apply gouache soil texture clipped to existing solid soil!
    tCtx.save();
    tCtx.globalCompositeOperation = 'source-atop';

    // Warm hand-painted geological strata bands
    for (let i = 0; i < 12; i++) {
      const y = SURFACE_Y + 28 + i * 42;
      tCtx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 168, 0.08)' : 'rgba(18, 8, 4, 0.14)';
      tCtx.beginPath();
      tCtx.moveTo(0, y);
      for (let x = 0; x <= WORLD_W; x += 64) {
        tCtx.lineTo(x, y + Math.sin(x * 0.012 + i * 1.3) * 14);
      }
      tCtx.lineTo(WORLD_W, y + 26);
      tCtx.lineTo(0, y + 26);
      tCtx.closePath();
      tCtx.fill();
    }

    // Hand-painted pebbles, trailing roots & gouache brush stipples
    for (let i = 0; i < 280; i++) {
      const px = (i * 197 + state.seed * 13) % WORLD_W;
      const py = SURFACE_Y + 18 + ((i * 131 + state.seed * 7) % (WORLD_H - SURFACE_Y - 24));
      const r = 3 + (i % 8);
      tCtx.fillStyle = i % 3 === 0 ? 'rgba(255,235,190,0.09)' : 'rgba(24,10,4,0.18)';
      tCtx.beginPath();
      tCtx.ellipse(px, py, r * 1.5, r * 0.85, (i % 5) * 0.4, 0, Math.PI * 2);
      tCtx.fill();
    }

    // Organic hanging roots & subterranean stone strata (replacing blocky dense-cell stripes!)
    tCtx.strokeStyle = 'rgba(22, 11, 5, 0.24)';
    tCtx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const rx = 50 + ((i * 173 + state.seed * 19) % (WORLD_W - 100));
      const startY = smoothSurf[Math.min(GRID_W - 1, Math.floor(rx / CELL_SIZE))];
      tCtx.beginPath();
      tCtx.moveTo(rx, startY + 6);
      tCtx.bezierCurveTo(rx - 22, startY + 70, rx + 26, startY + 150, rx - 8, startY + 230);
      tCtx.stroke();
    }

    // Flowing hand-painted surface grass / glazed ceramic / ember crust ribbon!
    tCtx.lineCap = 'round';
    tCtx.lineJoin = 'round';
    tCtx.beginPath();
    tCtx.moveTo(0, smoothSurf[0] + 5);
    for (let gx = 1; gx < GRID_W; gx++) {
      tCtx.lineTo(gx * CELL_SIZE + 5, smoothSurf[gx] + 5);
    }
    tCtx.strokeStyle = biome.index === 0 ? '#3e7327' : biome.soilDeep;
    tCtx.lineWidth = 18;
    tCtx.stroke();
    tCtx.strokeStyle = biome.index === 0 ? '#72b84a' : biome.soilStroke;
    tCtx.lineWidth = 10;
    tCtx.stroke();
    tCtx.strokeStyle = biome.index === 0 ? '#b2ee74' : biome.accent;
    tCtx.lineWidth = 3.5;
    tCtx.stroke();

    // Paint luminous connected Jade Crystal Geodes & Glowing Amber Resin Pools (smooth organic clusters!)
    const visited = new Uint8Array(GRID_W * GRID_H);
    for (let gy = 1; gy < GRID_H - 1; gy++) {
      for (let gx = 1; gx < GRID_W - 1; gx++) {
        const idx = gy * GRID_W + gx;
        const val = state.terrain[idx];
        if ((val !== CELL_JADE && val !== CELL_AMBER) || visited[idx]) continue;
        // Flood-fill cluster to compute center & radius for organic crystal/amber geode!
        const queue = [idx];
        visited[idx] = 1;
        let sumX = 0;
        let sumY = 0;
        let count = 0;
        while (queue.length > 0) {
          const cur = queue.pop()!;
          const cx = cur % GRID_W;
          const cy = Math.floor(cur / GRID_W);
          sumX += cx * CELL_SIZE + 5;
          sumY += cy * CELL_SIZE + 5;
          count++;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx > 0 && nx < GRID_W - 1 && ny > 0 && ny < GRID_H - 1) {
              const ni = ny * GRID_W + nx;
              if (!visited[ni] && state.terrain[ni] === val) {
                visited[ni] = 1;
                queue.push(ni);
              }
            }
          }
        }
        const mx = sumX / count;
        const my = sumY / count;
        const rad = Math.min(34, Math.max(15, Math.sqrt(count) * 6.8));

        if (val === CELL_JADE) {
          // Soft emerald halo
          const glow = tCtx.createRadialGradient(mx, my, 2, mx, my, rad * 1.45);
          glow.addColorStop(0, biome.veinColor);
          glow.addColorStop(0.55, 'rgba(42, 210, 150, 0.35)');
          glow.addColorStop(1, 'rgba(42, 210, 150, 0)');
          tCtx.fillStyle = glow;
          tCtx.beginPath();
          tCtx.arc(mx, my, rad * 1.45, 0, Math.PI * 2);
          tCtx.fill();

          // 3 overlapping faceted crystal shards!
          for (let s = 0; s < 3; s++) {
            const ang = (s - 1) * 0.52 + ((gx * 7 + gy) % 5) * 0.15;
            const len = rad * (s === 1 ? 1.05 : 0.8);
            const wid = rad * 0.42;
            tCtx.save();
            tCtx.translate(mx + (s - 1) * rad * 0.28, my + Math.abs(s - 1) * 3);
            tCtx.rotate(ang);
            tCtx.fillStyle = biome.veinColor;
            tCtx.strokeStyle = 'rgba(12, 48, 38, 0.72)';
            tCtx.lineWidth = 2;
            tCtx.beginPath();
            tCtx.moveTo(0, -len);
            tCtx.lineTo(wid, -len * 0.15);
            tCtx.lineTo(wid * 0.55, len * 0.75);
            tCtx.lineTo(-wid * 0.55, len * 0.75);
            tCtx.lineTo(-wid, -len * 0.15);
            tCtx.closePath();
            tCtx.fill();
            tCtx.stroke();
            // Bright specular facet
            tCtx.fillStyle = 'rgba(235, 255, 248, 0.65)';
            tCtx.beginPath();
            tCtx.moveTo(0, -len * 0.88);
            tCtx.lineTo(wid * 0.42, -len * 0.12);
            tCtx.lineTo(0, len * 0.25);
            tCtx.lineTo(-wid * 0.35, -len * 0.2);
            tCtx.closePath();
            tCtx.fill();
            tCtx.restore();
          }
        } else {
          // Translucent glowing Amber Resin Sap Pocket!
          const glow = tCtx.createRadialGradient(mx, my, 2, mx, my, rad * 1.4);
          glow.addColorStop(0, '#ffe37a');
          glow.addColorStop(0.55, 'rgba(255, 148, 24, 0.45)');
          glow.addColorStop(1, 'rgba(255, 120, 12, 0)');
          tCtx.fillStyle = glow;
          tCtx.beginPath();
          tCtx.arc(mx, my, rad * 1.4, 0, Math.PI * 2);
          tCtx.fill();

          const orb = tCtx.createRadialGradient(mx - rad * 0.25, my - rad * 0.25, 2, mx, my, rad);
          orb.addColorStop(0, '#fff5b8');
          orb.addColorStop(0.45, '#ffaa1d');
          orb.addColorStop(1, '#b84b08');
          tCtx.fillStyle = orb;
          tCtx.strokeStyle = 'rgba(72, 26, 4, 0.7)';
          tCtx.lineWidth = 2.2;
          tCtx.beginPath();
          tCtx.ellipse(mx, my, rad * 0.96, rad * 0.84, ((gx + gy) % 4) * 0.35, 0, Math.PI * 2);
          tCtx.fill();
          tCtx.stroke();
          // Glossy honey highlight
          tCtx.fillStyle = 'rgba(255, 250, 224, 0.75)';
          tCtx.beginPath();
          tCtx.ellipse(mx - rad * 0.28, my - rad * 0.26, rad * 0.3, rad * 0.16, -0.5, 0, Math.PI * 2);
          tCtx.fill();
        }
      }
    }

    tCtx.restore();
    this.builtTerrainVersion = state.terrainVersion;
    this.trail = [];
  }

  private applyCarvedCells(state: GoldveinState): void {
    const tCtx = this.terrainCtx;
    if (state.carvedCircles.length > 0) {
      tCtx.save();
      // Soft dark hand-painted carved earth rim just outside the tunnel cutout
      tCtx.globalCompositeOperation = 'source-atop';
      tCtx.fillStyle = 'rgba(20, 9, 4, 0.36)';
      for (const c of state.carvedCircles) {
        tCtx.beginPath();
        tCtx.arc(c.x, c.y, c.r + 6, 0, Math.PI * 2);
        tCtx.fill();
      }
      // Smooth circular cutout punching through to the deep tunnel backdrop!
      tCtx.globalCompositeOperation = 'destination-out';
      for (const c of state.carvedCircles) {
        tCtx.beginPath();
        tCtx.arc(c.x, c.y, c.r + 1.5, 0, Math.PI * 2);
        tCtx.fill();
      }
      tCtx.restore();
      state.carvedCircles.length = 0;
    } else if (state.carvedThisTick.length > 0) {
      tCtx.save();
      tCtx.globalCompositeOperation = 'destination-out';
      for (const c of state.carvedThisTick) {
        tCtx.beginPath();
        tCtx.arc(c.gx * CELL_SIZE + 5, c.gy * CELL_SIZE + 5, CELL_SIZE * 0.95, 0, Math.PI * 2);
        tCtx.fill();
      }
      tCtx.restore();
    }
  }

  private spawnDebris(x: number, y: number, count: number, color: string, speed = 260) {
    for (let i = 0; i < count; i++) {
      if (this.debris.length >= 240) this.debris.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.85) * speed;
      this.debris.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 90,
        size: 3.5 + Math.random() * 5.5,
        color,
        age: 0,
        maxAge: 0.35 + Math.random() * 0.45,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
  }

  public render(state: GoldveinState, dt: number): void {
    this.time += dt;
    if (this.builtTerrainVersion !== state.terrainVersion) {
      this.rebuildTerrainBitmaps(state);
    }
    this.applyCarvedCells(state);

    // Spawn juicy debris from deterministic engine events
    for (const ev of state.events) {
      if (ev.type === 'breach') {
        this.spawnDebris(ev.x, ev.y, 26, state.biome.soilStroke, 320);
        this.spawnDebris(ev.x, ev.y, 12, '#ffe875', 360);
      } else if (ev.type === 'dive') {
        this.spawnDebris(ev.x, ev.y, 14, state.biome.soilTop, 220);
      } else if (ev.type === 'slam') {
        this.spawnDebris(ev.x, ev.y, 34, '#ffae42', 400);
        this.spawnDebris(ev.x, ev.y, 18, state.biome.soilStroke, 280);
      } else if (ev.type === 'jade') {
        this.spawnDebris(ev.x, ev.y, 8, state.biome.veinColor, 240);
      } else if (ev.type === 'amber_boom') {
        this.spawnDebris(ev.x, ev.y, 28, '#ffbe3d', 380);
      } else if (ev.type === 'hit' || ev.type === 'crit') {
        this.spawnDebris(ev.x, ev.y, ev.type === 'crit' ? 18 : 9, ev.type === 'crit' ? '#ffe866' : '#fff0c4', 280);
      } else if (ev.type === 'ko' || ev.type === 'boss_ko') {
        this.spawnDebris(ev.x, ev.y, ev.type === 'boss_ko' ? 54 : 24, '#ffe066', 420);
      } else if (ev.type === 'secret') {
        this.spawnDebris(ev.x, ev.y, 28, '#ffe675', 310);
      }
    }
    if (state.phase === 'playing' && state.player.inSoil && state.carvedThisTick.length > 0 && Math.random() < 0.75) {
      this.spawnDebris(state.player.x, state.player.y, 2, state.biome.soilStroke, 140);
    }

    // Update debris
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.age += dt;
      if (d.age >= d.maxAge) {
        this.debris.splice(i, 1);
        continue;
      }
      d.vy += 580 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.rot += d.vrot * dt;
    }

    // Record player ribbon trail (reset if player jumped > 140px between rendered frames)
    if (state.phase === 'playing') {
      if (this.trail.length > 0 && Math.hypot(this.trail[0].x - state.player.x, this.trail[0].y - state.player.y) > 140) {
        this.trail = [];
      }
      this.trail.unshift({
        x: state.player.x,
        y: state.player.y,
        inSoil: state.player.inSoil,
        hot: state.player.breachSurgeTimer > 0 || state.player.overdriveHeat > 0.65 || state.player.slamming,
      });
      if (this.trail.length > 22) this.trail.pop();
    }

    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const scaleX = w / WORLD_W;
    const scaleY = h / WORLD_H;

    ctx.save();
    const shake = state.cameraShake * 11;
    const ox = (Math.random() - 0.5) * shake;
    const oy = (Math.random() - 0.5) * shake;
    ctx.scale(scaleX, scaleY);
    ctx.translate(ox, oy);

    // 1. Hand-Painted Studio Ghibli Biome Sky/Cavern Backdrop (tiled cleanly with subtle parallax!)
    const biomeImg = this.biomeImgs[state.biomeIndex % this.biomeImgs.length];
    const skyGrad = ctx.createLinearGradient(0, 0, 0, SURFACE_Y + 80);
    skyGrad.addColorStop(0, state.biome.skyTop);
    skyGrad.addColorStop(1, state.biome.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);

    if (biomeImg && biomeImg.complete && biomeImg.naturalWidth > 0) {
      const px = -((state.player.x / WORLD_W) - 0.5) * 28;
      const tileW = WORLD_W * 0.54;
      const tileH = SURFACE_Y + 130;
      const leftX = px - 28;
      ctx.save();
      ctx.globalAlpha = 0.94;
      // Left half normal
      ctx.drawImage(biomeImg, leftX, -32, tileW, tileH);
      // Right half mirrored horizontally for a 100% seamless panorama!
      ctx.save();
      ctx.translate(leftX + tileW * 2, -32);
      ctx.scale(-1, 1);
      ctx.drawImage(biomeImg, 0, 0, tileW, tileH);
      ctx.restore();
      ctx.restore();
    }

    // Soft golden sunbeam / lantern shafts in upper sky
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = 0; i < 4; i++) {
      const rx = 180 + i * 310 + Math.sin(this.time * 0.5 + i) * 28;
      const g = ctx.createLinearGradient(rx, 0, rx + 110, SURFACE_Y + 40);
      g.addColorStop(0, 'rgba(255, 236, 175, 0.16)');
      g.addColorStop(1, 'rgba(255, 236, 175, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(rx - 35, 0);
      ctx.lineTo(rx + 65, 0);
      ctx.lineTo(rx + 170, SURFACE_Y + 40);
      ctx.lineTo(rx + 25, SURFACE_Y + 40);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // 2. Deep Excavated Tunnel Backdrop (shows cleanly wherever Dora carves tunnels!)
    ctx.drawImage(this.tunnelCanvas, 0, 0);

    // 3. Solid Hand-Painted Destructible Earth Layer
    ctx.drawImage(this.terrainCanvas, 0, 0);

    // 4. Buried Secret Treasures (glowing softly when nearby + painted chest/acorn sprites!)
    for (const sec of state.secrets) {
      if (sec.found) continue;
      const dist = Math.hypot(state.player.x - sec.x, state.player.y - sec.y);
      const detectR = 290 + state.save.upgrades.compass * 45;
      if (dist < detectR) {
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
        const alpha = Math.max(0.18, 1 - dist / detectR);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 232, 118, ${alpha * 0.85})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sec.x, sec.y, 24 + pulse * 18, 0, Math.PI * 2);
        ctx.stroke();
        const spr = this.castImgs[sec.kind === 'acorn' ? 8 : 7];
        if (spr && spr.complete && spr.naturalWidth > 0) {
          ctx.globalAlpha = Math.min(1, alpha + 0.25);
          ctx.drawImage(spr, sec.x - 26, sec.y - 26, 52, 52);
        }
        ctx.restore();
      }
    }

    // 5. Magma Wake Ember Mines
    for (const m of state.emberMines) {
      const pulse = 0.75 + 0.25 * Math.sin(this.time * 14 + m.id);
      const g = ctx.createRadialGradient(m.x, m.y, 2, m.x, m.y, 22 * pulse);
      g.addColorStop(0, '#fff5a6');
      g.addColorStop(0.45, '#ff6b2e');
      g.addColorStop(1, 'rgba(255, 80, 20, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(m.x, m.y, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. Expanding Shockwaves
    for (const sw of state.shockwaves) {
      const life = 1 - sw.age / sw.maxAge;
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = life * 0.9;
      ctx.lineWidth = 4 + life * 7;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Tapered Luminous Ribbon Motion Trail behind Dora's Auger-Pod!
    if (this.trail.length > 2) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.trail.length - 1; i++) {
        const a = this.trail[i];
        const b = this.trail[i + 1];
        const frac = 1 - i / this.trail.length;
        ctx.strokeStyle = a.hot ? `rgba(255, 224, 102, ${frac * 0.78})` : `rgba(82, 232, 184, ${frac * 0.52})`;
        ctx.lineWidth = frac * (a.hot ? 22 : 14);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 8. Live Hand-Painted Enemies & Colossal Bosses!
    for (const e of state.enemies) {
      if (!e.alive) continue;
      // Telegraph warning line / ring!
      if (e.aiState === 'telegraph') {
        const prog = 1 - e.aiTimer / Math.max(0.05, e.telegraphMax);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 76, 56, ${0.45 + prog * 0.5})`;
        ctx.lineWidth = e.isBoss ? 5 : 3;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.targetX, e.targetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (1.5 - prog * 0.4), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const spr = e.isBoss ? this.bossImgs[e.spriteIndex] : this.castImgs[e.spriteIndex];
      const drawSize = e.radius * (e.isBoss ? 2.85 : 2.65);
      const bob = Math.sin(this.time * 6 + e.id) * (e.isBoss ? 5 : 3);
      const facingRight = e.vx > 18; // painted sprites naturally face LEFT

      ctx.save();
      ctx.translate(e.x, e.y + bob);
      if (facingRight) ctx.scale(-1, 1);
      if (e.hitFlash > 0) {
        ctx.filter = 'brightness(2.2) saturate(0.4)';
      }
      if (spr && spr.complete && spr.naturalWidth > 0) {
        ctx.drawImage(spr, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      } else {
        ctx.fillStyle = e.isBoss ? '#d9483b' : '#c97e38';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Crisp HP bar over non-boss enemies
      if (!e.isBoss && e.hp < e.maxHp) {
        const bw = 48;
        ctx.fillStyle = 'rgba(20, 10, 6, 0.8)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 16, bw, 7);
        ctx.fillStyle = '#ff6e45';
        ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 15, (bw - 2) * Math.max(0, e.hp / e.maxHp), 5);
      }
      if (e.stunTimer > 0) {
        ctx.fillStyle = '#ffe870';
        ctx.font = 'bold 16px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★ STUNNED ★', e.x, e.y - e.radius - 22);
      }
    }

    // 9. Live Hand-Painted Hero Auger-Pod (Dora & Enzo!)
    const p = state.player;
    const heroImg = this.castImgs[0]; // faces RIGHT
    const spd = Math.hypot(p.vx, p.vy);
    const stretch = p.slamming ? 1.24 : p.breachSurgeTimer > 0 ? 1.15 : 1 + Math.min(0.12, spd / 3600);
    const squash = 1 / Math.sqrt(stretch);

    // Glowing Overdrive / Breach Halo behind Dora's pod
    if (p.breachSurgeTimer > 0 || p.boosting || p.slamming) {
      const auraR = p.slamming ? 54 : p.breachSurgeTimer > 0 ? 48 : 38;
      const ag = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, auraR);
      ag.addColorStop(0, p.slamming ? 'rgba(255, 162, 64, 0.85)' : 'rgba(255, 232, 118, 0.72)');
      ag.addColorStop(1, 'rgba(255, 200, 80, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (Math.cos(p.angle) < -0.15) {
      ctx.scale(1, -1); // Keep Dora & Enzo upright when swimming left!
    }
    ctx.scale(stretch, squash);
    if (p.invulnTimer > 0 && Math.floor(this.time * 20) % 2 === 0) {
      ctx.globalAlpha = 0.6;
    }
    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
      ctx.drawImage(heroImg, -46, -42, 92, 84);
    } else {
      ctx.fillStyle = '#e6aa42';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 10. Projectiles (Homing Jade Needles, Lava Bombs, Echo Drills, Enemy Orbs!)
    for (const pr of state.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      if (pr.kind === 'jade' || pr.kind === 'echo') {
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(ang);
        ctx.moveTo(pr.radius * 1.8, 0);
        ctx.lineTo(-pr.radius, -pr.radius * 0.75);
        ctx.lineTo(-pr.radius, pr.radius * 0.75);
        ctx.closePath();
      } else {
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    // 11. Jagged Chain-Lightning Arcs!
    for (const arc of state.lightningArcs) {
      const alpha = 1 - arc.age / arc.maxAge;
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4;
      ctx.shadowColor = '#63e8ff';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      const segs = 5;
      for (let s = 1; s < segs; s++) {
        const t = s / segs;
        const jx = (Math.random() - 0.5) * 26;
        const jy = (Math.random() - 0.5) * 26;
        ctx.lineTo(arc.x1 + (arc.x2 - arc.x1) * t + jx, arc.y1 + (arc.y2 - arc.y1) * t + jy);
      }
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 12. Soil Clods & Crystal Shatter Debris
    for (const d of this.debris) {
      const life = 1 - d.age / d.maxAge;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.globalAlpha = life;
      ctx.fillStyle = d.color;
      ctx.fillRect(-d.size / 2, -d.size / 2, d.size, d.size);
      ctx.restore();
    }

    // 13. Floating Damage & Synergy Popups
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      const life = 1 - pop.age / pop.maxAge;
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.5);
      ctx.font = `900 ${Math.round(18 * pop.scale)}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(24, 12, 6, 0.9)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 14. Subtle Storybook Edge Vignette
    const vig = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.34, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(14, 7, 4, 0.38)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    ctx.restore();
  }
}
