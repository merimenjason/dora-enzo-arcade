/**
 * Whiskerwatch: Rodent Bastion — Hand-Painted Storybook 2.5D Canvas Renderer
 *
 * - Uniform aspect-preserving 16:9 viewport (zero sprite distortion on any monitor/phone)
 * - Elastic spring build pop-ins, evolution fireworks, and translucent blueprint ghost previews
 * - Per-species tower animations: Gerbil spinning wheel & wind crescents, Guinea Pig sonic
 *   WHEEEK ripple rings & jagged forked lightning, Capybara steam + golden synergy tethers,
 *   Hamster spinning flaming pinecones + shockwave rings + bubbling sap pools, Chinchilla
 *   feathered directional crossbow bolts
 * - Lively raider gait tilts, aerial wing-bank shadows, burn/slow/stun status VFX, rotating
 *   blazing Hay-Bale roller, RTS hero rally beacons, and biome-specific fireflies/mist/rain
 */

import {
  getWhiskerwatchArt,
  preloadWhiskerwatchArt,
  type WwArtKey,
} from './whiskerwatch-art';
import {
  BUILD_DEFS,
  WORLD_H,
  WORLD_W,
  cellCenter,
  inGrid,
  tileKey,
  type BuildKind,
  type CellCoord,
  type FlowField,
  type Game,
  type GameEvent,
} from './whiskerwatch-game';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity?: number;
  kind?: 'dot' | 'spark' | 'smoke' | 'ring';
}

interface Shockwave {
  x: number;
  y: number;
  maxR: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
}

interface WindArc {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  life: number;
  maxLife: number;
  volcanic: boolean;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

interface MoveRipple {
  x: number;
  y: number;
  life: number;
  color: string;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
}

export interface SceneOverlayState {
  buildTool: BuildKind | null;
  hoverCell: CellCoord | null;
  selectedCell: CellCoord | null;
  previewFlow: FlowField | null;
  dragBox: {
    active: boolean;
    x0: number;
    y0: number;
    x1: number;
    y1: number;
  };
}

interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

const INK = '#1a110b';

function spriteKeyForBuild(kind: BuildKind): WwArtKey {
  if (kind === 'wall') return 'prop-haywall';
  return `rodent-${kind}`;
}

function elasticPop(t: number): { sx: number; sy: number } {
  if (t >= 1) return { sx: 1, sy: 1 };
  const p = Math.min(1, Math.max(0, t));
  const wave = Math.sin(p * Math.PI * 2.5) * Math.exp(-p * 4.5);
  const sy = 1 + wave * 0.32 - (1 - p) * 0.25;
  const sx = 1 - wave * 0.22 + (1 - p) * 0.14;
  return { sx: Math.max(0.55, sx), sy: Math.max(0.55, sy) };
}

export class WhiskerwatchScene {
  private particles: Particle[] = [];
  private waves: Shockwave[] = [];
  private winds: WindArc[] = [];
  private texts: FloatText[] = [];
  private ripples: MoveRipple[] = [];
  private popTimers = new Map<string, number>();
  private motes: AmbientMote[] = [];
  private stormFlash = 0;

  constructor() {
    preloadWhiskerwatchArt();
    for (let i = 0; i < 36; i++) {
      this.motes.push({
        x: ((i * 197) % WORLD_W) + 10,
        y: ((i * 131) % WORLD_H) + 10,
        vx: -14 + (i % 7) * 5,
        vy: -8 + (i % 5) * 4,
        phase: i * 1.13,
        size: 1.8 + (i % 4) * 0.9,
      });
    }
  }

  reset(): void {
    this.particles = [];
    this.waves = [];
    this.winds = [];
    this.texts = [];
    this.ripples = [];
    this.popTimers.clear();
    this.stormFlash = 0;
  }

  private computeViewport(cw: number, ch: number): ViewportTransform {
    const scale = Math.min(cw / WORLD_W, ch / WORLD_H);
    return {
      scale,
      offsetX: (cw - WORLD_W * scale) * 0.5,
      offsetY: (ch - WORLD_H * scale) * 0.5,
    };
  }

  screenToWorld(
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number,
  ): { x: number; y: number } {
    const r = canvas.getBoundingClientRect();
    const vp = this.computeViewport(
      Math.max(1, r.width),
      Math.max(1, r.height),
    );
    return {
      x: (clientX - r.left - vp.offsetX) / Math.max(0.001, vp.scale),
      y: (clientY - r.top - vp.offsetY) / Math.max(0.001, vp.scale),
    };
  }

  handleEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.k === 'build') {
        this.waves.push({
          x: ev.x,
          y: ev.y + 8,
          maxR: 42,
          color: '#f5d97a',
          lineWidth: 2.5,
          life: 0,
          maxLife: 0.34,
        });
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const spd = 45 + (i % 3) * 28;
          this.particles.push({
            x: ev.x,
            y: ev.y + 4,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.6 - 24,
            size: 3.2 + (i % 3) * 1.4,
            color: i % 2 === 0 ? '#f6d878' : '#e6d3ad',
            life: 0,
            maxLife: 0.42,
            gravity: 110,
            kind: 'dot',
          });
        }
        if (ev.delta > 0) {
          this.texts.push({
            x: ev.x,
            y: ev.y - 34,
            text: `MAZE +${ev.delta} TILES!`,
            color: '#7ef5b8',
            life: 0,
            maxLife: 1.05,
            big: true,
          });
        }
      } else if (ev.k === 'deny') {
        this.texts.push({
          x: ev.x,
          y: ev.y - 20,
          text: ev.reason,
          color: '#ff6e66',
          life: 0,
          maxLife: 0.95,
        });
      } else if (ev.k === 'evolve') {
        this.waves.push({
          x: ev.x,
          y: ev.y,
          maxR: 68,
          color: '#ffe066',
          lineWidth: 3.6,
          life: 0,
          maxLife: 0.52,
        });
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          this.particles.push({
            x: ev.x,
            y: ev.y - 8,
            vx: Math.cos(a) * (65 + (i % 4) * 26),
            vy: Math.sin(a) * 65 - 38,
            size: 4 + (i % 3) * 1.6,
            color: i % 2 === 0 ? '#ffe678' : '#8cf4ff',
            life: 0,
            maxLife: 0.62,
            gravity: 90,
            kind: 'spark',
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 42,
          text: `★ ${ev.name.toUpperCase()}`,
          color: '#ffe27a',
          life: 0,
          maxLife: 1.4,
          big: true,
        });
      } else if (ev.k === 'sell') {
        this.texts.push({
          x: ev.x,
          y: ev.y - 24,
          text: `+${ev.refund} ACORNS`,
          color: '#f7d972',
          life: 0,
          maxLife: 0.95,
        });
      } else if (ev.k === 'boom') {
        this.waves.push({
          x: ev.x,
          y: ev.y,
          maxR: Math.max(46, ev.radius * 0.95),
          color: '#ff9038',
          lineWidth: 3.4,
          life: 0,
          maxLife: 0.36,
        });
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          const spd = 55 + (i % 4) * 28;
          this.particles.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.72 - 30,
            size: 4.5 + (i % 3) * 2,
            color:
              i % 3 === 0 ? '#fff0a8' : i % 2 === 0 ? '#ff6a26' : '#ffb838',
            life: 0,
            maxLife: 0.44,
            gravity: 130,
            kind: i % 3 === 1 ? 'smoke' : 'spark',
          });
        }
      } else if (ev.k === 'gust') {
        const ang = Math.atan2(ev.ty - ev.y, ev.tx - ev.x);
        for (let k = 0; k < 3; k++) {
          this.winds.push({
            x: ev.x + Math.cos(ang) * (12 + k * 14),
            y: ev.y - 10 + Math.sin(ang) * (12 + k * 14),
            vx: Math.cos(ang) * (230 + k * 40),
            vy: Math.sin(ang) * (230 + k * 40),
            angle: ang,
            life: -k * 0.04,
            maxLife: 0.34,
            volcanic: ev.volcanic,
          });
        }
        for (let i = 0; i < 12; i++) {
          const spread = ang + ((i - 5.5) / 10) * 0.75;
          const spd = 130 + (i % 3) * 45;
          this.particles.push({
            x: ev.x + Math.cos(ang) * 14,
            y: ev.y - 10 + Math.sin(ang) * 10,
            vx: Math.cos(spread) * spd,
            vy: Math.sin(spread) * spd,
            size: ev.volcanic ? 6.5 : 4.6,
            color: ev.volcanic ? '#e3d5bc' : '#e0faff',
            life: 0,
            maxLife: 0.36,
            kind: 'smoke',
          });
        }
      } else if (ev.k === 'wheek') {
        this.waves.push({
          x: ev.x,
          y: ev.y - 22,
          maxR: ev.gong ? 135 : 88,
          color: ev.gong ? '#ffe066' : '#8cf4ff',
          lineWidth: ev.gong ? 4.2 : 2.8,
          life: 0,
          maxLife: 0.44,
        });
        this.waves.push({
          x: ev.x,
          y: ev.y - 22,
          maxR: ev.gong ? 90 : 54,
          color: '#ffffff',
          lineWidth: 2,
          life: 0,
          maxLife: 0.3,
        });
        this.texts.push({
          x: ev.x,
          y: ev.y - 46,
          text: ev.gong ? 'GONG WHEEEK!' : 'WHEEEK!',
          color: ev.gong ? '#ffe066' : '#9cf8ff',
          life: 0,
          maxLife: 0.72,
          big: ev.gong,
        });
      } else if (ev.k === 'smoke') {
        this.waves.push({
          x: ev.x,
          y: ev.y,
          maxR: 92,
          color: '#e6dcc8',
          lineWidth: 3,
          life: 0,
          maxLife: 0.5,
        });
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          this.particles.push({
            x: ev.x + Math.cos(a) * 20,
            y: ev.y + Math.sin(a) * 14,
            vx: Math.cos(a) * 58,
            vy: Math.sin(a) * 34 - 24,
            size: 10 + (i % 4) * 3,
            color: i % 2 === 0 ? '#f0e7d6' : '#d2c7b2',
            life: 0,
            maxLife: 0.78,
            kind: 'smoke',
          });
        }
      } else if (ev.k === 'move') {
        this.ripples.push({ x: ev.x, y: ev.y, life: 0, color: '#7ef5b8' });
      } else if (ev.k === 'bale') {
        this.texts.push({
          x: ev.x - 125,
          y: ev.y - 34,
          text: 'REVERSE-MAZE HAY BALE!',
          color: '#ffb442',
          life: 0,
          maxLife: 1.3,
          big: true,
        });
      } else if (ev.k === 'ko') {
        this.texts.push({
          x: ev.x,
          y: ev.y - 22,
          text: `+${ev.reward}`,
          color: '#ffe078',
          life: 0,
          maxLife: 0.75,
        });
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2;
          this.particles.push({
            x: ev.x,
            y: ev.y - 10,
            vx: Math.cos(a) * (48 + (i % 3) * 28),
            vy: Math.sin(a) * 42 - 26,
            size: 3.5 + (i % 3) * 1.4,
            color: i % 2 === 0 ? '#f7ce5e' : '#f2ead8',
            life: 0,
            maxLife: 0.42,
            gravity: 115,
            kind: 'spark',
          });
        }
      } else if (ev.k === 'hit') {
        this.texts.push({
          x: ev.x + (Math.random() - 0.5) * 14,
          y: ev.y,
          text: ev.crit ? `${ev.dmg}!` : `${ev.dmg}`,
          color: ev.crit ? '#fff18c' : '#f2d9a8',
          life: 0,
          maxLife: 0.55,
        });
      } else if (ev.k === 'hero-skill') {
        if (ev.hero === 'dora') {
          this.waves.push({
            x: ev.x,
            y: ev.y - 6,
            maxR: 125,
            color: '#ff96b8',
            lineWidth: 3.6,
            life: 0,
            maxLife: 0.48,
          });
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2;
            this.particles.push({
              x: ev.x,
              y: ev.y - 10,
              vx: Math.cos(a) * 95,
              vy: Math.sin(a) * 70 - 25,
              size: 4.5,
              color: i % 2 === 0 ? '#ff98b8' : '#ffe678',
              life: 0,
              maxLife: 0.52,
              kind: 'spark',
            });
          }
          this.texts.push({
            x: ev.x,
            y: ev.y - 44,
            text: 'ACORN BARRAGE!',
            color: '#ffa8c4',
            life: 0,
            maxLife: 1.1,
            big: true,
          });
        } else {
          this.waves.push({
            x: ev.x,
            y: ev.y,
            maxR: 145,
            color: '#ffe278',
            lineWidth: 4.4,
            life: 0,
            maxLife: 0.52,
          });
          this.waves.push({
            x: ev.x,
            y: ev.y,
            maxR: 105,
            color: '#9ad8ff',
            lineWidth: 2.6,
            life: 0,
            maxLife: 0.36,
          });
          this.texts.push({
            x: ev.x,
            y: ev.y - 46,
            text: 'ENZO DUST SLAM!',
            color: '#9ce0ff',
            life: 0,
            maxLife: 1.15,
            big: true,
          });
        }
      } else if (ev.k === 'boss-gale') {
        this.waves.push({
          x: ev.x,
          y: ev.y - 20,
          maxR: 195,
          color: '#ff5c44',
          lineWidth: 4.8,
          life: 0,
          maxLife: 0.62,
        });
        for (let i = 0; i < 20; i++) {
          const a = (i / 20) * Math.PI * 2;
          this.particles.push({
            x: ev.x,
            y: ev.y - 24,
            vx: Math.cos(a) * (110 + (i % 3) * 40),
            vy: Math.sin(a) * 90,
            size: 5.5,
            color: i % 2 === 0 ? '#ff6c3a' : '#584b44',
            life: 0,
            maxLife: 0.58,
            kind: 'spark',
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 86,
          text: ev.phase === 2 ? 'CONDOR FINAL GALE!' : 'IRON GALE SHRIEK!',
          color: '#ff7056',
          life: 0,
          maxLife: 1.35,
          big: true,
        });
      } else if (ev.k === 'breach') {
        this.waves.push({
          x: ev.x,
          y: ev.y,
          maxR: 64,
          color: '#ff5247',
          lineWidth: 4,
          life: 0,
          maxLife: 0.45,
        });
        this.texts.push({
          x: ev.x - 46,
          y: ev.y - 24,
          text: `-${ev.cost} LANTERN!`,
          color: '#ff6058',
          life: 0,
          maxLife: 1.25,
          big: true,
        });
      }
    }
  }

  private drawFeatheredBolt(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    rose: boolean,
    harpoon: boolean,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    // Subtle motion streak behind bolt
    ctx.strokeStyle = rose
      ? 'rgba(255, 168, 198, 0.5)'
      : harpoon
        ? 'rgba(255, 224, 102, 0.65)'
        : 'rgba(255, 240, 178, 0.45)';
    ctx.lineWidth = harpoon ? 3.5 : 2.2;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-4, 0);
    ctx.stroke();

    // Timber shaft
    ctx.strokeStyle = INK;
    ctx.lineWidth = harpoon ? 4.2 : 3.2;
    ctx.beginPath();
    ctx.moveTo(-10, 0);
    ctx.lineTo(10, 0);
    ctx.stroke();

    ctx.strokeStyle = harpoon ? '#ffe070' : '#d8a65a';
    ctx.lineWidth = harpoon ? 2.2 : 1.6;
    ctx.beginPath();
    ctx.moveTo(-9, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();

    // Broadhead tip
    ctx.fillStyle = rose ? '#ff94b8' : harpoon ? '#fff4b8' : '#e6ebf2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(6, -3.6);
    ctx.lineTo(6, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Fletching feathers
    ctx.fillStyle = rose ? '#ff85b0' : '#f2c85c';
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(-15, -4);
    ctx.lineTo(-7, -2);
    ctx.lineTo(-7, 2);
    ctx.lineTo(-15, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawFlamingPinecone(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rot: number,
    sunburst: boolean,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    // Warm flame aura
    const auraR = sunburst ? 19 : 14;
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, auraR);
    grad.addColorStop(0, '#fff4b0');
    grad.addColorStop(
      0.5,
      sunburst ? 'rgba(255, 190, 48, 0.85)' : 'rgba(255, 114, 38, 0.85)',
    );
    grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    // Rotating pinecone shell core
    ctx.rotate(rot);
    ctx.fillStyle = sunburst ? '#f2b832' : '#9c5222';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      sunburst ? 9 : 7.5,
      sunburst ? 7 : 5.8,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();

    // Crosshatch scales
    ctx.strokeStyle = '#ffd56e';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-4, -3);
    ctx.lineTo(4, 3);
    ctx.moveTo(-4, 3);
    ctx.lineTo(4, -3);
    ctx.stroke();
    ctx.restore();
  }

  private drawAmbientAtmosphere(
    ctx: CanvasRenderingContext2D,
    g: Game,
    time: number,
  ): void {
    if (g.mapId === 'courtyard') {
      // Soft glowing corner brazier & east sanctuary torch flicker
      const flicker =
        0.88 + Math.sin(time * 9.5) * 0.08 + Math.cos(time * 17) * 0.04;
      const lamps = [
        { x: 108, y: 50, r: 65 },
        { x: 1172, y: 50, r: 65 },
        { x: 108, y: 668, r: 65 },
        { x: 1172, y: 668, r: 65 },
        { x: 1150, y: 360, r: 125 },
      ];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const lp of lamps) {
        const gr = ctx.createRadialGradient(
          lp.x,
          lp.y,
          4,
          lp.x,
          lp.y,
          lp.r * flicker,
        );
        gr.addColorStop(0, 'rgba(255, 198, 86, 0.24)');
        gr.addColorStop(1, 'rgba(255, 156, 42, 0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, lp.r * flicker, 0, Math.PI * 2);
        ctx.fill();
      }
      // Twilight golden fireflies
      for (let i = 0; i < 20; i++) {
        const m = this.motes[i];
        const fx = (m.x + time * m.vx + WORLD_W * 4) % WORLD_W;
        const fy =
          (m.y + Math.sin(time * 1.4 + m.phase) * 24 + WORLD_H) % WORLD_H;
        const glow = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(time * 3.2 + m.phase));
        ctx.fillStyle = `rgba(255, 232, 128, ${glow * 0.72})`;
        ctx.beginPath();
        ctx.arc(fx, fy, m.size * 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(255, 252, 214, ${glow})`;
        ctx.beginPath();
        ctx.arc(fx, fy, m.size * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (g.mapId === 'falls') {
      // Shimmering waterfall spray at painted canyon falls (x~565, y~215) + golden-hour sun motes
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const t = (time * 0.8 + i * 0.21) % 1;
        const mx = 535 + Math.sin(i * 2.7 + time * 2) * 34 + t * 22;
        const my = 225 - t * 38;
        ctx.fillStyle = `rgba(255, 250, 236, ${(1 - t) * 0.34})`;
        ctx.beginPath();
        ctx.arc(mx, my, 8 + t * 14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 18; i++) {
        const m = this.motes[i];
        const fx = (m.x + time * 16 + WORLD_W) % WORLD_W;
        const fy =
          (m.y + Math.sin(time * 1.2 + m.phase) * 16 + WORLD_H) % WORLD_H;
        ctx.fillStyle = 'rgba(255, 228, 152, 0.32)';
        ctx.beginPath();
        ctx.arc(fx, fy, m.size * 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (g.mapId === 'summit') {
      // Diagonal silver storm rain streaks + subtle splashing ripples on courtyard flagstones
      ctx.save();
      ctx.strokeStyle = 'rgba(196, 220, 255, 0.26)';
      ctx.lineWidth = 1.25;
      for (let i = 0; i < 36; i++) {
        const m = this.motes[i];
        const rx = (((m.x - time * 260) % WORLD_W) + WORLD_W) % WORLD_W;
        const ry = (((m.y + time * 580) % WORLD_H) + WORLD_H) % WORLD_H;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 10, ry + 22);
        ctx.stroke();
      }
      // Corner torch flicker on summit bastions
      const fl = 0.86 + Math.sin(time * 13) * 0.12;
      ctx.globalCompositeOperation = 'lighter';
      for (const lp of [
        { x: 266, y: 84 },
        { x: 1052, y: 82 },
        { x: 118, y: 582 },
        { x: 1170, y: 584 },
      ]) {
        const gr = ctx.createRadialGradient(lp.x, lp.y, 3, lp.x, lp.y, 58 * fl);
        gr.addColorStop(0, 'rgba(255, 184, 68, 0.32)');
        gr.addColorStop(1, 'rgba(255, 120, 24, 0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 58 * fl, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  render(
    canvas: HTMLCanvasElement,
    g: Game,
    ui: SceneOverlayState,
    time: number,
    dt: number,
  ): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(320, Math.floor(canvas.clientWidth));
    const ch = Math.max(240, Math.floor(canvas.clientHeight));
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Track newly placed structures for elastic spring pop-in animation
    g.structures.forEach((_, key) => {
      const prev = this.popTimers.get(key);
      if (prev === undefined) {
        this.popTimers.set(key, 0);
      } else if (prev < 1) {
        this.popTimers.set(key, Math.min(1, prev + dt * 3.1));
      }
    });
    for (const key of this.popTimers.keys()) {
      if (!g.structures.has(key)) this.popTimers.delete(key);
    }

    // Step visual FX
    if (g.mapId === 'summit' && Math.random() < dt * 0.22) {
      this.stormFlash = 1;
    }
    this.stormFlash = Math.max(0, this.stormFlash - dt * 2.6);

    // Emit boulder trail sparks, Capybara rising steam, running hero dust & burning raider embers
    for (const b of g.boulders) {
      if (Math.random() < dt * 52) {
        this.particles.push({
          x: b.x + (Math.random() - 0.5) * 20,
          y: b.y - 6,
          vx: (Math.random() - 0.5) * 50,
          vy: -42 - Math.random() * 40,
          size: 4.5 + Math.random() * 4,
          color: Math.random() > 0.38 ? '#ff6b26' : '#ffe066',
          life: 0,
          maxLife: 0.36,
          kind: 'spark',
        });
      }
    }
    g.structures.forEach((st) => {
      if (st.kind === 'capybara' && Math.random() < dt * 5.2) {
        const pt = cellCenter(g.map, st.c, st.r);
        this.particles.push({
          x: pt.x + (Math.random() - 0.5) * 24,
          y: pt.y - 28,
          vx: (Math.random() - 0.5) * 10,
          vy: -20 - Math.random() * 14,
          size: 5.5 + Math.random() * 4,
          color: st.evo === 'B' ? '#d9bc96' : '#f7f5eb',
          life: 0,
          maxLife: 0.95,
          kind: 'smoke',
        });
      }
    });
    for (const h of [g.dora, g.enzo]) {
      if (h.moving && Math.random() < dt * 16) {
        this.particles.push({
          x: h.x - h.facing * 8,
          y: h.y + 2,
          vx: -h.facing * (12 + Math.random() * 16),
          vy: -8 - Math.random() * 10,
          size: 3.5 + Math.random() * 2.2,
          color: '#e0d3b8',
          life: 0,
          maxLife: 0.34,
          kind: 'smoke',
        });
      }
    }
    for (const f of g.foes) {
      if (!f.alive) continue;
      if (f.burn > 0 && Math.random() < dt * 14) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 16,
          y: f.y - 16,
          vx: (Math.random() - 0.5) * 16,
          vy: -32 - Math.random() * 22,
          size: 3.4 + Math.random() * 2.5,
          color: Math.random() > 0.4 ? '#ff7024' : '#ffe066',
          life: 0,
          maxLife: 0.32,
          kind: 'spark',
        });
      }
      if (!f.air && !f.engagedByEnzo && f.stun <= 0 && Math.random() < dt * 5) {
        this.particles.push({
          x: f.x - f.facing * 10,
          y: f.y + 3,
          vx: -f.facing * 10,
          vy: -6,
          size: 2.8,
          color: 'rgba(218, 202, 174, 0.7)',
          life: 0,
          maxLife: 0.28,
          kind: 'smoke',
        });
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        this.particles.splice(i, 1);
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.gravity) pt.vy += pt.gravity * dt;
      }
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      this.waves[i].life += dt;
      if (this.waves[i].life >= this.waves[i].maxLife) this.waves.splice(i, 1);
    }
    for (let i = this.winds.length - 1; i >= 0; i--) {
      const w = this.winds[i];
      w.life += dt;
      if (w.life >= 0) {
        w.x += w.vx * dt;
        w.y += w.vy * dt;
      }
      if (w.life >= w.maxLife) this.winds.splice(i, 1);
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const tx = this.texts[i];
      tx.life += dt;
      tx.y -= 30 * dt;
      if (tx.life >= tx.maxLife) this.texts.splice(i, 1);
    }
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      this.ripples[i].life += dt;
      if (this.ripples[i].life >= 0.52) this.ripples.splice(i, 1);
    }

    // Clear full backing buffer with deep sanctuary night tone (for letterbox margins if non-16:9)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0e131f';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Apply uniform aspect-preserving 16:9 viewport transform!
    const vp = this.computeViewport(cw, ch);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(vp.offsetX, vp.offsetY);
    ctx.scale(vp.scale, vp.scale);

    // Clip cleanly to the 1280x720 world stage
    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.clip();

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (g.shake > 0.01) {
      ctx.translate(
        (Math.random() - 0.5) * g.shake * 10,
        (Math.random() - 0.5) * g.shake * 10,
      );
    }

    // 1. Hand-painted 16:9 Sanctuary Courtyard background
    const bg = getWhiskerwatchArt(g.map.artKey);
    if (bg) {
      ctx.drawImage(bg, 0, 0, WORLD_W, WORLD_H);
    } else {
      ctx.fillStyle = '#1b2438';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    if (this.stormFlash > 0.05) {
      ctx.fillStyle = `rgba(218, 232, 255, ${this.stormFlash * 0.24})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    const { map } = g;

    // 2. Subtle warm buildable tile grid ONLY when holding a build blueprint
    if (ui.buildTool && (g.state === 'READY' || g.state === 'WAVE')) {
      ctx.save();
      ctx.strokeStyle = 'rgba(252, 238, 198, 0.22)';
      ctx.lineWidth = 1;
      for (let c = 0; c <= map.cols; c++) {
        const x = map.gridX + c * map.tileW;
        ctx.beginPath();
        ctx.moveTo(x, map.gridY);
        ctx.lineTo(x, map.gridY + map.rows * map.tileH);
        ctx.stroke();
      }
      for (let r = 0; r <= map.rows; r++) {
        const y = map.gridY + r * map.tileH;
        ctx.beginPath();
        ctx.moveTo(map.gridX, y);
        ctx.lineTo(map.gridX + map.cols * map.tileW, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. Pulsing Entry Gate markers & East Sanctuary pulse
    if (g.state !== 'TITLE') {
      const pulse = 0.86 + Math.sin(time * 4.5) * 0.14;
      for (const sp of map.spawns) {
        const pt = cellCenter(map, sp.c, sp.r);
        ctx.save();
        ctx.fillStyle = 'rgba(186, 46, 32, 0.26)';
        ctx.strokeStyle = 'rgba(255, 206, 132, 0.7)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 15 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe3a6';
        ctx.font = '700 12px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('▸', pt.x + 1, pt.y + 4);
        ctx.restore();
      }

      // Diegetic East Sanctuary Lantern Pips (physically dim when raiders breach!)
      const gTop = cellCenter(map, map.goals[0].c, map.goals[0].r);
      const gBot = cellCenter(
        map,
        map.goals[map.goals.length - 1].c,
        map.goals[map.goals.length - 1].r,
      );
      const gx = gTop.x + map.tileW * 0.44;
      const gyMid = (gTop.y + gBot.y) * 0.5;
      const litPips = Math.ceil((g.lives / Math.max(1, g.maxLives)) * 5);
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const ly = gyMid + (i - 2) * 18;
        const lit = i < litPips;
        if (lit) {
          const fl = 0.85 + Math.sin(time * 8 + i * 1.3) * 0.15;
          ctx.fillStyle = `rgba(255, 206, 92, ${0.42 * fl})`;
          ctx.beginPath();
          ctx.arc(gx, ly, 9.5 * fl, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = lit ? '#ffe278' : '#332820';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(gx, ly, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Live Dynamic RTS Enemy Flow Routes (re-routes smoothly as you hover or build!)
    if (g.state !== 'TITLE') {
      const activeFlow =
        ui.previewFlow && ui.previewFlow.valid ? ui.previewFlow : g.flow;
      const isPreview = Boolean(ui.previewFlow && ui.previewFlow.valid);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      // Soft dark under-stroke for crisp contrast over sunlit flagstones
      ctx.strokeStyle = 'rgba(20, 14, 8, 0.34)';
      ctx.lineWidth = isPreview ? 6.8 : 5.4;
      ctx.setLineDash([7, 11]);
      ctx.lineDashOffset = -time * 52;
      for (const route of activeFlow.routes) {
        if (route.length < 2) continue;
        ctx.beginPath();
        route.forEach((pt, idx) =>
          idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y),
        );
        ctx.stroke();
      }
      ctx.strokeStyle = isPreview
        ? 'rgba(126, 245, 184, 0.94)'
        : 'rgba(255, 224, 128, 0.78)';
      ctx.lineWidth = isPreview ? 4.0 : 3.0;
      for (const route of activeFlow.routes) {
        if (route.length < 2) continue;
        ctx.beginPath();
        route.forEach((pt, idx) =>
          idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y),
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    // 5. Capybara Steaming Aura Rings + Golden Haste Synergy Tethers + Bubbling Sap Pools
    g.structures.forEach((st) => {
      if (st.kind !== 'capybara') return;
      const pt = cellCenter(map, st.c, st.r);
      const r = st.evo === 'A' ? 195 : BUILD_DEFS.capybara.range;
      ctx.save();
      const gRad = ctx.createRadialGradient(pt.x, pt.y, 12, pt.x, pt.y, r);
      gRad.addColorStop(
        0,
        st.evo === 'B'
          ? 'rgba(176, 126, 68, 0.28)'
          : 'rgba(136, 236, 214, 0.25)',
      );
      gRad.addColorStop(1, 'rgba(136, 236, 214, 0)');
      ctx.fillStyle = gRad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle =
        st.evo === 'B' ? 'rgba(224, 174, 96, 0.5)' : 'rgba(148, 244, 224, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -time * 18;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.stroke();

      // Golden synergy link lines to every buffed rodent tower inside the hot-spring aura!
      ctx.setLineDash([]);
      g.structures.forEach((other) => {
        if (
          other === st ||
          other.kind === 'wall' ||
          other.kind === 'capybara'
        ) {
          return;
        }
        const opt = cellCenter(map, other.c, other.r);
        if (Math.hypot(opt.x - pt.x, opt.y - pt.y) <= r) {
          ctx.strokeStyle = 'rgba(255, 226, 126, 0.44)';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(opt.x, opt.y);
          ctx.stroke();
          // Traveling golden haste spark along synergy tether
          const u = (time * 0.9 + (other.c * 0.17 + other.r * 0.23)) % 1;
          ctx.fillStyle = '#fff0a6';
          ctx.beginPath();
          ctx.arc(
            pt.x + (opt.x - pt.x) * u,
            pt.y + (opt.y - pt.y) * u,
            3.2,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      });
      ctx.restore();
    });

    for (const s of g.saps) {
      const a = Math.min(1, (1 - s.life / s.maxLife) * 2);
      ctx.save();
      ctx.globalAlpha = a * 0.86;
      const grad = ctx.createRadialGradient(s.x, s.y, 4, s.x, s.y, s.r);
      grad.addColorStop(0, '#ffe478');
      grad.addColorStop(0.55, '#f07822');
      grad.addColorStop(1, 'rgba(214, 72, 20, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      // Animated sizzling sap bubbles
      for (let b = 0; b < 3; b++) {
        const bp = (time * 1.9 + b * 0.37 + s.x * 0.01) % 1;
        const bx = s.x + Math.cos(b * 2.3 + s.y) * s.r * 0.45;
        const by = s.y + Math.sin(b * 2.3 + s.x) * s.r * 0.35;
        ctx.strokeStyle = `rgba(255, 240, 172, ${(1 - bp) * 0.8})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, 2.5 + bp * 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Hand-Crafted Faceted Storybook Boulders (blended seamlessly with each biome's palette)
    for (const rk of map.rocks) {
      const pt = cellCenter(map, rk.c, rk.r);
      const baseTone =
        g.mapId === 'falls'
          ? '#8b5c3d'
          : g.mapId === 'summit'
            ? '#495368'
            : '#62685b';
      const darkTone =
        g.mapId === 'falls'
          ? '#5c3923'
          : g.mapId === 'summit'
            ? '#2f3646'
            : '#40453c';
      const lightTone =
        g.mapId === 'falls'
          ? '#bd8552'
          : g.mapId === 'summit'
            ? '#74829c'
            : '#8c9480';
      const mossTone =
        g.mapId === 'falls'
          ? '#8fa247'
          : g.mapId === 'summit'
            ? '#52706b'
            : '#6c8d45';

      ctx.save();
      ctx.translate(pt.x, pt.y);
      // Soft grounded shadow
      ctx.fillStyle = 'rgba(12, 8, 5, 0.42)';
      ctx.beginPath();
      ctx.ellipse(2, 14, 24, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main faceted rock silhouette
      ctx.fillStyle = baseTone;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-21, 9);
      ctx.lineTo(-22, -2);
      ctx.lineTo(-14, -14);
      ctx.lineTo(1, -17);
      ctx.lineTo(16, -11);
      ctx.lineTo(22, 4);
      ctx.lineTo(15, 13);
      ctx.lineTo(-12, 14);
      ctx.closePath();
      ctx.fill();

      // Lower-right shaded rock facet
      ctx.fillStyle = darkTone;
      ctx.beginPath();
      ctx.moveTo(-8, 13);
      ctx.lineTo(4, -2);
      ctx.lineTo(21, 4);
      ctx.lineTo(15, 13);
      ctx.closePath();
      ctx.fill();

      // Upper-left sunlit beveled stone plane
      ctx.fillStyle = lightTone;
      ctx.beginPath();
      ctx.moveTo(-19, -1);
      ctx.lineTo(-13, -13);
      ctx.lineTo(1, -16);
      ctx.lineTo(4, -4);
      ctx.lineTo(-9, 1);
      ctx.closePath();
      ctx.fill();

      // Crisp storybook ink cracks & outer ink line
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-21, 9);
      ctx.lineTo(-22, -2);
      ctx.lineTo(-14, -14);
      ctx.lineTo(1, -17);
      ctx.lineTo(16, -11);
      ctx.lineTo(22, 4);
      ctx.lineTo(15, 13);
      ctx.lineTo(-12, 14);
      ctx.closePath();
      ctx.stroke();

      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-10, 1);
      ctx.lineTo(4, -3);
      ctx.lineTo(13, 3);
      ctx.moveTo(4, -3);
      ctx.lineTo(2, -13);
      ctx.stroke();

      // Organic moss tuft draping top ridge + small grass blades at base
      ctx.fillStyle = mossTone;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, -11);
      ctx.quadraticCurveTo(-3, -18, 9, -12);
      ctx.quadraticCurveTo(4, -6, -3, -8);
      ctx.quadraticCurveTo(-9, -5, -12, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Tiny companion pebble to the right
      ctx.fillStyle = darkTone;
      ctx.beginPath();
      ctx.ellipse(21, 11, 5.5, 3.6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 7. Hover Build Footprint, Translucent Ghost Sprite, Range & Synergy Preview
    if (
      ui.buildTool &&
      ui.hoverCell &&
      inGrid(map, ui.hoverCell.c, ui.hoverCell.r)
    ) {
      const x = map.gridX + ui.hoverCell.c * map.tileW;
      const y = map.gridY + ui.hoverCell.r * map.tileH;
      const pt = cellCenter(map, ui.hoverCell.c, ui.hoverCell.r);
      const pf = ui.previewFlow;
      const canPlace =
        Boolean(pf && pf.valid) && g.acorns >= BUILD_DEFS[ui.buildTool].cost;
      ctx.save();
      ctx.fillStyle = canPlace
        ? 'rgba(126, 245, 184, 0.26)'
        : 'rgba(235, 74, 74, 0.34)';
      ctx.strokeStyle = canPlace ? '#7ef5b8' : '#ff5c5c';
      ctx.lineWidth = 2.4;
      ctx.fillRect(x + 2, y + 2, map.tileW - 4, map.tileH - 4);
      ctx.strokeRect(x + 2, y + 2, map.tileW - 4, map.tileH - 4);

      if (BUILD_DEFS[ui.buildTool].range > 0) {
        ctx.fillStyle = 'rgba(255, 224, 130, 0.09)';
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.75)';
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BUILD_DEFS[ui.buildTool].range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Translucent ghost preview of the actual painted rodent/haywall sprite!
      const ghostImg = getWhiskerwatchArt(spriteKeyForBuild(ui.buildTool));
      if (ghostImg) {
        const baseH =
          ui.buildTool === 'wall' ? 56 : ui.buildTool === 'capybara' ? 64 : 74;
        const dw = (ghostImg.naturalWidth / ghostImg.naturalHeight) * baseH;
        ctx.globalAlpha = canPlace ? 0.68 : 0.34;
        ctx.drawImage(
          ghostImg,
          pt.x - dw * 0.5,
          pt.y + map.tileH * 0.32 - baseH,
          dw,
          baseH,
        );
        ctx.globalAlpha = 1;
      }

      // Live floating +N TILES or SEALED badge right beside hovered tile
      if (pf) {
        const delta = pf.valid ? pf.pathLen - g.flow.pathLen : -1;
        const label = !pf.valid
          ? 'CANNOT SEAL!'
          : delta > 0
            ? `+${delta} TILES`
            : null;
        if (label) {
          ctx.font = '700 12px "Courier New", monospace';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = INK;
          ctx.strokeText(label, pt.x, y - 6);
          ctx.fillStyle = pf.valid ? '#7ef5b8' : '#ff6b66';
          ctx.fillText(label, pt.x, y - 6);
        }
      }
      ctx.restore();
    }

    // Selected structure range ring
    if (ui.selectedCell) {
      const st = g.structures.get(
        tileKey(ui.selectedCell.c, ui.selectedCell.r),
      );
      if (st && st.kind !== 'wall') {
        const pt = cellCenter(map, st.c, st.r);
        const r =
          st.kind === 'capybara' && st.evo === 'A'
            ? 195
            : BUILD_DEFS[st.kind].range;
        ctx.save();
        ctx.fillStyle = 'rgba(255, 224, 130, 0.11)';
        ctx.strokeStyle = '#ffe070';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([7, 5]);
        ctx.lineDashOffset = -time * 24;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 8. Painted Pet Rodent Towers & Hay-Bale Barricades (depth-sorted by row with rich per-species animation!)
    const structs = [...g.structures.values()].sort((a, b) => a.r - b.r);
    for (const st of structs) {
      const pt = cellCenter(map, st.c, st.r);
      const img = getWhiskerwatchArt(spriteKeyForBuild(st.kind));
      const pop = elasticPop(this.popTimers.get(tileKey(st.c, st.r)) ?? 1);
      const seedOff = st.c * 1.3 + st.r * 2.1;
      const idleBreath =
        st.kind === 'wall' ? 0 : Math.sin(time * 3.4 + seedOff) * 0.024;
      const recoilSquash = st.recoil * 0.13;
      const sx = pop.sx * (1 - idleBreath) * (1 + recoilSquash * 0.85);
      const sy = pop.sy * (1 + idleBreath) * (1 - recoilSquash);

      ctx.save();
      ctx.translate(pt.x, pt.y + map.tileH * 0.32);

      // Grounded shadow
      ctx.fillStyle = 'rgba(12, 8, 5, 0.38)';
      ctx.beginPath();
      ctx.ellipse(0, -4, st.kind === 'wall' ? 24 : 26, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Master Evolution rotating halo underneath evolved rodents
      if (st.evo) {
        ctx.save();
        ctx.strokeStyle = st.evo === 'A' ? '#ffd45c' : '#7cf3ff';
        ctx.lineWidth = 2.8;
        ctx.setLineDash([10, 5]);
        ctx.lineDashOffset = -time * 28;
        ctx.beginPath();
        ctx.ellipse(0, -6, 30, 14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Dora Inspire rose-gold haste ring when Acorn Barrage buffs nearby rodents
      if (
        st.kind !== 'wall' &&
        st.kind !== 'capybara' &&
        g.doraInspireTimer > 0 &&
        Math.hypot(g.dora.x - pt.x, g.dora.y - pt.y) <= 118
      ) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 160, 198, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.ellipse(0, -5, 27 + Math.sin(time * 12) * 2, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Slight attack sway tilt on recoil + directional facing on aiming towers
      const tilt =
        st.kind === 'wall'
          ? 0
          : st.recoil > 0.05
            ? Math.sin(st.recoil * Math.PI) * 0.09
            : st.kind === 'guineapig'
              ? Math.sin(time * 2.8 + seedOff) * 0.025
              : 0;
      const faceDir =
        st.kind === 'chinchilla' || st.kind === 'hamster' ? st.facing : 1;
      ctx.rotate(tilt * faceDir);
      ctx.scale(sx * faceDir, sy);

      const baseH =
        st.kind === 'wall'
          ? 56
          : st.kind === 'capybara'
            ? 64
            : st.evo
              ? 82
              : 74;

      if (img) {
        const dw = (img.naturalWidth / img.naturalHeight) * baseH;
        ctx.drawImage(img, -dw * 0.5, -baseH, dw, baseH);
      }

      // Floating golden Master Evolution star crest above evolved rodents
      if (st.evo) {
        ctx.save();
        ctx.scale(faceDir, 1);
        const crestY = -baseH - 4 + Math.sin(time * 4.5 + seedOff) * 2;
        ctx.font = '700 13px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = INK;
        ctx.strokeText('★', 0, crestY);
        ctx.fillStyle = st.evo === 'A' ? '#ffe066' : '#8cf6ff';
        ctx.fillText('★', 0, crestY);
        ctx.restore();
      }

      // Per-species animated accent overlays ON TOP of the painted sprite!
      if (st.kind === 'gerbil') {
        // Spinning wheel golden kinetic motion arcs (spins 3x faster when firing!)
        const spin = time * (5.2 + st.recoil * 12) + seedOff;
        ctx.save();
        ctx.translate(4, -baseH * 0.54);
        ctx.strokeStyle =
          st.recoil > 0.15
            ? 'rgba(210, 250, 255, 0.82)'
            : 'rgba(255, 224, 134, 0.45)';
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 2; k++) {
          ctx.beginPath();
          ctx.arc(0, 0, 19, spin + k * Math.PI, spin + k * Math.PI + 0.9);
          ctx.stroke();
        }
        ctx.restore();
      } else if (st.kind === 'capybara') {
        // Gentle concentric water ripple inside the cedar tub
        const rp = (time * 0.75 + seedOff) % 1;
        ctx.strokeStyle = `rgba(218, 252, 255, ${(1 - rp) * 0.65})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(
          0,
          -baseH * 0.44,
          10 + rp * 16,
          4 + rp * 6,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      } else if (st.kind === 'guineapig' && st.recoil > 0.15) {
        // Glowing golden chime flare around the hanging brass bell on WHEEEK!
        ctx.fillStyle = `rgba(255, 240, 148, ${st.recoil * 0.7})`;
        ctx.beginPath();
        ctx.arc(14, -baseH * 0.54, 10 + (1 - st.recoil) * 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (
        (st.kind === 'chinchilla' || st.kind === 'hamster') &&
        st.recoil > 0.45
      ) {
        // Crisp muzzle spark flash on shot release
        ctx.fillStyle = `rgba(255, 232, 132, ${(st.recoil - 0.45) * 1.7})`;
        ctx.beginPath();
        ctx.arc(
          st.kind === 'hamster' ? 20 : 18,
          -baseH * 0.58,
          st.kind === 'hamster' ? 12 : 7,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. RTS Ground Move Ripples & Rally Chevron Beacon
    for (const rip of this.ripples) {
      const t = rip.life / 0.52;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = rip.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(rip.x, rip.y, 10 + t * 26, 5 + t * 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      // Downward bounce rally chevron
      const cy = rip.y - 16 - (1 - t) * 10;
      ctx.beginPath();
      ctx.moveTo(rip.x - 6, cy - 5);
      ctx.lineTo(rip.x, cy + 2);
      ctx.lineTo(rip.x + 6, cy - 5);
      ctx.stroke();
      ctx.restore();
    }

    // 10. Free-Roaming Painted Dora & Enzo Heroes with Rotating RTS Selection Rings
    if (g.state !== 'TITLE') {
      for (const h of [g.enzo, g.dora]) {
        const key: WwArtKey =
          h.id === 'dora'
            ? h.moving
              ? 'dora-run'
              : 'dora-idle'
            : h.moving
              ? 'enzo-run'
              : 'enzo-idle';
        const img = getWhiskerwatchArt(key);
        const bob = h.moving
          ? Math.abs(Math.sin(time * 15)) * 5
          : Math.sin(time * 4.2) * 1.8;
        const lean = h.moving ? h.facing * 0.09 : 0;

        ctx.save();
        ctx.translate(h.x, h.y);
        if (h.selected) {
          ctx.save();
          ctx.strokeStyle = '#7ef5b8';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(0, 4, 23, 10.5, 0, 0, Math.PI * 2);
          ctx.stroke();
          // Subtle hero aura ring (Dora speed buff / Enzo melee guard)
          ctx.strokeStyle =
            h.id === 'dora'
              ? 'rgba(255, 152, 176, 0.36)'
              : 'rgba(126, 200, 255, 0.36)';
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 6]);
          ctx.lineDashOffset = -time * 22;
          ctx.beginPath();
          ctx.arc(0, 0, 118, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(12, 8, 5, 0.36)';
        ctx.beginPath();
        ctx.ellipse(0, 4, 15.5, 6.2, 0, 0, Math.PI * 2);
        ctx.fill();

        if (img) {
          const dh = 50;
          const dw = (img.naturalWidth / img.naturalHeight) * dh;
          ctx.save();
          ctx.rotate(lean);
          ctx.scale(h.facing, 1);
          ctx.drawImage(img, -dw * 0.5, -dh + 4 - bob, dw, dh);
          ctx.restore();
        }
        ctx.restore();
      }
    }

    // 11. Painted Raiders & Iron-Winged Condor Boss (with Gait Tilt, Wing-Bank & Status VFX!)
    const sortedFoes = [...g.foes].sort((a, b) =>
      a.air !== b.air ? (a.air ? 1 : -1) : a.y - b.y,
    );
    for (const f of sortedFoes) {
      if (!f.alive) continue;
      const img = getWhiskerwatchArt(`foe-${f.kind}`);
      const targetH =
        f.kind === 'condor'
          ? 128
          : f.kind === 'owl'
            ? 58
            : f.kind === 'armadillo'
              ? 48
              : 50;
      const gaitPhase = time * (f.slow > 0 ? 6.5 : 13) + f.id * 1.7;
      const hover = f.air
        ? Math.sin(time * 7.5 + f.id) * 7.5
        : Math.abs(Math.sin(gaitPhase)) * 3.4;
      const strideTilt = f.air
        ? Math.sin(time * 6 + f.id) * 0.08
        : Math.sin(gaitPhase) * 0.095;
      const kbLean = Math.max(-0.26, Math.min(0.26, f.kbX * -0.0012));

      ctx.save();
      ctx.translate(f.x, f.y);

      // Ground shadow (stays firmly on the courtyard floor while flying foes soar above!)
      const shadowScale = f.air ? 1 - hover * 0.015 : 1 - hover * 0.03;
      ctx.fillStyle = f.air ? 'rgba(10, 7, 5, 0.24)' : 'rgba(10, 7, 5, 0.38)';
      ctx.beginPath();
      ctx.ellipse(
        0,
        f.air ? 34 : 4,
        (f.kind === 'condor' ? 40 : 16) * shadowScale,
        (f.kind === 'condor' ? 12 : 6.2) * shadowScale,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();

      // Citrus slow ring beneath slowed raiders
      if (f.slow > 0) {
        ctx.strokeStyle = 'rgba(136, 240, 218, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 3, 18, 7.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw raider sprite elevated by hover + tilted by gait/knockback
      ctx.save();
      ctx.translate(0, -hover);
      ctx.rotate(strideTilt + kbLean);
      if (img) {
        const w = (img.naturalWidth / img.naturalHeight) * targetH;
        ctx.save();
        ctx.scale(f.facing, 1);
        ctx.drawImage(img, -w * 0.5, -targetH + 6, w, targetH);
        if (f.hitFlash > 0.12) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.68, f.hitFlash * 0.65);
          ctx.drawImage(img, -w * 0.5, -targetH + 6, w, targetH);
        }
        ctx.restore();
      }

      // Iron-Winged Condor pulsing glowing eye ember aura
      if (f.kind === 'condor') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const eyePulse = 0.7 + Math.sin(time * 10) * 0.3;
        const ex = f.facing * 24;
        const ey = -targetH * 0.72;
        const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 16 * eyePulse);
        eg.addColorStop(0, 'rgba(255, 190, 60, 0.9)');
        eg.addColorStop(1, 'rgba(255, 80, 20, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, ey, 16 * eyePulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Stun / Blind orbiting golden dizzy stars above head
      if (f.stun > 0 || f.blind > 0) {
        for (let s = 0; s < 3; s++) {
          const sa = time * 6.5 + (s * Math.PI * 2) / 3;
          ctx.fillStyle = f.stun > 0 ? '#ffe66d' : '#e6dcc8';
          ctx.beginPath();
          ctx.arc(
            Math.cos(sa) * 14,
            -targetH - 2 + Math.sin(sa) * 4,
            3,
            0,
            Math.PI * 2,
          );
          ctx.fill();
        }
      }

      // Crisp HP bar + silver Armor Shield pip for armored raiders
      if (f.hp < f.maxHp && f.kind !== 'condor') {
        const bw = 36;
        ctx.fillStyle = INK;
        ctx.fillRect(-bw / 2, -targetH - 6, bw, 5.5);
        ctx.fillStyle = f.burn > 0 ? '#ff7d2e' : '#e24a3e';
        ctx.fillRect(
          -bw / 2 + 1,
          -targetH - 5,
          (bw - 2) * Math.max(0, f.hp / f.maxHp),
          3.5,
        );
      }
      if (f.armor >= 0.15 && f.kind !== 'condor') {
        const sx = 23;
        const sy = -targetH - 4;
        ctx.fillStyle = '#c8d4e0';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 4);
        ctx.lineTo(sx + 4.5, sy - 2.5);
        ctx.lineTo(sx + 3.5, sy + 2.5);
        ctx.lineTo(sx, sy + 5);
        ctx.lineTo(sx - 3.5, sy + 2.5);
        ctx.lineTo(sx - 4.5, sy - 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
    }

    // 12. Reverse-Maze Rotating Blazing Hay-Bale Boulders (uses painted haywall texture!)
    const hayImg = getWhiskerwatchArt('prop-haywall');
    for (const b of g.boulders) {
      ctx.save();
      ctx.translate(b.x, b.y - 10);
      // Outer fire halo
      const fg = ctx.createRadialGradient(0, 0, 12, 0, 0, 34);
      fg.addColorStop(0, 'rgba(255, 224, 110, 0.85)');
      fg.addColorStop(0.55, 'rgba(255, 96, 26, 0.72)');
      fg.addColorStop(1, 'rgba(255, 60, 16, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();

      // Rotating painted hay-bale core clipped in circular roller silhouette
      ctx.save();
      ctx.rotate(b.rot);
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.clip();
      if (hayImg) {
        ctx.drawImage(hayImg, -26, -26, 52, 52);
      } else {
        ctx.fillStyle = '#e0a234';
        ctx.fillRect(-22, -22, 44, 44);
      }
      ctx.restore();

      ctx.strokeStyle = '#ff6a22';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 13. Hand-Crafted Projectiles, Shockwaves, Wind Gust Crescents & Forked Chain Lightning
    for (const p of g.projectiles) {
      if (p.t < 0) continue;
      const ang = Math.atan2(p.ty - p.sy, p.tx - p.sx);
      if (p.kind === 'mortar' || p.kind === 'sunburst') {
        this.drawFlamingPinecone(
          ctx,
          p.x,
          p.y,
          time * 12 + p.sx,
          p.kind === 'sunburst',
        );
      } else {
        this.drawFeatheredBolt(
          ctx,
          p.x,
          p.y,
          ang,
          p.kind === 'dora-bolt',
          p.kind === 'harpoon',
        );
      }
    }

    // Expanding shockwaves (build rings, mortar blasts, WHEEEK sonic ripples, evolution bursts)
    for (const sw of this.waves) {
      const u = sw.life / sw.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - u);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * (1 - u * 0.55);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, 8 + u * sw.maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Gerbil Turbine sweeping wind crescents
    for (const w of this.winds) {
      if (w.life < 0) continue;
      const u = w.life / w.maxLife;
      ctx.save();
      ctx.translate(w.x, w.y);
      ctx.rotate(w.angle);
      ctx.globalAlpha = (1 - u) * 0.85;
      ctx.strokeStyle = w.volcanic ? '#e8d6b8' : '#d6fbff';
      ctx.lineWidth = 3.2 * (1 - u * 0.4);
      ctx.beginPath();
      ctx.arc(-8, 0, 14 + u * 18, -0.85, 0.85);
      ctx.stroke();
      ctx.restore();
    }

    // Jagged crackling chain-lightning bolts with bright white core
    for (const bolt of g.bolts) {
      const a = 1 - bolt.life / bolt.maxLife;
      const jagged: { x: number; y: number }[] = [];
      for (let s = 0; s < bolt.pts.length - 1; s++) {
        const p0 = bolt.pts[s];
        const p1 = bolt.pts[s + 1];
        const dx = p1.x - p0.x;
        const dy = p1.y - p0.y;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len;
        const ny = dx / len;
        const segs = Math.max(3, Math.min(7, Math.floor(len / 34)));
        if (s === 0) jagged.push(p0);
        for (let k = 1; k < segs; k++) {
          const u = k / segs;
          const jitter =
            Math.sin(time * 42 + s * 7 + k * 4.3) *
            11 *
            (1 - Math.abs(u - 0.5) * 1.4);
          jagged.push({
            x: p0.x + dx * u + nx * jitter,
            y: p0.y + dy * u + ny * jitter,
          });
        }
        jagged.push(p1);
      }

      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#141c2b';
      ctx.lineWidth = 6.2;
      ctx.beginPath();
      jagged.forEach((pt, idx) =>
        idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y),
      );
      ctx.stroke();
      ctx.strokeStyle = bolt.color;
      ctx.lineWidth = 3.4;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      for (const pt of bolt.pts) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4 * a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Particles
    for (const pt of this.particles) {
      const a = 1 - pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.kind === 'smoke' ? a * 0.65 : a);
      ctx.fillStyle = pt.color;
      const rad =
        pt.kind === 'smoke'
          ? pt.size * (0.7 + (1 - a) * 0.75)
          : pt.size * (0.35 + a * 0.65);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(0.8, rad), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Living Biome Atmosphere (Twilight Fireflies / Waterfall Mist / Storm Rain)
    this.drawAmbientAtmosphere(ctx, g, time);

    // Floating Comic / Ledger Callouts
    for (const tx of this.texts) {
      const a = 1 - tx.life / tx.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = tx.big
        ? '700 15px Georgia, serif'
        : '700 13px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = INK;
      ctx.strokeText(tx.text, tx.x, tx.y);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, tx.x, tx.y);
      ctx.restore();
    }

    // 14. RTS Drag-Select Marquee Box
    if (ui.dragBox.active) {
      const x = Math.min(ui.dragBox.x0, ui.dragBox.x1);
      const y = Math.min(ui.dragBox.y0, ui.dragBox.y1);
      const w = Math.abs(ui.dragBox.x1 - ui.dragBox.x0);
      const h = Math.abs(ui.dragBox.y1 - ui.dragBox.y0);
      ctx.save();
      ctx.fillStyle = 'rgba(126, 245, 184, 0.16)';
      ctx.strokeStyle = '#7ef5b8';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    ctx.restore();
  }
}
