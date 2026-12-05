/**
 * Iron Whisker Express — Painted Storybook 2.5D Canvas Renderer
 *
 * Composites our original hand-painted gouache environments, all 10 modular train car
 * paintings, Dora & Enzo hero sprites, woodland raider sprites, and the Iron Cougar
 * Dreadnought boss with dual-band mirrored parallax scrolling, suspension chug physics,
 * headlamp lighting, billowing ink-rimmed steam puffs, braided synergy conduits, and combat FX.
 */

import {
  getIronWhiskerArt,
  preloadIronWhiskerArt,
  type ArtKey,
} from './iron-whisker-art';
import {
  CAR_SPACING,
  carWorldX,
  type CarKind,
  type CougarBoss,
  type CrewHero,
  type Enemy,
  type Game,
  type GameEvent,
  type TrainCar,
} from './iron-whisker-game';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  ink?: string;
  life: number;
  maxLife: number;
  kind: 'steam' | 'spark' | 'smoke' | 'dust';
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const INK = '#1a110b';

/** Target rendered width (in 1280x720 world px) for each painted car sprite so couplers kiss naturally */
const CAR_RENDER_W: Record<CarKind, number> = {
  locomotive: 148,
  mortar: 122,
  kettle: 122,
  caboose: 122,
  roaster: 120,
  magnet: 120,
  grinder: 120,
  tesla: 118,
  dustbath: 120,
  springboard: 120,
};

/** Approximate rooftop y-offset (above rail baseline y = +28) where Dora & Enzo stand per car */
const CAR_ROOF_Y: Record<CarKind, number> = {
  locomotive: -52,
  mortar: -42,
  kettle: -46,
  caboose: -56,
  roaster: -46,
  magnet: -24,
  grinder: -48,
  tesla: -42,
  dustbath: -46,
  springboard: -46,
};

export class IronWhiskerScene {
  private particles: Particle[] = [];
  private texts: FloatingText[] = [];
  private scroll = 0;
  private lightningFlash = 0;

  constructor() {
    preloadIronWhiskerArt();
  }

  reset(): void {
    this.particles = [];
    this.texts = [];
    this.scroll = 0;
    this.lightningFlash = 0;
  }

  screenToWorld(
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number,
  ): { x: number; y: number } {
    const r = canvas.getBoundingClientRect();
    const nx = ((clientX - r.left) / Math.max(1, r.width)) * 1280;
    const ny = ((clientY - r.top) / Math.max(1, r.height)) * 720;
    return { x: nx - 560, y: ny - 472 };
  }

  handleEvents(g: Game, events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.k === 'shoot') {
        const isChili = ev.kind === 'chili';
        for (let i = 0; i < 11; i++) {
          this.particles.push({
            x: ev.x,
            y: ev.y,
            vx: -90 + (Math.random() - 0.5) * 160,
            vy: -110 - Math.random() * 110,
            size: 3 + Math.random() * 4.5,
            color: isChili ? '#e84c22' : '#f4c856',
            life: 0,
            maxLife: 0.42,
            kind: 'spark',
          });
        }
        this.particles.push({
          x: ev.x,
          y: ev.y,
          vx: -36,
          vy: -24,
          size: 9,
          color: '#efe5ce',
          ink: '#3a2c22',
          life: 0,
          maxLife: 0.52,
          kind: 'steam',
        });
      } else if (ev.k === 'shovel') {
        const cx = carWorldX(0, g.cars.length);
        for (let i = 0; i < 9; i++) {
          this.particles.push({
            x: cx - 22,
            y: -14,
            vx: (Math.random() - 0.5) * 90,
            vy: -70 - Math.random() * 80,
            size: 2.5 + Math.random() * 3,
            color: i % 2 === 0 ? '#ff9d3b' : '#f7d86c',
            life: 0,
            maxLife: 0.45,
            kind: 'spark',
          });
        }
      } else if (ev.k === 'enemy-ko') {
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const spd = 65 + Math.random() * 120;
          this.particles.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd - 35,
            size: i % 3 === 0 ? 10 : 3.5 + Math.random() * 3,
            color:
              i % 3 === 0 ? '#e8dcc2' : i % 2 === 0 ? '#e3632b' : '#f2c14e',
            ink: i % 3 === 0 ? '#3c2b1e' : undefined,
            life: 0,
            maxLife: 0.52,
            kind: i % 3 === 0 ? 'smoke' : 'spark',
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 26,
          text: `+${ev.scrap} SCRAP`,
          color: '#f7de88',
          life: 0,
          maxLife: 0.95,
        });
      } else if (ev.k === 'uncouple') {
        this.texts.push({
          x: ev.x,
          y: -96,
          text: 'CAR UNCOUPLED!',
          color: '#f57e51',
          life: 0,
          maxLife: 1.25,
        });
      } else if (ev.k === 'yeet') {
        this.texts.push({
          x: ev.x,
          y: ev.y - 38,
          text: 'ORBITAL YEET!',
          color: '#82dec0',
          life: 0,
          maxLife: 1.05,
        });
      } else if (ev.k === 'fire-out') {
        const cx = carWorldX(ev.carIndex, g.cars.length);
        for (let i = 0; i < 12; i++) {
          this.particles.push({
            x: cx + (Math.random() - 0.5) * 58,
            y: -26,
            vx: (Math.random() - 0.5) * 90,
            vy: -45 - Math.random() * 75,
            size: 7 + Math.random() * 7,
            color: '#ebe3d3',
            ink: '#6a5d4f',
            life: 0,
            maxLife: 0.65,
            kind: 'dust',
          });
        }
      } else if (ev.k === 'boss-vent') {
        for (let i = 0; i < 20; i++) {
          this.particles.push({
            x: ev.x + (Math.random() - 0.5) * 44,
            y: ev.y + (Math.random() - 0.5) * 32,
            vx: (Math.random() - 0.5) * 200,
            vy: -90 - Math.random() * 140,
            size: 3.5 + Math.random() * 5,
            color: i % 2 === 0 ? '#f25736' : '#f4c856',
            life: 0,
            maxLife: 0.58,
            kind: 'spark',
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 44,
          text: `${ev.label.toUpperCase()} SHATTERED!`,
          color: '#f7d87c',
          life: 0,
          maxLife: 1.4,
        });
      }
    }
  }

  render(canvas: HTMLCanvasElement, g: Game, time: number, dt: number): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(320, Math.floor(canvas.clientWidth));
    const ch = Math.max(240, Math.floor(canvas.clientHeight));
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1280;
    const H = 720;
    ctx.save();
    ctx.scale((cw * dpr) / W, (ch * dpr) / H);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Advance scroll speed & storm lightning
    const spd =
      g.state === 'DEPOT'
        ? 0
        : g.state === 'TITLE'
          ? 74
          : g.paused
            ? 0
            : Math.max(26, g.speed);
    this.scroll += spd * dt * 2.5;

    if (g.state === 'BOSS' && Math.random() < dt * 0.42) {
      this.lightningFlash = 1;
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 2.8);

    // Emit crisp storybook billowing steam puffs right from the Locomotive's diamond smokestack rim!
    if (!g.paused && g.cars.length > 0 && Math.random() < dt * 13) {
      const locoX = carWorldX(0, g.cars.length);
      this.particles.push({
        x: locoX + 34,
        y: -70,
        vx: -spd * 1.35 - 24 - Math.random() * 24,
        vy: -32 - Math.random() * 18,
        size: 7.5 + Math.random() * 5,
        color: g.act === 3 ? '#ced3db' : '#f2ead9',
        ink: g.act === 3 ? '#2c313d' : '#574a3c',
        life: 0,
        maxLife: 1.05,
        kind: 'steam',
      });
      if (spd > 65 && Math.random() < 0.55) {
        this.particles.push({
          x: locoX + (Math.random() - 0.5) * 48,
          y: 26,
          vx: -spd * 2.4 - Math.random() * 85,
          vy: -14 - Math.random() * 34,
          size: 1.8 + Math.random() * 1.8,
          color: '#f7b948',
          life: 0,
          maxLife: 0.34,
          kind: 'spark',
        });
      }
    }

    // Step particles & floating text
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'spark') p.vy += 150 * dt;
        else if (p.kind === 'steam') {
          p.vy -= 4 * dt;
          p.vx *= 1 - dt * 0.45;
        }
      }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life += dt;
      t.y -= 34 * dt;
      if (t.life >= t.maxLife) this.texts.splice(i, 1);
    }

    ctx.save();
    if (g.shake > 0.01) {
      const mag = g.shake * 10;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // 1. Hand-painted storybook environment backdrop with seamless dual-band parallax!
    this.drawPaintedEnvironment(ctx, g, W, H);

    // 2. World space origin aligned cleanly to the painted railway tracks
    const originX = g.state === 'BOSS' ? 460 : 560;
    const originY = g.state === 'DEPOT' ? 350 : 472;
    ctx.save();
    ctx.translate(originX, originY);

    // 3. Warm golden headlight beam slicing ahead of the Locomotive
    if (g.cars.length > 0 && g.state !== 'DEPOT') {
      const lx = carWorldX(0, g.cars.length) + 56;
      const cone = ctx.createLinearGradient(lx, -22, lx + 430, -22);
      cone.addColorStop(0, 'rgba(255, 232, 166, 0.48)');
      cone.addColorStop(0.45, 'rgba(255, 214, 125, 0.16)');
      cone.addColorStop(1, 'rgba(255, 214, 125, 0)');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx, -34);
      ctx.lineTo(lx + 430, -124);
      ctx.lineTo(lx + 430, 44);
      ctx.lineTo(lx, -14);
      ctx.closePath();
      ctx.fill();
    }

    // 4. Uncoupled flaming cars tumbling backward
    for (const uc of g.uncoupled) {
      ctx.save();
      ctx.translate(uc.x, uc.y);
      ctx.rotate(uc.rot);
      this.drawPaintedCar(
        ctx,
        {
          id: uc.id,
          kind: uc.kind,
          hp: 50,
          maxHp: 100,
          fire: uc.flaming ? 80 : 0,
          heat: 0,
          cd: 0,
          flash: 0,
          synergies: [],
        },
        0,
        0,
        time,
        0,
      );
      ctx.restore();
    }

    // 5. All active painted Train Cars (drawn back-to-front so Locomotive sits proudly at front)
    for (let i = g.cars.length - 1; i >= 0; i--) {
      const cx = carWorldX(i, g.cars.length);
      this.drawPaintedCar(ctx, g.cars[i], cx, i, time, spd);
    }

    // 6. Braided Brass & Spark Synergy Conduits between adjacent linked cars
    const pairCounts = new Map<string, number>();
    const badgeQueue: Array<{
      midX: number;
      y: number;
      color: string;
      label: string;
    }> = [];
    for (const syn of g.synergies) {
      const a = Math.min(syn.indexA, syn.indexB);
      const b = Math.max(syn.indexA, syn.indexB);
      const key = `${a}-${b}`;
      const stackIdx = pairCounts.get(key) ?? 0;
      pairCounts.set(key, stackIdx + 1);

      const xA = carWorldX(syn.indexA, g.cars.length);
      const xB = carWorldX(syn.indexB, g.cars.length);
      const midX = (xA + xB) * 0.5;
      const arcPeak = -86 - stackIdx * 16 - Math.sin(time * 5 + stackIdx) * 4;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(xA, -46);
      ctx.quadraticCurveTo(midX, arcPeak, xB, -46);
      ctx.stroke();

      ctx.strokeStyle = syn.color;
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -time * 32;
      ctx.beginPath();
      ctx.moveTo(xA, -46);
      ctx.quadraticCurveTo(midX, arcPeak, xB, -46);
      ctx.stroke();
      ctx.setLineDash([]);

      const u = (time * 0.85 + stackIdx * 0.35 + a * 0.2) % 1;
      const bx = (1 - u) * (1 - u) * xA + 2 * (1 - u) * u * midX + u * u * xB;
      const by =
        (1 - u) * (1 - u) * -46 + 2 * (1 - u) * u * arcPeak + u * u * -46;
      ctx.fillStyle = '#fff5d4';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      if (g.state === 'DEPOT' || g.state === 'RIDING') {
        badgeQueue.push({
          midX,
          y: -124 - stackIdx * 24,
          color: syn.color,
          label: syn.shortLabel,
        });
      }
    }

    // 6b. Billowing steam puffs rendered BEHIND Dora & Enzo so crew stays 100% crisp
    this.drawParticles(ctx, 'steam-only');

    // 7. Hand-painted Dora & Enzo crew!
    this.drawPaintedHero(ctx, g, g.enzo, time);
    this.drawPaintedHero(ctx, g, g.dora, time);

    // 7b. Cream enamel railway synergy plaques stacked cleanly above crew
    for (const badge of badgeQueue) {
      ctx.save();
      ctx.font = '700 10.5px Georgia, "Times New Roman", serif';
      const tw = ctx.measureText(badge.label).width + 18;
      ctx.fillStyle = 'rgba(18, 11, 7, 0.72)';
      ctx.beginPath();
      ctx.roundRect(badge.midX - tw / 2 + 2, badge.y + 2, tw, 20, 4);
      ctx.fill();
      ctx.fillStyle = '#f2e6cb';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(badge.midX - tw / 2, badge.y, tw, 20, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = badge.color;
      ctx.fillRect(badge.midX - tw / 2 + 3, badge.y + 3, 4, 14);
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.fillText(badge.label, badge.midX + 2, badge.y + 14);
      ctx.restore();
    }

    // 8. Hand-painted Woodland Raiders (Fox Skiff, Night Owl, Badger Rail-Rammer)
    for (const e of g.enemies) {
      if (e.alive) this.drawPaintedEnemy(ctx, e, time);
    }

    // 9. Hand-painted Act III Boss — THE IRON COUGAR DREADNOUGHT!
    if (g.state === 'BOSS' && g.boss && !g.boss.defeated) {
      this.drawPaintedBoss(ctx, g, g.boss, time);
    }

    // 10. Inked Projectiles & Foreground Sparks/Smoke
    this.drawProjectiles(ctx, g, time);
    this.drawParticles(ctx, 'non-steam');

    // 11. Floating Scrap & Event Callouts
    for (const t of this.texts) {
      const a = 1 - t.life / t.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = '700 14px Georgia, "Times New Roman", serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = INK;
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
      ctx.restore();
    }

    ctx.restore(); // end world space

    // Subtle atmospheric vignette framing
    const vig = ctx.createRadialGradient(
      W * 0.5,
      H * 0.45,
      H * 0.36,
      W * 0.5,
      H * 0.5,
      W * 0.72,
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10, 7, 5, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    ctx.restore(); // end shake
    ctx.restore(); // end dpr scale
  }

  /**
   * Seamless overlapping horizontal band tiling with soft alpha crossfade (no mirrored Rorschach seams!).
   */
  private drawScrollingBand(
    ctx: CanvasRenderingContext2D,
    img: HTMLImageElement,
    sy: number,
    sh: number,
    dy: number,
    dh: number,
    W: number,
    scrollPx: number,
    blendW: number,
  ): void {
    const stride = W - blendW;
    const shift = ((scrollPx % stride) + stride) % stride;
    const xA = -shift;
    const xB = xA + stride;

    // Base tile A
    ctx.drawImage(img, 0, sy, img.naturalWidth, sh, xA, dy, W, dh);

    // Tile B drawn cleanly to the right of the overlap zone
    const srcBlend = Math.round((blendW / W) * img.naturalWidth);
    const bodyX = xB + blendW;
    if (bodyX < W) {
      ctx.drawImage(
        img,
        srcBlend,
        sy,
        img.naturalWidth - srcBlend,
        sh,
        bodyX,
        dy,
        W - blendW,
        dh,
      );
    }

    // Smoothly feather the left edge of Tile B over the right edge of Tile A (16 thin alpha slices)
    const slices = 16;
    const sliceDst = blendW / slices;
    const sliceSrc = srcBlend / slices;
    ctx.save();
    for (let s = 0; s < slices; s++) {
      const alpha = (s + 0.5) / slices;
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        img,
        s * sliceSrc,
        sy,
        sliceSrc + 1,
        sh,
        xB + s * sliceDst,
        dy,
        sliceDst + 1,
        dh,
      );
    }
    ctx.restore();
  }

  private drawPaintedEnvironment(
    ctx: CanvasRenderingContext2D,
    g: Game,
    W: number,
    H: number,
  ): void {
    const bgKey: ArtKey =
      g.state === 'DEPOT'
        ? 'bg-depot'
        : g.state === 'BOSS' || g.act === 3
          ? 'bg-storm'
          : g.act === 2
            ? 'bg-canyon'
            : 'bg-viaduct';
    const bg = getIronWhiskerArt(bgKey);

    if (!bg) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#0f182c');
      grad.addColorStop(1, '#2a3a54');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      return;
    }

    if (g.state === 'DEPOT') {
      ctx.drawImage(bg, 0, 0, W, H);
      return;
    }

    // Split painted landscape cleanly at the viaduct deck line (62.5% down):
    // Upper sky & mountains drift gently with wide 220px crossfade; lower bridge rushes at train speed!
    const splitFrac = 0.625;
    const srcSplit = Math.round(bg.naturalHeight * splitFrac);
    const dstSplit = Math.round(H * splitFrac);

    this.drawScrollingBand(
      ctx,
      bg,
      0,
      srcSplit,
      0,
      dstSplit + 2,
      W,
      this.scroll * 0.08,
      220,
    );
    this.drawScrollingBand(
      ctx,
      bg,
      srcSplit,
      bg.naturalHeight - srcSplit,
      dstSplit,
      H - dstSplit,
      W,
      this.scroll,
      96,
    );

    if (this.lightningFlash > 0.05) {
      ctx.fillStyle = `rgba(224, 236, 255, ${this.lightningFlash * 0.24})`;
      ctx.fillRect(0, 0, W, H);
    }
  }

  private drawPaintedCar(
    ctx: CanvasRenderingContext2D,
    car: TrainCar,
    cx: number,
    carIdx: number,
    time: number,
    speed: number,
  ): void {
    const bounce = speed > 5 ? Math.sin(time * 16 + carIdx * 1.4) * 1.2 : 0;
    const railBaseY = 28 + bounce;
    const img = getIronWhiskerArt(`car-${car.kind}`);

    ctx.save();
    ctx.translate(cx, 0);

    // Grounded rail contact shadow under wheels
    ctx.fillStyle = 'rgba(10, 6, 4, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, railBaseY + 1, 52, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      const targetW = CAR_RENDER_W[car.kind];
      const scale = targetW / img.naturalWidth;
      const drawW = targetW;
      const drawH = img.naturalHeight * scale;
      // Anchor sprite bottom flush onto the painted steel rails!
      ctx.drawImage(img, -drawW * 0.5, railBaseY - drawH, drawW, drawH);

      // Subtle warm flicker glow on Locomotive firebox & headlamp
      if (car.kind === 'locomotive') {
        const pulse = 0.24 + Math.sin(time * 15) * 0.08;
        ctx.fillStyle = `rgba(255, 165, 62, ${pulse})`;
        ctx.beginPath();
        ctx.arc(-44, -12 + bounce, 14, 0, Math.PI * 2);
        ctx.fill();
      }

      // Hit flash or overheat warm tint
      if (car.flash > 0.15) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.65, car.flash * 0.7);
        ctx.drawImage(img, -drawW * 0.5, railBaseY - drawH, drawW, drawH);
        ctx.restore();
      }
      if (car.heat > 42) {
        ctx.fillStyle = `rgba(235, 76, 26, ${(car.heat - 42) / 180})`;
        ctx.beginPath();
        ctx.roundRect(
          -drawW * 0.42,
          railBaseY - drawH + 14,
          drawW * 0.84,
          drawH - 28,
          6,
        );
        ctx.fill();
      }
    } else {
      ctx.fillStyle = '#5e3c22';
      ctx.fillRect(-52, -48, 104, 72);
    }

    // Flickering hand-inked flames when a car catches fire!
    if (car.fire > 0) {
      const flameY = CAR_ROOF_Y[car.kind] - 2 + bounce;
      for (let f = -1; f <= 1; f++) {
        const fh = 18 + Math.sin(time * 20 + f * 3.1) * 7;
        const fx = f * 24;
        ctx.fillStyle = '#e0421e';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx - 10, flameY);
        ctx.quadraticCurveTo(fx - 12, flameY - fh * 0.5, fx, flameY - fh);
        ctx.quadraticCurveTo(fx + 12, flameY - fh * 0.5, fx + 10, flameY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8d25c';
        ctx.beginPath();
        ctx.moveTo(fx - 5, flameY);
        ctx.quadraticCurveTo(fx, flameY - fh * 0.65, fx + 5, flameY);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Compact hull integrity bar beneath wheels if damaged
    if (car.hp < car.maxHp) {
      const pct = Math.max(0, car.hp / car.maxHp);
      ctx.fillStyle = '#1c130d';
      ctx.fillRect(-35, 34, 70, 7);
      ctx.fillStyle = pct < 0.35 ? '#d9413b' : '#4fa874';
      ctx.fillRect(-34, 35, 68 * pct, 5);
      ctx.strokeStyle = '#c89b4b';
      ctx.lineWidth = 1;
      ctx.strokeRect(-35, 34, 70, 7);
    }

    ctx.restore();
  }

  private drawPaintedHero(
    ctx: CanvasRenderingContext2D,
    g: Game,
    hero: CrewHero,
    time: number,
  ): void {
    const frontX = (g.cars.length - 1) * CAR_SPACING * 0.5;
    const x = frontX - hero.pos * CAR_SPACING;
    const carIdx = Math.max(
      0,
      Math.min(g.cars.length - 1, Math.round(hero.pos)),
    );
    const carKind = g.cars[carIdx]?.kind ?? 'mortar';
    const roofY = CAR_ROOF_Y[carKind];
    const moving = hero.action === 'run';
    const working =
      hero.action === 'shovel' ||
      hero.action === 'repair' ||
      hero.action === 'gunner' ||
      hero.action === 'quench';

    const hop = moving ? Math.abs(Math.sin(time * 16)) * 5 : 0;
    const feetY = (hero.onRoof ? roofY : 4) - hop;

    const isDora = hero.id === 'dora';
    const isActive =
      g.activeHero === hero.id &&
      !g.coopActive &&
      (g.state === 'RIDING' || g.state === 'BOSS');

    const spriteKey: ArtKey = isDora
      ? moving
        ? 'hero-dora-run'
        : 'hero-dora-idle'
      : moving || working
        ? 'hero-enzo-run'
        : 'hero-enzo-idle';
    const img = getIronWhiskerArt(spriteKey);

    ctx.save();
    ctx.translate(x, feetY);

    // Soft foot contact shadow
    ctx.fillStyle = 'rgba(15, 9, 5, 0.35)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      const targetH = 52;
      const scale = targetH / img.naturalHeight;
      const drawW = img.naturalWidth * scale;
      const drawH = targetH;
      const sqY = working
        ? 1 + Math.sin(time * 22) * 0.06
        : moving
          ? 1 + Math.sin(time * 16) * 0.05
          : 1 + Math.sin(time * 3.5 + (isDora ? 0 : 1.5)) * 0.025;
      const sqX = 1 / sqY;

      ctx.save();
      ctx.scale(hero.facing * sqX, sqY);
      ctx.drawImage(img, -drawW * 0.5, -drawH + 2, drawW, drawH);
      ctx.restore();
    }

    // Vintage active-hero indicator chevron above head
    if (isActive || g.coopActive) {
      const py = -58 + Math.sin(time * 6) * 2.5;
      ctx.fillStyle = isDora ? '#d13c4b' : '#3578b8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, py + 7);
      ctx.lineTo(-6, py - 2);
      ctx.lineTo(6, py - 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (g.coopActive) {
        ctx.font = '700 10px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f5ebd1';
        ctx.strokeText(isDora ? 'P1' : 'P2', 0, py - 5);
        ctx.fillText(isDora ? 'P1' : 'P2', 0, py - 5);
      }
    }

    ctx.restore();
  }

  private drawPaintedEnemy(
    ctx: CanvasRenderingContext2D,
    e: Enemy,
    time: number,
  ): void {
    const key: ArtKey =
      e.kind === 'fox-skiff'
        ? 'enemy-fox'
        : e.kind === 'owl-diver'
          ? 'enemy-owl'
          : 'enemy-badger';
    const img = getIronWhiskerArt(key);

    ctx.save();
    ctx.translate(e.x, e.y);

    if (img) {
      const targetW =
        e.kind === 'fox-skiff' ? 98 : e.kind === 'owl-diver' ? 90 : 94;
      const scale = targetW / img.naturalWidth;
      const drawW = targetW;
      const drawH = img.naturalHeight * scale;

      ctx.save();
      if (e.kind === 'owl-diver') {
        const flapY = 1 + Math.sin(time * 14 + e.id) * 0.1;
        ctx.scale(1, flapY);
      } else if (e.kind === 'fox-skiff') {
        ctx.rotate(Math.sin(time * 7 + e.id) * 0.06);
      }
      // Badger rolls on rails (anchor lower); flying enemies anchor centered
      const drawY = e.kind === 'badger-rammer' ? 28 - drawH : -drawH * 0.5;
      ctx.drawImage(img, -drawW * 0.5, drawY, drawW, drawH);

      if (e.hitFlash > 0.15) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.65;
        ctx.drawImage(img, -drawW * 0.5, drawY, drawW, drawH);
      }
      ctx.restore();
    }

    if (e.burn > 0) {
      ctx.fillStyle = '#e35522';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -24, 7 + Math.sin(time * 22) * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (e.hp < e.maxHp) {
      const pct = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = '#1c130d';
      ctx.fillRect(-22, -48, 44, 6);
      ctx.fillStyle = '#d9413b';
      ctx.fillRect(-21, -47, 42 * pct, 4);
      ctx.strokeStyle = '#c89b4b';
      ctx.lineWidth = 1;
      ctx.strokeRect(-22, -48, 44, 6);
    }

    ctx.restore();
  }

  private drawPaintedBoss(
    ctx: CanvasRenderingContext2D,
    g: Game,
    b: CougarBoss,
    time: number,
  ): void {
    // Telegraph warning frame over targeted train car
    if (b.attack === 'claw-smash' && b.telegraphTimer > 0) {
      const tx = carWorldX(b.targetCarIndex, g.cars.length);
      ctx.save();
      ctx.strokeStyle = '#e03b3b';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(tx - 60, -80, 120, 110);
      ctx.fillStyle = `rgba(224, 59, 59, ${0.15 + Math.sin(time * 24) * 0.08})`;
      ctx.fillRect(tx - 60, -80, 120, 110);
      ctx.restore();
    }

    const img = getIronWhiskerArt('boss-cougar');
    const lungeX = -b.clawReach * 68;
    const chugY = Math.sin(time * 12) * 2;

    ctx.save();
    ctx.translate(b.x + lungeX, b.y + chugY);

    if (img) {
      const drawW = 360;
      const drawH = (img.naturalHeight / img.naturalWidth) * drawW;
      // Anchor spiked iron wheels flush on rail line (y = +30)
      const dx = -170;
      const dy = 30 - drawH;
      ctx.drawImage(img, dx, dy, drawW, drawH);

      if (b.hitFlash > 0.15) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.55;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        ctx.restore();
      }
    }

    // Rotating golden brass surveyor target reticles over the 3 Boiler Weak-Point Vents!
    for (const v of b.vents) {
      if (v.destroyed) {
        ctx.fillStyle = 'rgba(18, 14, 16, 0.85)';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(v.ox, v.oy, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        continue;
      }

      ctx.save();
      ctx.translate(v.ox, v.oy);
      if (v.hitFlash > 0.15) {
        ctx.fillStyle = 'rgba(255, 240, 190, 0.65)';
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.rotate(time * 1.8);
      ctx.strokeStyle = '#ffd25c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, 21 + Math.sin(time * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 15, Math.sin(a) * 15);
        ctx.lineTo(Math.cos(a) * 26, Math.sin(a) * 26);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawProjectiles(
    ctx: CanvasRenderingContext2D,
    g: Game,
    time: number,
  ): void {
    for (const p of g.projectiles) {
      ctx.save();
      if (p.kind === 'lightning' && p.tx !== undefined && p.ty !== undefined) {
        const mx = (p.x + p.tx) * 0.5 + Math.sin(time * 60 + p.id) * 18;
        const my = (p.y + p.ty) * 0.5 + Math.cos(time * 52 + p.id) * 18;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(mx, my);
        ctx.lineTo(p.tx, p.ty);
        ctx.stroke();
        ctx.strokeStyle = '#4adcf5';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = '#eefcff';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      } else {
        ctx.translate(p.x, p.y);
        const r =
          p.kind === 'chili' || p.kind === 'firebomb'
            ? 8.5
            : p.kind === 'seed'
              ? 6.5
              : 6.5;
        ctx.fillStyle =
          p.kind === 'chili' || p.kind === 'firebomb'
            ? '#e34822'
            : p.kind === 'seed'
              ? '#f2cb5c'
              : '#c9333b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fff5d4';
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.3, r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawParticles(
    ctx: CanvasRenderingContext2D,
    filter: 'steam-only' | 'non-steam',
  ): void {
    for (const p of this.particles) {
      if (filter === 'steam-only' && p.kind !== 'steam') continue;
      if (filter === 'non-steam' && p.kind === 'steam') continue;
      const t = 1 - p.life / p.maxLife;
      ctx.save();
      if (p.kind === 'steam' || p.kind === 'smoke' || p.kind === 'dust') {
        const grow = 1 + (1 - t) * 1.15;
        const r = p.size * grow;
        ctx.globalAlpha = Math.max(0, t * 0.84);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = p.ink ?? '#4a3d31';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.arc(p.x - r * 0.55, p.y + r * 0.15, r * 0.65, 0, Math.PI * 2);
        ctx.arc(p.x + r * 0.5, p.y + r * 0.2, r * 0.58, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, Math.PI * 0.9, Math.PI * 2.1);
        ctx.stroke();
      } else {
        ctx.globalAlpha = Math.max(0, t);
        ctx.fillStyle = p.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (0.45 + t * 0.55), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
