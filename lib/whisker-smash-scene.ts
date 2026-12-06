/**
 * Whisker Smash: Pickleball Overdrive — Neo-Shonen Cel-Shaded 2.5D Anime Renderer
 *
 * - Perspective trapezoid court projection with glowing Non-Volley Kitchen zone & landing target ring
 * - 5 bespoke animated anime stadium backdrops (Cedar Rooftop, Neon Night Court, Yuzu Onsen,
 *   Bellspire Storm Arena, Grand Andes Sky-Dome) with cheering silhouettes & floodlight cones
 * - Expressive cel-shaded Dora, Enzo & 5 unique Story Rival athletes with dash afterimages,
 *   fluttering headbands, paddle swing arcs, and true Y-depth sorting
 * - Diagonal manga cut-in overlays featuring painted anime bust portraits, speed lines & impact stamps
 */

import {
  WS_ANIM_FRAMES,
  getWhiskerSmashArt,
  preloadWhiskerSmashArt,
  type WsArtKey,
} from './whisker-smash-art';
import {
  COURT_BOT,
  COURT_LEFT,
  COURT_RIGHT,
  COURT_TOP,
  GRAV,
  KITCHEN_DEPTH,
  NET_X,
  WORLD_H,
  WORLD_W,
  type Athlete,
  type ChapterDef,
  type SmashEvent,
  type SmashGame,
} from './whisker-smash-game';

const INK = '#11131f';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'spark' | 'petal' | 'ring' | 'smoke';
  rot?: number;
  vrot?: number;
}

interface AfterImage {
  x: number;
  y: number;
  s: number;
  key: WsArtKey;
  frameIdx: number;
  targetH: number;
  color: string;
  life: number;
  maxLife: number;
}

interface AnimRig {
  svx: number;
  svy: number;
  runPhase: number;
  runBlend: number;
  lean: number;
  sx: number;
  sy: number;
  lift: number;
  dustCd: number;
  wingPhase: number;
  dashGhostCd: number;
}

interface BallHole3D {
  x: number;
  y: number;
  z: number;
}

// 14 evenly distributed pickleball perforations on a unit sphere (Fibonacci lattice)
const PICKLEBALL_HOLES: BallHole3D[] = Array.from({ length: 14 }, (_, i) => {
  const y = 1 - (i / 13) * 2;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const theta = i * 2.399963229728653; // golden angle
  return { x: Math.cos(theta) * r, y, z: Math.sin(theta) * r };
});

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

interface CalloutStamp {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

interface TrailPt {
  x: number;
  y: number;
  life: number;
  color: string;
  w: number;
}

interface Viewport {
  scale: number;
  ox: number;
  oy: number;
}

/**
 * Project logical court coordinates (wx, wy, wz) into crisp 2.5D perspective screen coords.
 * Deeper Y (closer to top of court) narrows slightly toward center for authentic stadium depth.
 */
function project(
  wx: number,
  wy: number,
  wz = 0,
): { x: number; y: number; s: number } {
  const depth = Math.max(
    0,
    Math.min(1.2, (wy - COURT_TOP) / (COURT_BOT - COURT_TOP)),
  );
  const persp = 0.84 + depth * 0.22; // 0.84 at back sideline -> 1.06 at front sideline
  const px = NET_X + (wx - NET_X) * persp;
  const py = 248 + depth * 365 - wz * persp;
  return { x: px, y: py, s: persp };
}

export class WhiskerSmashScene {
  private particles: Particle[] = [];
  private afterImages: AfterImage[] = [];
  private stamps: CalloutStamp[] = [];
  private trail: TrailPt[] = [];
  private rigs = new Map<string, AnimRig>();
  private ballRoll = 0;
  private ballPitch = 0;
  private ballBounceSquash = 0;
  private flash = 0;

  constructor() {
    preloadWhiskerSmashArt();
  }

  reset(): void {
    this.particles = [];
    this.afterImages = [];
    this.stamps = [];
    this.trail = [];
    this.rigs.clear();
    this.ballRoll = 0;
    this.ballPitch = 0;
    this.ballBounceSquash = 0;
    this.flash = 0;
  }

  private getRig(id: string): AnimRig {
    let rig = this.rigs.get(id);
    if (!rig) {
      rig = {
        svx: 0,
        svy: 0,
        runPhase: id === 'enzo' ? 1.4 : 0,
        runBlend: 0,
        lean: 0,
        sx: 1,
        sy: 1,
        lift: 0,
        dustCd: 0,
        wingPhase: 0,
        dashGhostCd: 0,
      };
      this.rigs.set(id, rig);
    }
    return rig;
  }

  handleEvents(events: SmashEvent[]): void {
    for (const ev of events) {
      if (ev.k === 'hit') {
        const pt = project(ev.x, ev.y, ev.z);
        const col =
          ev.kind === 'super-dora'
            ? '#ff88bc'
            : ev.kind === 'super-enzo'
              ? '#7cf3ff'
              : ev.kind === 'super-duo'
                ? '#ffe066'
                : ev.kind === 'super-boss'
                  ? '#ff6b42'
                  : ev.kind === 'dink'
                    ? '#a8ff8e'
                    : '#fff18c';
        const cnt = ev.kind.startsWith('super-') ? 24 : 10;
        for (let i = 0; i < cnt; i++) {
          const a = (Math.PI * 2 * i) / cnt + Math.random() * 0.3;
          const sp =
            (ev.kind.startsWith('super-') ? 240 : 120) *
            (0.5 + Math.random() * 0.7);
          this.particles.push({
            x: pt.x,
            y: pt.y,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 30,
            size: ev.kind.startsWith('super-') ? 5.5 : 3.5,
            color: i % 3 === 0 ? '#ffffff' : col,
            life: 0,
            maxLife: 0.42,
            kind: ev.kind === 'super-dora' ? 'petal' : 'spark',
            rot: a,
            vrot: 8,
          });
        }
        this.particles.push({
          x: pt.x,
          y: pt.y,
          vx: 0,
          vy: 0,
          size: ev.kind.startsWith('super-') ? 68 : 34,
          color: col,
          life: 0,
          maxLife: 0.28,
          kind: 'ring',
        });
        if (ev.kind === 'dink') {
          this.stamps.push({
            x: pt.x,
            y: pt.y - 24,
            text: 'DINK!',
            color: '#a6ff96',
            life: 0,
            maxLife: 0.55,
          });
        } else if (ev.kind.startsWith('super-')) {
          this.flash = 0.55;
        }
      } else if (ev.k === 'bounce') {
        const pt = project(ev.x, ev.y, 0);
        this.ballBounceSquash = ev.crater ? 1 : 0.72;
        this.particles.push({
          x: pt.x,
          y: pt.y,
          vx: 0,
          vy: 0,
          size: ev.crater ? 66 : 26,
          color: ev.color,
          life: 0,
          maxLife: 0.3,
          kind: 'ring',
        });
        if (ev.crater) {
          this.flash = 0.4;
          this.stamps.push({
            x: pt.x,
            y: pt.y - 26,
            text: 'BOOM!!',
            color: '#ffe066',
            life: 0,
            maxLife: 0.75,
            big: true,
          });
        }
      } else if (ev.k === 'parry') {
        const pt = project(ev.x, ev.y, 28);
        this.flash = 0.7;
        this.particles.push({
          x: pt.x,
          y: pt.y,
          vx: 0,
          vy: 0,
          size: 98,
          color: '#ffe878',
          life: 0,
          maxLife: 0.36,
          kind: 'ring',
        });
        for (let i = 0; i < 20; i++) {
          const a = (Math.PI * 2 * i) / 20;
          this.particles.push({
            x: pt.x,
            y: pt.y,
            vx: Math.cos(a) * 290,
            vy: Math.sin(a) * 220,
            size: 5,
            color: i % 2 === 0 ? '#ffe878' : '#82f7ff',
            life: 0,
            maxLife: 0.48,
            kind: 'spark',
          });
        }
        this.stamps.push({
          x: pt.x,
          y: pt.y - 36,
          text: 'CLASH PARRY!! +32%',
          color: '#ffe878',
          life: 0,
          maxLife: 0.95,
          big: true,
        });
      } else if (ev.k === 'dash') {
        const pt = project(ev.x, ev.y, 0);
        for (let i = 0; i < 6; i++) {
          const ang = Math.PI + (Math.random() - 0.5) * 1.4;
          const sp = 60 + Math.random() * 90;
          this.particles.push({
            x: pt.x,
            y: pt.y + 4,
            vx: (ev.side === 'left' ? -1 : 1) * Math.abs(Math.cos(ang)) * sp,
            vy: -12 - Math.random() * 28,
            size: 5 + Math.random() * 4,
            color: ev.side === 'left' ? '#ffd6e8' : '#ffe4b8',
            life: 0,
            maxLife: 0.34,
            kind: 'smoke',
          });
        }
      } else if (ev.k === 'fault') {
        const pt = project(ev.x, ev.y, 20);
        this.stamps.push({
          x: pt.x,
          y: pt.y,
          text: ev.label,
          color: '#ff665c',
          life: 0,
          maxLife: 1.05,
          big: true,
        });
      } else if (ev.k === 'cutin') {
        this.flash = 0.65;
      }
    }
  }

  private computeViewport(cw: number, ch: number): Viewport {
    const scale = Math.min(cw / WORLD_W, ch / WORLD_H);
    return {
      scale,
      ox: (cw - WORLD_W * scale) * 0.5,
      oy: (ch - WORLD_H * scale) * 0.5,
    };
  }

  private drawBackdrop(
    ctx: CanvasRenderingContext2D,
    ch: ChapterDef,
    time: number,
  ): void {
    const pal = ch.palette;
    const sky = ctx.createLinearGradient(0, 0, 0, 250);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WORLD_W, 255);

    // Venue-specific anime backdrop landmarks
    ctx.save();
    if (ch.id === 'rooftop') {
      // Golden hour sun + stylized mountain ridges + cedar banner posts
      const sun = ctx.createRadialGradient(960, 120, 16, 960, 120, 170);
      sun.addColorStop(0, '#fff7c4');
      sun.addColorStop(0.45, 'rgba(255, 210, 110, 0.55)');
      sun.addColorStop(1, 'rgba(255, 160, 80, 0)');
      ctx.fillStyle = sun;
      ctx.beginPath();
      ctx.arc(960, 120, 170, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(110, 56, 48, 0.35)';
      ctx.beginPath();
      ctx.moveTo(0, 220);
      ctx.lineTo(220, 110);
      ctx.lineTo(440, 190);
      ctx.lineTo(740, 96);
      ctx.lineTo(1040, 175);
      ctx.lineTo(1280, 115);
      ctx.lineTo(1280, 250);
      ctx.lineTo(0, 250);
      ctx.closePath();
      ctx.fill();
    } else if (ch.id === 'hawker') {
      // Cyber-dusk skyline + glowing magenta/cyan neon billboards
      ctx.fillStyle = '#0e1024';
      const bldgs = [
        [30, 80, 90],
        [135, 55, 110],
        [270, 95, 85],
        [920, 60, 115],
        [1060, 88, 95],
        [1170, 48, 100],
      ];
      for (const [bx, by, bw] of bldgs) {
        ctx.fillRect(bx, by, bw, 220 - by);
        ctx.fillStyle =
          bx % 2 === 0
            ? 'rgba(102, 247, 255, 0.55)'
            : 'rgba(255, 96, 176, 0.55)';
        ctx.fillRect(bx + 10, by + 14, bw - 20, 8);
        ctx.fillStyle = '#0e1024';
      }
    } else if (ch.id === 'onsen') {
      // Bamboo grove silhouettes + glowing warm yuzu paper lanterns + drifting steam
      ctx.strokeStyle = 'rgba(20, 52, 46, 0.45)';
      ctx.lineWidth = 8;
      for (let i = 0; i < 12; i++) {
        const bx = 60 + i * 112;
        ctx.beginPath();
        ctx.moveTo(bx, 240);
        ctx.lineTo(bx + Math.sin(time + i) * 5, 18);
        ctx.stroke();
      }
      for (let i = 0; i < 6; i++) {
        const lx = 150 + i * 195;
        const ly = 72 + Math.sin(time * 2 + i) * 6;
        ctx.fillStyle = 'rgba(255, 226, 110, 0.32)';
        ctx.beginPath();
        ctx.arc(lx, ly, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe678';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(lx, ly, 12, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (ch.id === 'bellspire') {
      // Stormy cloud bands + giant copper bell tower silhouettes + electric bolts
      ctx.fillStyle = 'rgba(18, 24, 48, 0.55)';
      ctx.fillRect(90, 45, 76, 195);
      ctx.fillRect(1114, 45, 76, 195);
      ctx.strokeStyle = 'rgba(124, 243, 255, 0.35)';
      ctx.lineWidth = 2.5;
      if (Math.sin(time * 3.7) > 0.88) {
        ctx.beginPath();
        ctx.moveTo(640, 10);
        ctx.lineTo(615, 75);
        ctx.lineTo(652, 110);
        ctx.lineTo(628, 178);
        ctx.stroke();
      }
    } else {
      // Grand Andes Sky-Dome: sweeping arched stadium ribs + starry apex + floodlights
      ctx.strokeStyle = 'rgba(195, 225, 255, 0.25)';
      ctx.lineWidth = 4;
      for (let r = 0; r < 5; r++) {
        ctx.beginPath();
        ctx.arc(
          WORLD_W * 0.5,
          420,
          460 + r * 68,
          Math.PI * 1.12,
          Math.PI * 1.88,
        );
        ctx.stroke();
      }
      for (let s = 0; s < 24; s++) {
        const sx = (s * 173 + 45) % WORLD_W;
        const sy = 16 + ((s * 67) % 110);
        const tw = 0.4 + 0.6 * Math.sin(time * 3.5 + s);
        ctx.fillStyle = `rgba(255, 246, 200, ${tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Stadium floodlight cones
    ctx.globalCompositeOperation = 'lighter';
    for (const lx of [220, 640, 1060]) {
      const beam = ctx.createRadialGradient(lx, 12, 8, lx, 190, 260);
      beam.addColorStop(0, 'rgba(255, 248, 210, 0.28)');
      beam.addColorStop(1, 'rgba(255, 248, 210, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - 20, 0);
      ctx.lineTo(lx - 180, 250);
      ctx.lineTo(lx + 180, 250);
      ctx.lineTo(lx + 20, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Cheering grandstand crowd strip
    ctx.fillStyle = 'rgba(13, 17, 32, 0.62)';
    ctx.fillRect(0, 162, WORLD_W, 82);
    for (let i = 0; i < 54; i++) {
      const cx = 14 + i * 24;
      const hop = Math.abs(Math.sin(time * 5.2 + i * 0.73)) * 5.5;
      ctx.fillStyle =
        i % 5 === 0
          ? pal.kitchen
          : i % 5 === 2
            ? pal.rivalAccent
            : 'rgba(232, 240, 255, 0.34)';
      ctx.beginPath();
      ctx.arc(cx, 214 - hop, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stadium outer apron
    ctx.fillStyle = pal.courtOut;
    ctx.fillRect(0, 232, WORLD_W, WORLD_H - 232);
  }

  private drawCourt(
    ctx: CanvasRenderingContext2D,
    g: SmashGame,
    time: number,
  ): void {
    const pal = g.chapter.palette;
    const tl = project(COURT_LEFT, COURT_TOP);
    const tr = project(COURT_RIGHT, COURT_TOP);
    const br = project(COURT_RIGHT, COURT_BOT);
    const bl = project(COURT_LEFT, COURT_BOT);

    // Main court polygon
    ctx.save();
    ctx.fillStyle = pal.courtMain;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    ctx.fill();

    // Glowing Non-Volley Zones ("THE KITCHEN") on both sides of the net!
    const klTop = project(NET_X - KITCHEN_DEPTH, COURT_TOP);
    const klBot = project(NET_X - KITCHEN_DEPTH, COURT_BOT);
    const krTop = project(NET_X + KITCHEN_DEPTH, COURT_TOP);
    const krBot = project(NET_X + KITCHEN_DEPTH, COURT_BOT);
    const netTop = project(NET_X, COURT_TOP);
    const netBot = project(NET_X, COURT_BOT);

    const leftWarn =
      (g.dora.inKitchen || g.enzo.inKitchen) &&
      g.ball.bouncesOnSide === 0 &&
      g.ball.vx < 0;
    ctx.fillStyle = leftWarn ? '#ff4a3d' : pal.kitchen;
    ctx.globalAlpha = leftWarn ? 0.92 + Math.sin(time * 20) * 0.08 : 0.84;
    ctx.beginPath();
    ctx.moveTo(klTop.x, klTop.y);
    ctx.lineTo(netTop.x, netTop.y);
    ctx.lineTo(netBot.x, netBot.y);
    ctx.lineTo(klBot.x, klBot.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.kitchen;
    ctx.globalAlpha = 0.84;
    ctx.beginPath();
    ctx.moveTo(netTop.x, netTop.y);
    ctx.lineTo(krTop.x, krTop.y);
    ctx.lineTo(krBot.x, krBot.y);
    ctx.lineTo(netBot.x, netBot.y);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;

    // Crisp white pickleball court lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(tl.x, tl.y);
    ctx.lineTo(tr.x, tr.y);
    ctx.lineTo(br.x, br.y);
    ctx.lineTo(bl.x, bl.y);
    ctx.closePath();
    // Kitchen lines
    ctx.moveTo(klTop.x, klTop.y);
    ctx.lineTo(klBot.x, klBot.y);
    ctx.moveTo(krTop.x, krTop.y);
    ctx.lineTo(krBot.x, krBot.y);
    // Center service lines
    const midY = (COURT_TOP + COURT_BOT) * 0.5;
    const mlOut = project(COURT_LEFT, midY);
    const mlIn = project(NET_X - KITCHEN_DEPTH, midY);
    const mrIn = project(NET_X + KITCHEN_DEPTH, midY);
    const mrOut = project(COURT_RIGHT, midY);
    ctx.moveTo(mlOut.x, mlOut.y);
    ctx.lineTo(mlIn.x, mlIn.y);
    ctx.moveTo(mrIn.x, mrIn.y);
    ctx.lineTo(mrOut.x, mrOut.y);
    ctx.stroke();

    // Subtle court stencils
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.font = '900 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KITCHEN', (klBot.x + netBot.x) * 0.5, netBot.y - 16);
    ctx.fillText('KITCHEN', (krBot.x + netBot.x) * 0.5, netBot.y - 16);

    // Meteor / Overdrive Scorch Craters on the paint!
    for (const cr of g.craters) {
      const p = project(cr.x, cr.y);
      const a = Math.max(0, 1 - cr.life / cr.maxLife);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(14, 14, 24, 0.45)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 26 * p.s, 11 * p.s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.6;
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(
          p.x + Math.cos(ang) * 44 * p.s,
          p.y + Math.sin(ang) * 20 * p.s,
        );
        ctx.stroke();
      }
      ctx.strokeStyle = cr.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 20 * p.s, 8.5 * p.s, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Predicted Ball Landing Reticle (super helpful for arcade timing!)
    if (g.state === 'RALLY' && g.ball.inPlay && g.ball.z > 4) {
      const b = g.ball;
      const disc = b.vz * b.vz + 2 * GRAV * Math.max(0, b.z);
      const tLand = Math.max(0.02, (b.vz + Math.sqrt(disc)) / GRAV);
      const lx = b.x + b.vx * tLand;
      const ly = b.y + b.vy * tLand + 0.5 * b.spinVy * tLand * tLand;
      if (
        lx >= COURT_LEFT - 40 &&
        lx <= COURT_RIGHT + 40 &&
        ly >= COURT_TOP - 40 &&
        ly <= COURT_BOT + 40
      ) {
        const lp = project(lx, ly);
        const pulse = 0.8 + Math.sin(time * 16) * 0.2;
        ctx.save();
        ctx.strokeStyle = b.isSuper ? '#ffe066' : 'rgba(216, 255, 59, 0.82)';
        ctx.lineWidth = b.isSuper ? 3 : 2;
        ctx.beginPath();
        ctx.ellipse(
          lp.x,
          lp.y,
          20 * lp.s * pulse,
          9 * lp.s * pulse,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        if (b.isSuper) {
          ctx.fillStyle = 'rgba(255, 224, 102, 0.2)';
          ctx.fill();
        }
        ctx.restore();
      }
    }

    // Center Pickleball Net (Translucent Mesh + Posts + White Top Tape)
    const netH = 44;
    ctx.fillStyle = 'rgba(14, 18, 34, 0.42)';
    ctx.beginPath();
    ctx.moveTo(netTop.x - 4, netTop.y - netH);
    ctx.lineTo(netTop.x + 4, netTop.y - netH);
    ctx.lineTo(netBot.x + 5, netBot.y);
    ctx.lineTo(netBot.x - 5, netBot.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.2;
    for (let u = 0.08; u < 1; u += 0.09) {
      const y = netTop.y + (netBot.y - netTop.y) * u;
      ctx.beginPath();
      ctx.moveTo(netTop.x - 5, y - netH * (1 - u * 0.15));
      ctx.lineTo(netTop.x + 5, y);
      ctx.stroke();
    }
    // Crisp white top tape
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(netTop.x - 4, netTop.y - netH - 5);
    ctx.lineTo(netTop.x + 4, netTop.y - netH - 5);
    ctx.lineTo(netBot.x + 4, netBot.y - netH + 2);
    ctx.lineTo(netBot.x - 4, netBot.y - netH + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Net posts
    for (const [px, py] of [
      [netTop.x, netTop.y],
      [netBot.x, netBot.y],
    ]) {
      ctx.fillStyle = '#2d3448';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.fillRect(px - 5, py - netH - 8, 10, netH + 10);
      ctx.strokeRect(px - 5, py - netH - 8, 10, netH + 10);
    }
    ctx.restore();
  }

  private drawStripFrame(
    ctx: CanvasRenderingContext2D,
    key: WsArtKey,
    frameIdx: number,
    targetH: number,
    yBottom: number,
  ): boolean {
    const strip = getWhiskerSmashArt(key);
    const count = WS_ANIM_FRAMES[key] ?? 1;
    if (!strip || count < 1) return false;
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
    return true;
  }

  private spawnFootDust(
    x: number,
    y: number,
    vx: number,
    color = 'rgba(246, 240, 224, 0.72)',
  ): void {
    const pt = project(x, y, 0);
    for (let i = 0; i < 2; i++) {
      this.particles.push({
        x: pt.x + (Math.random() - 0.5) * 10,
        y: pt.y + 4,
        vx: -vx * 0.14 + (Math.random() - 0.5) * 26,
        vy: -14 - Math.random() * 18,
        size: 4 + Math.random() * 3,
        color,
        life: 0,
        maxLife: 0.32,
        kind: 'smoke',
      });
    }
  }

  private drawSwingSmear(
    ctx: CanvasRenderingContext2D,
    side: 'left' | 'right',
    kind: Athlete['swingKind'],
    progress: number,
  ): void {
    const alpha = Math.sin(Math.min(1, Math.max(0, progress)) * Math.PI) * 0.65;
    if (alpha <= 0.04) return;
    const isSuper = Boolean(kind?.startsWith('super-'));
    const col =
      kind === 'super-dora'
        ? '#ff85bc'
        : kind === 'super-enzo'
          ? '#7cf3ff'
          : kind === 'super-duo'
            ? '#ffe066'
            : kind === 'super-boss'
              ? '#ff6b42'
              : side === 'left'
                ? '#fff0a8'
                : '#ffd18c';
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = col;
    ctx.lineWidth = isSuper ? 10 : 5.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (side === 'left') {
      ctx.arc(16, -46, isSuper ? 56 : 44, -1.15, 0.78);
    } else {
      ctx.arc(-16, -46, isSuper ? 56 : 44, Math.PI - 0.78, Math.PI + 1.15);
    }
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = isSuper ? 3.5 : 2;
    ctx.stroke();
    ctx.restore();
  }

  private drawChinchilla(
    ctx: CanvasRenderingContext2D,
    a: Athlete,
    g: SmashGame,
    isActive: boolean,
    time: number,
    dt: number,
  ): void {
    const p = project(a.x, a.y);
    const isDora = a.id === 'dora';
    const artKey: WsArtKey = isDora ? 'anim-dora' : 'anim-enzo';
    const rig = this.getRig(a.id);

    // Smooth velocity & motion state for silky 60fps animation
    rig.svx = damp(rig.svx, a.vx, 14, dt);
    rig.svy = damp(rig.svy, a.vy, 14, dt);
    const speed = Math.hypot(rig.svx, rig.svy);
    const moving = speed > 28;
    rig.runBlend = damp(rig.runBlend, moving ? 1 : 0, 12, dt);
    rig.dustCd = Math.max(0, rig.dustCd - dt);
    rig.dashGhostCd = Math.max(0, rig.dashGhostCd - dt);

    if (moving) {
      rig.runPhase += Math.min(speed, 460) * dt * 0.042;
      if (rig.dustCd <= 0 && a.dashTimer <= 0) {
        this.spawnFootDust(a.x, a.y, rig.svx);
        rig.dustCd = 0.22;
      }
    }

    // 8 hand-painted anime frames:
    // 0=ready paddle stance (clean idle!), 2 & 3=matched running stride A/B (no paddle blink!),
    // 4=windup, 5=forehand crescent slash, 6=Velvet Hop lunge, 7=Overdrive jump smash
    let frameIdx = 0;
    let targetLift = 0;
    let targetSx = 1;
    let targetSy = 1;
    let targetLean = Math.max(-0.11, Math.min(0.11, rig.svx / 3200));

    if (a.swingTimer > 0) {
      const u = 1 - a.swingTimer / 0.24; // 0 -> 1 through swing
      if (a.swingKind?.startsWith('super-')) {
        frameIdx = 7;
        targetLift = 24 * Math.sin(u * Math.PI);
        targetSx = 1 + Math.sin(u * Math.PI) * 0.1;
        targetSy = 1 + Math.sin(u * Math.PI) * 0.06;
        targetLean = 0.08;
      } else if (a.swingTimer > 0.165) {
        // Phase 1: Coiled windup anticipation
        frameIdx = 4;
        targetSx = 1.07;
        targetSy = 0.93;
        targetLean = -0.07;
      } else {
        // Phase 2 & 3: Explosive follow-through slash + elastic snap
        frameIdx = 5;
        const snap = Math.sin(((0.165 - a.swingTimer) / 0.165) * Math.PI);
        targetLift = snap * 5;
        targetSx = 1 + snap * 0.1;
        targetSy = 1 - snap * 0.06;
        targetLean = 0.1 * snap;
      }
    } else if (a.dashTimer > 0) {
      frameIdx = 6;
      const du = 1 - a.dashTimer / 0.2;
      targetLift = Math.sin(du * Math.PI) * 14 + 3;
      targetSx = 1.12;
      targetSy = 0.9;
      targetLean = Math.max(-0.16, Math.min(0.16, rig.svx / 1800)) || 0.1;
      if (rig.dashGhostCd <= 0) {
        this.afterImages.push({
          x: p.x,
          y: p.y - rig.lift * p.s,
          s: p.s,
          key: artKey,
          frameIdx: 6,
          targetH: 126,
          color: isDora ? '#ff9cc6' : '#7cf3ff',
          life: 0,
          maxLife: 0.24,
        });
        rig.dashGhostCd = 0.045;
      }
    } else if (rig.runBlend > 0.35) {
      // Smooth matched stride alternation [2, 3] driven by distance covered
      frameIdx = Math.floor(rig.runPhase) % 2 === 0 ? 2 : 3;
      const bounce = Math.abs(Math.sin(rig.runPhase * Math.PI));
      const plant = Math.cos(rig.runPhase * Math.PI * 2);
      targetLift = bounce * 6.5 * rig.runBlend;
      targetSx = 1 - plant * 0.045 * rig.runBlend;
      targetSy = 1 + plant * 0.05 * rig.runBlend;
    } else {
      // Cohesive Frame 0 ready stance with silky 60fps breathing squash/stretch & micro-sway!
      frameIdx = 0;
      const breathPhase = time * 4.4 + (isDora ? 0 : 1.3);
      const breath = Math.sin(breathPhase);
      const ballComing =
        g.state === 'RALLY' &&
        g.ball.inPlay &&
        g.ball.vx < 0 &&
        Math.hypot(g.ball.x - a.x, g.ball.y - a.y) < 220;
      const crouch = ballComing ? 0.045 : 0;
      targetLift = Math.max(0, breath) * 2.2;
      targetSx = 1 + breath * 0.024 + crouch;
      targetSy = 1 - breath * 0.026 - crouch;
      targetLean = Math.sin(time * 2.2 + (isDora ? 0 : 1.1)) * 0.022;
    }

    rig.lift = damp(rig.lift, targetLift, 18, dt);
    rig.sx = damp(rig.sx, targetSx, 18, dt);
    rig.sy = damp(rig.sy, targetSy, 18, dt);
    rig.lean = damp(rig.lean, targetLean, 16, dt);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.s, p.s);

    if (isActive) {
      ctx.save();
      ctx.strokeStyle = isDora ? '#ff8ec0' : '#7cf3ff';
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 6, 36 + Math.sin(time * 6) * 1.8, 13, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const shScale = Math.max(0.65, 1 - rig.lift * 0.014);
    ctx.fillStyle = 'rgba(10, 12, 24, 0.44)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 28 * shScale, 10 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    const targetH = 126;
    ctx.save();
    ctx.translate(0, -rig.lift);
    ctx.rotate(rig.lean);
    ctx.scale(rig.sx, rig.sy);
    const drawn = this.drawStripFrame(ctx, artKey, frameIdx, targetH, 12);
    if (!drawn) {
      ctx.fillStyle = isDora ? '#f2eadc' : '#8d95a6';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -36, 22, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (a.swingTimer > 0 && a.swingTimer <= 0.165) {
      this.drawSwingSmear(
        ctx,
        'left',
        a.swingKind,
        (0.165 - a.swingTimer) / 0.165,
      );
    }
    ctx.restore();

    ctx.font = '800 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = INK;
    ctx.strokeText(isDora ? 'DORA' : 'ENZO', 0, -targetH + 4 - rig.lift);
    ctx.fillStyle = isDora ? '#ffadd0' : '#9eeeff';
    ctx.fillText(isDora ? 'DORA' : 'ENZO', 0, -targetH + 4 - rig.lift);

    ctx.restore();
  }

  private drawRival(
    ctx: CanvasRenderingContext2D,
    a: Athlete,
    g: SmashGame,
    time: number,
    dt: number,
  ): void {
    const ch = g.chapter;
    const p = project(a.x, a.y);
    const artKey: WsArtKey = `anim-${ch.id}`;
    const rig = this.getRig(`rival-${ch.id}`);

    rig.svx = damp(rig.svx, a.vx, 14, dt);
    rig.svy = damp(rig.svy, a.vy, 14, dt);
    const speed = Math.hypot(rig.svx, rig.svy);
    const moving = speed > 36;
    rig.runBlend = damp(rig.runBlend, moving ? 1 : 0, 11, dt);
    rig.dustCd = Math.max(0, rig.dustCd - dt);
    rig.dashGhostCd = Math.max(0, rig.dashGhostCd - dt);
    rig.wingPhase += dt * (moving ? 9.5 : 6.2);

    if (moving && ch.id !== 'skydome') {
      rig.runPhase += Math.min(speed, 460) * dt * 0.04;
      if (rig.dustCd <= 0) {
        this.spawnFootDust(a.x, a.y, rig.svx, 'rgba(255, 232, 186, 0.65)');
        rig.dustCd = 0.24;
      }
    }

    let frameIdx = 0;
    let targetLift = 0;
    let targetSx = 1;
    let targetSy = 1;
    let targetLean = Math.max(-0.1, Math.min(0.1, rig.svx / 3200));
    const targetH = ch.id === 'skydome' ? 156 : ch.id === 'onsen' ? 134 : 126;

    if (ch.id === 'skydome') {
      // Lord Iron-Beak: smooth wingbeat hover [1, 2], swoop glide [3], windup [4], slash [5], lunge [6], super [7]
      if (a.swingTimer > 0) {
        if (a.swingKind === 'super-boss') {
          frameIdx = 7;
          targetLift = 24 + Math.sin(rig.wingPhase) * 6;
          targetSx = 1.08;
          targetSy = 1.04;
        } else if (a.swingTimer > 0.165) {
          frameIdx = 4;
          targetLift = 12;
          targetSx = 1.06;
          targetSy = 0.94;
          targetLean = 0.06;
        } else {
          frameIdx = 5;
          const snap = Math.sin(((0.165 - a.swingTimer) / 0.165) * Math.PI);
          targetLift = 14 + snap * 6;
          targetSx = 1 + snap * 0.1;
          targetSy = 1 - snap * 0.05;
          targetLean = -0.1 * snap;
        }
      } else if (a.dashTimer > 0) {
        frameIdx = 6;
        targetLift = 14;
        targetSx = 1.12;
        targetSy = 0.91;
        targetLean = -0.12;
        if (rig.dashGhostCd <= 0) {
          this.afterImages.push({
            x: p.x,
            y: p.y - rig.lift * p.s,
            s: p.s,
            key: artKey,
            frameIdx: 6,
            targetH,
            color: ch.palette.rivalAccent,
            life: 0,
            maxLife: 0.24,
          });
          rig.dashGhostCd = 0.05;
        }
      } else if (speed > 95) {
        frameIdx = 3;
        targetLift = 18 + Math.sin(rig.wingPhase) * 6;
        targetSx = 1.04;
        targetSy = 0.97;
        targetLean = Math.max(-0.14, Math.min(0.14, rig.svx / 2200));
      } else {
        // Cohesive paddleless wingbeat hover [1, 2] (never flickers paddle!)
        const flap = Math.sin(rig.wingPhase);
        frameIdx = flap >= 0 ? 1 : 2;
        targetLift = 16 + flap * 7.5;
        targetSx = 1 - flap * 0.03;
        targetSy = 1 + flap * 0.035;
        targetLean = Math.sin(time * 2.1) * 0.03;
      }
    } else {
      // 4 painted rival frames: 0=ready stance, 1=dedicated sprint/glide, 2=windup, 3=smash
      if (a.swingTimer > 0) {
        if (a.swingTimer > 0.165) {
          frameIdx = 2;
          targetSx = 1.07;
          targetSy = 0.93;
          targetLean = 0.07;
        } else {
          frameIdx = 3;
          const snap = Math.sin(((0.165 - a.swingTimer) / 0.165) * Math.PI);
          targetLift = snap * 7;
          targetSx = 1 + snap * 0.1;
          targetSy = 1 - snap * 0.06;
          targetLean = -0.1 * snap;
        }
      } else if (rig.runBlend > 0.4) {
        // Stay cleanly on sprint Frame 1 with silky stride bob + squash/stretch (no 9Hz strobe!)
        frameIdx = 1;
        const bounce = Math.abs(Math.sin(rig.runPhase * Math.PI));
        const plant = Math.cos(rig.runPhase * Math.PI * 2);
        targetLift = bounce * 7 * rig.runBlend;
        targetSx = 1 - plant * 0.05 * rig.runBlend;
        targetSy = 1 + plant * 0.055 * rig.runBlend;
        targetLean = Math.max(-0.12, Math.min(0.12, rig.svx / 2600));
      } else {
        // Cohesive Frame 0 ready stance with smooth breathing squash/stretch (never strobes!)
        frameIdx = 0;
        const breath = Math.sin(time * 4.0 + 0.8);
        targetLift = Math.max(0, breath) * 2.2;
        targetSx = 1 + breath * 0.028;
        targetSy = 1 - breath * 0.028;
        targetLean = Math.sin(time * 2.0) * 0.022;
      }
    }

    rig.lift = damp(rig.lift, targetLift, 16, dt);
    rig.sx = damp(rig.sx, targetSx, 16, dt);
    rig.sy = damp(rig.sy, targetSy, 16, dt);
    rig.lean = damp(rig.lean, targetLean, 14, dt);

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.s, p.s);

    const shScale = Math.max(0.6, 1 - rig.lift * 0.012);
    ctx.fillStyle = 'rgba(10, 12, 24, 0.45)';
    ctx.beginPath();
    ctx.ellipse(
      0,
      7,
      (ch.id === 'skydome' ? 36 : 30) * shScale,
      11 * shScale,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = ch.palette.rivalAccent;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.45 + Math.sin(time * 5.5) * 0.16;
    ctx.beginPath();
    ctx.ellipse(0, 7, ch.id === 'skydome' ? 42 : 34, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.translate(0, -rig.lift);
    ctx.rotate(rig.lean);
    ctx.scale(rig.sx, rig.sy);
    const drawn = this.drawStripFrame(ctx, artKey, frameIdx, targetH, 12);
    if (!drawn) {
      ctx.fillStyle = ch.palette.rivalMain;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -40, 26, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (a.swingTimer > 0 && a.swingTimer <= 0.165) {
      this.drawSwingSmear(
        ctx,
        'right',
        a.swingKind,
        (0.165 - a.swingTimer) / 0.165,
      );
    }
    ctx.restore();

    ctx.restore();
  }

  private drawCutIn(
    ctx: CanvasRenderingContext2D,
    g: SmashGame,
    time: number,
  ): void {
    const ci = g.cutIn;
    if (!ci) return;
    const u = ci.timer / ci.dur;
    const slide = u < 0.18 ? u / 0.18 : u > 0.82 ? (1 - u) / 0.18 : 1;

    ctx.save();
    // Dramatic dark tint over arena
    ctx.fillStyle = `rgba(8, 10, 22, ${0.56 * slide})`;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Diagonal shonen cut-in slash panel
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(0, 215);
    ctx.lineTo(WORLD_W, 130);
    ctx.lineTo(WORLD_W, 345);
    ctx.lineTo(0, 430);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = ci.color;
    ctx.beginPath();
    ctx.moveTo(0, 226);
    ctx.lineTo(WORLD_W, 141);
    ctx.lineTo(WORLD_W, 334);
    ctx.lineTo(0, 419);
    ctx.closePath();
    ctx.fill();

    // High-energy anime speed lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 18; i++) {
      const sx = ((i * 115 + time * 1850) % (WORLD_W + 240)) - 120;
      const sy = 175 + (i % 6) * 34;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 180, sy - 12);
      ctx.stroke();
    }

    // Painted Anime Close-Up Portrait inside cut-in!
    const artKey: WsArtKey =
      ci.who === 'dora'
        ? 'portrait-dora'
        : ci.who === 'enzo'
          ? 'portrait-enzo'
          : ci.who === 'duo'
            ? 'portrait-duo'
            : `portrait-${g.chapter.id}`;
    const img = getWhiskerSmashArt(artKey);
    if (img) {
      const ph = 248;
      const pw = (img.naturalWidth / img.naturalHeight) * ph;
      const px =
        ci.who === 'boss'
          ? WORLD_W - 230 + (1 - slide) * 180
          : 230 - (1 - slide) * 180;
      ctx.drawImage(img, px - pw * 0.5, 275 - ph * 0.5, pw, ph);
    }

    // Skewed impact typography
    ctx.save();
    ctx.translate(WORLD_W * 0.54 + (1 - slide) * -160, 278);
    ctx.rotate(-0.065);
    ctx.textAlign = 'center';
    ctx.font = 'italic 900 48px sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = INK;
    ctx.strokeText(ci.title, 0, 0);
    ctx.fillStyle = ci.accent;
    ctx.fillText(ci.title, 0, 0);

    ctx.font = '800 18px sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeText(ci.subtitle, 0, 34);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(ci.subtitle, 0, 34);
    ctx.restore();

    ctx.restore();
  }

  render(
    canvas: HTMLCanvasElement,
    g: SmashGame,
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

    // Step scene FX & 3D pickleball spin
    this.flash = Math.max(0, this.flash - dt * 2.6);
    this.ballBounceSquash = Math.max(0, this.ballBounceSquash - dt * 5.8);
    if (g.state === 'RALLY' && g.ball.inPlay) {
      this.ballRoll += (g.ball.vx * 0.014 + (g.ball.isSuper ? 14 : 4)) * dt;
      this.ballPitch += (g.ball.vy * 0.012 + g.ball.spinVy * 0.025) * dt;
    } else {
      this.ballRoll += dt * 1.4;
      this.ballPitch += dt * 0.6;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
      else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'spark' || pt.kind === 'petal') pt.vy += 280 * dt;
        if (pt.kind === 'smoke') {
          pt.vx *= 0.94;
          pt.vy *= 0.94;
          pt.size += dt * 6;
        }
        if (pt.rot !== undefined && pt.vrot) pt.rot += pt.vrot * dt;
      }
    }
    for (let i = this.afterImages.length - 1; i >= 0; i--) {
      this.afterImages[i].life += dt;
      if (this.afterImages[i].life >= this.afterImages[i].maxLife) {
        this.afterImages.splice(i, 1);
      }
    }
    for (let i = this.stamps.length - 1; i >= 0; i--) {
      const st = this.stamps[i];
      st.life += dt;
      st.y -= 28 * dt;
      if (st.life >= st.maxLife) this.stamps.splice(i, 1);
    }

    if (g.state === 'RALLY' && g.ball.inPlay) {
      const bp = project(g.ball.x, g.ball.y, g.ball.z);
      const col =
        g.ball.shotKind === 'super-dora'
          ? '#ff85bc'
          : g.ball.shotKind === 'super-enzo'
            ? '#7cf3ff'
            : g.ball.shotKind === 'super-duo'
              ? '#ffe066'
              : g.ball.shotKind === 'super-boss'
                ? '#ff6b42'
                : '#d8ff3b';
      this.trail.push({
        x: bp.x,
        y: bp.y,
        life: 0,
        color: col,
        w: g.ball.isSuper ? 16 : 9,
      });
      if (this.trail.length > 18) this.trail.shift();
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].life += dt;
      if (this.trail[i].life > 0.28) this.trail.splice(i, 1);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const vp = this.computeViewport(cw, ch);
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(vp.ox, vp.oy);
    ctx.scale(vp.scale, vp.scale);

    ctx.beginPath();
    ctx.rect(0, 0, WORLD_W, WORLD_H);
    ctx.clip();

    if (g.shake > 0.01) {
      ctx.translate(
        (Math.random() - 0.5) * g.shake * 14,
        (Math.random() - 0.5) * g.shake * 14,
      );
    }

    this.drawBackdrop(ctx, g.chapter, time);
    this.drawCourt(ctx, g, time);

    // True painted sprite-ghost dash afterimages
    for (const ai of this.afterImages) {
      const a = 1 - ai.life / ai.maxLife;
      ctx.save();
      ctx.translate(ai.x, ai.y);
      ctx.scale(ai.s, ai.s);
      ctx.globalAlpha = a * 0.34;
      this.drawStripFrame(ctx, ai.key, ai.frameIdx, ai.targetH, 12);
      ctx.restore();
    }

    // Y-sorted Athletes (true 2.5D overlap!)
    const athletes = [g.dora, g.enzo, g.rival].sort((a, b) => a.y - b.y);
    for (const a of athletes) {
      if (a.id === 'rival') {
        this.drawRival(ctx, a, g, time, dt);
      } else {
        const isActive = g.twoPlayerCoop || g.activeHero === a.id;
        this.drawChinchilla(ctx, a, g, isActive, time, dt);
      }
    }

    // Smooth tapered anime comet ribbon trail!
    if (this.trail.length >= 2) {
      const leftPts: Array<{ x: number; y: number }> = [];
      const rightPts: Array<{ x: number; y: number }> = [];
      const n = this.trail.length;
      for (let i = 0; i < n; i++) {
        const cur = this.trail[i];
        const prev = this.trail[Math.max(0, i - 1)];
        const next = this.trail[Math.min(n - 1, i + 1)];
        let dx = next.x - prev.x;
        let dy = next.y - prev.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len;
        dy /= len;
        const nx = -dy;
        const ny = dx;
        const t = i / (n - 1);
        const lifeA = Math.max(0, 1 - cur.life / 0.28);
        const halfW = cur.w * 0.55 * t * t * lifeA;
        leftPts.push({ x: cur.x + nx * halfW, y: cur.y + ny * halfW });
        rightPts.push({ x: cur.x - nx * halfW, y: cur.y - ny * halfW });
      }
      const headCol = this.trail[n - 1].color;
      const tail = this.trail[0];
      const head = this.trail[n - 1];
      ctx.save();
      const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.55, headCol);
      grad.addColorStop(1, '#ffffff');
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(leftPts[0].x, leftPts[0].y);
      for (let i = 1; i < n; i++) ctx.lineTo(leftPts[i].x, leftPts[i].y);
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(rightPts[i].x, rightPts[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // High-Craft 3D Spinning Perforated Anime Pickleball!
    if (g.state !== 'TITLE') {
      const b = g.ball;
      const gnd = project(b.x, b.y, 0);
      const bp = project(b.x, b.y, b.z);
      const altFade = Math.max(0.28, 1 - b.z / 280);
      const shRx = (12.5 + b.z * 0.04) * gnd.s;
      const shRy = (5.4 + b.z * 0.018) * gnd.s;
      const shGrad = ctx.createRadialGradient(
        gnd.x,
        gnd.y + 3,
        1,
        gnd.x,
        gnd.y + 3,
        shRx,
      );
      shGrad.addColorStop(0, `rgba(8, 10, 22, ${0.52 * altFade})`);
      shGrad.addColorStop(0.7, `rgba(8, 10, 22, ${0.25 * altFade})`);
      shGrad.addColorStop(1, 'rgba(8, 10, 22, 0)');
      ctx.fillStyle = shGrad;
      ctx.beginPath();
      ctx.ellipse(gnd.x, gnd.y + 3, shRx, shRy, 0, 0, Math.PI * 2);
      ctx.fill();

      const spd = Math.hypot(b.vx, b.vy);
      const velAng = Math.atan2(b.vy * 0.65 - b.vz * 0.45, b.vx);
      const velStretch = b.inPlay ? Math.min(0.22, (spd / 1350) * 0.22) : 0;
      const bSq = this.ballBounceSquash;
      const superGlowCol =
        b.shotKind === 'super-dora'
          ? '#ff75b5'
          : b.shotKind === 'super-enzo'
            ? '#6bf2ff'
            : b.shotKind === 'super-duo'
              ? '#ffe066'
              : '#ff6b42';

      const drawPickleball = (
        bx: number,
        by: number,
        rad: number,
        alpha: number,
      ) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(bx, by);

        // Superpower energy corona & spinning anime flare ring
        if (b.isSuper) {
          const aura = ctx.createRadialGradient(
            0,
            0,
            rad * 0.5,
            0,
            0,
            rad * 2.5,
          );
          aura.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
          aura.addColorStop(0.45, `${superGlowCol}88`);
          aura.addColorStop(1, `${superGlowCol}00`);
          ctx.fillStyle = aura;
          ctx.beginPath();
          ctx.arc(0, 0, rad * 2.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.rotate(time * 10);
          ctx.strokeStyle = superGlowCol;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([7, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, rad * 1.48, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Apply elastic bounce squash OR high-speed velocity stretch
        if (bSq > 0.05) {
          ctx.scale(1 + bSq * 0.28, 1 - bSq * 0.24);
        } else if (velStretch > 0.02) {
          ctx.rotate(velAng);
          ctx.scale(1 + velStretch, 1 - velStretch * 0.45);
          ctx.rotate(-velAng);
        }

        // 1. Rich 3D Spherical Body Gradient (specular highlight -> chartreuse -> deep shaded rim)
        const bodyGrad = ctx.createRadialGradient(
          -rad * 0.34,
          -rad * 0.36,
          rad * 0.08,
          0,
          0,
          rad * 1.08,
        );
        bodyGrad.addColorStop(0, '#f9ffb8');
        bodyGrad.addColorStop(0.28, '#ddff3d');
        bodyGrad.addColorStop(0.68, '#a6db16');
        bodyGrad.addColorStop(0.92, '#5a8208');
        bodyGrad.addColorStop(1, '#395705');
        ctx.fillStyle = bodyGrad;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();

        // Clip interior details strictly inside the sphere
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, rad - 0.5, 0, Math.PI * 2);
        ctx.clip();

        // 2. Subtle warm bounce-light reflection along bottom rim
        const rimGrad = ctx.createRadialGradient(
          rad * 0.2,
          rad * 0.72,
          1,
          0,
          rad * 0.65,
          rad * 0.85,
        );
        rimGrad.addColorStop(0, 'rgba(235, 255, 160, 0.38)');
        rimGrad.addColorStop(1, 'rgba(235, 255, 160, 0)');
        ctx.fillStyle = rimGrad;
        ctx.fillRect(-rad, -rad, rad * 2, rad * 2);

        // 3. True 3D-Rotated Perforated Pickleball Holes (foreshortened recessed ellipses + bevel highlight!)
        const cR = Math.cos(this.ballRoll);
        const sR = Math.sin(this.ballRoll);
        const cP = Math.cos(this.ballPitch);
        const sP = Math.sin(this.ballPitch);
        for (const h of PICKLEBALL_HOLES) {
          // Rotate around Y (roll) then X (pitch)
          const x1 = h.x * cR + h.z * sR;
          const z1 = -h.x * sR + h.z * cR;
          const y2 = h.y * cP - z1 * sP;
          const z2 = h.y * sP + z1 * cP;
          if (z2 <= 0.14) continue; // Back hemisphere occluded

          const px = x1 * rad * 0.86;
          const py = y2 * rad * 0.86;
          const holeR = rad * 0.175;
          const rot = Math.atan2(py, px);
          const foreshorten = Math.max(0.28, z2);

          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(rot);
          // Bright sunlit bottom inner rim bevel
          ctx.fillStyle = 'rgba(246, 255, 185, 0.65)';
          ctx.beginPath();
          ctx.ellipse(0.5, 0.5, holeR * foreshorten, holeR, 0, 0, Math.PI * 2);
          ctx.fill();
          // Recessed dark-olive hollow interior
          ctx.fillStyle = z2 > 0.6 ? '#2e4706' : '#3d5c09';
          ctx.beginPath();
          ctx.ellipse(
            0,
            0,
            holeR * 0.9 * foreshorten,
            holeR * 0.9,
            0,
            0,
            Math.PI * 2,
          );
          ctx.fill();
          ctx.restore();
        }

        // 4. Crisp glossy anime specular highlight crescent (top-left)
        ctx.fillStyle = 'rgba(255, 255, 245, 0.72)';
        ctx.beginPath();
        ctx.ellipse(
          -rad * 0.34,
          -rad * 0.36,
          rad * 0.28,
          rad * 0.14,
          -0.65,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.restore();

        // 5. Crisp cel-ink outer contour
        ctx.strokeStyle = b.isSuper ? '#fff8cc' : INK;
        ctx.lineWidth = b.isSuper ? 2.4 : 2.1;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.restore();
      };

      drawPickleball(bp.x, bp.y, 11.5 * bp.s, 1);
      if (b.mirageCount > 0) {
        for (const dy of [-76, 76]) {
          const mp = project(b.x, b.y + dy, b.z);
          drawPickleball(mp.x, mp.y, 10.5 * mp.s, 0.68);
        }
      }
    }

    // Particles & Shockwave Rings
    for (const pt of this.particles) {
      const u = pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - u);
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4 * (1 - u * 0.6);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 8 + u * pt.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'petal') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot ?? 0);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 1.3, pt.size * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'smoke') {
        ctx.globalAlpha = Math.max(0, (1 - u) * 0.45);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(1.5, pt.size), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(
          pt.x,
          pt.y,
          Math.max(1, pt.size * (1 - u * 0.5)),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();
    }

    // Manga Impact Stamps
    for (const st of this.stamps) {
      const a = 1 - st.life / st.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = st.big
        ? 'italic 900 24px sans-serif'
        : 'italic 900 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.strokeText(st.text, st.x, st.y);
      ctx.fillStyle = st.color;
      ctx.fillText(st.text, st.x, st.y);
      ctx.restore();
    }

    // Impact screen flash
    if (this.flash > 0.02) {
      ctx.fillStyle = `rgba(255, 250, 224, ${this.flash * 0.42})`;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // Full-Screen Manga Cut-In Overlay!
    if (g.state === 'CUT_IN' && g.cutIn) {
      this.drawCutIn(ctx, g, time);
    }

    ctx.restore();
  }
}
