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
  color: string;
  life: number;
  maxLife: number;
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
  private flash = 0;

  constructor() {
    preloadWhiskerSmashArt();
  }

  reset(): void {
    this.particles = [];
    this.afterImages = [];
    this.stamps = [];
    this.trail = [];
    this.flash = 0;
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
        this.afterImages.push({
          x: pt.x,
          y: pt.y,
          color: ev.side === 'left' ? '#ff9cc6' : '#ffb866',
          life: 0,
          maxLife: 0.34,
        });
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

  private drawChinchilla(
    ctx: CanvasRenderingContext2D,
    a: Athlete,
    isActive: boolean,
    time: number,
  ): void {
    const p = project(a.x, a.y);
    const isDora = a.id === 'dora';
    const fur = isDora ? '#f2eadc' : '#8d95a6';
    const furDark = isDora ? '#cbbda6' : '#5e6678';
    const band = isDora ? '#e8528d' : '#2884d6';
    const eyeCol = isDora ? '#a81c3a' : '#11131f';
    const glow = isDora
      ? 'rgba(255, 134, 184, 0.85)'
      : 'rgba(110, 232, 255, 0.85)';

    const speed = Math.hypot(a.vx, a.vy);
    const bob =
      speed > 20
        ? Math.abs(Math.sin(time * 15)) * 7.5
        : Math.abs(Math.sin(time * 5 + (isDora ? 0 : 1.6))) * 3;
    const sw = a.swingTimer > 0 ? a.swingTimer / 0.24 : 0;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.s, p.s);

    // Active Player Selection Ring
    if (isActive) {
      ctx.save();
      ctx.strokeStyle = isDora ? '#ff8ec0' : '#7cf3ff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 6, 30 + Math.sin(time * 8) * 2, 11.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Contact shadow
    ctx.fillStyle = 'rgba(10, 12, 24, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 6, 23, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);
    if (a.dashTimer > 0) ctx.rotate(0.18 * a.facing);
    ctx.scale(a.facing, 1);

    // Fluffy curled chinchilla tail
    ctx.fillStyle = furDark;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.quadraticCurveTo(-38, -22, -30, -42);
    ctx.quadraticCurveTo(-18, -48, -16, -26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Round body
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.ellipse(0, -20, 19, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Jersey band
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.roundRect(-15, -26, 30, 12, 5);
    ctx.fill();
    ctx.stroke();

    // Big rounded chinchilla ears with pink inner ears!
    for (const [ex, ey, er] of [
      [-12, -48, -0.35],
      [9, -50, 0.25],
    ]) {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(er);
      ctx.fillStyle = fur;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 13.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f5b2c2';
      ctx.beginPath();
      ctx.ellipse(1, 1, 6, 7.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Head
    ctx.fillStyle = fur;
    ctx.beginPath();
    ctx.arc(1, -37, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluttering anime headband + tails
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.roundRect(-14, -47, 30, 7, 3);
    ctx.fill();
    ctx.stroke();
    const wave = Math.sin(time * 16 + (isDora ? 0 : 2)) * 5.5;
    ctx.beginPath();
    ctx.moveTo(-14, -44);
    ctx.quadraticCurveTo(-27, -50 + wave, -37, -41 + wave);
    ctx.lineTo(-31, -35 + wave);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Expressive anime eye + glint (ruby for Dora, dark for Enzo)
    ctx.fillStyle = eyeCol;
    ctx.beginPath();
    ctx.ellipse(9, -36, 3.6, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(10.2, -37.8, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // Whiskers
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(14, -33);
    ctx.lineTo(24, -35);
    ctx.moveTo(14, -31);
    ctx.lineTo(24, -30);
    ctx.stroke();

    // Pickleball Paddle + Anime Swing Slash Arc!
    const swAng = -0.35 + sw * 1.65 + Math.sin(time * 6) * 0.06;
    ctx.save();
    ctx.translate(17, -22);
    ctx.rotate(swAng);
    if (sw > 0.12) {
      ctx.strokeStyle = glow;
      ctx.lineWidth = 7 * sw;
      ctx.beginPath();
      ctx.arc(0, 0, 32, -1.25, 0.75);
      ctx.stroke();
    }
    ctx.fillStyle = '#2d2420';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-2, -2.5, 13, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.roundRect(9, -12, 22, 24, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.fillRect(12, -9, 6, 18);
    ctx.restore();

    // Tiny hero name tag for clarity in 1P/2P
    ctx.scale(a.facing, 1);
    ctx.font = '800 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeText(isDora ? 'DORA' : 'ENZO', 0, -68);
    ctx.fillStyle = isDora ? '#ffadd0' : '#9eeeff';
    ctx.fillText(isDora ? 'DORA' : 'ENZO', 0, -68);

    ctx.restore();
  }

  private drawRival(
    ctx: CanvasRenderingContext2D,
    a: Athlete,
    ch: ChapterDef,
    time: number,
  ): void {
    const p = project(a.x, a.y);
    const speed = Math.hypot(a.vx, a.vy);
    const bob =
      speed > 20
        ? Math.abs(Math.sin(time * 13)) * 7
        : Math.abs(Math.sin(time * 4.5)) * 3.5;
    const sw = a.swingTimer > 0 ? a.swingTimer / 0.24 : 0;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.s, p.s);

    // Shadow
    ctx.fillStyle = 'rgba(10, 12, 24, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 7, 26, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(0, -bob);
    // Boss aura
    ctx.strokeStyle = ch.palette.rivalAccent;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.5 + Math.sin(time * 7) * 0.2;
    ctx.beginPath();
    ctx.ellipse(0, -28, 30, 35, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = ch.palette.rivalMain;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;

    // Distinct silhouette touches per rival species!
    if (ch.id === 'skydome') {
      // Lord Iron-Beak: dramatic flapping wings behind body!
      const flap = Math.sin(time * 11) * 14;
      ctx.fillStyle = '#382e2e';
      ctx.beginPath();
      ctx.moveTo(8, -32);
      ctx.quadraticCurveTo(44, -64 + flap, 52, -26 + flap);
      ctx.quadraticCurveTo(32, -16, 12, -18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ch.palette.rivalMain;
    }

    // Body
    ctx.beginPath();
    ctx.ellipse(0, -24, 22, 25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.beginPath();
    ctx.arc(-2, -48, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Species signature headgear
    if (ch.id === 'onsen') {
      // Master Yuzu: golden yuzu fruit perched serenely on top of head!
      ctx.fillStyle = '#ffd845';
      ctx.beginPath();
      ctx.arc(-2, -69, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5ea844';
      ctx.beginPath();
      ctx.ellipse(4, -77, 5, 2.5, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (ch.id === 'bellspire') {
      // DJ Wheek: oversized gold headphones!
      ctx.strokeStyle = '#ffd24d';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(-2, -52, 18, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.fillStyle = '#ffd24d';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(14, -48, 6, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Sleek anime rival visor/bandana
      ctx.fillStyle = ch.palette.rivalAccent;
      ctx.beginPath();
      ctx.moveTo(-19, -53);
      ctx.lineTo(13, -58);
      ctx.lineTo(9, -46);
      ctx.lineTo(-17, -47);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Determined anime rival eye
    ctx.fillStyle = ch.id === 'onsen' ? INK : '#fff5a8';
    ctx.beginPath();
    ctx.ellipse(
      -9,
      -49,
      4.2,
      ch.id === 'onsen' ? 1.5 : 3,
      -0.15,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // Rival oversized paddle
    ctx.save();
    ctx.translate(-18, -24);
    ctx.rotate(0.4 - sw * 1.65);
    if (sw > 0.12) {
      ctx.strokeStyle = ch.palette.rivalAccent;
      ctx.lineWidth = 6 * sw;
      ctx.beginPath();
      ctx.arc(0, 0, 32, Math.PI - 0.75, Math.PI + 1.25);
      ctx.stroke();
    }
    ctx.fillStyle = ch.palette.rivalAccent;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-30, -13, 24, 26, 6);
    ctx.fill();
    ctx.stroke();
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

    // Step scene FX
    this.flash = Math.max(0, this.flash - dt * 2.6);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
      else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'spark' || pt.kind === 'petal') pt.vy += 280 * dt;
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

    // Dash afterimages
    for (const ai of this.afterImages) {
      const a = 1 - ai.life / ai.maxLife;
      ctx.save();
      ctx.globalAlpha = a * 0.45;
      ctx.fillStyle = ai.color;
      ctx.beginPath();
      ctx.ellipse(ai.x, ai.y - 24, 22, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Y-sorted Athletes (true 2.5D overlap!)
    const athletes = [g.dora, g.enzo, g.rival].sort((a, b) => a.y - b.y);
    for (const a of athletes) {
      if (a.id === 'rival') {
        this.drawRival(ctx, a, g.chapter, time);
      } else {
        const isActive = g.twoPlayerCoop || g.activeHero === a.id;
        this.drawChinchilla(ctx, a, isActive, time);
      }
    }

    // Ball comet trail
    for (let i = 1; i < this.trail.length; i++) {
      const p0 = this.trail[i - 1];
      const p1 = this.trail[i];
      const a = Math.max(0, 1 - p1.life / 0.28);
      ctx.save();
      ctx.globalAlpha = a * 0.72;
      ctx.strokeStyle = p1.color;
      ctx.lineWidth = p1.w * (i / this.trail.length);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
      ctx.restore();
    }

    // Perforated Pickleball (+ shadow & Condor Mirage Balls!)
    if (g.state !== 'TITLE') {
      const b = g.ball;
      const gnd = project(b.x, b.y, 0);
      const bp = project(b.x, b.y, b.z);
      ctx.fillStyle = 'rgba(10, 12, 24, 0.36)';
      ctx.beginPath();
      ctx.ellipse(gnd.x, gnd.y + 3, 10 * gnd.s, 4.5 * gnd.s, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawPickleball = (
        bx: number,
        by: number,
        rad: number,
        alpha: number,
      ) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        if (b.isSuper) {
          ctx.fillStyle = 'rgba(255, 232, 120, 0.45)';
          ctx.beginPath();
          ctx.arc(bx, by, rad * 1.9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#d8ff3b';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(bx, by, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // Signature pickleball holes!
        ctx.fillStyle = '#6e8c12';
        for (const [hx, hy] of [
          [-3, -2.2],
          [3, -1.6],
          [0, 3.2],
        ]) {
          ctx.beginPath();
          ctx.arc(bx + hx, by + hy, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      drawPickleball(bp.x, bp.y, 10 * bp.s, 1);
      if (b.mirageCount > 0) {
        for (const dy of [-76, 76]) {
          const mp = project(b.x, b.y + dy, b.z);
          drawPickleball(mp.x, mp.y, 9.5 * mp.s, 0.72);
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
