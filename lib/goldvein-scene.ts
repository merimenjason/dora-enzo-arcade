// The renderer is a pure observer. In particular, no render pass consumes a
// simulation event, clears carving queues, or changes a seeded expedition.
import {
  GRID_W,
  WORLD_H as H,
  WORLD_W as W,
  type GoldveinState,
  type EnemyEntity,
  type GoldveinEvent,
  type InputState,
} from './goldvein-game.js';
import { art, glint, glow, layer, oval, stroke, TAU, type Ink } from './goldvein-art.js';
import { roleFor } from './goldvein-camp.js';
import { Earth } from './goldvein-art-earth.js';
import { drawAuger } from './goldvein-art-pod.js';
import { drawFinds } from './goldvein-art-finds.js';
import { drawTrajectory, drawVitals } from './goldvein-art-guides.js';
import { drawGuardian } from './goldvein-guardian-art.js';

const dark = '#1d1127';
const pale = '#fff6d6';
const mint = '#74ffde';
const danger = '#ff563b';
const gold = '#ffcd53';

interface Debris {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  max: number;
  color: string;
  r: number;
  twinkle: boolean;
}
interface TrailPoint {
  x: number;
  y: number;
  born: number;
}

function sheet(name: string, index: number) {
  const img = new Image();
  img.src = '/art/goldvein/' + name + '-' + index + '.webp';
  return img;
}

function ring(c: Ink, x: number, y: number, r: number, col: string, w: number, fraction = 1) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  c.arc(x, y, r, -TAU / 4, TAU * (fraction - 0.25));
  c.stroke();
}

// Paint a single high-resolution silhouette keyline to keep dark creatures
// readable in both sunlit foliage and the deepest shadowed tunnels.
function cutout(img: HTMLImageElement) {
  const c = layer(192, 192);
  for (let i = 0; i < 8; i++) {
    const a = (i * TAU) / 8;
    c.drawImage(img, 8 + 5 * Math.cos(a), 8 + 5 * Math.sin(a), 176, 176);
  }
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = '#3c1830';
  c.fillRect(0, 0, 192, 192);
  c.globalCompositeOperation = 'source-over';
  c.drawImage(img, 8, 8, 176, 176);
  return c.canvas;
}

function tell(c: Ink, e: EnemyEntity, t: number) {
  const { x, y, radius: r } = e;
  const u = Math.max(0, 1 - e.aiTimer / e.telegraphMax);
  const color = u > 0.68 ? danger : '#ffbf49';
  const count = e.shoots && e.elite ? 5 : 1;
  const reach = e.shoots
    ? Math.min(600, Math.hypot(e.targetX - x, e.targetY - y) + 55)
    : (e.modifier === 'blitz' ? 530 : 330) * (e.elite ? 0.82 : 0.62);
  const heading = Math.atan2(e.targetY - y, e.targetX - x);
  c.save();
  c.translate(x, y);
  for (let i = 0; i < count; i++) {
    c.save();
    c.rotate(heading + (i - (count - 1) / 2) * 0.3375);
    c.globalAlpha = 0.64 + u * 0.36;
    stroke(c, '#3812209a', e.shoots ? 5 : 14, r, 0, reach, 0);
    c.setLineDash([9, 9]);
    c.lineDashOffset = -t * 31;
    stroke(c, color, e.shoots ? 2.3 : 3.3, r, 0, reach, 0);
    c.setLineDash([]);
    c.translate(reach, 0);
    art(c, 'M-10 -6 L1 0 L-10 6 L-7 0Z', color, dark, 1);
    c.restore();
  }
  ring(c, 0, 0, r + 11, dark, 6);
  ring(c, 0, 0, r + 11, color, 4, u);
  c.restore();
}

function creature(c: Ink, e: EnemyEntity, t: number, sprite?: HTMLCanvasElement) {
  const { x, y, radius: r } = e;
  const warn = e.aiState === 'telegraph' && e.stunTimer <= 0;
  const attacking = e.aiState === 'attack' && e.stunTimer <= 0;
  const facing = warn ? e.targetX > x : e.vx > 0;
  const beat = Math.sin(t * 7 + e.id);
  const glowColor = attacking ? danger : warn ? '#ff8b45' : e.elite ? gold : '#4c2430';
  glow(c, x, y, r * 2, glowColor, warn || attacking ? 0.88 : 0.52);
  if (attacking) {
    ring(c, x, y, r + 6, '#5a1c32', 6);
    ring(c, x, y, r + 6, danger, 3);
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(e.vy, e.vx));
    art(c, 'M-8 -18 L-62 -26 L-36 -15 L-73 -4 L-24 1 L-65 17 L-8 12Z', '#ff642f8c');
    c.restore();
  }
  c.save();
  c.translate(x, y + (e.flies ? 3 : 1.5) * beat);
  c.scale(facing ? -1 : 1, 1);
  const tilt = e.stunTimer > 0 ? 0.35 * beat : Math.max(-0.48, Math.min(0.48, -e.vy / 460));
  c.rotate(tilt + beat * 0.048);
  if (e.archetype === 'slime') c.scale(1 + beat * 0.064, 1 - beat * 0.082);
  if (e.archetype === 'wasp') {
    c.save();
    c.rotate(Math.sin(t * 41) * 0.46);
    oval(c, r * 0.42, -r * 0.73, r * 0.84, r * 0.23, '#fffcc88a', undefined, 1, -0.74);
    c.restore();
  }
  if (e.archetype === 'wisp' || e.modifier === 'magma') {
    glow(c, 0, 0, r * 1.7, e.modifier === 'magma' ? danger : mint, 0.63);
  }
  const size = r * 2.83;
  if (sprite) c.drawImage(sprite, -size / 2, -size / 2, size, size);
  else oval(c, 0, 0, r, r, '#e6a850', dark, 2);
  if (e.hitFlash > 0) {
    glow(c, 0, 0, r * 1.85, pale, Math.min(0.97, e.hitFlash * 9));
    glint(c, -r * 0.7, -r * 0.5, r * 0.8, pale);
  }
  c.restore();
  const barY = y - r - 17;
  if (e.hp < e.maxHp || e.elite) {
    stroke(c, dark, 8, x - r, barY, x + r, barY);
    stroke(c, e.elite ? gold : '#ff8059', 4, x - r, barY, x - r + (2 * r * e.hp) / e.maxHp, barY);
  }
  if (warn || attacking) {
    const yy = Math.max(13, barY - 15);
    oval(c, x, yy, 10, 10, danger, dark, 2);
    stroke(c, pale, 3, x, yy - 5, x, yy);
    oval(c, x, yy + 4, 1.6, 1.6, pale);
  } else if (e.stunTimer > 0) {
    for (let i = 0; i < 3; i++)
      glint(c, x + Math.sin(t * 6 + i * 2) * 19, barY - 11 + Math.cos(t * 6 + i * 2) * 4, 7, gold);
  } else if (e.elite) {
    c.save();
    c.translate(x, barY - 12);
    art(c, 'M-12 -4 L-5 0 L0 -8 L5 0 L12 -4 L9 6 H-9Z', gold, dark, 2);
    c.restore();
  }
}

function caveIn(c: Ink, x: number, t: number) {
  c.save();
  c.translate(x, 0);
  const dust = c.createLinearGradient(-x, 0, 65, 0);
  dust.addColorStop(0, '#190b1df0');
  dust.addColorStop(0.87, '#5b1625ce');
  dust.addColorStop(1, '#ff703e00');
  c.fillStyle = dust;
  c.fillRect(-x, 0, x + 65, H);
  for (let i = 0; i < 32; i++) {
    c.save();
    c.translate(-23 + Math.sin(i * 4) * 20, ((t * 75 + i * 67) % (H + 90)) - 45);
    c.rotate(t + i);
    art(c, 'M-23 6 L-14 -26 L17 -20 L28 1 L8 24 L-14 19Z', '#432338', '#ff834689', 2);
    art(c, 'M-23 6 L-14 -26 L17 -20 L-4 -6Z', '#a35132');
    c.restore();
  }
  stroke(c, '#ff573c', 7, 0, 0, 0, H);
  stroke(c, '#ffde78', 2, 0, 0, 0, H);
  for (let y = 15; y < H; y += 48) stroke(c, '#ff875f', 3, 7, y, 15, y + 7, 7, y + 14);
  c.restore();
}

function projectiles(c: Ink, s: GoldveinState, t: number) {
  for (const pr of s.projectiles) {
    const { x, y, radius: r, kind } = pr;
    c.save();
    c.translate(x, y);
    c.rotate(Math.atan2(pr.vy, pr.vx));
    if (!pr.friendly) {
      glow(c, 0, 0, r * 3.2, danger, 0.9);
      art(c, 'M0 -8 L-33 0 L-9 7Z', '#ff5236ac');
      oval(c, 0, 0, r + 1, r + 1, danger, dark, 2);
      ring(c, 0, 0, r * 0.8, '#fff9c7', 1.8);
      oval(c, 0, 0, r * 0.4, r * 0.4, '#ffed95');
    } else {
      const col = pr.color;
      if (/^#[a-f\d]{6}$/i.test(col)) glow(c, 0, 0, r * 2.6, col, 0.64);
      c.scale(r / 10, r / 10);
      if (kind === 'jade' || kind === 'echo' || kind === 'reflected') {
        art(c, 'M-17 -6 L-4 -8 L16 0 L-6 8 L-17 5 L-8 0Z', col, dark, 1.5);
        art(c, 'M-9 -5 L12 0 L-5 0Z', pale);
      } else {
        oval(c, 0, 0, 10, 10, col, dark, 1.8);
        glint(c, -2, -2, 7 + Math.sin(t * 18), pale);
      }
    }
    c.restore();
  }
  for (const a of s.lightningArcs) {
    c.save();
    c.globalAlpha = Math.max(0, 1 - a.age / a.maxAge);
    const path = new Path2D();
    path.moveTo(a.x1, a.y1);
    for (let i = 1; i <= 8; i++) {
      const j = i === 8 ? 0 : Math.sin(i * 31 + t * 29) * 12;
      path.lineTo(a.x1 + ((a.x2 - a.x1) * i) / 8 + j, a.y1 + ((a.y2 - a.y1) * i) / 8 - j);
    }
    art(c, path, null, '#4df2ff76', 9);
    art(c, path, null, a.color, 4);
    art(c, path, null, pale, 1.5);
    c.restore();
  }
}

function popups(c: Ink, s: GoldveinState) {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  const used: { x: number; y: number; w: number; h: number }[] = [];
  // Pack the newest impacts first. Skip exhausted space in a combo pile-up.
  for (let i = s.popups.length - 1; i >= 0 && used.length < 18; i--) {
    const p = s.popups[i];
    const scale = s.reducedMotion ? 1 : 1 + 0.21 * Math.max(0, 1 - p.age * 7);
    const h = Math.round(17 * p.scale * scale);
    c.font = '900 ' + h + 'px system-ui,sans-serif';
    const w = c.measureText(p.text).width / 2 + 5;
    const x = Math.max(w + 3, Math.min(W - w - 3, p.x));
    let y = Math.max(h, Math.min(H - h, p.y));
    for (let attempt = 0; attempt < 6; attempt++) {
      if (
        !used.some((other) => Math.abs(other.x - x) < other.w + w && Math.abs(other.y - y) < (other.h + h) / 2 + 4)
      )
        break;
      y -= h + 4;
    }
    if (y < 6 || y < p.y - 100) continue;
    used.push({ x, y, w, h });
    c.globalAlpha = Math.min(1, (1 - p.age / p.maxAge) * 2);
    c.strokeStyle = dark;
    c.lineWidth = 5;
    c.strokeText(p.text, x, y);
    c.fillStyle = p.color;
    c.fillText(p.text, x, y);
  }
  c.restore();
}

export class GoldveinRenderer {
  private ctx: Ink;
  private earth = new Earth();
  private terrain?: Uint8Array;
  private version = -1;
  private biome = -1;
  private skies = Array.from({ length: 4 }, (_, i) => sheet('biome', i));
  private cast = Array.from({ length: 9 }, (_, i) => sheet('cast', i));
  private sprites: HTMLCanvasElement[] = [];
  private bosses = Array.from({ length: 4 }, (_, i) => sheet('boss', i));
  private debris: Debris[] = [];
  private trail: TrailPoint[] = [];
  private lastEvents?: GoldveinEvent[];
  private time = 0;
  private hurt = 0;
  private cheer = 0;
  private steer = 0;
  private prevAngle = 0;
  private left = false;
  private pod = layer(320, 232);
  private halo = layer(320, 232);

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }
  public allSpritesLoaded() {
    return [...this.skies, ...this.cast, ...this.bosses].every((im) => im.complete && im.naturalWidth > 32);
  }

  private burst(x: number, y: number, n: number, col: string, speed: number, twinkle: boolean) {
    for (let i = 0; i < n && this.debris.length < 170; i++) {
      const a = Math.random() * TAU,
        v = (0.28 + Math.random() * 0.8) * speed;
      this.debris.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 92,
        r: 2.5 + Math.random() * 5,
        color: col,
        age: 0,
        max: 0.29 + Math.random() * 0.42,
        twinkle,
      });
    }
  }

  private update(s: GoldveinState, dt: number, reset: boolean) {
    const p = s.player;
    if (reset) {
      this.terrain = s.terrain;
      this.version = s.terrainVersion;
      this.biome = s.biomeIndex;
      this.debris = [];
      this.trail = [];
      this.hurt = 0;
      this.cheer = 0;
      this.steer = 0;
      this.left = false;
      this.prevAngle = p.angle;
    }
    this.time += dt;
    this.hurt = Math.max(0, this.hurt - dt * 2);
    this.cheer = Math.max(0, this.cheer - dt * 2.1);
    const angleChange = Math.sin(p.angle - this.prevAngle);
    this.steer = Math.max(-1, Math.min(1, this.steer * Math.exp(-dt * 7) + angleChange));
    this.prevAngle = p.angle;
    if (Math.abs(Math.cos(p.angle)) > 0.14) this.left = Math.cos(p.angle) < 0;
    if (s.reducedMotion) {
      this.trail = [];
      this.debris = [];
      return;
    }
    if (this.lastEvents !== s.events) {
      this.lastEvents = s.events;
      for (const ev of s.events) {
        const { type, x, y } = ev;
        if (type === 'hurt') {
          this.hurt = 1;
          this.burst(x, y, 14, danger, 200, true);
        }
        if (type === 'breach' || type === 'dive' || type === 'slam') {
          this.burst(x, y, type === 'dive' ? 11 : 23, s.biome.soilStroke, 315, false);
          if (type !== 'dive') this.burst(x, y, 17, gold, 370, true);
        }
        if (type === 'parry' || type === 'jade') this.burst(x, y, 12, mint, 212, true);
        if (type === 'hit' || type === 'crit' || type === 'secret' || type === 'amber_boom') {
          this.burst(x, y, type === 'hit' ? 6 : 13, type === 'hit' ? pale : gold, 270, true);
        }
        if (type === 'ko' || type === 'boss_ko') {
          this.burst(x, y, type === 'boss_ko' ? 54 : 23, gold, 369, true);
          this.cheer = 1;
        }
      }
      if (
        p.inSoil &&
        s.carvedThisTick.some(
          (a) =>
            this.earth.newlyDug(s, a.gx + a.gy * GRID_W) &&
            Math.hypot(a.gx * 10 + 5 - p.x, a.gy * 10 + 5 - p.y) < 40
        )
      ) {
        this.burst(p.x + Math.cos(p.angle) * 25, p.y + Math.sin(p.angle) * 25, 2, s.biome.soilStroke, 144, false);
      }
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.age += dt;
      d.vy += 510 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.age >= d.max) this.debris.splice(i, 1);
    }
    if (s.phase === 'playing') {
      const head = this.trail[0];
      if (head && Math.hypot(p.x - head.x, p.y - head.y) > 135) this.trail = [];
      if (!head || Math.hypot(p.x - head.x, p.y - head.y) > 2)
        this.trail.unshift({ x: p.x, y: p.y, born: this.time });
      while (this.trail.length && this.time - this.trail[this.trail.length - 1].born > 0.32) this.trail.pop();
    }
  }

  private hero(c: Ink, s: GoldveinState, compass: number) {
    const p = s.player;
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    if (this.left) c.scale(1, -1);
    const thrust = p.boosting || p.slamming || p.lungeTimer > 0;
    const col = p.hitFlash > 0 ? danger : p.lungeTimer > 0 ? mint : gold;
    glow(c, 0, 0, p.inSoil ? 116 : 80, col, thrust || p.breachSurgeTimer ? 0.69 : 0.38);
    if (p.inSoil) {
      const g = c.createLinearGradient(12, 0, 145, 0);
      g.addColorStop(0, '#fff0b890');
      g.addColorStop(1, '#ffeab500');
      art(c, 'M12 -9 L136 -84 L145 39 L12 0Z', g);
    }
    if (p.overheated && !s.reducedMotion) {
      for (let i = 0; i < 5; i++) {
        const f = (this.time * 1.75 + i / 5) % 1;
        c.save();
        c.globalAlpha = 0.66 * (1 - f);
        oval(c, -28 - f * 42, -f * 28 + Math.sin(i + f * 4) * 9, 4 + f * 9, 5 + f * 12, '#ffe4c7');
        c.restore();
      }
    }
    // Keep the moving rig legible over any stratum. Compose a narrow rim
    // from the live silhouette so the outline follows the pilots and tools.
    const pod = this.pod,
      halo = this.halo;
    pod.clearRect(0, 0, 320, 232);
    pod.save();
    pod.translate(160, 122);
    pod.scale(2, 2);
    drawAuger(pod, s.chassis, s.reducedMotion ? 0 : this.time, {
      role: roleFor(s),
      skill: s.skillTime,
      heat: p.overdriveHeat,
      thrust,
      brace: p.slamming || p.bounce > 0 || p.lungeTimer > 0,
      hurt: this.hurt,
      cheer: this.cheer,
      lean: s.reducedMotion ? 0 : this.steer,
      compass: (compass - p.angle) * (this.left ? -1 : 1),
    });
    pod.restore();
    halo.clearRect(0, 0, 320, 232);
    for (let i = 0; i < 8; i++)
      halo.drawImage(pod.canvas, 4 * Math.cos((i * TAU) / 8), 4 * Math.sin((i * TAU) / 8));
    halo.globalCompositeOperation = 'source-in';
    halo.fillStyle = p.hitFlash > 0 ? '#ff655b' : p.lungeTimer > 0 ? mint : '#fff3aeee';
    halo.fillRect(0, 0, 320, 232);
    halo.globalCompositeOperation = 'source-over';
    halo.drawImage(pod.canvas, 0, 0);
    c.scale(0.43, 0.43);
    c.drawImage(halo.canvas, -160, -122);
    c.restore();
  }

  private effects(c: Ink, s: GoldveinState, t: number) {
    for (const m of s.emberMines) {
      glow(c, m.x, m.y, 23, '#ff682e', 0.87);
      oval(c, m.x, m.y, 6, 6, '#c8302a', '#ffbc56', 1.6);
      glint(c, m.x, m.y, 6 + Math.sin(t * 12 + m.id) * 2, pale);
    }
    for (const sw of s.shockwaves) {
      const life = 1 - sw.age / sw.maxAge;
      c.save();
      c.globalAlpha = life * 0.75;
      ring(c, sw.x, sw.y, sw.radius, sw.color, 2 + life * 5);
      ring(c, sw.x, sw.y, sw.radius * 0.91, pale, 1.25);
      c.restore();
    }
    const p = s.player;
    const color = p.slamming || p.boosting || p.breachSurgeTimer > 0 ? gold : mint;
    c.save();
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1],
        b = this.trail[i];
      const f = 1 - (this.time - b.born) / 0.32;
      c.globalAlpha = f * 0.38;
      stroke(c, color, f * (p.slamming ? 30 : 17), a.x, a.y, b.x, b.y);
      c.globalAlpha = f * 0.86;
      stroke(c, pale, f * 3, a.x, a.y, b.x, b.y);
    }
    c.restore();
  }

  public render(s: GoldveinState, dt: number, input?: InputState) {
    const reset = this.version !== s.terrainVersion || this.terrain !== s.terrain || this.biome !== s.biomeIndex;
    this.update(s, s.paused ? 0 : Math.max(0, Math.min(0.06, dt)), reset);
    const c = this.ctx,
      t = s.reducedMotion ? 0 : this.time;
    c.save();
    c.scale(this.canvas.width / W, this.canvas.height / H);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const shake = s.reducedMotion ? 0 : s.cameraShake * 5.5;
    if (shake) {
      c.fillStyle = dark;
      c.fillRect(0, 0, W, H);
      c.translate(Math.sin(t * 79) * shake, Math.sin(t * 99) * shake);
    }
    this.earth.draw(c, s, this.skies[s.biomeIndex], t, reset);
    const compass = drawFinds(c, s, t, this.cast);
    if (s.pursuer > 0) caveIn(c, s.pursuer, t);
    this.effects(c, s, t);
    const slam = drawTrajectory(c, s, t, input);
    for (const e of s.enemies) {
      if (e.alive && !e.isBoss && e.aiState === 'telegraph' && e.stunTimer <= 0) tell(c, e, t);
    }
    for (const e of s.enemies) {
      if (!e.alive) continue;
      if (e.isBoss && s.guardian) {
        drawGuardian(c, s, e, this.bosses[e.spriteIndex], t);
      } else {
        const i = e.spriteIndex;
        if (!this.sprites[i] && this.cast[i]?.naturalWidth) this.sprites[i] = cutout(this.cast[i]);
        creature(c, e, t, this.sprites[i]);
      }
    }
    c.save();
    for (const d of this.debris) {
      const life = 1 - d.age / d.max;
      c.globalAlpha = life;
      if (d.twinkle) glint(c, d.x, d.y, d.r * life * 1.8, d.color);
      else oval(c, d.x, d.y, d.r * life, d.r * 0.65 * life, d.color, dark, 0.9, d.age * 9);
    }
    c.restore();
    this.hero(c, s, compass);
    projectiles(c, s, t);
    const tint = s.player.hitFlash > 0 && !s.reducedMotion;
    const edge = c.createRadialGradient(W / 2, H / 2, 365, W / 2, H / 2, 750);
    edge.addColorStop(0, '#13081a00');
    edge.addColorStop(1, tint ? '#e8322879' : '#10061f6b');
    c.fillStyle = edge;
    c.fillRect(0, 0, W, H);
    popups(c, s);
    if (s.phase === 'playing') drawVitals(c, s, t, !!slam);
    c.restore();
  }
}
