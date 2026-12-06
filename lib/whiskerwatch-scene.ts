/**
 * Whiskerwatch: Rodent Bastion — Hand-Painted Storybook 2.5D Canvas Renderer
 *
 * - True foot-Y depth sorting interleaving rocks, barricades, rodent towers, heroes, boulders & raiders
 * - Smooth rounded quadratic-spline enemy paths with gliding warm chevrons (no wireframe dashed lines)
 * - Comic tumble-poof KO animations & gleaming golden acorns arcing toward the Acorn medallion
 * - Parabolic mortar ground shadows, cannon barrel smoke rings, and fading scorch decals
 * - Wingbeat squash-stretch & drifting feathers on Owls/Condor, gallop stretch on Foxes/Armadillos
 * - Per-species tower anticipation/recoil, comic rounded "WHEEEK!" speech bubbles, jagged lightning,
 *   Gerbil cyclone ribbons & leaves, Capybara steam & synergy tethers, and living Title Screen diorama
 */

import {
  ANIM_FRAME_COUNTS,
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
  type FoeKind,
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
  rot?: number;
  vrot?: number;
  kind?: 'dot' | 'spark' | 'smoke' | 'leaf' | 'feather';
}

interface Shockwave {
  x: number;
  y: number;
  maxR: number;
  color: string;
  lineWidth: number;
  life: number;
  maxLife: number;
  flat?: boolean;
}

interface SmokeRing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface ScorchDecal {
  x: number;
  y: number;
  r: number;
  life: number;
  maxLife: number;
}

interface DyingFoe {
  kind: FoeKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  spin: number;
  life: number;
  maxLife: number;
}

interface FlyingAcorn {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  life: number;
  maxLife: number;
  arcH: number;
}

interface SpeechBubble {
  x: number;
  y: number;
  text: string;
  accent: string;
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

interface QuillShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  color: string;
  life: number;
  maxLife: number;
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

interface YDrawable {
  y: number;
  draw: () => void;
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
  const sy = 1 + wave * 0.34 - (1 - p) * 0.28;
  const sx = 1 - wave * 0.24 + (1 - p) * 0.16;
  return { sx: Math.max(0.55, sx), sy: Math.max(0.55, sy) };
}

function sampleSmoothSpline(
  pts: Array<{ x: number; y: number }>,
): Array<{ x: number; y: number }> {
  if (pts.length <= 2) return pts;
  const out: Array<{ x: number; y: number }> = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const m0 = { x: (prev.x + curr.x) * 0.5, y: (prev.y + curr.y) * 0.5 };
    const m1 = { x: (curr.x + next.x) * 0.5, y: (curr.y + next.y) * 0.5 };
    const steps = 4;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const iu = 1 - u;
      out.push({
        x: iu * iu * m0.x + 2 * iu * u * curr.x + u * u * m1.x,
        y: iu * iu * m0.y + 2 * iu * u * curr.y + u * u * m1.y,
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export class WhiskerwatchScene {
  private particles: Particle[] = [];
  private waves: Shockwave[] = [];
  private smokeRings: SmokeRing[] = [];
  private scorches: ScorchDecal[] = [];
  private dyingFoes: DyingFoe[] = [];
  private flyingAcorns: FlyingAcorn[] = [];
  private bubbles: SpeechBubble[] = [];
  private winds: WindArc[] = [];
  private quills: QuillShard[] = [];
  private texts: FloatText[] = [];
  private ripples: MoveRipple[] = [];
  private popTimers = new Map<string, number>();
  private wheelPhases = new Map<string, number>();
  private doraActionTimer = 0;
  private enzoActionTimer = 0;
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
    this.smokeRings = [];
    this.scorches = [];
    this.dyingFoes = [];
    this.flyingAcorns = [];
    this.bubbles = [];
    this.winds = [];
    this.quills = [];
    this.texts = [];
    this.ripples = [];
    this.popTimers.clear();
    this.wheelPhases.clear();
    this.doraActionTimer = 0;
    this.enzoActionTimer = 0;
    this.stormFlash = 0;
  }

  private drawStripFrame(
    ctx: CanvasRenderingContext2D,
    stripKey: WwArtKey,
    fallbackKey: WwArtKey,
    frameIdx: number,
    targetH: number,
    yBottom: number,
  ): void {
    const strip = getWhiskerwatchArt(stripKey);
    const count = ANIM_FRAME_COUNTS[stripKey] ?? 1;
    if (strip && count > 1) {
      const fw = strip.naturalWidth / count;
      const fh = strip.naturalHeight;
      const idx = ((Math.floor(frameIdx) % count) + count) % count;
      const dw = (fw / fh) * targetH;
      ctx.drawImage(
        strip,
        idx * fw,
        0,
        fw,
        fh,
        -dw * 0.5,
        yBottom - targetH,
        dw,
        targetH,
      );
      return;
    }
    const img = getWhiskerwatchArt(fallbackKey);
    if (img) {
      const dw = (img.naturalWidth / img.naturalHeight) * targetH;
      ctx.drawImage(img, -dw * 0.5, yBottom - targetH, dw, targetH);
    }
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
          flat: true,
        });
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2;
          const spd = 45 + (i % 3) * 28;
          this.particles.push({
            x: ev.x,
            y: ev.y + 4,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.55 - 28,
            size: 3.2 + (i % 3) * 1.4,
            color: i % 2 === 0 ? '#f6d878' : '#e6d3ad',
            life: 0,
            maxLife: 0.44,
            gravity: 135,
            rot: a,
            vrot: 6,
            kind: i % 3 === 0 ? 'leaf' : 'dot',
          });
        }
        if (ev.delta > 0) {
          this.texts.push({
            x: ev.x,
            y: ev.y - 36,
            text: `+${ev.delta} PATH`,
            color: '#88f7bf',
            life: 0,
            maxLife: 1.0,
            big: true,
          });
        }
      } else if (ev.k === 'deny') {
        this.texts.push({
          x: ev.x,
          y: ev.y - 22,
          text: ev.reason,
          color: '#ff7066',
          life: 0,
          maxLife: 0.9,
        });
      } else if (ev.k === 'upgrade') {
        const isApex = ev.tier === 4;
        this.waves.push({
          x: ev.x,
          y: ev.y,
          maxR: isApex ? 82 : 58,
          color: isApex ? '#ffe066' : '#d6e8ff',
          lineWidth: isApex ? 4.2 : 3,
          life: 0,
          maxLife: 0.48,
          flat: true,
        });
        for (let i = 0; i < (isApex ? 24 : 14); i++) {
          const a = (i / (isApex ? 24 : 14)) * Math.PI * 2;
          this.particles.push({
            x: ev.x,
            y: ev.y - 10,
            vx: Math.cos(a) * (58 + (i % 3) * 24),
            vy: Math.sin(a) * 48 - 38,
            size: 3.6 + (i % 3) * 1.4,
            color: isApex
              ? i % 2 === 0
                ? '#ffe478'
                : '#fff8d4'
              : i % 2 === 0
                ? '#c8e4ff'
                : '#88f7bf',
            life: 0,
            maxLife: 0.56,
            gravity: 110,
            kind: 'spark',
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 44,
          text: isApex ? `★★★ ${ev.label}` : `▲ ${ev.label}`,
          color: isApex ? '#ffe885' : '#cce8ff',
          life: 0,
          maxLife: 1.25,
          big: true,
        });
      } else if (ev.k === 'quills') {
        const ringColor = ev.steel
          ? '#d6e6ff'
          : ev.ember
            ? '#ff9238'
            : '#f0df78';
        this.waves.push({
          x: ev.x,
          y: ev.y + 4,
          maxR: ev.steel ? 155 : 122,
          color: ringColor,
          lineWidth: 2.6,
          life: 0,
          maxLife: 0.28,
          flat: true,
        });
        for (let q = 0; q < ev.count; q++) {
          const ang = (q / ev.count) * Math.PI * 2 + 0.14;
          const spd = ev.steel ? 430 : 360;
          this.quills.push({
            x: ev.x + Math.cos(ang) * 12,
            y: ev.y + Math.sin(ang) * 8,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            angle: ang,
            color: ringColor,
            life: 0,
            maxLife: 0.34,
          });
        }
      } else if (ev.k === 'income') {
        const coins = Math.min(4, Math.max(1, Math.round(ev.amount / 12)));
        for (let c = 0; c < coins; c++) {
          this.flyingAcorns.push({
            sx: ev.x + (c - (coins - 1) * 0.5) * 10,
            sy: ev.y,
            tx: 84,
            ty: 34,
            life: -c * 0.06,
            maxLife: 0.72,
            arcH: 76 + c * 18,
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 16,
          text: `+${ev.amount} ACORNS`,
          color: '#ffe878',
          life: 0,
          maxLife: 1.05,
          big: ev.amount >= 20,
        });
      } else if (ev.k === 'evolve') {
        this.waves.push({
          x: ev.x,
          y: ev.y,
          maxR: 72,
          color: '#ffe066',
          lineWidth: 3.8,
          life: 0,
          maxLife: 0.52,
          flat: true,
        });
        for (let i = 0; i < 22; i++) {
          const a = (i / 22) * Math.PI * 2;
          this.particles.push({
            x: ev.x,
            y: ev.y - 10,
            vx: Math.cos(a) * (68 + (i % 4) * 26),
            vy: Math.sin(a) * 60 - 44,
            size: 4 + (i % 3) * 1.6,
            color: i % 2 === 0 ? '#ffe678' : '#8cf4ff',
            life: 0,
            maxLife: 0.65,
            gravity: 105,
            kind: 'spark',
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 46,
          text: `★ ${ev.name}`,
          color: '#ffe885',
          life: 0,
          maxLife: 1.4,
          big: true,
        });
      } else if (ev.k === 'sell') {
        this.texts.push({
          x: ev.x,
          y: ev.y - 24,
          text: `+${ev.refund}`,
          color: '#ffd966',
          life: 0,
          maxLife: 0.9,
        });
      } else if (ev.k === 'shoot') {
        if (ev.kind === 'dora-bolt') {
          this.doraActionTimer = Math.max(this.doraActionTimer, 0.28);
        }
        if (ev.kind === 'mortar' || ev.kind === 'sunburst') {
          this.smokeRings.push({
            x: ev.x + 12,
            y: ev.y - 34,
            vx: 8,
            vy: -38,
            life: 0,
            maxLife: 0.55,
          });
        }
      } else if (ev.k === 'boom') {
        this.scorches.push({
          x: ev.x,
          y: ev.y + 4,
          r: Math.max(24, ev.radius * 0.45),
          life: 0,
          maxLife: 7.5,
        });
        if (this.scorches.length > 16) this.scorches.shift();
        this.waves.push({
          x: ev.x,
          y: ev.y,
          maxR: Math.max(48, ev.radius * 0.95),
          color: '#ff9038',
          lineWidth: 3.6,
          life: 0,
          maxLife: 0.36,
          flat: true,
        });
        for (let i = 0; i < 18; i++) {
          const a = (i / 18) * Math.PI * 2;
          const spd = 55 + (i % 4) * 28;
          this.particles.push({
            x: ev.x,
            y: ev.y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd * 0.65 - 36,
            size: 4.5 + (i % 3) * 2,
            color:
              i % 3 === 0 ? '#fff0a8' : i % 2 === 0 ? '#ff6a26' : '#ffb838',
            life: 0,
            maxLife: 0.46,
            gravity: 145,
            kind: i % 3 === 1 ? 'smoke' : 'spark',
          });
        }
      } else if (ev.k === 'gust') {
        const ang = Math.atan2(ev.ty - ev.y, ev.tx - ev.x);
        for (let k = 0; k < 4; k++) {
          this.winds.push({
            x: ev.x + Math.cos(ang) * (12 + k * 14),
            y: ev.y - 12 + Math.sin(ang) * (12 + k * 14),
            vx: Math.cos(ang) * (245 + k * 42),
            vy: Math.sin(ang) * (245 + k * 42),
            angle: ang,
            life: -k * 0.035,
            maxLife: 0.35,
            volcanic: ev.volcanic,
          });
        }
        for (let i = 0; i < 12; i++) {
          const spread = ang + ((i - 5.5) / 10) * 0.72;
          const spd = 140 + (i % 3) * 45;
          this.particles.push({
            x: ev.x + Math.cos(ang) * 14,
            y: ev.y - 10 + Math.sin(ang) * 10,
            vx: Math.cos(spread) * spd,
            vy: Math.sin(spread) * spd,
            size: ev.volcanic ? 6.5 : 4.6,
            color:
              i % 3 === 0 ? '#a4cf62' : ev.volcanic ? '#e3d5bc' : '#e0faff',
            life: 0,
            maxLife: 0.4,
            rot: spread,
            vrot: 11,
            kind: i % 3 === 0 ? 'leaf' : 'smoke',
          });
        }
      } else if (ev.k === 'wheek') {
        this.waves.push({
          x: ev.x,
          y: ev.y - 24,
          maxR: ev.gong ? 138 : 90,
          color: ev.gong ? '#ffe066' : '#8cf4ff',
          lineWidth: ev.gong ? 4.2 : 2.8,
          life: 0,
          maxLife: 0.44,
        });
        this.waves.push({
          x: ev.x,
          y: ev.y - 24,
          maxR: ev.gong ? 92 : 56,
          color: '#ffffff',
          lineWidth: 2,
          life: 0,
          maxLife: 0.3,
        });
        this.bubbles.push({
          x: ev.x + 8,
          y: ev.y - 68,
          text: ev.gong ? 'GONG WHEEEK!' : 'WHEEEK!',
          accent: ev.gong ? '#e6a825' : '#2d9eb5',
          life: 0,
          maxLife: 0.74,
        });
      } else if (ev.k === 'smoke') {
        this.waves.push({
          x: ev.x,
          y: ev.y,
          maxR: 96,
          color: '#e6dcc8',
          lineWidth: 3.2,
          life: 0,
          maxLife: 0.5,
          flat: true,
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
        this.ripples.push({ x: ev.x, y: ev.y, life: 0, color: '#88f7bf' });
      } else if (ev.k === 'bale') {
        this.texts.push({
          x: ev.x - 115,
          y: ev.y - 36,
          text: 'BLAZING HAY BALE!',
          color: '#ffb442',
          life: 0,
          maxLife: 1.25,
          big: true,
        });
      } else if (ev.k === 'ko') {
        // Comic spin-poof KO animation instead of instant vanish!
        this.dyingFoes.push({
          kind: ev.kind,
          x: ev.x,
          y: ev.y,
          vx: -48 - Math.random() * 42,
          vy: -115 - Math.random() * 45,
          facing: 1,
          spin: (Math.random() > 0.5 ? 1 : -1) * 9.5,
          life: 0,
          maxLife: 0.42,
        });
        // Arcing golden acorn coins flying toward the top-left Acorn medallion!
        const coinCount = ev.kind === 'condor' ? 6 : ev.reward >= 22 ? 2 : 1;
        for (let c = 0; c < coinCount; c++) {
          this.flyingAcorns.push({
            sx: ev.x + (c - (coinCount - 1) * 0.5) * 12,
            sy: ev.y - 12,
            tx: 84,
            ty: 34,
            life: -c * 0.06,
            maxLife: 0.68,
            arcH: 70 + (c % 3) * 28,
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 24,
          text: `+${ev.reward}`,
          color: '#ffe078',
          life: 0,
          maxLife: 0.72,
        });
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          this.particles.push({
            x: ev.x,
            y: ev.y - 10,
            vx: Math.cos(a) * (52 + (i % 3) * 28),
            vy: Math.sin(a) * 42 - 30,
            size: 3.5 + (i % 3) * 1.4,
            color: i % 2 === 0 ? '#f7ce5e' : '#f2ead8',
            life: 0,
            maxLife: 0.44,
            gravity: 120,
            kind: i % 4 === 0 ? 'leaf' : 'spark',
          });
        }
      } else if (ev.k === 'hit') {
        this.texts.push({
          x: ev.x + (Math.random() - 0.5) * 16,
          y: ev.y,
          text: ev.crit ? `${ev.dmg}!` : `${ev.dmg}`,
          color: ev.crit ? '#fff18c' : '#f2d9a8',
          life: 0,
          maxLife: 0.54,
        });
      } else if (ev.k === 'hero-skill') {
        if (ev.hero === 'dora') {
          this.doraActionTimer = 0.85;
          this.waves.push({
            x: ev.x,
            y: ev.y - 6,
            maxR: 128,
            color: '#ff96b8',
            lineWidth: 3.8,
            life: 0,
            maxLife: 0.48,
            flat: true,
          });
          for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2;
            this.particles.push({
              x: ev.x,
              y: ev.y - 10,
              vx: Math.cos(a) * 98,
              vy: Math.sin(a) * 70 - 28,
              size: 4.5,
              color: i % 2 === 0 ? '#ff98b8' : '#ffe678',
              life: 0,
              maxLife: 0.54,
              kind: 'spark',
            });
          }
          this.bubbles.push({
            x: ev.x,
            y: ev.y - 54,
            text: 'ACORN BARRAGE!',
            accent: '#d9537e',
            life: 0,
            maxLife: 0.95,
          });
        } else {
          this.enzoActionTimer = 0.85;
          this.waves.push({
            x: ev.x,
            y: ev.y,
            maxR: 148,
            color: '#ffe278',
            lineWidth: 4.6,
            life: 0,
            maxLife: 0.54,
            flat: true,
          });
          this.waves.push({
            x: ev.x,
            y: ev.y,
            maxR: 108,
            color: '#9ad8ff',
            lineWidth: 2.8,
            life: 0,
            maxLife: 0.38,
            flat: true,
          });
          this.bubbles.push({
            x: ev.x,
            y: ev.y - 54,
            text: 'DUST SLAM!',
            accent: '#3e80b8',
            life: 0,
            maxLife: 0.95,
          });
        }
      } else if (ev.k === 'boss-gale') {
        this.waves.push({
          x: ev.x,
          y: ev.y - 20,
          maxR: 205,
          color: '#ff5c44',
          lineWidth: 5,
          life: 0,
          maxLife: 0.64,
        });
        for (let i = 0; i < 24; i++) {
          const a = (i / 24) * Math.PI * 2;
          this.particles.push({
            x: ev.x,
            y: ev.y - 24,
            vx: Math.cos(a) * (110 + (i % 3) * 42),
            vy: Math.sin(a) * 85 - 20,
            size: 5.5,
            color: i % 2 === 0 ? '#ff6c3a' : '#4a3d36',
            life: 0,
            maxLife: 0.72,
            gravity: 65,
            rot: a,
            vrot: 7,
            kind: i % 2 === 0 ? 'spark' : 'feather',
          });
        }
        this.texts.push({
          x: ev.x,
          y: ev.y - 90,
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

  private drawSmoothPath(
    ctx: CanvasRenderingContext2D,
    route: Array<{ x: number; y: number }>,
    isPreview: boolean,
    time: number,
  ): void {
    const smooth = sampleSmoothSpline(route);
    if (smooth.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. Soft glowing translucent footpath glaze (organic, never harsh wireframe!)
    ctx.strokeStyle = isPreview
      ? 'rgba(110, 245, 178, 0.24)'
      : 'rgba(255, 214, 118, 0.14)';
    ctx.lineWidth = isPreview ? 16 : 12;
    ctx.beginPath();
    smooth.forEach((pt, idx) =>
      idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y),
    );
    ctx.stroke();

    // 2. Subtle warm core thread
    ctx.strokeStyle = isPreview
      ? 'rgba(136, 250, 194, 0.72)'
      : 'rgba(255, 226, 138, 0.44)';
    ctx.lineWidth = isPreview ? 2.6 : 1.8;
    ctx.beginPath();
    smooth.forEach((pt, idx) =>
      idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y),
    );
    ctx.stroke();

    // 3. Gliding directional lantern chevrons marching smoothly along the spline!
    let totalLen = 0;
    const segLens: number[] = [];
    for (let i = 0; i < smooth.length - 1; i++) {
      const l = Math.hypot(
        smooth[i + 1].x - smooth[i].x,
        smooth[i + 1].y - smooth[i].y,
      );
      segLens.push(l);
      totalLen += l;
    }
    const spacing = 46;
    const offset = (time * 42) % spacing;
    let dist = offset;
    let segIdx = 0;
    let acc = 0;
    while (dist < totalLen - 16 && segIdx < segLens.length) {
      while (segIdx < segLens.length && acc + segLens[segIdx] < dist) {
        acc += segLens[segIdx];
        segIdx++;
      }
      if (segIdx >= segLens.length) break;
      const l = Math.max(0.01, segLens[segIdx]);
      const u = (dist - acc) / l;
      const p0 = smooth[segIdx];
      const p1 = smooth[segIdx + 1];
      const cx = p0.x + (p1.x - p0.x) * u;
      const cy = p0.y + (p1.y - p0.y) * u;
      const ang = Math.atan2(p1.y - p0.y, p1.x - p0.x);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      ctx.strokeStyle = isPreview
        ? 'rgba(148, 255, 202, 0.92)'
        : 'rgba(255, 232, 152, 0.76)';
      ctx.lineWidth = isPreview ? 2.4 : 1.9;
      ctx.beginPath();
      ctx.moveTo(-4.5, -4);
      ctx.lineTo(3, 0);
      ctx.lineTo(-4.5, 4);
      ctx.stroke();
      ctx.restore();

      dist += spacing;
    }
    ctx.restore();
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

    // Tapered glowing motion ribbon behind bolt
    const grad = ctx.createLinearGradient(-28, 0, 0, 0);
    grad.addColorStop(0, 'rgba(255, 240, 178, 0)');
    grad.addColorStop(
      1,
      rose
        ? 'rgba(255, 158, 194, 0.72)'
        : harpoon
          ? 'rgba(255, 224, 102, 0.8)'
          : 'rgba(255, 242, 182, 0.6)',
    );
    ctx.strokeStyle = grad;
    ctx.lineWidth = harpoon ? 4.2 : 2.6;
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.lineTo(-4, 0);
    ctx.stroke();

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

    ctx.fillStyle = rose ? '#ff94b8' : harpoon ? '#fff4b8' : '#e6ebf2';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(6, -3.8);
    ctx.lineTo(6, 3.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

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
    const auraR = sunburst ? 21 : 15;
    const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, auraR);
    grad.addColorStop(0, '#fff4b0');
    grad.addColorStop(
      0.5,
      sunburst ? 'rgba(255, 190, 48, 0.88)' : 'rgba(255, 114, 38, 0.88)',
    );
    grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, auraR, 0, Math.PI * 2);
    ctx.fill();

    ctx.rotate(rot);
    ctx.fillStyle = sunburst ? '#f2b832' : '#9c5222';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(
      0,
      0,
      sunburst ? 9.5 : 7.8,
      sunburst ? 7.2 : 6,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();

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

  private drawGoldenAcorn(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    scale = 1,
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // Warm glint halo
    ctx.fillStyle = 'rgba(255, 224, 108, 0.42)';
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    // Acorn nut body
    ctx.fillStyle = '#f2b83c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 2, 5.2, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Acorn cap
    ctx.fillStyle = '#7c4820';
    ctx.beginPath();
    ctx.ellipse(0, -3.2, 6, 3.2, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Specular dot
    ctx.fillStyle = '#fff8d4';
    ctx.beginPath();
    ctx.arc(-1.8, 0.8, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawComicSpeechBubble(
    ctx: CanvasRenderingContext2D,
    b: SpeechBubble,
  ): void {
    const u = b.life / b.maxLife;
    const pop =
      u < 0.16
        ? 0.55 + (u / 0.16) * 0.55
        : u < 0.26
          ? 1.1 - ((u - 0.16) / 0.1) * 0.1
          : 1;
    const alpha = u > 0.72 ? Math.max(0, (1 - u) / 0.28) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(b.x, b.y - u * 18);
    ctx.scale(pop, pop);

    ctx.font = '700 12.5px Georgia, serif';
    const tw = ctx.measureText(b.text).width;
    const pw = tw + 18;
    const ph = 24;
    const rx = -pw * 0.5;
    const ry = -ph;

    // Rounded cream comic pill with pointer tail
    ctx.fillStyle = '#fbf3de';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(rx, ry, pw, ph, 10);
    ctx.fill();
    ctx.stroke();

    // Pointer tail
    ctx.beginPath();
    ctx.moveTo(-5, -1);
    ctx.lineTo(0, 7);
    ctx.lineTo(5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cover seam line
    ctx.fillRect(-4, -3, 8, 3);

    // Accent text
    ctx.fillStyle = b.accent;
    ctx.textAlign = 'center';
    ctx.fillText(b.text, 0, -7.5);
    ctx.restore();
  }

  private drawAmbientAtmosphere(
    ctx: CanvasRenderingContext2D,
    g: Game,
    time: number,
  ): void {
    if (g.mapId === 'courtyard') {
      const flicker =
        0.88 + Math.sin(time * 9.5) * 0.08 + Math.cos(time * 17) * 0.04;
      const lamps = [
        { x: 108, y: 50, r: 72 },
        { x: 1172, y: 50, r: 72 },
        { x: 108, y: 668, r: 72 },
        { x: 1172, y: 668, r: 72 },
        { x: 1145, y: 360, r: 155 },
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
        gr.addColorStop(0, 'rgba(255, 202, 92, 0.25)');
        gr.addColorStop(1, 'rgba(255, 156, 42, 0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, lp.r * flicker, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 22; i++) {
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
      ctx.save();
      for (let i = 0; i < 16; i++) {
        const t = (time * 0.8 + i * 0.21) % 1;
        const mx = 535 + Math.sin(i * 2.7 + time * 2) * 36 + t * 24;
        const my = 225 - t * 42;
        ctx.fillStyle = `rgba(255, 250, 236, ${(1 - t) * 0.36})`;
        ctx.beginPath();
        ctx.arc(mx, my, 8 + t * 15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 20; i++) {
        const m = this.motes[i];
        const fx = (m.x + time * 16 + WORLD_W) % WORLD_W;
        const fy =
          (m.y + Math.sin(time * 1.2 + m.phase) * 16 + WORLD_H) % WORLD_H;
        ctx.fillStyle = 'rgba(255, 228, 152, 0.34)';
        ctx.beginPath();
        ctx.arc(fx, fy, m.size * 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (g.mapId === 'summit') {
      ctx.save();
      ctx.strokeStyle = 'rgba(196, 220, 255, 0.28)';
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
      const fl = 0.86 + Math.sin(time * 13) * 0.12;
      ctx.globalCompositeOperation = 'lighter';
      for (const lp of [
        { x: 266, y: 84 },
        { x: 1052, y: 82 },
        { x: 118, y: 582 },
        { x: 1170, y: 584 },
      ]) {
        const gr = ctx.createRadialGradient(lp.x, lp.y, 3, lp.x, lp.y, 64 * fl);
        gr.addColorStop(0, 'rgba(255, 184, 68, 0.34)');
        gr.addColorStop(1, 'rgba(255, 120, 24, 0)');
        ctx.fillStyle = gr;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 64 * fl, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Subtle cinematic edge vignette framing the painted world cleanly
    ctx.save();
    const vig = ctx.createRadialGradient(
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_W * 0.34,
      WORLD_W * 0.5,
      WORLD_H * 0.5,
      WORLD_W * 0.66,
    );
    vig.addColorStop(0, 'rgba(8, 6, 12, 0)');
    vig.addColorStop(1, 'rgba(8, 6, 12, 0.36)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    ctx.restore();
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

    // Step build pop-ins & Gerbil continuous wheel-spin phases
    this.doraActionTimer = Math.max(0, this.doraActionTimer - dt);
    this.enzoActionTimer = Math.max(0, this.enzoActionTimer - dt);
    g.structures.forEach((st, key) => {
      const prev = this.popTimers.get(key);
      if (prev === undefined) this.popTimers.set(key, 0);
      else if (prev < 1) this.popTimers.set(key, Math.min(1, prev + dt * 3.1));
      if (st.kind === 'gerbil') {
        const curPhase = this.wheelPhases.get(key) ?? 0;
        const speedFps = st.recoil > 0.05 ? 15 : g.state === 'WAVE' ? 8.5 : 5.5;
        this.wheelPhases.set(key, curPhase + dt * speedFps);
      }
    });
    for (const key of this.popTimers.keys()) {
      if (!g.structures.has(key)) {
        this.popTimers.delete(key);
        this.wheelPhases.delete(key);
      }
    }

    // Storm lightning flash
    if (g.mapId === 'summit' && Math.random() < dt * 0.22) {
      this.stormFlash = 1;
    }
    this.stormFlash = Math.max(0, this.stormFlash - dt * 2.6);

    // Emit ambient combat FX (boulder sparks, capybara steam, hero run dust, Condor drifting feathers)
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
      if (st.kind === 'capybara' && Math.random() < dt * 5.8) {
        const pt = cellCenter(g.map, st.c, st.r);
        this.particles.push({
          x: pt.x + (Math.random() - 0.5) * 26,
          y: pt.y - 28,
          vx: (Math.random() - 0.5) * 10,
          vy: -22 - Math.random() * 14,
          size: 6 + Math.random() * 4.5,
          color: st.evo === 'B' ? '#d9bc96' : '#f8f6ee',
          life: 0,
          maxLife: 1.05,
          kind: 'smoke',
        });
      }
    });
    for (const h of [g.dora, g.enzo]) {
      if (h.moving && Math.random() < dt * 18) {
        this.particles.push({
          x: h.x - h.facing * 8,
          y: h.y + 3,
          vx: -h.facing * (14 + Math.random() * 16),
          vy: -9 - Math.random() * 10,
          size: 3.6 + Math.random() * 2.2,
          color: '#e0d3b8',
          life: 0,
          maxLife: 0.34,
          kind: 'smoke',
        });
      }
    }
    for (const f of g.foes) {
      if (!f.alive) continue;
      if (f.burn > 0 && Math.random() < dt * 16) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 16,
          y: f.y - 16,
          vx: (Math.random() - 0.5) * 16,
          vy: -34 - Math.random() * 22,
          size: 3.4 + Math.random() * 2.5,
          color: Math.random() > 0.4 ? '#ff7024' : '#ffe066',
          life: 0,
          maxLife: 0.34,
          kind: 'spark',
        });
      }
      if (f.poison > 0 && Math.random() < dt * 10) {
        this.particles.push({
          x: f.x + (Math.random() - 0.5) * 16,
          y: f.y - 14,
          vx: (Math.random() - 0.5) * 12,
          vy: -24 - Math.random() * 14,
          size: 2.8 + Math.random() * 1.8,
          color: Math.random() > 0.45 ? '#66f5df' : '#8ef778',
          life: 0,
          maxLife: 0.42,
          kind: 'dot',
        });
      }
      if (f.kind === 'condor' && Math.random() < dt * 4.5) {
        this.particles.push({
          x: f.x - f.facing * 24 + (Math.random() - 0.5) * 26,
          y: f.y - 52 + (Math.random() - 0.5) * 18,
          vx: -26 - Math.random() * 18,
          vy: 22 + Math.random() * 14,
          size: 5,
          color: '#3f342f',
          life: 0,
          maxLife: 1.1,
          rot: Math.random() * Math.PI,
          vrot: 4.5,
          kind: 'feather',
        });
      }
      if (
        !f.air &&
        !f.engagedByEnzo &&
        f.stun <= 0 &&
        Math.random() < dt * 5.5
      ) {
        this.particles.push({
          x: f.x - f.facing * 10,
          y: f.y + 3,
          vx: -f.facing * 12,
          vy: -7,
          size: 2.9,
          color: 'rgba(218, 202, 174, 0.72)',
          life: 0,
          maxLife: 0.3,
          kind: 'smoke',
        });
      }
    }

    // Step scene FX lists
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
      else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.gravity) pt.vy += pt.gravity * dt;
        if (pt.rot !== undefined && pt.vrot) pt.rot += pt.vrot * dt;
      }
    }
    for (let i = this.waves.length - 1; i >= 0; i--) {
      this.waves[i].life += dt;
      if (this.waves[i].life >= this.waves[i].maxLife) this.waves.splice(i, 1);
    }
    for (let i = this.smokeRings.length - 1; i >= 0; i--) {
      const sr = this.smokeRings[i];
      sr.life += dt;
      sr.x += sr.vx * dt;
      sr.y += sr.vy * dt;
      if (sr.life >= sr.maxLife) this.smokeRings.splice(i, 1);
    }
    for (let i = this.scorches.length - 1; i >= 0; i--) {
      this.scorches[i].life += dt;
      if (this.scorches[i].life >= this.scorches[i].maxLife) {
        this.scorches.splice(i, 1);
      }
    }
    for (let i = this.dyingFoes.length - 1; i >= 0; i--) {
      const d = this.dyingFoes[i];
      d.life += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 360 * dt;
      if (d.life >= d.maxLife) this.dyingFoes.splice(i, 1);
    }
    for (let i = this.flyingAcorns.length - 1; i >= 0; i--) {
      this.flyingAcorns[i].life += dt;
      if (this.flyingAcorns[i].life >= this.flyingAcorns[i].maxLife) {
        this.flyingAcorns.splice(i, 1);
      }
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      this.bubbles[i].life += dt;
      if (this.bubbles[i].life >= this.bubbles[i].maxLife) {
        this.bubbles.splice(i, 1);
      }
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
    for (let i = this.quills.length - 1; i >= 0; i--) {
      const q = this.quills[i];
      q.life += dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      if (q.life >= q.maxLife) this.quills.splice(i, 1);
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

    // Clear full backing buffer transparent so CSS sanctuary backdrop shows seamlessly on Frame 0
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const vp = this.computeViewport(cw, ch);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(vp.offsetX, vp.offsetY);
    ctx.scale(vp.scale, vp.scale);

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

    // 1. Hand-painted 16:9 Sanctuary background
    const bg = getWhiskerwatchArt(g.map.artKey);
    if (bg) {
      ctx.drawImage(bg, 0, 0, WORLD_W, WORLD_H);
    }

    if (this.stormFlash > 0.05) {
      ctx.fillStyle = `rgba(218, 232, 255, ${this.stormFlash * 0.24})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    const { map } = g;

    // 2. Subtle warm tile guidelines ONLY when holding a build blueprint
    if (ui.buildTool && (g.state === 'READY' || g.state === 'WAVE')) {
      ctx.save();
      ctx.strokeStyle = 'rgba(252, 238, 198, 0.17)';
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

    // 3. Fading mortar scorch decals on the courtyard floor
    for (const sc of this.scorches) {
      const a = Math.min(1, (1 - sc.life / sc.maxLife) * 2.5) * 0.34;
      ctx.save();
      ctx.globalAlpha = a;
      const sg = ctx.createRadialGradient(sc.x, sc.y, 2, sc.x, sc.y, sc.r);
      sg.addColorStop(0, '#1a120b');
      sg.addColorStop(0.65, 'rgba(38, 24, 14, 0.65)');
      sg.addColorStop(1, 'rgba(38, 24, 14, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(sc.x, sc.y, sc.r, sc.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Entry Gate markers, Diegetic East Sanctuary Lantern Pips & Organic Curved Spline Flow
    if (g.state !== 'TITLE') {
      const pulse = 0.86 + Math.sin(time * 4.5) * 0.14;
      for (const sp of map.spawns) {
        const pt = cellCenter(map, sp.c, sp.r);
        ctx.save();
        ctx.fillStyle = 'rgba(186, 46, 32, 0.24)';
        ctx.strokeStyle = 'rgba(255, 206, 132, 0.72)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 14.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffe3a6';
        ctx.font = '700 12px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.fillText('▸', pt.x + 1, pt.y + 4);
        ctx.restore();
      }

      // Diegetic glowing lantern beads along East Sanctuary door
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
          ctx.fillStyle = `rgba(255, 206, 92, ${0.44 * fl})`;
          ctx.beginPath();
          ctx.arc(gx, ly, 10 * fl, 0, Math.PI * 2);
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

      const activeFlow =
        ui.previewFlow && ui.previewFlow.valid ? ui.previewFlow : g.flow;
      const isPreview = Boolean(ui.previewFlow && ui.previewFlow.valid);
      for (const route of activeFlow.routes) {
        this.drawSmoothPath(ctx, route, isPreview, time);
      }
    }

    // 5. Capybara Ground Auras, Golden Synergy Tethers & Sizzling Sap Pools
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
          : 'rgba(136, 236, 214, 0.24)',
      );
      gRad.addColorStop(1, 'rgba(136, 236, 214, 0)');
      ctx.fillStyle = gRad;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle =
        st.evo === 'B'
          ? 'rgba(224, 174, 96, 0.45)'
          : 'rgba(148, 244, 224, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 7]);
      ctx.lineDashOffset = -time * 18;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.stroke();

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
          ctx.strokeStyle = 'rgba(255, 226, 126, 0.42)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(opt.x, opt.y);
          ctx.stroke();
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
      ctx.ellipse(s.x, s.y, s.r, s.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let b = 0; b < 3; b++) {
        const bp = (time * 1.9 + b * 0.37 + s.x * 0.01) % 1;
        const bx = s.x + Math.cos(b * 2.3 + s.y) * s.r * 0.45;
        const by = s.y + Math.sin(b * 2.3 + s.x) * s.r * 0.3;
        ctx.strokeStyle = `rgba(255, 240, 172, ${(1 - bp) * 0.8})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bx, by, 2.5 + bp * 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const cal of g.caltrops) {
      const a = Math.min(1, (1 - cal.life / cal.maxLife) * 2.2);
      ctx.save();
      ctx.globalAlpha = a * 0.9;
      const cg = ctx.createRadialGradient(cal.x, cal.y, 4, cal.x, cal.y, cal.r);
      cg.addColorStop(0, 'rgba(255, 118, 36, 0.34)');
      cg.addColorStop(0.7, 'rgba(130, 42, 18, 0.22)');
      cg.addColorStop(1, 'rgba(60, 20, 10, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cal.x, cal.y, cal.r, cal.r * 0.68, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 8; k++) {
        const ang = k * 0.78 + (cal.x % 1);
        const dist = (k % 3 === 0 ? 0.28 : 0.64) * cal.r;
        const sx = cal.x + Math.cos(ang) * dist;
        const sy = cal.y + Math.sin(ang) * dist * 0.65;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(sx - 5, sy + 2);
        ctx.lineTo(sx, sy - 6);
        ctx.lineTo(sx + 5, sy + 2);
        ctx.stroke();
        ctx.strokeStyle = k % 2 === 0 ? '#ffb84d' : '#ff6b26';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Ground Move Ripples, Blueprint Hover Preview & Selected Range Ring
    for (const rip of this.ripples) {
      const t = rip.life / 0.52;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = rip.color;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(rip.x, rip.y, 10 + t * 26, 5 + t * 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      const cy = rip.y - 16 - (1 - t) * 10;
      ctx.beginPath();
      ctx.moveTo(rip.x - 6, cy - 5);
      ctx.lineTo(rip.x, cy + 2);
      ctx.lineTo(rip.x + 6, cy - 5);
      ctx.stroke();
      ctx.restore();
    }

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
        ? 'rgba(126, 245, 184, 0.24)'
        : 'rgba(235, 74, 74, 0.32)';
      ctx.strokeStyle = canPlace ? '#7ef5b8' : '#ff5c5c';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, map.tileW - 4, map.tileH - 4, 6);
      ctx.fill();
      ctx.stroke();

      if (BUILD_DEFS[ui.buildTool].range > 0) {
        ctx.fillStyle = 'rgba(255, 224, 130, 0.08)';
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)';
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, BUILD_DEFS[ui.buildTool].range, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }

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

      if (pf) {
        const delta = pf.valid ? pf.pathLen - g.flow.pathLen : -1;
        const label = !pf.valid
          ? 'SEALED!'
          : delta > 0
            ? `+${delta} PATH`
            : null;
        if (label) {
          ctx.font = '700 12px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = INK;
          ctx.strokeText(label, pt.x, y - 7);
          ctx.fillStyle = pf.valid ? '#88f7bf' : '#ff6b66';
          ctx.fillText(label, pt.x, y - 7);
        }
      }
      ctx.restore();
    }

    if (ui.selectedCell) {
      const st = g.structures.get(
        tileKey(ui.selectedCell.c, ui.selectedCell.r),
      );
      if (st && (st.kind !== 'wall' || st.tier >= 2)) {
        const pt = cellCenter(map, st.c, st.r);
        const tierRangeMul =
          st.kind === 'capybara'
            ? st.tier === 4
              ? 1.18
              : st.tier === 2
                ? 1.1
                : 1
            : st.tier === 4
              ? 1.12
              : st.tier === 2
                ? 1.1
                : 1;
        const baseR =
          st.kind === 'wall'
            ? st.tier >= 3
              ? 78
              : 64
            : st.kind === 'capybara' && st.evo === 'A'
              ? 195
              : st.kind === 'hedgehog' && st.evo === 'A'
                ? 170
                : BUILD_DEFS[st.kind].range;
        const r = baseR * (st.kind === 'wall' ? 1 : tierRangeMul);
        ctx.save();
        ctx.fillStyle =
          st.kind === 'wall'
            ? 'rgba(130, 224, 128, 0.12)'
            : 'rgba(255, 224, 130, 0.1)';
        ctx.strokeStyle = st.kind === 'wall' ? '#88e882' : '#ffe070';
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

    // 7. Ground Shadows for Flying Foes & Parabolic Mortar Shells (always on courtyard floor!)
    for (const f of g.foes) {
      if (!f.alive || !f.air) continue;
      const wingCycle = Math.sin(
        time * (f.kind === 'condor' ? 6.2 : 8.5) + f.id,
      );
      const shadowScale = 1 - wingCycle * 0.08;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 7, 5, 0.25)';
      ctx.beginPath();
      ctx.ellipse(
        f.x,
        f.y + 32,
        (f.kind === 'condor' ? 44 : 18) * shadowScale,
        (f.kind === 'condor' ? 14 : 6.5) * shadowScale,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }
    for (const p of g.projectiles) {
      if (p.t < 0 || (p.kind !== 'mortar' && p.kind !== 'sunburst')) continue;
      const u = Math.min(1, p.t);
      const gx = p.sx + (p.tx - p.sx) * u;
      const gy = p.sy + (p.ty - p.sy) * u + 16;
      const alt = Math.sin(u * Math.PI);
      const sr = (p.kind === 'sunburst' ? 11 : 8) * (1.15 - alt * 0.45);
      ctx.save();
      ctx.fillStyle = `rgba(10, 7, 5, ${0.34 - alt * 0.14})`;
      ctx.beginPath();
      ctx.ellipse(gx, gy, sr, sr * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. TRUE FOOT-Y DEPTH-SORTED WORLD DRAWABLES (Rocks + Towers + Heroes + Ground Foes + Boulders!)
    const yDrawables: YDrawable[] = [];

    // 8a. Layered Storybook Mossy Boulders
    for (const rk of map.rocks) {
      const pt = cellCenter(map, rk.c, rk.r);
      yDrawables.push({
        y: pt.y + 12,
        draw: () => {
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
          ctx.fillStyle = 'rgba(12, 8, 5, 0.42)';
          ctx.beginPath();
          ctx.ellipse(2, 14, 24, 9.5, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = baseTone;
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

          ctx.fillStyle = darkTone;
          ctx.beginPath();
          ctx.moveTo(-8, 13);
          ctx.lineTo(4, -2);
          ctx.lineTo(21, 4);
          ctx.lineTo(15, 13);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = lightTone;
          ctx.beginPath();
          ctx.moveTo(-19, -1);
          ctx.lineTo(-13, -13);
          ctx.lineTo(1, -16);
          ctx.lineTo(4, -4);
          ctx.lineTo(-9, 1);
          ctx.closePath();
          ctx.fill();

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

          ctx.fillStyle = mossTone;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-12, -11);
          ctx.quadraticCurveTo(-3, -18, 9, -12);
          ctx.quadraticCurveTo(4, -6, -3, -8);
          ctx.quadraticCurveTo(-9, -5, -12, -11);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = darkTone;
          ctx.beginPath();
          ctx.ellipse(21, 11, 5.5, 3.6, 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        },
      });
    }

    // 8b. Pet Rodent Towers & Hay-Bale Barricades
    g.structures.forEach((st) => {
      const pt = cellCenter(map, st.c, st.r);
      const footY = pt.y + map.tileH * 0.32;
      yDrawables.push({
        y: footY,
        draw: () => {
          const img = getWhiskerwatchArt(spriteKeyForBuild(st.kind));
          const pop = elasticPop(this.popTimers.get(tileKey(st.c, st.r)) ?? 1);
          const seedOff = st.c * 1.3 + st.r * 2.1;
          const idleBreath =
            st.kind === 'wall' ? 0 : Math.sin(time * 3.4 + seedOff) * 0.025;
          // Anticipation swell right before Hamster/Chinchilla fires!
          const windup =
            (st.kind === 'hamster' && st.cd > 0 && st.cd < 0.28) ||
            (st.kind === 'chinchilla' && st.cd > 0 && st.cd < 0.14)
              ? 0.075
              : 0;
          const recoilSquash = st.recoil * 0.14;
          const sx =
            pop.sx * (1 - idleBreath + windup) * (1 + recoilSquash * 0.85);
          const sy =
            pop.sy * (1 + idleBreath - windup * 0.5) * (1 - recoilSquash);

          ctx.save();
          ctx.translate(pt.x, footY);

          // Grounded contact shadow
          ctx.fillStyle = 'rgba(12, 8, 5, 0.4)';
          ctx.beginPath();
          ctx.ellipse(
            0,
            -4,
            st.kind === 'wall' ? 25 : 27,
            11,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();

          if (st.tier === 4) {
            ctx.save();
            ctx.strokeStyle = '#ffe270';
            ctx.lineWidth = 3.4;
            ctx.setLineDash([12, 5]);
            ctx.lineDashOffset = -time * 38;
            ctx.beginPath();
            ctx.ellipse(0, -6, 34, 16, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle =
              st.evo === 'A'
                ? 'rgba(255, 232, 136, 0.7)'
                : 'rgba(136, 248, 255, 0.72)';
            ctx.lineWidth = 2;
            ctx.setLineDash([6, 6]);
            ctx.lineDashOffset = time * 26;
            ctx.beginPath();
            ctx.ellipse(0, -6, 28, 12.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (st.evo) {
            ctx.save();
            ctx.strokeStyle = st.evo === 'A' ? '#ffd45c' : '#7cf3ff';
            ctx.lineWidth = 2.8;
            ctx.setLineDash([10, 5]);
            ctx.lineDashOffset = -time * 28;
            ctx.beginPath();
            ctx.ellipse(0, -6, 30, 14, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (st.tier === 2 && st.kind !== 'wall') {
            ctx.save();
            ctx.strokeStyle = 'rgba(210, 232, 255, 0.78)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(0, -6, 28, 12.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (st.kind === 'wall' && st.tier >= 2) {
            ctx.save();
            ctx.strokeStyle = st.tier >= 3 ? '#f4c856' : '#78bd52';
            ctx.lineWidth = st.tier >= 3 ? 3 : 2.4;
            ctx.beginPath();
            ctx.ellipse(0, -5, 28, 12.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          if (
            st.kind !== 'wall' &&
            st.kind !== 'capybara' &&
            g.doraInspireTimer > 0 &&
            Math.hypot(g.dora.x - pt.x, g.dora.y - pt.y) <= 118
          ) {
            ctx.save();
            ctx.strokeStyle = 'rgba(255, 160, 198, 0.88)';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.ellipse(
              0,
              -5,
              27 + Math.sin(time * 12) * 2,
              12,
              0,
              0,
              Math.PI * 2,
            );
            ctx.stroke();
            ctx.restore();
          }

          const tilt =
            st.kind === 'wall'
              ? Math.sin(time * 2.2 + seedOff) * 0.012
              : st.recoil > 0.05
                ? Math.sin(st.recoil * Math.PI) * 0.1
                : st.kind === 'guineapig'
                  ? Math.sin(time * 2.8 + seedOff) * 0.025
                  : 0;
          const faceDir =
            st.kind === 'chinchilla' ||
            st.kind === 'hamster' ||
            st.kind === 'glider'
              ? st.facing
              : 1;
          ctx.rotate(tilt * faceDir);
          ctx.scale(sx * faceDir, sy);

          const baseH =
            st.kind === 'wall'
              ? st.tier >= 3
                ? 60
                : 56
              : st.kind === 'capybara'
                ? st.tier === 4
                  ? 76
                  : 68
                : st.tier === 4
                  ? 88
                  : st.evo
                    ? 84
                    : st.tier === 2
                      ? 80
                      : 76;

          if (st.kind === 'wall') {
            if (img) {
              const dw = (img.naturalWidth / img.naturalHeight) * baseH;
              ctx.drawImage(img, -dw * 0.5, -baseH, dw, baseH);
            }
            if (st.tier >= 2) {
              // Thorny green bramble garland wrapped around upgraded Hay Wall
              ctx.save();
              ctx.strokeStyle = '#3f6e27';
              ctx.lineWidth = 4.2;
              ctx.beginPath();
              ctx.moveTo(-21, -14);
              ctx.quadraticCurveTo(0, -24, 21, -14);
              ctx.moveTo(-18, -32);
              ctx.quadraticCurveTo(0, -40, 18, -32);
              ctx.stroke();
              ctx.strokeStyle = '#89c754';
              ctx.lineWidth = 1.8;
              ctx.stroke();
              for (const [tx, ty] of [
                [-16, -20],
                [-5, -24],
                [7, -23],
                [17, -18],
                [-10, -36],
                [10, -36],
              ]) {
                ctx.fillStyle = st.tier >= 3 ? '#f5cf64' : '#b7e676';
                ctx.strokeStyle = INK;
                ctx.lineWidth = 1.2;
                ctx.beginPath();
                ctx.moveTo(tx - 3, ty + 2);
                ctx.lineTo(tx, ty - 6);
                ctx.lineTo(tx + 3, ty + 2);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
              }
              ctx.restore();
            }
            if (st.tier >= 3) {
              // Bastion Palisade golden corner rivets & shield crest
              ctx.save();
              ctx.fillStyle = '#f2c14e';
              ctx.strokeStyle = INK;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(0, -baseH - 8);
              ctx.lineTo(8, -baseH - 4);
              ctx.lineTo(6, -baseH + 4);
              ctx.lineTo(0, -baseH + 8);
              ctx.lineTo(-6, -baseH + 4);
              ctx.lineTo(-8, -baseH - 4);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
            }
          } else {
            let frameIdx = 0;
            const sKey = tileKey(st.c, st.r);
            if (st.kind === 'chinchilla') {
              // 3 frames: 0=alert idle, 1=aim/load, 2=blast recoil
              if (st.recoil > 0.32) frameIdx = 2;
              else if (
                st.recoil > 0.04 ||
                (g.foes.length > 0 && st.cd < 0.28)
              ) {
                frameIdx = 1;
              } else {
                frameIdx = Math.sin(time * 1.4 + seedOff) > 0.65 ? 1 : 0;
              }
            } else if (st.kind === 'hamster') {
              // 4 frames: 0=hold acorns, 1=load pinecone, 2=cannon blast, 3=happy bounce
              if (st.recoil > 0.45) frameIdx = 2;
              else if (st.recoil > 0.06) frameIdx = 3;
              else if (g.foes.length > 0 && st.cd < 0.5) frameIdx = 1;
              else frameIdx = Math.sin(time * 2.1 + seedOff) > 0.55 ? 3 : 0;
            } else if (st.kind === 'gerbil') {
              // 4 frames: continuous wheel spoke rotation & bellows pump!
              frameIdx = Math.floor(this.wheelPhases.get(sKey) ?? time * 6);
            } else if (st.kind === 'guineapig') {
              // 4 frames: 0=sit, 1=inhale, 2=WHEEEK sing + bell sparks, 3=popcorn hop
              if (st.recoil > 0.45) frameIdx = 2;
              else if (st.recoil > 0.05) frameIdx = 3;
              else if (g.foes.length > 0 && st.cd < 0.36) frameIdx = 1;
              else frameIdx = Math.sin(time * 1.8 + seedOff) > 0.6 ? 1 : 0;
            } else if (st.kind === 'capybara') {
              // 4 frames: continuous cozy hot-spring soak, splash, yuzu bounce & steam exhale!
              frameIdx = Math.floor(time * 2.6 + seedOff);
            } else if (st.kind === 'glider') {
              // 4 frames: 0=perch idle, 1=wings spread wide, 2=swoop throw + coin, 3=hug golden acorn
              if (st.recoil > 0.42) frameIdx = 2;
              else if (st.recoil > 0.05) frameIdx = 3;
              else if (g.foes.length > 0 && st.cd < 0.34) frameIdx = 1;
              else frameIdx = Math.sin(time * 1.7 + seedOff) > 0.55 ? 3 : 0;
            } else if (st.kind === 'hedgehog') {
              // 4 frames: 0=alert idle, 1=spiky curl windup, 2=360° quill-nova burst, 3=happy bounce
              if (st.recoil > 0.42) frameIdx = 2;
              else if (st.recoil > 0.05) frameIdx = 3;
              else if (g.foes.length > 0 && st.cd < 0.4) frameIdx = 1;
              else frameIdx = Math.sin(time * 1.9 + seedOff) > 0.62 ? 3 : 0;
            }
            this.drawStripFrame(
              ctx,
              `anim-${st.kind}`,
              spriteKeyForBuild(st.kind),
              frameIdx,
              baseH,
              0,
            );
          }

          if (st.kind !== 'wall' && st.tier >= 2) {
            ctx.save();
            ctx.scale(faceDir, 1);
            const crestY = -baseH - 4 + Math.sin(time * 4.5 + seedOff) * 2;
            const badge = st.tier === 4 ? '★★★' : st.tier === 3 ? '★' : 'II';
            ctx.font =
              st.tier === 4
                ? '700 12px Georgia, serif'
                : '700 13px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 3.2;
            ctx.strokeStyle = INK;
            ctx.strokeText(badge, 0, crestY);
            ctx.fillStyle =
              st.tier === 4
                ? '#ffe878'
                : st.tier === 3
                  ? st.evo === 'A'
                    ? '#ffe066'
                    : '#8cf6ff'
                  : '#d4e8ff';
            ctx.fillText(badge, 0, crestY);
            ctx.restore();
          }

          if (st.kind === 'gerbil') {
            const spin = time * (6 + st.recoil * 15) + seedOff;
            ctx.save();
            ctx.translate(4, -baseH * 0.54);
            ctx.strokeStyle =
              st.recoil > 0.15
                ? 'rgba(210, 250, 255, 0.88)'
                : 'rgba(255, 224, 134, 0.48)';
            ctx.lineWidth = 2.3;
            for (let k = 0; k < 2; k++) {
              ctx.beginPath();
              ctx.arc(0, 0, 19, spin + k * Math.PI, spin + k * Math.PI + 0.95);
              ctx.stroke();
            }
            ctx.restore();
          } else if (st.kind === 'capybara') {
            const rp = (time * 0.75 + seedOff) % 1;
            ctx.strokeStyle = `rgba(218, 252, 255, ${(1 - rp) * 0.68})`;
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
            ctx.fillStyle = `rgba(255, 240, 148, ${st.recoil * 0.72})`;
            ctx.beginPath();
            ctx.arc(
              14,
              -baseH * 0.54,
              10 + (1 - st.recoil) * 12,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          } else if (
            (st.kind === 'chinchilla' || st.kind === 'hamster') &&
            st.recoil > 0.45
          ) {
            ctx.fillStyle = `rgba(255, 232, 132, ${(st.recoil - 0.45) * 1.75})`;
            ctx.beginPath();
            ctx.arc(
              st.kind === 'hamster' ? 20 : 18,
              -baseH * 0.58,
              st.kind === 'hamster' ? 13 : 7.5,
              0,
              Math.PI * 2,
            );
            ctx.fill();
          }
          ctx.restore();
        },
      });
    });

    // 8c. Dora & Enzo RTS Heroes (multi-frame sprint + dedicated Volley & Dust Slam action poses!)
    for (const h of [g.enzo, g.dora]) {
      yDrawables.push({
        y: h.y + 4,
        draw: () => {
          const runTick = Math.floor(time * 8) % 2 === 0;
          const key: WwArtKey =
            h.id === 'dora'
              ? this.doraActionTimer > 0
                ? 'dora-volley'
                : h.moving
                  ? runTick
                    ? 'dora-sprint'
                    : 'dora-run'
                  : 'dora-idle'
              : this.enzoActionTimer > 0
                ? 'enzo-slam'
                : h.moving
                  ? runTick
                    ? 'enzo-charge'
                    : 'enzo-run'
                  : 'enzo-idle';
          const img = getWhiskerwatchArt(key);
          const stepPhase = time * 15;
          const bob = h.moving
            ? Math.abs(Math.sin(stepPhase)) * 5.5
            : Math.sin(time * 4.2 + (h.id === 'dora' ? 0 : 1.5)) * 1.8;
          const stretchY = h.moving ? 1 + Math.sin(stepPhase * 2) * 0.06 : 1;
          const lean = h.moving ? h.facing * 0.1 : 0;

          ctx.save();
          ctx.translate(h.x, h.y);
          if (h.selected && g.state !== 'TITLE') {
            ctx.save();
            ctx.strokeStyle = '#88f7bf';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.ellipse(0, 4, 23, 10.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle =
              h.id === 'dora'
                ? 'rgba(255, 152, 176, 0.34)'
                : 'rgba(126, 200, 255, 0.34)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash([6, 6]);
            ctx.lineDashOffset = -time * 22;
            ctx.beginPath();
            ctx.arc(0, 0, 118, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          ctx.fillStyle = 'rgba(12, 8, 5, 0.38)';
          ctx.beginPath();
          ctx.ellipse(0, 4, 15.5, 6.2, 0, 0, Math.PI * 2);
          ctx.fill();

          if (img) {
            const dh = 52;
            const dw = (img.naturalWidth / img.naturalHeight) * dh;
            ctx.save();
            ctx.rotate(lean);
            ctx.scale(h.facing / stretchY, stretchY);
            ctx.drawImage(img, -dw * 0.5, -dh + 4 - bob, dw, dh);
            ctx.restore();
          }
          ctx.restore();
        },
      });
    }

    // 8d. Ground Raiders (4-frame Fox Gallop & Armored Armadillo March!)
    for (const f of g.foes) {
      if (!f.alive || f.air) continue;
      yDrawables.push({
        y: f.y + 4,
        draw: () => {
          const targetH = f.kind === 'armadillo' ? 52 : 54;
          const fps =
            f.stun > 0 || f.engagedByEnzo
              ? 2
              : f.slow > 0
                ? f.kind === 'armadillo'
                  ? 4.2
                  : 5.5
                : f.kind === 'armadillo'
                  ? 7.8
                  : 10.5;
          const frameIdx = Math.floor(time * fps + f.id * 1.7);
          const gaitPhase = time * (f.slow > 0 ? 6.5 : 13.5) + f.id * 1.7;
          const hop = Math.abs(Math.sin(gaitPhase)) * 2.2;
          const kbLean = Math.max(-0.28, Math.min(0.28, f.kbX * -0.0012));

          ctx.save();
          ctx.translate(f.x, f.y);

          const shadowScale = 1 - hop * 0.03;
          ctx.fillStyle = 'rgba(10, 7, 5, 0.4)';
          ctx.beginPath();
          ctx.ellipse(
            0,
            4,
            17 * shadowScale,
            6.6 * shadowScale,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();

          if (f.slow > 0) {
            ctx.strokeStyle = 'rgba(136, 240, 218, 0.68)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 3, 19, 7.8, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          ctx.save();
          ctx.translate(0, -hop);
          ctx.rotate(kbLean);
          ctx.save();
          ctx.scale(f.facing, 1);
          this.drawStripFrame(
            ctx,
            `anim-${f.kind}`,
            `foe-${f.kind}`,
            frameIdx,
            targetH,
            6,
          );
          if (f.hitFlash > 0.12) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(0.68, f.hitFlash * 0.65);
            this.drawStripFrame(
              ctx,
              `anim-${f.kind}`,
              `foe-${f.kind}`,
              frameIdx,
              targetH,
              6,
            );
          }
          ctx.restore();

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

          if (f.hp < f.maxHp) {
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
          if (f.armor >= 0.15) {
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
        },
      });
    }

    // 8e. Reverse-Maze Rolling Blazing Hay-Bale Boulders
    const hayImg = getWhiskerwatchArt('prop-haywall');
    for (const b of g.boulders) {
      yDrawables.push({
        y: b.y + 8,
        draw: () => {
          ctx.save();
          ctx.translate(b.x, b.y - 10);
          const fg = ctx.createRadialGradient(0, 0, 12, 0, 0, 36);
          fg.addColorStop(0, 'rgba(255, 224, 110, 0.88)');
          fg.addColorStop(0.55, 'rgba(255, 96, 26, 0.74)');
          fg.addColorStop(1, 'rgba(255, 60, 16, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath();
          ctx.arc(0, 0, 36, 0, Math.PI * 2);
          ctx.fill();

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
        },
      });
    }

    // Sort and paint all grounded entities in true painter's Y-order!
    yDrawables.sort((a, b) => a.y - b.y);
    for (const item of yDrawables) {
      item.draw();
    }

    // 9. Comic Tumble-Poof Dying Foes
    for (const d of this.dyingFoes) {
      const u = d.life / d.maxLife;
      const img = getWhiskerwatchArt(`foe-${d.kind}`);
      const h = d.kind === 'condor' ? 120 : 48;
      ctx.save();
      ctx.translate(d.x, d.y - 14);
      ctx.rotate(d.spin * u);
      const sc = Math.max(0.1, 1 - u * 0.78);
      ctx.scale(sc, sc);
      ctx.globalAlpha = Math.max(0, 1 - u * 0.95);
      if (img) {
        const w = (img.naturalWidth / img.naturalHeight) * h;
        ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
      }
      ctx.restore();
    }

    // 10. Aerial Layer: 4-Frame Flapping Night Owls & Iron-Winged Condor Boss!
    const airFoes = g.foes
      .filter((f) => f.alive && f.air)
      .sort((a, b) => a.y - b.y);
    const condorCycle = [0, 1, 2, 3, 2, 1];
    for (const f of airFoes) {
      const targetH = f.kind === 'condor' ? 142 : 68;
      const flapFreq = f.kind === 'condor' ? 6.4 : 9.0;
      const flap = Math.sin(time * flapFreq + f.id);
      const hover = flap * (f.kind === 'condor' ? 8 : 6);
      const bank = Math.cos(time * flapFreq + f.id) * 0.055;
      const frameIdx =
        f.kind === 'condor'
          ? condorCycle[Math.floor(time * 6.5 + f.id) % condorCycle.length]
          : Math.floor(time * 8.8 + f.id * 1.3) % 4;

      ctx.save();
      ctx.translate(f.x, f.y - 10 - hover);
      ctx.rotate(bank);

      // Curved downstroke air swoosh on downstroke frame
      if (frameIdx === 2) {
        ctx.save();
        ctx.strokeStyle = 'rgba(232, 240, 255, 0.35)';
        ctx.lineWidth = f.kind === 'condor' ? 3 : 1.8;
        ctx.beginPath();
        ctx.arc(
          0,
          -targetH * 0.35,
          f.kind === 'condor' ? 54 : 26,
          0.3,
          Math.PI - 0.3,
        );
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.scale(f.facing, 1);
      this.drawStripFrame(
        ctx,
        `anim-${f.kind}`,
        `foe-${f.kind}`,
        frameIdx,
        targetH,
        10,
      );
      if (f.hitFlash > 0.12) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.min(0.68, f.hitFlash * 0.65);
        this.drawStripFrame(
          ctx,
          `anim-${f.kind}`,
          `foe-${f.kind}`,
          frameIdx,
          targetH,
          10,
        );
      }
      ctx.restore();

      if (f.kind === 'condor') {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const eyePulse = 0.72 + Math.sin(time * 10) * 0.28;
        const ex = f.facing * 25;
        const ey = -targetH * 0.72;
        const eg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 17 * eyePulse);
        eg.addColorStop(0, 'rgba(255, 190, 60, 0.92)');
        eg.addColorStop(1, 'rgba(255, 80, 20, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ex, ey, 17 * eyePulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (f.hp < f.maxHp && f.kind !== 'condor') {
        const bw = 36;
        ctx.fillStyle = INK;
        ctx.fillRect(-bw / 2, -targetH - 4, bw, 5.5);
        ctx.fillStyle = f.burn > 0 ? '#ff7d2e' : '#e24a3e';
        ctx.fillRect(
          -bw / 2 + 1,
          -targetH - 3,
          (bw - 2) * Math.max(0, f.hp / f.maxHp),
          3.5,
        );
      }
      ctx.restore();
    }

    // 11. Projectiles, Cannon Smoke Rings, Shockwaves, Wind Crescents & Jagged Chain Lightning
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
      } else if (p.kind === 'frost-dart') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(ang);
        ctx.fillStyle = p.freeze
          ? 'rgba(180, 250, 255, 0.52)'
          : 'rgba(92, 245, 224, 0.42)';
        ctx.beginPath();
        ctx.ellipse(-4, 0, 12, 4.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = p.freeze ? '#e6ffff' : '#66f7e2';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-2, -4.2);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-2, 4.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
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

    for (const q of this.quills) {
      const a = 1 - q.life / q.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.translate(q.x, q.y);
      ctx.rotate(q.angle);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-10, 0);
      ctx.lineTo(10, 0);
      ctx.stroke();
      ctx.strokeStyle = q.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(11, 0);
      ctx.stroke();
      ctx.restore();
    }

    for (const sr of this.smokeRings) {
      const u = sr.life / sr.maxLife;
      ctx.save();
      ctx.globalAlpha = (1 - u) * 0.6;
      ctx.strokeStyle = '#efe6d5';
      ctx.lineWidth = 3.2 * (1 - u * 0.5);
      ctx.beginPath();
      ctx.ellipse(sr.x, sr.y, 7 + u * 18, 3.5 + u * 8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const sw of this.waves) {
      const u = sw.life / sw.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - u);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth * (1 - u * 0.55);
      ctx.beginPath();
      if (sw.flat) {
        ctx.ellipse(
          sw.x,
          sw.y,
          8 + u * sw.maxR,
          (8 + u * sw.maxR) * 0.52,
          0,
          0,
          Math.PI * 2,
        );
      } else {
        ctx.arc(sw.x, sw.y, 8 + u * sw.maxR, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    }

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

    for (const bolt of g.bolts) {
      const a = 1 - bolt.life / bolt.maxLife;
      const jagged: Array<{ x: number; y: number }> = [];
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

    // 12. Rich Typed Particles (dots, sparks, smoke, tumbling leaves, falling feathers)
    for (const pt of this.particles) {
      const a = 1 - pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.kind === 'smoke' ? a * 0.62 : a);
      ctx.fillStyle = pt.color;
      if (pt.kind === 'leaf' || pt.kind === 'feather') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot ?? 0);
        ctx.beginPath();
        ctx.ellipse(
          0,
          0,
          pt.size * (pt.kind === 'feather' ? 1.5 : 1.1),
          pt.size * 0.48,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
      } else {
        const rad =
          pt.kind === 'smoke'
            ? pt.size * (0.7 + (1 - a) * 0.8)
            : pt.size * (0.35 + a * 0.65);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.8, rad), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 13. Arcing Golden Acorn Coin Pickups flying into the Acorn Pouch!
    for (const ac of this.flyingAcorns) {
      if (ac.life < 0) continue;
      const u = Math.min(1, ac.life / ac.maxLife);
      const ease = u * u * (3 - 2 * u);
      const x = ac.sx + (ac.tx - ac.sx) * ease;
      const y =
        ac.sy + (ac.ty - ac.sy) * ease - Math.sin(u * Math.PI) * ac.arcH;
      this.drawGoldenAcorn(ctx, x, y, 0.92 - u * 0.22);
    }

    // 14. Living Biome Atmosphere & Edge Vignette
    this.drawAmbientAtmosphere(ctx, g, time);

    // 15. Hand-Crafted Comic Speech Bubbles & Floating Callouts
    for (const b of this.bubbles) {
      this.drawComicSpeechBubble(ctx, b);
    }
    for (const tx of this.texts) {
      const a = 1 - tx.life / tx.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = tx.big
        ? '700 15.5px Georgia, serif'
        : '700 13px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.8;
      ctx.strokeStyle = INK;
      ctx.strokeText(tx.text, tx.x, tx.y);
      ctx.fillStyle = tx.color;
      ctx.fillText(tx.text, tx.x, tx.y);
      ctx.restore();
    }

    // 16. RTS Drag-Select Marquee Box
    if (ui.dragBox.active) {
      const x = Math.min(ui.dragBox.x0, ui.dragBox.x1);
      const y = Math.min(ui.dragBox.y0, ui.dragBox.y1);
      const w = Math.abs(ui.dragBox.x1 - ui.dragBox.x0);
      const h = Math.abs(ui.dragBox.y1 - ui.dragBox.y0);
      ctx.save();
      ctx.fillStyle = 'rgba(136, 247, 191, 0.16)';
      ctx.strokeStyle = '#88f7bf';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, w, h);
      ctx.strokeRect(x, y, w, h);
      ctx.restore();
    }

    ctx.restore();
  }
}
