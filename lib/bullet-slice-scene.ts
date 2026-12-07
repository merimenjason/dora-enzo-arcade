/**
 * Game 126 · Bullet Slice — Synth-Noir 60 FPS Canvas Renderer
 * Animated neon rain, act-themed rooftop palettes, chromatic slow-mo vignette,
 * laser sights, shatterable glass panes, diagonal katana slash arcs,
 * expressive anime-noir Dora & Enzo sprites with flowing scarves,
 * Samurai Iron-Beak Boss aura, hit-stop freeze flashes, and VHS cinema replay overlay.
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

interface ActPalette {
  bgTop: string;
  bgBot: string;
  grid: string;
  wallFill: string;
  wallTop: string;
  wallTrim: string;
  accentA: string;
  accentB: string;
}

const ACT_PALETTES: Record<ActNumber, ActPalette> = {
  1: {
    bgTop: '#070812',
    bgBot: '#100c1e',
    grid: 'rgba(0, 240, 255, 0.06)',
    wallFill: '#121426',
    wallTop: '#1b1f38',
    wallTrim: '#ff2e88',
    accentA: '#ff2e88',
    accentB: '#00f0ff',
  },
  2: {
    bgTop: '#070d17',
    bgBot: '#131626',
    grid: 'rgba(255, 179, 64, 0.065)',
    wallFill: '#131c2b',
    wallTop: '#1e2c42',
    wallTrim: '#00e5ff',
    accentA: '#ff9f1c',
    accentB: '#00e5ff',
  },
  3: {
    bgTop: '#110612',
    bgBot: '#1b0917',
    grid: 'rgba(255, 42, 84, 0.07)',
    wallFill: '#1c1020',
    wallTop: '#2b162f',
    wallTrim: '#ffd166',
    accentA: '#ff2a54',
    accentB: '#ffd166',
  },
};

export class BulletSliceScene {
  private rain: RainDrop[] = [];
  private ripples: PuddleRipple[] = [];
  private animTime = 0;

  constructor() {
    let s = 92817;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 0xffffffff;
    };
    for (let i = 0; i < 85; i++) {
      const pick = rnd();
      this.rain.push({
        x: rnd() * WORLD_W,
        y: rnd() * WORLD_H,
        len: 16 + rnd() * 24,
        speed: 440 + rnd() * 340,
        alpha: 0.12 + rnd() * 0.25,
        hue: pick < 0.45 ? 'cyan' : pick < 0.85 ? 'magenta' : 'gold',
      });
    }
    for (let i = 0; i < 14; i++) {
      this.ripples.push({
        x: 40 + rnd() * (WORLD_W - 80),
        y: 40 + rnd() * (WORLD_H - 80),
        r: rnd() * 14,
        maxR: 12 + rnd() * 16,
        alpha: 0.14 + rnd() * 0.15,
      });
    }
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

    ctx.save();

    // Camera shake during live gameplay
    if (!isReplay && g.shakeTimer > 0 && g.shakeMag > 0) {
      const mag = g.shakeMag * (g.shakeTimer / 0.22);
      const sx = Math.sin(g.realTime * 115) * mag;
      const sy = Math.cos(g.realTime * 143) * mag;
      ctx.translate(sx, sy);
    }

    // 1. Synth-noir wet rooftop floor & act backdrop
    this.drawFloor(ctx, g.stage.act, palette);

    // 2. Shatterable glass panes
    for (let i = 0; i < g.glass.length; i++) {
      const gl = g.glass[i];
      const shattered = replayFrame
        ? (replayFrame.glassShattered[i] ?? gl.shattered)
        : gl.shattered;
      this.drawGlass(ctx, gl.x1, gl.y1, gl.x2, gl.y2, shattered);
    }

    // 3. Pulsing laser gates
    for (let i = 0; i < g.lasers.length; i++) {
      const ls = g.lasers[i];
      const isOn = replayFrame ? (replayFrame.lasersOn[i] ?? ls.isOn) : ls.isOn;
      const warning = replayFrame ? false : ls.warning;
      this.drawLaser(ctx, ls.x1, ls.y1, ls.x2, ls.y2, isOn, warning);
    }

    // 4. Solid neon-trimmed walls
    this.drawWalls(ctx, g, palette);

    // 5. Dash trajectory preview when aiming in live gameplay
    if (
      !isReplay &&
      g.phase === 'PLAYING' &&
      g.player.alive &&
      g.player.aiming
    ) {
      this.drawDashPreview(ctx, g);
    }

    // 6. Enemy laser sights & characters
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

    // 7. Katana slash arcs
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

    // 8. Hero afterimages & player sprite (Dora / Enzo)
    if (!replayFrame) {
      for (const ghost of g.player.afterimages) {
        const a = Math.max(0, ghost.life / ghost.maxLife) * 0.42;
        ctx.save();
        ctx.globalAlpha = a;
        this.drawHeroBody(
          ctx,
          ghost.x,
          ghost.y,
          ghost.facing,
          ghost.hero,
          null,
        );
        ctx.restore();
      }
      if (g.player.alive) {
        this.drawHeroBody(
          ctx,
          g.player.x,
          g.player.y,
          g.player.facing,
          g.player.hero,
          g.player.scarf,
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
      );
    }

    // 9. Bullets & deflected golden bolts
    const bullets = replayFrame ? replayFrame.bullets : g.bullets;
    for (const b of bullets) {
      this.drawBullet(ctx, b.x, b.y, b.vx, b.vy, b.team, b.kind, b.deflected);
    }

    // 10. Particles, clash rings, shattered glass shards, & callouts
    const particles = replayFrame ? replayFrame.particles : g.particles;
    this.drawParticles(ctx, particles);

    // 11. Animated neon rain overlay
    this.drawRain(ctx, g.stage.act, !isReplay && g.player.aiming);

    // 12. Boss HP cinematic bar (Stage 15)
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

    // 13. Chromatic Slow-Mo Vignette
    if (!isReplay && g.phase === 'PLAYING' && g.player.aiming) {
      this.drawSlowMoOverlay(ctx, g.player.hero, g.player.focus);
    }

    // 14. Hit-stop / impact flash
    if (!isReplay && g.flashAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = g.flashColor;
      ctx.globalAlpha = Math.min(0.55, g.flashAlpha);
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    }

    ctx.restore();

    // 15. Cinema VHS / Letterbox Overlay during Automatic 1x Real-Time Replay
    if (isReplay && replayFrame) {
      this.drawReplayCinemaOverlay(ctx, g, replayFrame);
    }
  }

  private updateWeather(dt: number): void {
    for (const d of this.rain) {
      d.x -= d.speed * 0.24 * dt;
      d.y += d.speed * dt;
      if (d.y > WORLD_H + 30) {
        d.y = -25;
        d.x = (d.x + WORLD_W + 180) % WORLD_W;
      }
      if (d.x < -30) d.x += WORLD_W + 40;
    }
    for (const rp of this.ripples) {
      rp.r += 24 * dt;
      if (rp.r > rp.maxR) {
        rp.r = 1;
      }
    }
  }

  private drawFloor(
    ctx: CanvasRenderingContext2D,
    act: ActNumber,
    pal: ActPalette,
  ): void {
    const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    grad.addColorStop(0, pal.bgTop);
    grad.addColorStop(1, pal.bgBot);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle rooftop neon puddle glow patches
    ctx.save();
    const glowA = ctx.createRadialGradient(220, 160, 10, 220, 160, 240);
    glowA.addColorStop(0, `${pal.accentA}1e`);
    glowA.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    const glowB = ctx.createRadialGradient(750, 380, 10, 750, 380, 260);
    glowB.addColorStop(0, `${pal.accentB}1a`);
    glowB.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.restore();

    // Act II: High-speed horizontal parallax city streaks rushing past the express car!
    if (act === 2) {
      ctx.save();
      const offset = (this.animTime * 520) % 240;
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.14)';
      ctx.lineWidth = 2;
      for (let y = 32; y < WORLD_H; y += 36) {
        for (let x = -offset; x < WORLD_W + 240; x += 240) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + 95, y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Act III: Crimson Moon silhouette reflected on lacquer penthouse floor
    if (act === 3) {
      ctx.save();
      const moonGrad = ctx.createRadialGradient(
        WORLD_W * 0.5,
        WORLD_H * 0.5,
        24,
        WORLD_W * 0.5,
        WORLD_H * 0.5,
        190,
      );
      moonGrad.addColorStop(0, 'rgba(255, 42, 84, 0.18)');
      moonGrad.addColorStop(0.65, 'rgba(255, 209, 102, 0.05)');
      moonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = moonGrad;
      ctx.beginPath();
      ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 190, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 209, 102, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(WORLD_W * 0.5, WORLD_H * 0.5, 145, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp architectural tile grid
    ctx.save();
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    const tile = 48;
    for (let x = 24; x < WORLD_W - 24; x += tile) {
      ctx.beginPath();
      ctx.moveTo(x, 24);
      ctx.lineTo(x, WORLD_H - 24);
      ctx.stroke();
    }
    for (let y = 24; y < WORLD_H - 24; y += tile) {
      ctx.beginPath();
      ctx.moveTo(24, y);
      ctx.lineTo(WORLD_W - 24, y);
      ctx.stroke();
    }

    // Puddle raindrop ripples
    for (const rp of this.ripples) {
      const fade = 1 - rp.r / rp.maxR;
      ctx.strokeStyle = `rgba(155, 246, 255, ${(rp.alpha * fade).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawWalls(
    ctx: CanvasRenderingContext2D,
    g: BulletSliceGame,
    pal: ActPalette,
  ): void {
    ctx.save();
    for (const w of g.walls) {
      // Cast drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(w.x + 4, w.y + 5, w.w, w.h);

      // Wall base
      ctx.fillStyle = pal.wallFill;
      ctx.fillRect(w.x, w.y, w.w, w.h);

      // Top bevel face
      if (w.w > 12 && w.h > 12) {
        ctx.fillStyle = pal.wallTop;
        ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, w.h - 4);
      }

      // Luminous synth neon border trim
      ctx.strokeStyle = pal.wallTrim;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x + 0.75, w.y + 0.75, w.w - 1.5, w.h - 1.5);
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
      // Jagged frosted stubs at anchor ends + faint glitter line
      ctx.strokeStyle = 'rgba(155, 246, 255, 0.16)';
      ctx.setLineDash([4, 10]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#9bf6ff';
      ctx.fillRect(x1 - 3, y1 - 3, 6, 6);
      ctx.fillRect(x2 - 3, y2 - 3, 6, 6);
      ctx.restore();
      return;
    }

    // Outer icy glow
    ctx.strokeStyle = 'rgba(120, 235, 255, 0.35)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Solid crystalline glass core
    ctx.strokeStyle = '#9bf6ff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Specular white highlight
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([12, 16]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Anchor brackets
    ctx.fillStyle = '#e0fbfc';
    ctx.fillRect(x1 - 4, y1 - 4, 8, 8);
    ctx.fillRect(x2 - 4, y2 - 4, 8, 8);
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
      const pulse = 0.85 + Math.sin(this.animTime * 42) * 0.15;
      ctx.strokeStyle = `rgba(255, 30, 90, ${(0.38 * pulse).toFixed(3)})`;
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#ff2a54';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    } else if (warning) {
      ctx.strokeStyle = 'rgba(255, 70, 120, 0.65)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = 'rgba(255, 70, 120, 0.14)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 12]);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Dual emitter nodes
    for (const [ex, ey] of [
      [x1, y1],
      [x2, y2],
    ]) {
      ctx.fillStyle = '#251a2e';
      ctx.strokeStyle = isOn ? '#ff2a54' : warning ? '#ff9f1c' : '#64748b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
    // Soft dash ribbon glow
    ctx.strokeStyle = prev.hitsActiveLaser
      ? 'rgba(255, 42, 84, 0.35)'
      : isDora
        ? 'rgba(255, 77, 148, 0.28)'
        : 'rgba(0, 240, 255, 0.28)';
    ctx.lineWidth = HERO_STATS[g.player.hero].slashWidth * 0.72;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x0, prev.y0);
    ctx.lineTo(prev.x1, prev.y1);
    ctx.stroke();

    // Razor trajectory centerline
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(prev.x0, prev.y0);
    ctx.lineTo(prev.x1, prev.y1);
    ctx.stroke();
    ctx.setLineDash([]);

    // Endpoint ghost marker
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(prev.x1, prev.y1, 13, 0, Math.PI * 2);
    ctx.stroke();

    // Enzo shockwave radius preview
    if (!isDora && !prev.hitsActiveLaser) {
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 5]);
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

    // Highlight targeted enemies with pulsing slice crosshairs!
    for (const eid of prev.enemyIds) {
      const e = g.enemies.find((en) => en.id === eid);
      if (!e || !e.alive) continue;
      ctx.strokeStyle = '#ff2e88';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.radius + 9, 0, Math.PI * 2);
      ctx.stroke();

      // Diagonal slice mark
      ctx.beginPath();
      ctx.moveTo(e.x - 16, e.y - 16);
      ctx.lineTo(e.x + 16, e.y + 16);
      ctx.stroke();
    }

    // Highlight deflectable bullets with golden parry lock rings!
    for (const bid of prev.deflectBulletIds) {
      const b = g.bullets.find((bul) => bul.id === bid);
      if (!b) continue;
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 13, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Active laser danger warning!
    if (prev.hitsActiveLaser) {
      const mx = (prev.x0 + prev.x1) * 0.5;
      const my = (prev.y0 + prev.y1) * 0.5;
      ctx.fillStyle = '#ff2a54';
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('✕ LASER ACTIVE', mx, my - 12);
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
  ): void {
    const isDora = hero === 'dora';
    const accent = isDora ? '#ff3d8b' : '#00f0ff';
    const fur = isDora ? '#f8f2ea' : '#94a3b8';
    const cloak = isDora ? '#1f162c' : '#112238';

    ctx.save();

    // Flowing anime-noir silk scarf!
    if (scarf && scarf.length > 1) {
      ctx.strokeStyle = accent;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < scarf.length - 1; i++) {
        ctx.lineWidth = Math.max(2, 7.5 - i * 0.9);
        ctx.beginPath();
        ctx.moveTo(scarf[i].x, scarf[i].y);
        ctx.lineTo(scarf[i + 1].x, scarf[i + 1].y);
        ctx.stroke();
      }
    }

    ctx.translate(x, y);
    ctx.rotate(facing);

    // Neon rim aura
    ctx.fillStyle = isDora
      ? 'rgba(255, 61, 139, 0.22)'
      : 'rgba(0, 240, 255, 0.22)';
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
    ctx.fill();

    // Katana / Twin-Blade weapons
    if (isDora) {
      // Long sleek Rose-Silk Katana blade
      ctx.strokeStyle = '#ffd6e7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(2, 10);
      ctx.lineTo(30, 6);
      ctx.stroke();

      ctx.strokeStyle = '#ff3d8b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(6, 10);
      ctx.lineTo(32, 6);
      ctx.stroke();
    } else {
      // Enzo Azure Twin-Blades (dual reverse-grip wakizashi!)
      ctx.strokeStyle = '#d4fcff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(2, 11);
      ctx.lineTo(24, 15);
      ctx.moveTo(2, -11);
      ctx.lineTo(24, -15);
      ctx.stroke();

      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(5, 11);
      ctx.lineTo(26, 15);
      ctx.moveTo(5, -11);
      ctx.lineTo(26, -15);
      ctx.stroke();
    }

    // Shinobi cloak shoulders
    ctx.fillStyle = cloak;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Chinchilla round ears (signature Dora & Enzo silhouette!)
    for (const side of [-1, 1]) {
      ctx.fillStyle = fur;
      ctx.beginPath();
      ctx.ellipse(-4, side * 10, 5.5, 4.5, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.ellipse(-4, side * 10, 3, 2.3, side * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chinchilla head
    ctx.fillStyle = fur;
    ctx.strokeStyle = '#090910';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(2, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Scarf collar band
    ctx.fillStyle = accent;
    ctx.fillRect(-6, -7, 4, 14);

    // Expressive glowing eyes (Dora: ruby; Enzo: sharp cyan-dark)
    ctx.fillStyle = isDora ? '#e11d48' : '#0f172a';
    ctx.beginPath();
    ctx.arc(6.5, -3.5, 2.1, 0, Math.PI * 2);
    ctx.arc(6.5, 3.5, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Bright anime eye catchlight
    ctx.fillStyle = isDora ? '#ffe4e6' : '#00f0ff';
    ctx.beginPath();
    ctx.arc(7.1, -3.9, 0.9, 0, Math.PI * 2);
    ctx.arc(7.1, 3.1, 0.9, 0, Math.PI * 2);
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

    // 1. Telegraph laser sight (when charging shot!)
    if (aimCharge > 0.04) {
      const sightLen = kind === 'sniper' ? 920 : kind === 'boss' ? 420 : 340;
      const fx = Math.cos(facing);
      const fy = Math.sin(facing);

      if (kind === 'shotgun') {
        for (let i = -2; i <= 2; i++) {
          const ang = facing + i * 0.14;
          ctx.strokeStyle = `rgba(255, 159, 28, ${(0.18 + aimCharge * 0.45).toFixed(2)})`;
          ctx.lineWidth = 1.2 + aimCharge;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(ang) * 210, y + Math.sin(ang) * 210);
          ctx.stroke();
        }
      } else {
        const hot = aimCharge > 0.78;
        ctx.strokeStyle =
          kind === 'sniper' && hot
            ? '#ffffff'
            : kind === 'boss'
              ? `rgba(255, 209, 102, ${(0.3 + aimCharge * 0.65).toFixed(2)})`
              : `rgba(255, 42, 84, ${(0.22 + aimCharge * 0.7).toFixed(2)})`;
        ctx.lineWidth =
          kind === 'sniper' ? 1.5 + aimCharge * 2 : 1.5 + aimCharge;
        ctx.beginPath();
        ctx.moveTo(x + fx * 14, y + fy * 14);
        ctx.lineTo(x + fx * sightLen, y + fy * sightLen);
        ctx.stroke();
      }
    }

    ctx.translate(x, y);
    ctx.rotate(facing);

    // 2. Boss Samurai Iron-Beak
    if (kind === 'boss') {
      const auraColor =
        bossPhase === 3
          ? 'rgba(255, 42, 84, 0.36)'
          : bossPhase === 2
            ? 'rgba(255, 159, 28, 0.3)'
            : 'rgba(255, 209, 102, 0.24)';
      ctx.fillStyle = auraColor;
      ctx.beginPath();
      ctx.arc(0, 0, 32 + Math.sin(this.animTime * 12) * 3, 0, Math.PI * 2);
      ctx.fill();

      // Twin jagged steel wings
      ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#1b1126';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-4, side * 12);
        ctx.lineTo(-22, side * 30);
        ctx.lineTo(-8, side * 24);
        ctx.lineTo(-16, side * 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Samurai armored body
      ctx.fillStyle = hitFlash > 0 ? '#ffffff' : '#2a1224';
      ctx.strokeStyle = '#ff2a54';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Golden Kabuto crescent crest + sharp iron beak
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(14, -5);
      ctx.lineTo(29, 0);
      ctx.lineTo(14, 5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(-4, 0, 15, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.stroke();

      // Burning crimson eyes
      ctx.fillStyle = bossAttackState === 'lunge' ? '#ffffff' : '#ff2a54';
      ctx.beginPath();
      ctx.arc(8, -6, 3, 0, Math.PI * 2);
      ctx.arc(8, 6, 3, 0, Math.PI * 2);
      ctx.fill();

      // Drawn katana when lunging
      if (bossAttackState === 'lunge' || bossAttackState === 'telegraph') {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(4, 16);
        ctx.lineTo(42, 10);
        ctx.stroke();
      }

      ctx.restore();
      // Silence unused param warnings via subtle HP pip ring if needed
      if (maxHp > 1 && hp > 0 && g.phase === 'TITLE') {
        // no-op
      }
      return;
    }

    // 3. Auto-Turret
    if (kind === 'turret') {
      ctx.fillStyle = '#1e2438';
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * 14;
        const py = Math.sin(a) * 14;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dual gun barrels
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(6, -6, 15, 4);
      ctx.fillRect(6, 2, 15, 4);

      // Core LED
      ctx.fillStyle = aimCharge > 0.3 ? '#ff2a54' : '#00f0ff';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // 4. Humanoid Neon Syndicate Enemies (Fox, Owl, Sniper Crane, Shielded Armadillo)
    const bodyColors: Record<
      Exclude<EnemyKind, 'boss' | 'turret'>,
      { fill: string; trim: string }
    > = {
      pistol: { fill: '#2a1626', trim: '#ff4d6d' },
      shotgun: { fill: '#2c1e16', trim: '#ff9f1c' },
      sniper: { fill: '#1b1634', trim: '#c77dff' },
      shield: { fill: '#162536', trim: '#38bdf8' },
    };
    const col = bodyColors[kind];

    // Shoulders
    ctx.fillStyle = col.fill;
    ctx.strokeStyle = col.trim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-2, 0, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Species silhouette accents
    if (kind === 'pistol') {
      // Pointed fox ears
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(-2, -11);
      ctx.lineTo(-10, -16);
      ctx.lineTo(3, -7);
      ctx.moveTo(-2, 11);
      ctx.lineTo(-10, 16);
      ctx.lineTo(3, 7);
      ctx.fill();
    } else if (kind === 'shotgun') {
      // Bulky owl pauldrons
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(-7, -14, 7, 5);
      ctx.fillRect(-7, 9, 7, 5);
    }

    // Head
    ctx.fillStyle = '#141522';
    ctx.strokeStyle = col.trim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(1, 0, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glowing visor / eyes
    ctx.fillStyle = col.trim;
    ctx.fillRect(5, -4, 4, 8);

    // Weapon barrel
    ctx.fillStyle = '#cbd5e1';
    const gunLen = kind === 'sniper' ? 24 : kind === 'shotgun' ? 17 : 14;
    ctx.fillRect(8, 3, gunLen, kind === 'shotgun' ? 4.5 : 3);

    // Armored Riot Shield Arc for Shielded Armadillo!
    if (kind === 'shield' && !shieldBroken) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, 21, -1.18, 1.18);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 21, -1.18, 1.18);
      ctx.stroke();

      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 21, -1.05, 1.05);
      ctx.stroke();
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

    ctx.save();
    ctx.globalAlpha = t;
    ctx.lineCap = 'round';

    // Wide neon katana sweep
    ctx.strokeStyle = outerColor;
    ctx.lineWidth = (isDora ? 22 : 26) * t;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Razor white-hot slash core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6 * t;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    // Enzo twin-blade X-cross shockwave at endpoint!
    if (shockwave) {
      const r = 34 + (1 - t) * 32;
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3.5 * t;
      ctx.beginPath();
      ctx.moveTo(x1 - r * 0.7, y1 - r * 0.7);
      ctx.lineTo(x1 + r * 0.7, y1 + r * 0.7);
      ctx.moveTo(x1 + r * 0.7, y1 - r * 0.7);
      ctx.lineTo(x1 - r * 0.7, y1 + r * 0.7);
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
    const len = kind === 'sniper' ? 24 : kind === 'feather' ? 16 : 13;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);

    // Luminous neon trail glow
    ctx.strokeStyle = isPlayer
      ? 'rgba(255, 209, 102, 0.55)'
      : kind === 'sniper'
        ? 'rgba(199, 125, 255, 0.6)'
        : 'rgba(255, 42, 84, 0.5)';
    ctx.lineWidth = isPlayer ? 8 : 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(4, 0);
    ctx.stroke();

    if (kind === 'feather') {
      // Sharp steel feather blade
      ctx.fillStyle = isPlayer ? '#ffd166' : '#ff4d6d';
      ctx.beginPath();
      ctx.moveTo(9, 0);
      ctx.lineTo(-6, -4.5);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-6, 4.5);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = isPlayer ? '#fff3b0' : '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-len * 0.6, 0);
      ctx.lineTo(5, 0);
      ctx.stroke();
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
      ctx.globalAlpha = t;
      if (pt.kind === 'ring') {
        const radius = pt.size * (1.15 - t * 0.75);
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3.5 * t;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(2, radius), 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'callout' && pt.text) {
        ctx.font = '900 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#070812';
        ctx.fillText(pt.text, pt.x + 1, pt.y + 1);
        ctx.fillStyle = pt.color;
        ctx.fillText(pt.text, pt.x, pt.y);
      } else if (pt.kind === 'shard') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - pt.size);
        ctx.lineTo(pt.x + pt.size * 0.7, pt.y);
        ctx.lineTo(pt.x, pt.y + pt.size);
        ctx.lineTo(pt.x - pt.size * 0.5, pt.y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * t, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawRain(
    ctx: CanvasRenderingContext2D,
    act: ActNumber,
    slowMo: boolean,
  ): void {
    ctx.save();
    ctx.lineWidth = slowMo ? 1.5 : 1.1;
    for (const d of this.rain) {
      const len = slowMo ? d.len * 0.55 : d.len;
      const color =
        d.hue === 'cyan'
          ? `rgba(0, 240, 255, ${d.alpha.toFixed(2)})`
          : d.hue === 'gold' && act === 3
            ? `rgba(255, 209, 102, ${d.alpha.toFixed(2)})`
            : `rgba(255, 46, 136, ${(d.alpha * 0.85).toFixed(2)})`;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - len * 0.24, d.y + len);
      ctx.stroke();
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
      hero === 'dora' ? 'rgba(255, 46, 136, 0.22)' : 'rgba(0, 240, 255, 0.22)';
    const vig = ctx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_H * 0.34,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_W * 0.62,
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(0.75, 'rgba(6, 10, 26, 0.24)');
    vig.addColorStop(1, tint);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Chromatic edge strips
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, WORLD_W - 8, WORLD_H - 8);
    ctx.strokeStyle = 'rgba(255, 46, 136, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, WORLD_W - 16, WORLD_H - 16);

    // Subtle slow-mo indicator watermark
    ctx.fillStyle = focus < 22 ? '#ff2a54' : '#00f0ff';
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
    const barW = 320;
    const barH = 12;
    const x = (WORLD_W - barW) * 0.5;
    const y = 34;

    ctx.fillStyle = 'rgba(7, 8, 18, 0.85)';
    ctx.fillRect(x - 8, y - 18, barW + 16, 40);
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 8, y - 18, barW + 16, 40);

    ctx.fillStyle = '#ffd166';
    ctx.font = '800 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`SAMURAI IRON-BEAK · PHASE ${phase}/3`, WORLD_W * 0.5, y - 5);

    const segGap = 6;
    const segW = (barW - segGap * (maxHp - 1)) / maxHp;
    for (let i = 0; i < maxHp; i++) {
      const sx = x + i * (segW + segGap);
      ctx.fillStyle = i < hp ? '#ff2a54' : 'rgba(255, 255, 255, 0.12)';
      ctx.fillRect(sx, y + 2, segW, barH);
      if (i < hp) {
        ctx.fillStyle = 'rgba(255, 209, 102, 0.45)';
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

    // Subtle VHS scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
    for (let y = 0; y < WORLD_H; y += 4) {
      ctx.fillRect(0, y, WORLD_W, 1.5);
    }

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
