/**
 * Game 126 · Bullet Slice — High-Craft Synth-Noir 60 FPS Canvas Renderer
 * Offscreen-cached wet architectural act floors, 2.5D extruded neon-lit walls,
 * articulated anime-noir Dora & Enzo shinobi sprites with physics scarves,
 * distinct Syndicate & Boss Samurai Iron-Beak rigs, persistent floor slash gouges
 * & neon-ink battle scars, additive bloom katana crescents, volumetric laser sights,
 * drifting sakura/embers, chromatic slow-mo vignette, and VHS cinema replay overlay.
 */

import {
  HERO_STATS,
  WORLD_H,
  WORLD_W,
  computeDashPreview,
  type ActNumber,
  type BossAttackState,
  type BulletSliceGame,
  type EnemyKind,
  type HeroId,
  type ReplayFrame,
} from './bullet-slice-game';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
  hue: 'cyan' | 'magenta' | 'gold';
}

interface PuddleRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  phase: number;
}

interface FloorDecal {
  kind: 'gouge' | 'ink' | 'glass_dust';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  r: number;
  color: string;
  alpha: number;
  seed: number;
}

interface ActPalette {
  bgTop: string;
  bgBot: string;
  tileStroke: string;
  tileHighlight: string;
  wallFace: string;
  wallSide: string;
  wallRoof: string;
  wallTrim: string;
  wallGlow: string;
  accentA: string;
  accentB: string;
  puddleA: string;
  puddleB: string;
}

const ACT_PALETTES: Record<ActNumber, ActPalette> = {
  1: {
    bgTop: '#080a16',
    bgBot: '#120d22',
    tileStroke: 'rgba(56, 189, 248, 0.085)',
    tileHighlight: 'rgba(255, 46, 136, 0.045)',
    wallFace: '#171a30',
    wallSide: '#0c0e1c',
    wallRoof: '#222846',
    wallTrim: '#ff2e88',
    wallGlow: 'rgba(255, 46, 136, 0.32)',
    accentA: '#ff2e88',
    accentB: '#00f0ff',
    puddleA: 'rgba(255, 46, 136, 0.22)',
    puddleB: 'rgba(0, 240, 255, 0.2)',
  },
  2: {
    bgTop: '#070f1b',
    bgBot: '#131a2c',
    tileStroke: 'rgba(0, 229, 255, 0.09)',
    tileHighlight: 'rgba(255, 159, 28, 0.05)',
    wallFace: '#182438',
    wallSide: '#0c1320',
    wallRoof: '#243550',
    wallTrim: '#00e5ff',
    wallGlow: 'rgba(0, 229, 255, 0.34)',
    accentA: '#ff9f1c',
    accentB: '#00e5ff',
    puddleA: 'rgba(255, 159, 28, 0.22)',
    puddleB: 'rgba(0, 229, 255, 0.22)',
  },
  3: {
    bgTop: '#120612',
    bgBot: '#1f0a1b',
    tileStroke: 'rgba(255, 209, 102, 0.085)',
    tileHighlight: 'rgba(255, 42, 84, 0.06)',
    wallFace: '#251328',
    wallSide: '#140917',
    wallRoof: '#351c39',
    wallTrim: '#ffd166',
    wallGlow: 'rgba(255, 209, 102, 0.32)',
    accentA: '#ff2a54',
    accentB: '#ffd166',
    puddleA: 'rgba(255, 42, 84, 0.26)',
    puddleB: 'rgba(255, 209, 102, 0.2)',
  },
};

const WALL_DEPTH = 13;

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export class BulletSliceScene {
  private rain: RainDrop[] = [];
  private ripples: PuddleRipple[] = [];
  private motes: AmbientMote[] = [];
  private animTime = 0;

  // Offscreen-cached floor backdrops per act for locked 60 FPS high-detail shading
  private floorCache = new Map<ActNumber, HTMLCanvasElement>();

  // Persistent visual battle scars (floor katana gouges, neon ink blooms, glass flecks)
  private decals: FloorDecal[] = [];
  private lastStageNum = -1;
  private lastSimTime = -1;
  private lastPhase = '';
  private prevAliveIds = new Set<number>();
  private seenSlashKeys = new Set<string>();
  private prevShatteredGlass = new Set<number>();

  constructor() {
    const rnd = makeRng(92817);
    for (let i = 0; i < 96; i++) {
      const pick = rnd();
      this.rain.push({
        x: rnd() * WORLD_W,
        y: rnd() * WORLD_H,
        len: 16 + rnd() * 26,
        speed: 460 + rnd() * 360,
        alpha: 0.1 + rnd() * 0.24,
        hue: pick < 0.48 ? 'cyan' : pick < 0.85 ? 'magenta' : 'gold',
      });
    }
    for (let i = 0; i < 18; i++) {
      this.ripples.push({
        x: 42 + rnd() * (WORLD_W - 84),
        y: 42 + rnd() * (WORLD_H - 84),
        r: rnd() * 14,
        maxR: 12 + rnd() * 18,
        alpha: 0.14 + rnd() * 0.18,
      });
    }
    for (let i = 0; i < 28; i++) {
      this.motes.push({
        x: rnd() * WORLD_W,
        y: rnd() * WORLD_H,
        vx: -28 - rnd() * 44,
        vy: 14 + rnd() * 26,
        size: 2.4 + rnd() * 3.6,
        rot: rnd() * Math.PI * 2,
        vRot: (rnd() - 0.5) * 3.8,
        phase: rnd() * Math.PI * 2,
      });
    }
  }

  private resetDecals(): void {
    this.decals = [];
    this.prevAliveIds.clear();
    this.seenSlashKeys.clear();
    this.prevShatteredGlass.clear();
  }

  private syncBattleDecals(
    g: BulletSliceGame,
    replayFrame: ReplayFrame | null,
  ): void {
    const simTime = replayFrame ? replayFrame.simTime : g.simTime;
    const phaseKey = g.phase;
    if (
      g.stage.number !== this.lastStageNum ||
      phaseKey !== this.lastPhase ||
      simTime < this.lastSimTime - 0.02
    ) {
      this.resetDecals();
      this.lastStageNum = g.stage.number;
      this.lastPhase = phaseKey;
    }
    this.lastSimTime = simTime;

    // Track enemy takedowns -> stylized neon-ink bloom decals on the wet floor!
    const enemies = replayFrame ? replayFrame.enemies : g.enemies;
    const nowAlive = new Set<number>();
    for (let idx = 0; idx < enemies.length; idx++) {
      const e = enemies[idx];
      const eid = 'id' in e ? e.id : idx;
      if (e.alive) {
        nowAlive.add(eid);
      } else if (this.prevAliveIds.has(eid)) {
        const inkCol =
          e.kind === 'boss'
            ? '#ffd166'
            : e.kind === 'shield'
              ? '#38bdf8'
              : e.kind === 'sniper'
                ? '#c77dff'
                : e.kind === 'shotgun'
                  ? '#ff9f1c'
                  : '#ff2e88';
        this.decals.push({
          kind: 'ink',
          x: e.x,
          y: e.y,
          r: e.kind === 'boss' ? 32 : 20,
          color: inkCol,
          alpha: 0.42,
          seed: Math.floor(e.x * 31 + e.y * 17 + eid * 97),
        });
      }
    }
    this.prevAliveIds = nowAlive;

    // Track katana dashes -> glowing scorched steel floor gouges!
    const slashes = replayFrame ? replayFrame.slashes : g.slashes;
    for (const sl of slashes) {
      const key = `${Math.round(sl.x0)},${Math.round(sl.y0)},${Math.round(sl.x1)},${Math.round(sl.y1)}`;
      if (!this.seenSlashKeys.has(key)) {
        this.seenSlashKeys.add(key);
        this.decals.push({
          kind: 'gouge',
          x: sl.x0,
          y: sl.y0,
          x2: sl.x1,
          y2: sl.y1,
          r: 2,
          color: sl.hero === 'dora' ? '#ff2e88' : '#00f0ff',
          alpha: 0.28,
          seed: Math.round(sl.x0 + sl.y1),
        });
      }
    }

    // Track shattered glass -> glittering floor shards!
    for (let i = 0; i < g.glass.length; i++) {
      const gl = g.glass[i];
      const shattered = replayFrame
        ? (replayFrame.glassShattered[i] ?? gl.shattered)
        : gl.shattered;
      if (shattered && !this.prevShatteredGlass.has(i)) {
        this.prevShatteredGlass.add(i);
        this.decals.push({
          kind: 'glass_dust',
          x: gl.x1,
          y: gl.y1,
          x2: gl.x2,
          y2: gl.y2,
          r: 14,
          color: '#a5f3fc',
          alpha: 0.48,
          seed: i * 131 + 19,
        });
      }
    }

    if (this.decals.length > 64) {
      this.decals.splice(0, this.decals.length - 64);
    }
  }

  private getOrBuildFloorCache(act: ActNumber): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    const cached = this.floorCache.get(act);
    if (cached) return cached;

    const c = document.createElement('canvas');
    c.width = WORLD_W;
    c.height = WORLD_H;
    const fctx = c.getContext('2d');
    if (!fctx) return null;

    const pal = ACT_PALETTES[act];
    const rnd = makeRng(act * 7919 + 42);

    // 1. Deep nocturnal architectural gradient
    const bgGrad = fctx.createLinearGradient(0, 0, 0, WORLD_H);
    bgGrad.addColorStop(0, pal.bgTop);
    bgGrad.addColorStop(0.55, pal.bgBot);
    bgGrad.addColorStop(1, '#060710');
    fctx.fillStyle = bgGrad;
    fctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 2. Act-specific architectural floor decking
    if (act === 1) {
      // Act I: Rain-soaked cyberpunk rooftop concrete tiles & expansion seams
      const tile = 48;
      for (let gx = 24; gx < WORLD_W - 24; gx += tile) {
        for (let gy = 24; gy < WORLD_H - 24; gy += tile) {
          const shade = rnd();
          if (shade > 0.62) {
            fctx.fillStyle = `rgba(255, 255, 255, ${(0.012 + (shade - 0.62) * 0.04).toFixed(3)})`;
            fctx.fillRect(gx + 1, gy + 1, tile - 2, tile - 2);
          } else if (shade < 0.28) {
            fctx.fillStyle = `rgba(0, 0, 0, ${(0.08 + shade * 0.14).toFixed(3)})`;
            fctx.fillRect(gx + 1, gy + 1, tile - 2, tile - 2);
          }
          // Subtle tile bevel & corner bolts
          fctx.strokeStyle = pal.tileStroke;
          fctx.lineWidth = 1;
          fctx.strokeRect(gx + 0.5, gy + 0.5, tile - 1, tile - 1);
        }
      }

      // Rooftop ventilation grates & painted helipad/tactical zone lines
      for (const [vx, vy, vw, vh] of [
        [140, 120, 44, 44],
        [772, 118, 44, 44],
        [456, 386, 48, 36],
      ]) {
        fctx.fillStyle = 'rgba(4, 6, 14, 0.72)';
        fctx.fillRect(vx, vy, vw, vh);
        fctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
        fctx.lineWidth = 1;
        fctx.strokeRect(vx, vy, vw, vh);
        for (let sl = 5; sl < vh - 3; sl += 5) {
          fctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
          fctx.fillRect(vx + 4, vy + sl, vw - 8, 2);
        }
      }

      // Faint tactical helipad ring in center rooftop
      fctx.save();
      fctx.strokeStyle = 'rgba(255, 46, 136, 0.08)';
      fctx.lineWidth = 3;
      fctx.setLineDash([18, 12]);
      fctx.beginPath();
      fctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 118, 0, Math.PI * 2);
      fctx.stroke();
      fctx.setLineDash([]);
      fctx.restore();

      // Glossy wet rooftop puddles reflecting neon skyline signs
      for (const [px, py, rx, ry, col] of [
        [210, 158, 108, 48, pal.puddleA],
        [742, 378, 124, 52, pal.puddleB],
        [490, 265, 86, 34, 'rgba(124, 58, 237, 0.16)'],
        [295, 412, 92, 36, pal.puddleB],
        [680, 142, 82, 30, pal.puddleA],
      ] as const) {
        const pg = fctx.createRadialGradient(px, py, 4, px, py, rx);
        pg.addColorStop(0, col);
        pg.addColorStop(0.65, col.replace(/[\d.]+\)$/, '0.07)'));
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        fctx.save();
        fctx.translate(px, py);
        fctx.scale(1, ry / rx);
        fctx.fillStyle = pg;
        fctx.beginPath();
        fctx.arc(0, 0, rx, 0, Math.PI * 2);
        fctx.fill();
        fctx.restore();
      }
    } else if (act === 2) {
      // Act II: Shinkansen Express — brushed steel car decking, center aisle runner, caution stripes!
      for (let y = 24; y < WORLD_H - 24; y += 24) {
        fctx.fillStyle =
          (y / 24) % 2 === 0
            ? 'rgba(255, 255, 255, 0.018)'
            : 'rgba(0, 0, 0, 0.08)';
        fctx.fillRect(24, y, WORLD_W - 48, 24);
      }

      // Express cabin center carpet / magnetic corridor strip
      const aisleGrad = fctx.createLinearGradient(
        0,
        WORLD_H * 0.3,
        0,
        WORLD_H * 0.7,
      );
      aisleGrad.addColorStop(0, 'rgba(0, 229, 255, 0.02)');
      aisleGrad.addColorStop(0.5, 'rgba(0, 229, 255, 0.075)');
      aisleGrad.addColorStop(1, 'rgba(0, 229, 255, 0.02)');
      fctx.fillStyle = aisleGrad;
      fctx.fillRect(24, WORLD_H * 0.34, WORLD_W - 48, WORLD_H * 0.32);

      // Steel bulkhead seams & rivets every 96px
      fctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      fctx.lineWidth = 1.5;
      for (let x = 72; x < WORLD_W - 48; x += 96) {
        fctx.beginPath();
        fctx.moveTo(x, 24);
        fctx.lineTo(x, WORLD_H - 24);
        fctx.stroke();

        fctx.fillStyle = 'rgba(0, 229, 255, 0.18)';
        for (let y = 42; y < WORLD_H - 36; y += 32) {
          fctx.fillRect(x - 4, y, 2, 2);
          fctx.fillRect(x + 2, y, 2, 2);
        }
      }

      // Caution amber strips along top & bottom platform edges
      for (const cy of [30, WORLD_H - 38]) {
        fctx.fillStyle = 'rgba(255, 159, 28, 0.15)';
        for (let cx = 32; cx < WORLD_W - 48; cx += 36) {
          fctx.beginPath();
          fctx.moveTo(cx, cy);
          fctx.lineTo(cx + 16, cy);
          fctx.lineTo(cx + 10, cy + 7);
          fctx.lineTo(cx - 6, cy + 7);
          fctx.closePath();
          fctx.fill();
        }
      }
    } else {
      // Act III: Crimson Penthouse Dojo — lacquered dark hardwood planks + woven tatami center mat + blood moon crest!
      const plankH = 22;
      for (let py = 24; py < WORLD_H - 24; py += plankH) {
        const v = rnd();
        fctx.fillStyle = `rgba(${28 + Math.floor(v * 18)}, ${10 + Math.floor(v * 8)}, ${24 + Math.floor(v * 14)}, 0.45)`;
        fctx.fillRect(24, py, WORLD_W - 48, plankH - 1);
        fctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        fctx.fillRect(24, py + plankH - 1, WORLD_W - 48, 1);

        // Staggered plank joints
        const jointX = 80 + Math.floor(rnd() * 240);
        for (let jx = jointX; jx < WORLD_W - 40; jx += 220) {
          fctx.fillRect(jx, py, 1.5, plankH);
        }
      }

      // Ornate lacquer gold-trimmed dojo tatami court inset
      const padX = 128;
      const padY = 82;
      fctx.fillStyle = 'rgba(32, 12, 26, 0.52)';
      fctx.fillRect(padX, padY, WORLD_W - padX * 2, WORLD_H - padY * 2);
      fctx.strokeStyle = 'rgba(255, 209, 102, 0.24)';
      fctx.lineWidth = 2;
      fctx.strokeRect(padX, padY, WORLD_W - padX * 2, WORLD_H - padY * 2);
      fctx.strokeStyle = 'rgba(255, 42, 84, 0.2)';
      fctx.lineWidth = 1;
      fctx.strokeRect(
        padX + 6,
        padY + 6,
        WORLD_W - (padX + 6) * 2,
        WORLD_H - (padY + 6) * 2,
      );

      // Reflected Crimson Blood-Moon & Clan Crest in center lacquer
      const cx = WORLD_W * 0.5;
      const cy = WORLD_H * 0.5;
      const moonGrad = fctx.createRadialGradient(cx, cy, 18, cx, cy, 185);
      moonGrad.addColorStop(0, 'rgba(255, 42, 84, 0.26)');
      moonGrad.addColorStop(0.5, 'rgba(190, 24, 93, 0.12)');
      moonGrad.addColorStop(0.75, 'rgba(255, 209, 102, 0.06)');
      moonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      fctx.fillStyle = moonGrad;
      fctx.beginPath();
      fctx.arc(cx, cy, 185, 0, Math.PI * 2);
      fctx.fill();

      fctx.strokeStyle = 'rgba(255, 209, 102, 0.18)';
      fctx.lineWidth = 2;
      fctx.beginPath();
      fctx.arc(cx, cy, 118, 0, Math.PI * 2);
      fctx.stroke();

      // Subtle ornamental diamond compass lines
      fctx.strokeStyle = 'rgba(255, 209, 102, 0.1)';
      fctx.lineWidth = 1;
      fctx.beginPath();
      fctx.moveTo(cx - 148, cy);
      fctx.lineTo(cx + 148, cy);
      fctx.moveTo(cx, cy - 148);
      fctx.lineTo(cx, cy + 148);
      fctx.stroke();
    }

    // 3. Subtle surface noise speckles for rich non-plastic matte-wet finish
    for (let i = 0; i < 650; i++) {
      const nx = 24 + rnd() * (WORLD_W - 48);
      const ny = 24 + rnd() * (WORLD_H - 48);
      fctx.fillStyle =
        rnd() > 0.5 ? 'rgba(255, 255, 255, 0.035)' : 'rgba(0, 0, 0, 0.09)';
      fctx.fillRect(nx, ny, 2, 2);
    }

    // 4. Soft ambient vignette darkening near arena edges
    const edgeVig = fctx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_H * 0.34,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_W * 0.62,
    );
    edgeVig.addColorStop(0, 'rgba(0,0,0,0)');
    edgeVig.addColorStop(1, 'rgba(3,4,10,0.48)');
    fctx.fillStyle = edgeVig;
    fctx.fillRect(0, 0, WORLD_W, WORLD_H);

    this.floorCache.set(act, c);
    return c;
  }

  render(ctx: CanvasRenderingContext2D, g: BulletSliceGame, dt = 1 / 60): void {
    const isReplay = g.phase === 'REPLAY' && g.replayFrames.length > 0;
    const replayFrame: ReplayFrame | null = isReplay
      ? g.replayFrames[Math.min(g.replayIndex, g.replayFrames.length - 1)]
      : null;

    const palette = ACT_PALETTES[g.stage.act];
    const rainScale = isReplay ? 1.0 : g.timeScale;
    this.animTime += dt * (isReplay ? 1.0 : Math.max(0.18, g.timeScale));
    this.updateWeather(dt * Math.max(0.12, rainScale));
    this.syncBattleDecals(g, replayFrame);

    ctx.save();

    // Camera shake during live gameplay
    if (!isReplay && g.shakeTimer > 0 && g.shakeMag > 0) {
      const mag = g.shakeMag * (g.shakeTimer / 0.22);
      const sx = Math.sin(g.realTime * 115) * mag;
      const sy = Math.cos(g.realTime * 143) * mag;
      ctx.translate(sx, sy);
    }

    // 1. Cached Wet Architectural Rooftop / Train / Penthouse Floor + Dynamic Reflections
    this.drawFloor(ctx, g.stage.act, palette);

    // 2. Persistent Battle Scars (floor katana gouges, neon-ink blooms, glass flecks)
    this.drawDecals(ctx);

    // 3. Shatterable crystalline glass panes (with floor light bleed)
    for (let i = 0; i < g.glass.length; i++) {
      const gl = g.glass[i];
      const shattered = replayFrame
        ? (replayFrame.glassShattered[i] ?? gl.shattered)
        : gl.shattered;
      this.drawGlass(ctx, gl.x1, gl.y1, gl.x2, gl.y2, shattered);
    }

    // 4. Pulsing laser gates (with additive volumetric bloom)
    for (let i = 0; i < g.lasers.length; i++) {
      const ls = g.lasers[i];
      const isOn = replayFrame ? (replayFrame.lasersOn[i] ?? ls.isOn) : ls.isOn;
      const warning = replayFrame ? false : ls.warning;
      this.drawLaser(ctx, ls.x1, ls.y1, ls.x2, ls.y2, isOn, warning);
    }

    // 5. 2.5D Extruded Neon-Trimmed Architectural Walls
    this.drawWalls(ctx, g, palette);

    // 6. Dash trajectory preview & tactical lock-on reticles when aiming
    if (
      !isReplay &&
      g.phase === 'PLAYING' &&
      g.player.alive &&
      g.player.aiming
    ) {
      this.drawDashPreview(ctx, g);
    }

    // 7. Enemy laser sights & detailed Syndicate / Boss characters
    if (replayFrame) {
      for (const e of replayFrame.enemies) {
        if (!e.alive) continue;
        this.drawEnemy(
          ctx,
          e.kind,
          e.x,
          e.y,
          e.facing,
          e.aimCharge,
          e.shieldBroken,
          e.hp,
          e.maxHp,
          e.bossPhase,
          e.bossAttackState,
          e.hitFlash,
          g,
        );
      }
    } else {
      for (const e of g.enemies) {
        if (!e.alive) continue;
        this.drawEnemy(
          ctx,
          e.kind,
          e.x,
          e.y,
          e.facing,
          e.aimCharge,
          e.shieldBroken,
          e.hp,
          e.maxHp,
          e.bossPhase,
          e.bossAttackState,
          e.hitFlash,
          g,
        );
      }
    }

    // 8. Katana calligraphic slash arcs & shockwaves (additive bloom!)
    const slashes = replayFrame ? replayFrame.slashes : g.slashes;
    for (const s of slashes) {
      this.drawSlashArc(
        ctx,
        s.x0,
        s.y0,
        s.x1,
        s.y1,
        s.hero,
        s.shockwave,
        s.life / s.maxLife,
      );
    }

    // 9. Chromatic hero afterimages & articulated Dora / Enzo shinobi rig
    if (!replayFrame) {
      for (const ghost of g.player.afterimages) {
        const a = Math.max(0, ghost.life / ghost.maxLife) * 0.45;
        ctx.save();
        ctx.globalAlpha = a;
        this.drawHeroBody(
          ctx,
          ghost.x,
          ghost.y,
          ghost.facing,
          ghost.hero,
          null,
          false,
          true,
          0,
        );
        ctx.restore();
      }
      if (g.player.alive) {
        const speed = Math.hypot(g.player.vx, g.player.vy);
        this.drawHeroBody(
          ctx,
          g.player.x,
          g.player.y,
          g.player.facing,
          g.player.hero,
          g.player.scarf,
          g.player.aiming,
          false,
          speed,
        );
      }
    } else if (replayFrame.pAlive) {
      this.drawHeroBody(
        ctx,
        replayFrame.px,
        replayFrame.py,
        replayFrame.pFacing,
        replayFrame.pHero,
        null,
        false,
        false,
        180,
      );
    }

    // 10. Luminous Plasma Bullets & Golden Parried Bolts
    const bullets = replayFrame ? replayFrame.bullets : g.bullets;
    for (const b of bullets) {
      this.drawBullet(ctx, b.x, b.y, b.vx, b.vy, b.team, b.kind, b.deflected);
    }

    // 11. Additive sparks, clash rings, rotating glass shards, & stylized callouts
    const particles = replayFrame ? replayFrame.particles : g.particles;
    this.drawParticles(ctx, particles);

    // 12. Atmospheric Rain / Drifting Sakura Petals / Golden Embers
    this.drawAtmosphere(ctx, g.stage.act, !isReplay && g.player.aiming);

    // 13. Boss HP cinematic bar (Stage 15)
    const activeBoss = replayFrame
      ? replayFrame.enemies.find((e) => e.kind === 'boss' && e.alive)
      : g.enemies.find((e) => e.kind === 'boss' && e.alive);
    if (activeBoss) {
      this.drawBossBar(
        ctx,
        activeBoss.hp,
        activeBoss.maxHp,
        activeBoss.bossPhase,
      );
    }

    // 14. Chromatic Slow-Mo Vignette & Speed Lines
    if (!isReplay && g.phase === 'PLAYING' && g.player.aiming) {
      this.drawSlowMoOverlay(ctx, g.player.hero, g.player.focus);
    }

    // 15. Hit-stop / impact flash (screen-blended neon punch)
    if (!isReplay && g.flashAlpha > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g.flashColor;
      ctx.globalAlpha = Math.min(0.45, g.flashAlpha);
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    ctx.restore();

    // 16. Cinema VHS / Letterbox Overlay during Automatic 1x Real-Time Replay
    if (isReplay && replayFrame) {
      this.drawReplayCinemaOverlay(ctx, g, replayFrame);
    }
  }

  private updateWeather(dt: number): void {
    for (const d of this.rain) {
      d.x -= d.speed * 0.26 * dt;
      d.y += d.speed * dt;
      if (d.y > WORLD_H + 30) {
        d.y = -25;
        d.x = (d.x + WORLD_W + 180) % WORLD_W;
      }
      if (d.x < -30) d.x += WORLD_W + 40;
    }
    for (const rp of this.ripples) {
      rp.r += 22 * dt;
      if (rp.r > rp.maxR) {
        rp.r = 1;
      }
    }
    for (const m of this.motes) {
      m.x += (m.vx + Math.sin(this.animTime * 2.2 + m.phase) * 14) * dt;
      m.y += (m.vy + Math.cos(this.animTime * 1.8 + m.phase) * 8) * dt;
      m.rot += m.vRot * dt;
      if (m.x < -20) m.x = WORLD_W + 20;
      if (m.y > WORLD_H + 20) {
        m.y = -20;
        m.x = (m.x + 160) % WORLD_W;
      }
    }
  }

  private drawFloor(
    ctx: CanvasRenderingContext2D,
    act: ActNumber,
    pal: ActPalette,
  ): void {
    const cached = this.getOrBuildFloorCache(act);
    if (cached) {
      ctx.drawImage(cached, 0, 0);
    } else {
      ctx.fillStyle = pal.bgTop;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // Animated neon sign light shimmer pulsing on wet floor
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulseA = 0.08 + Math.sin(this.animTime * 2.4) * 0.035;
    const pulseB = 0.075 + Math.cos(this.animTime * 1.9 + 1.1) * 0.03;

    const glowA = ctx.createRadialGradient(210, 158, 8, 210, 158, 240);
    glowA.addColorStop(
      0,
      pal.accentA +
        Math.round(pulseA * 255)
          .toString(16)
          .padStart(2, '0'),
    );
    glowA.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const glowB = ctx.createRadialGradient(745, 378, 8, 745, 378, 260);
    glowB.addColorStop(
      0,
      pal.accentB +
        Math.round(pulseB * 255)
          .toString(16)
          .padStart(2, '0'),
    );
    glowB.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.restore();

    // Act II: High-speed nocturnal neon streaks whipping past the express car!
    if (act === 2) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const offsetFast = (this.animTime * 720) % 260;
      const offsetSlow = (this.animTime * 360) % 340;
      ctx.lineWidth = 2;
      for (let y = 34; y < WORLD_H - 20; y += 44) {
        const isWarm = Math.floor(y / 44) % 2 === 0;
        ctx.strokeStyle = isWarm
          ? 'rgba(255, 159, 28, 0.14)'
          : 'rgba(0, 229, 255, 0.14)';
        const off = isWarm ? offsetFast : offsetSlow;
        const step = isWarm ? 260 : 340;
        for (let x = -off; x < WORLD_W + step; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + (isWarm ? 115 : 85), y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Raindrop ripples in wet puddles (Acts I & III)
    if (act !== 2) {
      ctx.save();
      for (const rp of this.ripples) {
        const fade = 1 - rp.r / rp.maxR;
        ctx.strokeStyle =
          act === 3
            ? `rgba(255, 209, 102, ${(rp.alpha * fade).toFixed(3)})`
            : `rgba(125, 249, 255, ${(rp.alpha * fade).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawDecals(ctx: CanvasRenderingContext2D): void {
    if (this.decals.length === 0) return;
    ctx.save();
    for (const d of this.decals) {
      if (d.kind === 'gouge' && d.x2 !== undefined && d.y2 !== undefined) {
        // Scorched steel blade line across the floor
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x2, d.y2);
        ctx.stroke();

        ctx.strokeStyle = d.color;
        ctx.globalAlpha = d.alpha;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x2, d.y2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (d.kind === 'ink') {
        // Stylized Hotline-Miami / Katana-ZERO neon-ink splatter cluster
        const rnd = makeRng(d.seed);
        ctx.fillStyle = d.color;
        ctx.globalAlpha = d.alpha;
        ctx.beginPath();
        ctx.ellipse(
          d.x,
          d.y,
          d.r * 0.9,
          d.r * 0.62,
          rnd() * Math.PI,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        for (let k = 0; k < 7; k++) {
          const ang = rnd() * Math.PI * 2;
          const dist = d.r * (0.45 + rnd() * 1.15);
          const br = 2.2 + rnd() * 5.2;
          ctx.beginPath();
          ctx.arc(
            d.x + Math.cos(ang) * dist,
            d.y + Math.sin(ang) * dist,
            br,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      } else if (
        d.kind === 'glass_dust' &&
        d.x2 !== undefined &&
        d.y2 !== undefined
      ) {
        const rnd = makeRng(d.seed);
        ctx.fillStyle = d.color;
        ctx.globalAlpha = d.alpha;
        for (let k = 0; k < 14; k++) {
          const frac = rnd();
          const gx = d.x + (d.x2 - d.x) * frac + (rnd() - 0.5) * 26;
          const gy = d.y + (d.y2 - d.y) * frac + (rnd() - 0.5) * 26;
          const sz = 1.6 + rnd() * 2.8;
          ctx.beginPath();
          ctx.moveTo(gx, gy - sz);
          ctx.lineTo(gx + sz * 0.8, gy + sz * 0.4);
          ctx.lineTo(gx - sz * 0.7, gy + sz * 0.6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }

  private drawWalls(
    ctx: CanvasRenderingContext2D,
    g: BulletSliceGame,
    pal: ActPalette,
  ): void {
    ctx.save();
    for (let idx = 0; idx < g.walls.length; idx++) {
      const w = g.walls[idx];
      const isOuterBorder =
        w.x <= 2 ||
        w.y <= 2 ||
        w.x + w.w >= WORLD_W - 2 ||
        w.y + w.h >= WORLD_H - 2;
      const depth = isOuterBorder ? 6 : Math.min(WALL_DEPTH, w.h * 0.38);

      // 1. Soft directional ambient-occlusion drop shadow on wet floor
      ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
      ctx.fillRect(w.x + 6, w.y + 8, w.w, w.h);

      // Subtle neon floor light bounce around interior pillars/walls
      if (!isOuterBorder) {
        ctx.save();
        ctx.shadowColor = pal.wallTrim;
        ctx.shadowBlur = 14;
        ctx.strokeStyle = pal.wallGlow;
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
        ctx.restore();
      }

      // 2. Front extruded 2.5D architectural facade (bottom face)
      ctx.fillStyle = pal.wallSide;
      ctx.fillRect(w.x, w.y + w.h - depth, w.w, depth);

      // Vertical architectural ribs on front extruded facade
      if (!isOuterBorder && w.w > 28) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.055)';
        for (let rx = w.x + 12; rx < w.x + w.w - 8; rx += 18) {
          ctx.fillRect(rx, w.y + w.h - depth + 2, 2, depth - 4);
        }
      }

      // 3. Elevated rooftop cap (shifted upward by 2.5D depth)
      const capH = Math.max(4, w.h - depth);
      const capGrad = ctx.createLinearGradient(w.x, w.y, w.x, w.y + capH);
      capGrad.addColorStop(0, pal.wallRoof);
      capGrad.addColorStop(1, pal.wallFace);
      ctx.fillStyle = capGrad;
      ctx.fillRect(w.x, w.y, w.w, capH);

      // Recessed roof deck interior panel for larger interior walls
      if (!isOuterBorder && w.w > 22 && capH > 18) {
        ctx.fillStyle = 'rgba(6, 8, 18, 0.45)';
        ctx.fillRect(w.x + 5, w.y + 5, w.w - 10, capH - 10);

        // Industrial HVAC / rooftop skylight accents on bigger blocks
        if (w.w >= 46 && capH >= 32) {
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = 1;
          ctx.strokeRect(w.x + 9, w.y + 9, w.w - 18, capH - 18);
          for (let ly = w.y + 13; ly < w.y + capH - 11; ly += 6) {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
            ctx.fillRect(w.x + 12, ly, w.w - 24, 2);
          }
        }
      }

      // 4. Crisp top neon rim + luminous front lip highlight
      ctx.strokeStyle = pal.wallTrim;
      ctx.lineWidth = isOuterBorder ? 1.5 : 1.75;
      ctx.strokeRect(w.x + 0.75, w.y + 0.75, w.w - 1.5, capH - 1.5);

      // Specular white-neon highlight along top-front bevel edge
      ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.fillRect(w.x + 2, w.y + capH - 1.5, w.w - 4, 1.5);

      // Corner accent nodes on interior pillars
      if (!isOuterBorder && idx % 2 === 0 && w.w >= 18) {
        ctx.fillStyle = pal.accentB;
        ctx.fillRect(w.x + 2, w.y + 2, 4, 4);
        ctx.fillRect(w.x + w.w - 6, w.y + 2, 4, 4);
      }
    }
    ctx.restore();
  }

  private drawGlass(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    shattered: boolean,
  ): void {
    ctx.save();
    if (shattered) {
      ctx.strokeStyle = 'rgba(155, 246, 255, 0.16)';
      ctx.setLineDash([4, 10]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Jagged frosted stubs anchored in steel brackets
      for (const [bx, by] of [
        [x1, y1],
        [x2, y2],
      ]) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(bx - 4, by - 4, 8, 8);
        ctx.fillStyle = '#a5f3fc';
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      }
      ctx.restore();
      return;
    }

    // Soft additive icy floor light bloom
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.28)';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();

    // Crystalline glass body
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Animated diagonal specular shimmer glint traveling along pane!
    const glintT = (this.animTime * 0.55) % 1;
    const gx = x1 + (x2 - x1) * glintT;
    const gy = y1 + (y2 - y1) * glintT;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 18]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, gy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Machined brushed-steel anchor clamps
    for (const [bx, by] of [
      [x1, y1],
      [x2, y2],
    ]) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#a5f3fc';
      ctx.lineWidth = 1.5;
      ctx.fillRect(bx - 5, by - 5, 10, 10);
      ctx.strokeRect(bx - 5, by - 5, 10, 10);
    }
    ctx.restore();
  }

  private drawLaser(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    isOn: boolean,
    warning: boolean,
  ): void {
    ctx.save();
    if (isOn) {
      const pulse = 0.86 + Math.sin(this.animTime * 48) * 0.14;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = `rgba(255, 26, 85, ${(0.34 * pulse).toFixed(3)})`;
      ctx.lineWidth = 24;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#ff2a54';
      ctx.lineWidth = 6.5 * pulse;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#fff1f2';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    } else if (warning) {
      const blink = 0.55 + Math.sin(this.animTime * 36) * 0.35;
      ctx.strokeStyle = `rgba(255, 90, 125, ${blink.toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(255, 70, 120, 0.16)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 12]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Industrial dual laser emitter pylons with glowing lenses
    for (const [ex, ey] of [
      [x1, y1],
      [x2, y2],
    ]) {
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = isOn ? '#ff2a54' : warning ? '#ff9f1c' : '#475569';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isOn ? '#fff1f2' : warning ? '#ff9f1c' : '#334155';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawDashPreview(
    ctx: CanvasRenderingContext2D,
    g: BulletSliceGame,
  ): void {
    const prev = computeDashPreview(g, g.player.aimX, g.player.aimY);
    const isDora = g.player.hero === 'dora';
    const primary = prev.hitsActiveLaser
      ? '#ff2a54'
      : isDora
        ? '#ff4d94'
        : '#00f0ff';

    ctx.save();
    // Additive tapered dash corridor glow
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createLinearGradient(prev.x0, prev.y0, prev.x1, prev.y1);
    grad.addColorStop(
      0,
      prev.hitsActiveLaser
        ? 'rgba(255, 42, 84, 0.08)'
        : isDora
          ? 'rgba(255, 46, 136, 0.08)'
          : 'rgba(0, 240, 255, 0.08)',
    );
    grad.addColorStop(
      1,
      prev.hitsActiveLaser
        ? 'rgba(255, 42, 84, 0.36)'
        : isDora
          ? 'rgba(255, 77, 148, 0.34)'
          : 'rgba(0, 240, 255, 0.34)',
    );
    ctx.strokeStyle = grad;
    ctx.lineWidth = HERO_STATS[g.player.hero].slashWidth * 0.78;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x0, prev.y0);
    ctx.lineTo(prev.x1, prev.y1);
    ctx.stroke();
    ctx.restore();

    // Razor animated dashed centerline
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([12, 7]);
    ctx.lineDashOffset = -this.animTime * 90;
    ctx.beginPath();
    ctx.moveTo(prev.x0, prev.y0);
    ctx.lineTo(prev.x1, prev.y1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Rotating endpoint tactical lock reticle
    const spin = this.animTime * 4.2;
    ctx.save();
    ctx.translate(prev.x1, prev.y1);
    ctx.rotate(spin);
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2;
    for (let q = 0; q < 4; q++) {
      const a0 = q * (Math.PI / 2) + 0.25;
      const a1 = a0 + 0.95;
      ctx.beginPath();
      ctx.arc(0, 0, 15, a0, a1);
      ctx.stroke();
    }
    ctx.restore();

    // Enzo twin-blade shockwave preview ring
    if (!isDora && !prev.hitsActiveLaser) {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(
        prev.x1,
        prev.y1,
        HERO_STATS.enzo.shockwaveRadius,
        0,
        Math.PI * 2,
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Highlight targeted enemies with animated samurai slice brackets!
    for (const eid of prev.enemyIds) {
      const e = g.enemies.find((en) => en.id === eid);
      if (!e || !e.alive) continue;
      const r = e.radius + 10 + Math.sin(this.animTime * 18) * 2;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.strokeStyle = '#ff2e88';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();

      // Diagonal crimson kill-mark slash
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-18, -14);
      ctx.lineTo(18, 14);
      ctx.stroke();
      ctx.restore();
    }

    // Highlight deflectable bullets with golden parry diamonds!
    for (const bid of prev.deflectBulletIds) {
      const b = g.bullets.find((bul) => bul.id === bid);
      if (!b) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(this.animTime * 6);
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.restore();
    }

    if (prev.hitsActiveLaser) {
      const mx = (prev.x0 + prev.x1) * 0.5;
      const my = (prev.y0 + prev.y1) * 0.5;
      ctx.fillStyle = 'rgba(10, 4, 14, 0.85)';
      ctx.fillRect(mx - 62, my - 26, 124, 18);
      ctx.fillStyle = '#ff2a54';
      ctx.font = '800 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✕ LASER ACTIVE', mx, my - 13);
    }

    ctx.restore();
  }

  private drawHeroBody(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    facing: number,
    hero: HeroId,
    scarf: Array<{ x: number; y: number }> | null,
    isAiming: boolean,
    isGhost: boolean,
    speed: number,
  ): void {
    const isDora = hero === 'dora';
    const accent = isDora ? '#ff2e88' : '#00f0ff';
    const accentSoft = isDora ? '#ff85b3' : '#7df9ff';
    const furMain = isDora ? '#fbf6ef' : '#9aa6b8';
    const furShade = isDora ? '#d6c6b8' : '#64748b';
    const cloakOuter = isDora ? '#221330' : '#0f2138';
    const cloakInner = isDora ? '#3a1d4d' : '#183657';

    ctx.save();

    // 1. Grounded ambient shadow + wet-floor neon glow reflection
    if (!isGhost) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
      ctx.beginPath();
      ctx.ellipse(x + 2, y + 6, 15, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const aura = ctx.createRadialGradient(x, y, 4, x, y, isAiming ? 34 : 25);
      aura.addColorStop(
        0,
        isDora ? 'rgba(255, 46, 136, 0.32)' : 'rgba(0, 240, 255, 0.3)',
      );
      aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y, isAiming ? 34 : 25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Flowing Multi-Layer Anime-Noir Silk Scarf
    if (scarf && scarf.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Soft glow under scarf
      ctx.strokeStyle = isDora
        ? 'rgba(255, 46, 136, 0.32)'
        : 'rgba(0, 240, 255, 0.32)';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(scarf[0].x, scarf[0].y);
      for (let i = 1; i < scarf.length; i++) {
        ctx.lineTo(scarf[i].x, scarf[i].y);
      }
      ctx.stroke();

      // Main tapered silk ribbon
      for (let i = 0; i < scarf.length - 1; i++) {
        ctx.strokeStyle = i % 2 === 0 ? accent : accentSoft;
        ctx.lineWidth = Math.max(2, 7.6 - i * 0.92);
        ctx.beginPath();
        ctx.moveTo(scarf[i].x, scarf[i].y);
        ctx.lineTo(scarf[i + 1].x, scarf[i + 1].y);
        ctx.stroke();
      }

      // Thin silk specular ridge
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(scarf[0].x, scarf[0].y);
      for (let i = 1; i < Math.min(4, scarf.length); i++) {
        ctx.lineTo(scarf[i].x, scarf[i].y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // Subtle breathing / sprint stride oscillation
    const stride =
      speed > 18
        ? Math.sin(this.animTime * 22) * 1.4
        : Math.sin(this.animTime * 4.5) * 0.4;

    ctx.translate(x, y);
    ctx.rotate(facing);

    // 3. Curved Gleaming Katana / Twin-Blades (with iaijutsu draw glint when aiming!)
    if (isDora) {
      ctx.save();
      const bladeAngle = isAiming ? -0.22 : 0.08;
      ctx.rotate(bladeAngle);

      // Blade plasma outer aura
      ctx.strokeStyle = 'rgba(255, 46, 136, 0.45)';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(2, 11);
      ctx.quadraticCurveTo(18, 10, 34, 4);
      ctx.stroke();

      // Damascus curved steel blade
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(2, 11);
      ctx.quadraticCurveTo(18, 10, 35, 3.5);
      ctx.stroke();

      // Rose-plasma razor edge
      ctx.strokeStyle = '#ff4d94';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(6, 12.2);
      ctx.quadraticCurveTo(20, 11, 35, 4);
      ctx.stroke();

      // Golden tsuba handguard & wrapped hilt
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(0, 7.5, 3, 7);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-7, 9.5, 7, 3);

      // Sparkling iaijutsu blade glint while holding slow-mo!
      if (isAiming && !isGhost) {
        const gStar = 6 + Math.sin(this.animTime * 28) * 3;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(2 - gStar, 11);
        ctx.lineTo(2 + gStar, 11);
        ctx.moveTo(2, 11 - gStar);
        ctx.lineTo(2, 11 + gStar);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // Enzo: Dual Reverse-Grip Azure Wakizashi Blades!
      const flare = isAiming ? 0.25 : 0;
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * flare);
        ctx.strokeStyle = 'rgba(0, 240, 255, 0.42)';
        ctx.lineWidth = 6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(2, side * 12);
        ctx.quadraticCurveTo(14, side * 16, 28, side * 14);
        ctx.stroke();

        ctx.strokeStyle = '#e0faff';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(2, side * 12);
        ctx.quadraticCurveTo(14, side * 16, 29, side * 13.5);
        ctx.stroke();

        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(6, side * 13);
        ctx.quadraticCurveTo(15, side * 17, 29, side * 14);
        ctx.stroke();

        // Cyber-hilt grip
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(0, side * 10 - 1.5, 3.5, 4);
        ctx.restore();
      }
    }

    // 4. Layered Shinobi Haori Cloak & Shoulders
    ctx.fillStyle = cloakOuter;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-13, -10 + stride * 0.4);
    ctx.quadraticCurveTo(-2, -16, 8, -11);
    ctx.lineTo(10, 0);
    ctx.lineTo(8, 11);
    ctx.quadraticCurveTo(-2, 16, -13, 10 - stride * 0.4);
    ctx.quadraticCurveTo(-16, 0, -13, -10 + stride * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner armored haori lapel & obi sash
    ctx.fillStyle = cloakInner;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 8.5, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Neon collar & shoulder piping
    ctx.strokeStyle = accentSoft;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(-2, 0, 10.5, -1.15, 1.15);
    ctx.stroke();

    // 5. Sculpted Plush Chinchilla Ears (signature Dora & Enzo silhouette!)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(-3.5, side * 10.5);
      ctx.rotate(side * 0.35);
      ctx.fillStyle = furShade;
      ctx.strokeStyle = '#070812';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = furMain;
      ctx.beginPath();
      ctx.ellipse(0.6, -side * 0.4, 4.8, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isDora ? '#f9a8d4' : '#c084fc';
      ctx.beginPath();
      ctx.ellipse(0.8, 0, 2.8, 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Shaded Chinchilla Head with Soft Top-Down Lighting
    const headGrad = ctx.createRadialGradient(4, -2, 1.5, 1.5, 0, 10.5);
    headGrad.addColorStop(0, '#ffffff');
    headGrad.addColorStop(0.5, furMain);
    headGrad.addColorStop(1, furShade);
    ctx.fillStyle = headGrad;
    ctx.strokeStyle = '#070812';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(2, 0, 9.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Shinobi Headband (hachimaki) with luminous metallic front plate
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(1.5, 0, 9.2, -1.25, 1.25);
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(6.8, -3.5, 2.8, 7);

    // Expressive glowing eyes + anime catchlights
    ctx.fillStyle = isDora ? '#e11d48' : '#0284c7';
    ctx.beginPath();
    ctx.arc(7.4, -3.8, 2.2, 0, Math.PI * 2);
    ctx.arc(7.4, 3.8, 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = isDora ? '#ffe4e6' : '#e0faff';
    ctx.beginPath();
    ctx.arc(8.1, -4.1, 0.95, 0, Math.PI * 2);
    ctx.arc(8.1, 3.5, 0.95, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    kind: EnemyKind,
    x: number,
    y: number,
    facing: number,
    aimCharge: number,
    shieldBroken: boolean,
    hp: number,
    maxHp: number,
    bossPhase: number,
    bossAttackState: BossAttackState,
    hitFlash: number,
    g: BulletSliceGame,
  ): void {
    ctx.save();

    // 1. Volumetric Telegraph Laser Sight (tightens & brightens right before firing!)
    if (aimCharge > 0.04) {
      const sightLen = kind === 'sniper' ? 920 : kind === 'boss' ? 450 : 350;
      const fx = Math.cos(facing);
      const fy = Math.sin(facing);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (kind === 'shotgun') {
        // Warm amber shotgun laser cone + 5 pellet rays
        const coneGrad = ctx.createRadialGradient(x, y, 12, x, y, 220);
        coneGrad.addColorStop(
          0,
          `rgba(255, 159, 28, ${(0.08 + aimCharge * 0.16).toFixed(2)})`,
        );
        coneGrad.addColorStop(1, 'rgba(255, 159, 28, 0)');
        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.arc(x, y, 220, facing - 0.3, facing + 0.3);
        ctx.closePath();
        ctx.fill();

        for (let i = -2; i <= 2; i++) {
          const ang = facing + i * 0.14;
          ctx.strokeStyle = `rgba(255, 179, 64, ${(0.18 + aimCharge * 0.55).toFixed(2)})`;
          ctx.lineWidth = 1.2 + aimCharge;
          ctx.beginPath();
          ctx.moveTo(x + fx * 12, y + fy * 12);
          ctx.lineTo(x + Math.cos(ang) * 215, y + Math.sin(ang) * 215);
          ctx.stroke();
        }
      } else {
        const hot = aimCharge > 0.76;
        // Wide outer halo beam
        ctx.strokeStyle =
          kind === 'sniper'
            ? `rgba(199, 125, 255, ${(0.16 + aimCharge * 0.32).toFixed(2)})`
            : kind === 'boss'
              ? `rgba(255, 209, 102, ${(0.22 + aimCharge * 0.36).toFixed(2)})`
              : `rgba(255, 42, 84, ${(0.16 + aimCharge * 0.32).toFixed(2)})`;
        ctx.lineWidth = (kind === 'sniper' ? 9 : 6) * (1.2 - aimCharge * 0.45);
        ctx.beginPath();
        ctx.moveTo(x + fx * 15, y + fy * 15);
        ctx.lineTo(x + fx * sightLen, y + fy * sightLen);
        ctx.stroke();

        // Razor core sight line
        ctx.strokeStyle = hot
          ? '#ffffff'
          : kind === 'boss'
            ? '#ffd166'
            : kind === 'sniper'
              ? '#e879f9'
              : '#ff2a54';
        ctx.lineWidth = hot ? 2.4 : 1.3 + aimCharge;
        ctx.beginPath();
        ctx.moveTo(x + fx * 15, y + fy * 15);
        ctx.lineTo(x + fx * sightLen, y + fy * sightLen);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Grounded ambient shadow beneath every enemy
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(
      x + 3,
      y + 6,
      kind === 'boss' ? 26 : 15,
      kind === 'boss' ? 20 : 12,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.translate(x, y);
    ctx.rotate(facing);

    // 2. Boss Samurai Iron-Beak (Grand Condor Shogun!)
    if (kind === 'boss') {
      const auraCol =
        bossPhase === 3
          ? 'rgba(255, 42, 84, 0.42)'
          : bossPhase === 2
            ? 'rgba(255, 159, 28, 0.36)'
            : 'rgba(255, 209, 102, 0.28)';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const auraR = 38 + Math.sin(this.animTime * 11) * 4;
      const auraGrad = ctx.createRadialGradient(0, 0, 8, 0, 0, auraR);
      auraGrad.addColorStop(0, auraCol);
      auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(0, 0, auraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      const wingFlare =
        bossAttackState === 'lunge' ? 0.25 : Math.sin(this.animTime * 6) * 0.08;

      // Layered Articulated Steel-Feather Wings
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.rotate(side * wingFlare);
        ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#1b1024';
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-2, side * 12);
        ctx.lineTo(-26, side * 36);
        ctx.lineTo(-10, side * 28);
        ctx.lineTo(-24, side * 22);
        ctx.lineTo(-9, side * 17);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crimson inner steel feather blades
        ctx.strokeStyle = '#ff2a54';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-6, side * 15);
        ctx.lineTo(-21, side * 31);
        ctx.stroke();
        ctx.restore();
      }

      // Layered O-Yoroi Samurai Pauldrons
      for (const side of [-1, 1]) {
        ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#3a1428';
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.roundRect(-10, side * 11 - 5, 16, 10, 3);
        ctx.fill();
        ctx.stroke();
      }

      // Samurai Armored Torso & Kabuto Dome
      const bodyGrad = ctx.createRadialGradient(4, -3, 3, 0, 0, 21);
      bodyGrad.addColorStop(0, hitFlash > 0 ? '#ffffff' : '#4a1b33');
      bodyGrad.addColorStop(1, hitFlash > 0 ? '#ffffff' : '#1a0a18');
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = '#ff2a54';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 19.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Razor Golden Iron-Beak
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(14, -6);
      ctx.lineTo(31, 0);
      ctx.lineTo(14, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sweeping Golden Kabuto Maedate Crescent Horns
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-2, 0, 16, -1.25, 1.25);
      ctx.stroke();

      // Blazing Crimson Shogun Eyes
      ctx.fillStyle = bossAttackState === 'lunge' ? '#ffffff' : '#ff2a54';
      ctx.beginPath();
      ctx.arc(9, -6, 3.2, 0, Math.PI * 2);
      ctx.arc(9, 6, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Massive Glowing Odachi Blade during Telegraph / Lunge
      if (bossAttackState === 'lunge' || bossAttackState === 'telegraph') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.55)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(4, 17);
        ctx.quadraticCurveTo(26, 15, 48, 8);
        ctx.stroke();
        ctx.strokeStyle = '#fffbeb';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(4, 17);
        ctx.quadraticCurveTo(26, 15, 48, 8);
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      if (maxHp > 1 && hp > 0 && g.phase === 'TITLE') {
        // retain signature
      }
      return;
    }

    // 3. Industrial Auto-Turret
    if (kind === 'turret') {
      // Heavy octagonal bolted floor plate
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const px = Math.cos(a) * 18;
        const py = Math.sin(a) * 18;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Armored rotating turret chassis
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = aimCharge > 0.35 ? '#ff2a54' : '#00f0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * 13.5;
        const py = Math.sin(a) * 13.5;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Twin heat-vented gun barrels
      ctx.fillStyle = '#64748b';
      ctx.fillRect(6, -7, 17, 4.5);
      ctx.fillRect(6, 2.5, 17, 4.5);
      ctx.fillStyle = aimCharge > 0.5 ? '#ff9f1c' : '#38bdf8';
      ctx.fillRect(18, -6, 4, 2.5);
      ctx.fillRect(18, 3.5, 4, 2.5);

      // Glowing targeting sensor eye
      ctx.fillStyle = aimCharge > 0.3 ? '#ff2a54' : '#00f0ff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(1.2, -1, 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // 4. Distinct Syndicate Specialists (Crimson Fox, Heavy Owl, Crane Sniper, Shield Armadillo)
    const specStyles: Record<
      Exclude<EnemyKind, 'boss' | 'turret'>,
      { coat: string; trim: string; head: string; visor: string }
    > = {
      pistol: {
        coat: '#2a1222',
        trim: '#ff4d6d',
        head: '#3b1c2e',
        visor: '#ff2e88',
      },
      shotgun: {
        coat: '#2c1c12',
        trim: '#ff9f1c',
        head: '#3f2818',
        visor: '#fbbf24',
      },
      sniper: {
        coat: '#1a1333',
        trim: '#c77dff',
        head: '#281d4a',
        visor: '#e879f9',
      },
      shield: {
        coat: '#122236',
        trim: '#38bdf8',
        head: '#1e3550',
        visor: '#7dd3fc',
      },
    };
    const st = specStyles[kind];
    const breathe = Math.sin(this.animTime * 5 + x * 0.05) * 0.6;

    // Species silhouette back-accents (fox tail / crane stealth cloak)
    if (kind === 'pistol') {
      const wag = Math.sin(this.animTime * 7 + y * 0.05) * 3;
      ctx.fillStyle = '#be123c';
      ctx.strokeStyle = '#ff85b3';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.quadraticCurveTo(-18, wag - 4, -22, wag);
      ctx.quadraticCurveTo(-17, wag + 5, -10, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (kind === 'sniper') {
      ctx.fillStyle = 'rgba(88, 28, 135, 0.72)';
      ctx.strokeStyle = '#c77dff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6, -11);
      ctx.lineTo(-19, -7);
      ctx.lineTo(-17, 7);
      ctx.lineTo(-6, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Armored Tactical Shoulders
    ctx.fillStyle = st.coat;
    ctx.strokeStyle = st.trim;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 11.5 + breathe * 0.4, 14.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Class armor accents
    if (kind === 'shotgun') {
      // Heavy Owl armored pauldrons with amber stripes
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(-8, -15, 8, 5);
      ctx.fillRect(-8, 10, 8, 5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5, -15, 2, 5);
      ctx.fillRect(-5, 10, 2, 5);
    } else if (kind === 'pistol') {
      // Angular pointed neon fox ears
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(-1, -10);
      ctx.lineTo(-10, -16);
      ctx.lineTo(4, -6);
      ctx.moveTo(-1, 10);
      ctx.lineTo(-10, 16);
      ctx.lineTo(4, 6);
      ctx.fill();
    } else if (kind === 'shield') {
      // Segmented metallic armadillo shell bands
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(-5, 0, 10, Math.PI * 0.65, Math.PI * 1.35);
      ctx.stroke();
    }

    // Weapon hardware + glowing muzzle diode
    ctx.fillStyle = '#94a3b8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    if (kind === 'sniper') {
      ctx.fillRect(6, 2.5, 28, 3.6);
      ctx.fillStyle = '#c77dff';
      ctx.fillRect(14, 3.2, 12, 2);
    } else if (kind === 'shotgun') {
      ctx.fillRect(6, 2, 19, 5.5);
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(12, 3.2, 7, 3);
    } else {
      ctx.fillRect(7, 3, 15, 3.4);
      ctx.fillStyle = st.trim;
      ctx.fillRect(19, 3.7, 3, 2);
    }

    // Shaded Head & Glowing Cyber-Visor
    const hGrad = ctx.createRadialGradient(3, -2, 1, 1, 0, 9.5);
    hGrad.addColorStop(0, '#475569');
    hGrad.addColorStop(0.55, st.head);
    hGrad.addColorStop(1, '#090a14');
    ctx.fillStyle = hGrad;
    ctx.strokeStyle = st.trim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(1.5, 0, 8.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing wrap-around cyber visor
    ctx.fillStyle = st.visor;
    ctx.beginPath();
    ctx.roundRect(5.5, -5.2, 4.4, 10.4, 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(7.4, -3.4, 1.4, 6.8);

    // Holographic Hex-Energy Riot Shield for Armadillo!
    if (kind === 'shield' && !shieldBroken) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.36)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 21.5, -1.2, 1.2);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, 21.5, -1.2, 1.2);
      ctx.stroke();

      // Animated energy segment ticks along the shield arc
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -this.animTime * 24;
      ctx.beginPath();
      ctx.arc(0, 0, 21.5, -1.1, 1.1);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSlashArc(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    hero: HeroId,
    shockwave: boolean,
    alpha: number,
  ): void {
    const t = Math.max(0, Math.min(1, alpha));
    const isDora = hero === 'dora';
    const outerColor = isDora ? '#ff2e88' : '#00f0ff';
    const midColor = isDora ? '#ff85b3' : '#7df9ff';

    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const ang = Math.atan2(dy, dx);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = t;

    if (dist > 4) {
      // Calligraphic Tapered Crescent Katana Sweep!
      ctx.save();
      ctx.translate(x0, y0);
      ctx.rotate(ang);

      const width = (isDora ? 16 : 20) * (0.45 + t * 0.65);
      const bow = (isDora ? 10 : -11) * (1 - t * 0.35);

      // Outer neon plasma envelope
      ctx.fillStyle = outerColor;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(dist * 0.52, bow - width, dist, 0);
      ctx.quadraticCurveTo(dist * 0.52, bow + width * 0.45, 0, 0);
      ctx.closePath();
      ctx.fill();

      // Luminous inner crescent
      ctx.fillStyle = midColor;
      ctx.beginPath();
      ctx.moveTo(dist * 0.08, 0);
      ctx.quadraticCurveTo(dist * 0.54, bow - width * 0.55, dist, 0);
      ctx.quadraticCurveTo(dist * 0.54, bow + width * 0.2, dist * 0.08, 0);
      ctx.closePath();
      ctx.fill();

      // White-hot razor spine
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.5, 5.2 * t);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(dist * 0.06, 0);
      ctx.quadraticCurveTo(dist * 0.55, bow * 0.45, dist, 0);
      ctx.stroke();

      ctx.restore();
    }

    // Enzo twin-blade X-cross plasma shockwave burst at endpoint!
    if (shockwave) {
      const r = 36 + (1 - t) * 40;
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 4.5 * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1 - r * 0.72, y1 - r * 0.72);
      ctx.lineTo(x1 + r * 0.72, y1 + r * 0.72);
      ctx.moveTo(x1 + r * 0.72, y1 - r * 0.72);
      ctx.lineTo(x1 - r * 0.72, y1 + r * 0.72);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * t;
      ctx.beginPath();
      ctx.arc(x1, y1, r * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawBullet(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    vx: number,
    vy: number,
    team: 'enemy' | 'player',
    kind: string,
    deflected: boolean,
  ): void {
    const ang = Math.atan2(vy, vx);
    const isPlayer = team === 'player' || deflected;
    const len = kind === 'sniper' ? 32 : kind === 'feather' ? 19 : 17;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.globalCompositeOperation = 'lighter';

    // Tapered glowing plasma tail
    const tailGrad = ctx.createLinearGradient(-len, 0, 5, 0);
    if (isPlayer) {
      tailGrad.addColorStop(0, 'rgba(255, 209, 102, 0)');
      tailGrad.addColorStop(0.65, 'rgba(255, 209, 102, 0.75)');
      tailGrad.addColorStop(1, '#fffbeb');
    } else if (kind === 'sniper') {
      tailGrad.addColorStop(0, 'rgba(199, 125, 255, 0)');
      tailGrad.addColorStop(0.6, 'rgba(232, 121, 249, 0.85)');
      tailGrad.addColorStop(1, '#ffffff');
    } else {
      tailGrad.addColorStop(0, 'rgba(255, 42, 84, 0)');
      tailGrad.addColorStop(0.6, 'rgba(255, 42, 84, 0.8)');
      tailGrad.addColorStop(1, '#ffe4e6');
    }

    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = isPlayer ? 9 : kind === 'sniper' ? 8 : 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(4, 0);
    ctx.stroke();

    if (kind === 'feather') {
      // Sharp glowing steel feather dagger
      ctx.fillStyle = isPlayer ? '#ffd166' : '#ff4d6d';
      ctx.beginPath();
      ctx.moveTo(11, 0);
      ctx.lineTo(-5, -5);
      ctx.lineTo(-11, 0);
      ctx.lineTo(-5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-3, -1, 10, 2);
    } else {
      // Hot white bolt core + sonic ring on parried golden rounds
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(
        2,
        0,
        isPlayer ? 6 : 4.5,
        isPlayer ? 2.4 : 1.8,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      if (isPlayer) {
        ctx.strokeStyle = 'rgba(255, 209, 102, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-3, -6);
        ctx.lineTo(5, 0);
        ctx.lineTo(-3, 6);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    particles: Array<{
      x: number;
      y: number;
      size: number;
      color: string;
      kind: string;
      text?: string;
      life: number;
      maxLife: number;
    }>,
  ): void {
    ctx.save();
    for (const pt of particles) {
      const t = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      if (pt.kind === 'ring') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = t;
        const radius = pt.size * (1.25 - t * 0.78);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4.2 * t;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(2, radius), 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4 * t;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(2, radius * 0.92), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (pt.kind === 'callout' && pt.text) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, t * 1.4);
        ctx.font = '900 14px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = 'rgba(7, 8, 18, 0.92)';
        ctx.strokeText(pt.text, pt.x, pt.y);
        ctx.fillStyle = pt.color;
        ctx.fillText(pt.text, pt.x, pt.y);
        ctx.restore();
      } else if (pt.kind === 'shard') {
        ctx.save();
        ctx.globalAlpha = t;
        ctx.translate(pt.x, pt.y);
        ctx.rotate((1 - t) * 5.2 + pt.size);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(0, -pt.size);
        ctx.lineTo(pt.size * 0.72, 0);
        ctx.lineTo(0, pt.size);
        ctx.lineTo(-pt.size * 0.5, 0);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -pt.size * 0.4, 2, pt.size * 0.5);
        ctx.restore();
      } else {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = t;
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.8, pt.size * t), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  private drawAtmosphere(
    ctx: CanvasRenderingContext2D,
    act: ActNumber,
    slowMo: boolean,
  ): void {
    ctx.save();
    // 1. Slanted neon rain streaks
    ctx.lineWidth = slowMo ? 1.5 : 1.1;
    for (const d of this.rain) {
      const len = slowMo ? d.len * 0.48 : d.len;
      const color =
        d.hue === 'cyan'
          ? `rgba(0, 240, 255, ${d.alpha.toFixed(2)})`
          : d.hue === 'gold' && act === 3
            ? `rgba(255, 209, 102, ${(d.alpha * 1.1).toFixed(2)})`
            : `rgba(255, 46, 136, ${(d.alpha * 0.85).toFixed(2)})`;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - len * 0.26, d.y + len);
      ctx.stroke();
    }

    // 2. Act-themed floating sakura petals (Acts I/III) or glowing sparks (Act II)
    ctx.globalCompositeOperation = 'lighter';
    for (const m of this.motes) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.rot);
      if (act === 3) {
        // Drifting neon sakura petals & crimson penthouse embers
        ctx.fillStyle =
          m.phase > 3.1
            ? 'rgba(255, 209, 102, 0.55)'
            : 'rgba(255, 110, 165, 0.52)';
        ctx.beginPath();
        ctx.ellipse(0, 0, m.size, m.size * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (act === 2) {
        // Express rail wind sparks
        ctx.fillStyle = 'rgba(0, 229, 255, 0.42)';
        ctx.fillRect(-m.size * 1.4, -0.8, m.size * 2.8, 1.6);
      } else {
        // Rooftop neon mist fireflies
        ctx.fillStyle =
          m.phase > 3.1
            ? 'rgba(255, 46, 136, 0.35)'
            : 'rgba(0, 240, 255, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, m.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  private drawSlowMoOverlay(
    ctx: CanvasRenderingContext2D,
    hero: HeroId,
    focus: number,
  ): void {
    ctx.save();
    const tint =
      hero === 'dora' ? 'rgba(255, 46, 136, 0.26)' : 'rgba(0, 240, 255, 0.26)';
    const vig = ctx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_H * 0.32,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_W * 0.62,
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.72, 'rgba(6, 10, 26, 0.28)');
    vig.addColorStop(1, tint);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle anime radial focus speedlines around outer frame
    ctx.save();
    ctx.translate(WORLD_W * 0.5, WORLD_H * 0.5);
    ctx.strokeStyle =
      hero === 'dora'
        ? 'rgba(255, 133, 179, 0.14)'
        : 'rgba(125, 249, 255, 0.14)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + this.animTime * 0.25;
      const r0 = 330 + (i % 3) * 28;
      const r1 = 560;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();

    // Chromatic split-edge neon rails
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.42)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, WORLD_W - 8, WORLD_H - 8);
    ctx.strokeStyle = 'rgba(255, 46, 136, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, WORLD_W - 16, WORLD_H - 16);

    ctx.fillStyle = focus < 22 ? '#ff2a54' : '#7df9ff';
    ctx.font = '800 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('CHRONO-SLICE · 12% TIME', WORLD_W * 0.5, WORLD_H - 34);
    ctx.restore();
  }

  private drawBossBar(
    ctx: CanvasRenderingContext2D,
    hp: number,
    maxHp: number,
    phase: number,
  ): void {
    ctx.save();
    const barW = 340;
    const barH = 12;
    const x = (WORLD_W - barW) * 0.5;
    const y = 34;

    ctx.fillStyle = 'rgba(7, 8, 18, 0.88)';
    ctx.fillRect(x - 10, y - 20, barW + 20, 44);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 10, y - 20, barW + 20, 44);

    ctx.fillStyle = '#ffd166';
    ctx.font = '800 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `⚔ SAMURAI IRON-BEAK · PHASE ${phase}/3 ⚔`,
      WORLD_W * 0.5,
      y - 6,
    );

    const segGap = 6;
    const segW = (barW - segGap * (maxHp - 1)) / maxHp;
    for (let i = 0; i < maxHp; i++) {
      const sx = x + i * (segW + segGap);
      ctx.fillStyle = i < hp ? '#ff2a54' : 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(sx, y + 2, segW, barH);
      if (i < hp) {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.6)';
        ctx.fillRect(sx, y + 2, segW, 3);
      }
    }
    ctx.restore();
  }

  private drawReplayCinemaOverlay(
    ctx: CanvasRenderingContext2D,
    g: BulletSliceGame,
    frame: ReplayFrame,
  ): void {
    ctx.save();

    // Subtle animated VHS scanlines + tracking sheen
    ctx.fillStyle = 'rgba(0, 0, 0, 0.085)';
    for (let y = 0; y < WORLD_H; y += 4) {
      ctx.fillRect(0, y, WORLD_W, 1.5);
    }
    const scanY = (g.realTime * 110) % WORLD_H;
    ctx.fillStyle = 'rgba(0, 240, 255, 0.045)';
    ctx.fillRect(0, scanY, WORLD_W, 18);

    // Cinema top & bottom letterbox bars
    const barH = 44;
    ctx.fillStyle = '#05050a';
    ctx.fillRect(0, 0, WORLD_W, barH);
    ctx.fillRect(0, WORLD_H - barH, WORLD_W, barH);

    // Glowing hairline borders
    ctx.fillStyle = '#ff2e88';
    ctx.fillRect(0, barH, WORLD_W, 1.5);
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(0, WORLD_H - barH - 1.5, WORLD_W, 1.5);

    // Top-left VHS REAL-TIME REPLAY stamp
    const blink = Math.floor(g.realTime * 2.5) % 2 === 0;
    if (blink) {
      ctx.fillStyle = '#ff2a54';
      ctx.beginPath();
      ctx.arc(26, 22, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 13px monospace';
    ctx.textAlign = 'left';
    const rank = g.lastRank ?? 'A';
    ctx.fillText(`▶ REAL-TIME REPLAY · ${rank}-RANK · 1.0× SPEED`, 40, 27);

    // Top-right timestamp
    const lastFrame = g.replayFrames[g.replayFrames.length - 1];
    const total = Math.max(0.01, lastFrame.simTime);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#00f0ff';
    ctx.fillText(
      `ROOM ${String(g.stage.number).padStart(2, '0')} · ${frame.simTime.toFixed(2)}s / ${total.toFixed(2)}s`,
      WORLD_W - 22,
      27,
    );

    // Bottom progress scrubber bar
    const prog = Math.max(0, Math.min(1, g.replayTime / total));
    const padX = 24;
    const trackW = WORLD_W - padX * 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(padX, WORLD_H - 34, trackW, 4);
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(padX, WORLD_H - 34, trackW * prog, 4);

    // Bottom cinema cue text
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '700 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      g.stage.number < 15
        ? 'PRESS [SPACE] OR CLICK NEXT FOR NEXT ROOM · [R] RETRY'
        : 'FINAL DUEL CLEARED · PRESS [SPACE] FOR VICTORY SUMMARY',
      WORLD_W * 0.5,
      WORLD_H - 13,
    );

    ctx.restore();
  }
}
