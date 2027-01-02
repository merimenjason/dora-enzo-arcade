// Canvas presentation for Prismkeep. Physics and collision geometry live in the engine.
import { drawArena, drawThreats } from './prismkeep-hazards.js';
import {
  PrismDuo,
  guardian,
  sentinel,
  projectile,
  objectives,
  sanctuary,
  scrollwork,
  forecast,
  dial,
  star,
} from './prismkeep-art.js';
import { ARENA_BOTTOM, ARENA_PAD_X, ARENA_TOP, PrismkeepState, WORLD_H, WORLD_W } from './prismkeep-game.js';

interface GlassShardParticle {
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

const PRISM_COLORS = ['#ffe073', '#45e6a4', '#58bfff', '#ff5266', '#c48aff'];

export class PrismkeepRenderer {
  private ctx: CanvasRenderingContext2D;
  private sanctumImgs: HTMLImageElement[] = [];
  private castImgs: HTMLImageElement[] = [];
  private bossImgs: HTMLImageElement[] = [];

  private shards: GlassShardParticle[] = [];
  private time = 0;
  private worldTime = 0;
  private duo = new PrismDuo();
  private scene = -1;
  private breakAt = -5;
  private prevEvents?: PrismkeepState['events'];
  private trails: { x: number; y: number; t: number }[] = [];
  private readonly motion = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  private reduced = false;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    for (let i = 0; i < 4; i++) {
      const im = new Image();
      im.src = `/art/prismkeep/sanctum-${i}.webp`;
      this.sanctumImgs.push(im);
    }
    for (let i = 0; i < 9; i++) {
      const im = new Image();
      im.src = `/art/prismkeep/cast-${i}.webp`;
      this.castImgs.push(im);
    }
    for (let i = 0; i < 4; i++) {
      const im = new Image();
      im.src = `/art/prismkeep/boss-${i}.webp`;
      this.bossImgs.push(im);
    }
  }

  public allSpritesLoaded(): boolean {
    const ok = (arr: HTMLImageElement[]) => arr.every((im) => im.complete && im.naturalWidth > 32);
    return ok(this.sanctumImgs) && ok(this.castImgs) && ok(this.bossImgs);
  }

  private spawnGlassBurst(x: number, y: number, count: number, color: string, speed = 320) {
    for (let i = 0; i < (this.reduced ? count / 5 : count); i++) {
      if (this.shards.length >= 260) this.shards.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      this.shards.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 2.3 + Math.random() * 5,
        color: color === 'rainbow' ? PRISM_COLORS[i % PRISM_COLORS.length] : color,
        age: 0,
        maxAge: 0.36 + Math.random() * 0.42,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
      });
    }
  }

  public render(state: PrismkeepState, dt: number): void {
    this.time += dt;
    this.reduced = state.save.reducedMotion || !!this.motion?.matches;
    if (this.reduced && this.trails.length) this.trails = [];
    this.worldTime += dt * (state.player.timeSlowActive ? 0.14 : 1) * (this.reduced ? 0.25 : 1);
    if (this.scene !== state.sceneVersion) {
      this.trails = [];
      this.shards = [];
      this.breakAt = -5;
      this.scene = state.sceneVersion;
    }
    const p = state.player;
    const events = state.events === this.prevEvents ? [] : state.events;
    this.prevEvents = state.events;
    if (!this.reduced && events.some((e) => e.type === 'boss_ko')) this.breakAt = this.time;
    const shatter = Math.min(1, (this.time - this.breakAt) / 0.8);
    if (!this.reduced) {
      this.trails = this.trails.filter((v) => this.time - v.t < 0.32);
      const prev = this.trails[this.trails.length - 1];
      if (prev && Math.hypot(prev.x - p.x, prev.y - p.y) > 110) this.trails = [];
      if (!prev || Math.hypot(prev.x - p.x, prev.y - p.y) > 2) this.trails.push({ x: p.x, y: p.y, t: this.time });
    }

    for (const ev of events) {
      if (ev.type === 'slice') {
        this.spawnGlassBurst(ev.x, ev.y, 10, 'rainbow', 340);
      } else if (ev.type === 'bank' || ev.type === 'pulse') {
        this.spawnGlassBurst(ev.x, ev.y, ev.intensity < 0.8 ? 4 : 11, ev.type === 'pulse' ? '#c48aff' : '#45e6a4', 320);
      } else if (ev.type === 'domino') {
        this.spawnGlassBurst(ev.x, ev.y, 24, '#ffae3d', 390);
      } else if (ev.type === 'hit' || ev.type === 'crit') {
        this.spawnGlassBurst(ev.x, ev.y, ev.type === 'crit' ? 9 : 4, ev.type === 'crit' ? 'rainbow' : '#fff0c8', 300);
      } else if (ev.type === 'ko' || ev.type === 'boss_ko') {
        this.spawnGlassBurst(ev.x, ev.y, ev.type === 'boss_ko' ? 60 : 26, 'rainbow', 440);
      } else if (ev.type === 'bell' || ev.type === 'secret' || ev.type === 'rose_unlock') {
        this.spawnGlassBurst(ev.x, ev.y, 32, '#ffe073', 370);
      } else if (ev.type === 'parry') {
        this.spawnGlassBurst(ev.x, ev.y, 16, '#ff5266', 320);
      }
    }

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.shards.splice(i, 1);
        continue;
      }
      s.vx *= Math.exp(-2.2 * dt);
      s.vy *= Math.exp(-2.2 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.rot += s.vrot * dt;
    }

    const ctx = this.ctx;
    const scaleX = this.canvas.width / WORLD_W;
    const scaleY = this.canvas.height / WORLD_H;

    ctx.save();
    const shake = this.reduced ? 0 : state.cameraShake * 6;
    ctx.scale(scaleX, scaleY);
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // Sanctuary backdrop
    ctx.fillStyle = state.sanctum.bgTint;
    ctx.fillRect(-24, -24, WORLD_W + 48, WORLD_H + 48);

    const bgImg = this.sanctumImgs[state.sanctumIndex % this.sanctumImgs.length];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = state.player.timeSlowActive ? 0.54 : 0.86;
      ctx.drawImage(bgImg, -16, -16, WORLD_W + 32, WORLD_H + 32);
      ctx.restore();
    }

    // Increase contrast behind the trajectory during Time-Still.
    ctx.fillStyle = state.player.timeSlowActive ? 'rgba(10, 14, 34, 0.42)' : 'rgba(12, 10, 18, 0.24)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    sanctuary(ctx, state, this.worldTime);

    // Brass frame
    ctx.save();
    ctx.strokeStyle = state.sanctum.frameTrim;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(ARENA_PAD_X, ARENA_TOP, WORLD_W - ARENA_PAD_X * 2, ARENA_BOTTOM - ARENA_TOP);
    ctx.strokeStyle = 'rgba(255, 232, 150, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ARENA_PAD_X + 6, ARENA_TOP + 6, WORLD_W - (ARENA_PAD_X + 6) * 2, ARENA_BOTTOM - ARENA_TOP - 12);

    for (const dx of [-1, 1])
      for (const dy of [-1, 1])
        scrollwork(ctx, dx === 1 ? ARENA_PAD_X : WORLD_W - ARENA_PAD_X, dy === 1 ? ARENA_TOP : ARENA_BOTTOM, dx, dy);
    // The astrolabe shares the world's clock, avoiding a jump on entry to Time-Still.
    ctx.translate(WORLD_W / 2, (ARENA_TOP + ARENA_BOTTOM) / 2);
    ctx.rotate(this.worldTime * 0.1);
    ctx.strokeStyle = state.player.timeSlowActive ? 'rgba(140, 212, 255, 0.26)' : 'rgba(255, 224, 130, 0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 195, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 140, 0, Math.PI * 2);
    ctx.stroke();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 140, Math.sin(a) * 140);
      ctx.lineTo(Math.cos(a) * 195, Math.sin(a) * 195);
      ctx.stroke();
    }
    ctx.restore();

    objectives(ctx, state, this.time);
    drawArena(ctx, state, this.worldTime);
    if (this.trails.length > 1) {
      ctx.save();
      ctx.lineJoin = 'round';
      for (let k = 1; k < this.trails.length; k++) {
        const a = this.trails[k - 1],
          v = this.trails[k];
        const width = 1 - (this.time - v.t) / 0.32;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(v.x, v.y);
        ctx.lineWidth = 12 * width;
        ctx.strokeStyle = state.sanctum.beamColor;
        ctx.globalAlpha = 0.32 * width;
        ctx.stroke();
      }
      ctx.restore();
    }
    // Mirror pillars and Enzo's temporary mirrors
    const mirrorImg = this.castImgs[7];
    for (const m of state.mirrors) {
      const auraR = (m.userPlaced ? 42 : 38) + m.glow * 26;
      const mg = ctx.createRadialGradient(m.x, m.y, 4, m.x, m.y, auraR);
      mg.addColorStop(0, m.userPlaced ? 'rgba(196, 138, 255, 0.78)' : 'rgba(69, 230, 164, 0.65)');
      mg.addColorStop(1, 'rgba(69, 230, 164, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(m.x, m.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = m.userPlaced ? '#c48aff' : '#ffe073';
      ctx.lineWidth = m.glow > 0.1 ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.radius + 4, 0, Math.PI * 2);
      ctx.stroke();

      if (mirrorImg && mirrorImg.complete && mirrorImg.naturalWidth > 0) {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.twist || 0);
        ctx.drawImage(mirrorImg, -28, -30, 56, 60);
        if (m.twist) {
          ctx.fillStyle = '#ffe29e';
          ctx.strokeStyle = '#1c1222';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(0, -41);
          ctx.lineTo(6, -30);
          ctx.lineTo(-6, -30);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Hidden reliquaries
    const relImg = this.castImgs[8];
    for (const sec of state.secrets) {
      if (sec.found) continue;
      const pulse = 0.5 + 0.5 * Math.sin(sec.pulse + this.time * 4);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 115, ${0.45 + pulse * 0.45})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sec.x, sec.y, 26 + pulse * 12, 0, Math.PI * 2);
      ctx.stroke();
      if (relImg && relImg.complete && relImg.naturalWidth > 0) {
        ctx.drawImage(relImg, sec.x - 28, sec.y - 28, 56, 56);
      }
      ctx.restore();
    }

    // A pending echo is distinct from the line Dora is aiming down.
    ctx.save();
    ctx.setLineDash([2, 6]);
    ctx.strokeStyle = '#b9dbff88';
    ctx.lineWidth = 2;
    for (const echo of state.echoes)
      if (!echo.fired) {
        ctx.beginPath();
        for (const m of echo.segments) {
          ctx.moveTo(m.x1, m.y1);
          ctx.lineTo(m.x2, m.y2);
        }
        ctx.stroke();
      }
    ctx.restore();
    for (const bm of state.beams) {
      const life = 1 - bm.age / bm.maxAge;
      ctx.save();
      ctx.lineCap = 'round';
      // A wide translucent stroke avoids a blur filter per chord of a curved beam.
      ctx.globalAlpha = life * 0.23;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width * life * 1.68 + 4;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      const web = bm.width === 10;
      ctx.globalAlpha = life * (web ? 0.58 : 0.9);
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = (web ? 4 : bm.width) * life + 1;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      // White-gold prismatic core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, (web ? 1 : bm.width * 0.26) * life);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      if (!this.reduced && Math.hypot(bm.x2 - bm.x1, bm.y2 - bm.y1) > 80)
        star(ctx, bm.x1 * life + bm.x2 * (1 - life), bm.y1 * life + bm.y2 * (1 - life), 8 * life);
      ctx.restore();
    }

    // Expanding shock rings
    for (const r of state.shockRings) {
      const life = 1 - r.age / r.maxAge;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = life * 0.92;
      ctx.lineWidth = 4 + life * 6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Sentinels and Archons
    for (const e of state.enemies) {
      if (!e.alive && (!e.isBoss || shatter >= 1)) continue;

      // Mark the direction and remaining time of a sentinel's charge.
      if (!e.isBoss && e.aiState === 'telegraph') {
        const prog = 1 - e.aiTimer / Math.max(0.05, e.telegraphMax);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 78, 102, ${0.5 + prog * 0.5})`;
        ctx.lineWidth = 2.3 + prog * 1.7;
        ctx.lineDashOffset = -this.worldTime * 24;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.targetX, e.targetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(e.targetX, e.targetY, 8 + 16 * (1 - prog), 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffc5a6';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (1.45 - prog * 0.35), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const spr = e.isBoss ? this.bossImgs[e.spriteIndex] : this.castImgs[e.spriteIndex];
      const bob = Math.sin(this.worldTime * 5 + e.id) * 3;
      ctx.save();
      ctx.translate(e.x, e.y + (e.isBoss ? 0 : bob));
      if (!e.isBoss && e.vx > 20) ctx.scale(-1, 1);
      if (e.hitFlash > 0.095) ctx.filter = 'brightness(1.5) saturate(0.9)';
      if (spr && spr.complete && spr.naturalWidth > 0) {
        ctx.imageSmoothingQuality = 'medium';
        if (e.isBoss) guardian(ctx, state, e, spr, this.worldTime, shatter >= 1 ? 0 : shatter, this.reduced);
        else sentinel(ctx, e, spr, this.worldTime);
      } else {
        ctx.fillStyle = state.sanctum.accent;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (!e.isBoss && e.hp < e.maxHp) {
        const bw = 50;
        ctx.fillStyle = 'rgba(18, 12, 22, 0.84)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 16, bw, 7);
        ctx.fillStyle = '#45e6a4';
        ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 15, (bw - 2) * Math.max(0, e.hp / e.maxHp), 5);
      }
      if (e.stunTimer > 0) {
        ctx.fillStyle = '#ffe073';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✦ FROZEN ✦', e.x, e.y - e.radius - 22);
      }
    }

    drawThreats(ctx, state, this.worldTime);
    if (state.phase === 'playing') forecast(ctx, state, this.time);

    // Foreground fragments
    for (const s of this.shards) {
      const life = 1 - s.age / s.maxAge;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      if (Math.hypot(p.x - s.x, p.y - s.y) < 40) {
        ctx.restore();
        continue;
      }
      ctx.globalAlpha = Math.min(1, life * 1.4);
      ctx.fillStyle = s.color;
      ctx.strokeStyle = 'rgba(20, 12, 16, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.5, 0);
      ctx.lineTo(0, s.size);
      ctx.lineTo(-s.size * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    this.duo.draw(ctx, state, this.time, dt, events);
    for (const pr of state.projectiles) projectile(ctx, pr);
    if (shatter < 1) {
      const boss = state.enemies.find((e) => e.isBoss);
      if (boss) {
        ctx.save();
        ctx.globalAlpha = 1 - shatter;
        for (let i = 0; i < 14; i++) {
          const angle = (i * Math.PI) / 7;
          const r = 80 + 30 * Math.sin(3 * i) + shatter * 170;
          star(ctx, boss.x + Math.cos(angle) * r, boss.y + Math.sin(angle) * r, 8 + shatter * 9);
        }
        ctx.restore();
      }
    }
    // Route dense combat text around Dora and keep it inside the arena.
    ctx.textAlign = 'center';
    const occupied = [{ x: p.x, y: p.y, w: 48, h: 76 }];
    for (const pop of state.popups.slice(-10).reverse()) {
      const life = 1 - pop.age / pop.maxAge;
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.5);
      const size = Math.round((pop.text.length > 12 ? 12 : 16) * pop.scale);
      ctx.font = `800 ${size}px system-ui`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(18, 12, 20, 0.92)';
      const w = ctx.measureText(pop.text).width * 0.5 + 10;
      const x = Math.min(WORLD_W - w, Math.max(w, pop.x));
      let y = Math.min(697, Math.max(116, pop.y));
      const h = size / 2 + 3;
      for (let i = 0; i < occupied.length; i++) {
        const block = occupied.find((o) => Math.abs(o.x - x) < o.w + w && Math.abs(o.y - y) < o.h + h);
        if (!block) break;
        const side = pop.y < 234 ? 1 : -1;
        y = block.y + side * (block.h + h);
      }
      if (y < 105 || y > 700) {
        ctx.restore();
        continue;
      }
      occupied.push({ x, y, w, h });
      ctx.strokeText(pop.text, x, y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, x, y);
      ctx.restore();
    }

    if (state.phase === 'playing') dial(ctx, state, this.time);
    ctx.restore();
  }
}
