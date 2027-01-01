// Breathtaking 60 FPS Alphonse Mucha Stained-Glass & Brass Astrolabe Renderer for PRISMKEEP (Game 165).
// Renders full-bleed 16:9 stained-glass cathedral sanctuaries, leaded brass arena filigree, live geometric
// Mirror-Ricochet preview rays, rotating celestial Time-Still rings, blazing rainbow-gold prism beams,
// faceted glass-shatter debris, and alpha-matted Art-Nouveau sprites & Archon Colossi!

import {
  ARENA_BOTTOM,
  ARENA_PAD_X,
  ARENA_TOP,
  PrismkeepState,
  WORLD_H,
  WORLD_W,
} from './prismkeep-game.js';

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

  private spawnGlassBurst(x: number, y: number, count: number, color: string | 'rainbow', speed = 320) {
    for (let i = 0; i < count; i++) {
      if (this.shards.length >= 260) this.shards.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      this.shards.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        size: 5 + Math.random() * 7,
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

    for (const ev of state.events) {
      if (ev.type === 'slice') {
        this.spawnGlassBurst(ev.x, ev.y, 16, 'rainbow', 340);
      } else if (ev.type === 'bank' || ev.type === 'pulse') {
        this.spawnGlassBurst(ev.x, ev.y, 18, ev.type === 'pulse' ? '#c48aff' : '#45e6a4', 320);
      } else if (ev.type === 'domino') {
        this.spawnGlassBurst(ev.x, ev.y, 24, '#ffae3d', 390);
      } else if (ev.type === 'hit' || ev.type === 'crit') {
        this.spawnGlassBurst(ev.x, ev.y, ev.type === 'crit' ? 22 : 10, ev.type === 'crit' ? 'rainbow' : '#fff0c8', 300);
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
    const shake = state.cameraShake * 11;
    ctx.scale(scaleX, scaleY);
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // 1. Single Full-Bleed 16:9 Art-Nouveau Stained-Glass Cathedral Sanctuary Backdrop!
    ctx.fillStyle = state.sanctum.bgTint;
    ctx.fillRect(-24, -24, WORLD_W + 48, WORLD_H + 48);

    const bgImg = this.sanctumImgs[state.sanctumIndex % this.sanctumImgs.length];
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = state.player.timeSlowActive ? 0.54 : 0.86;
      ctx.drawImage(bgImg, -16, -16, WORLD_W + 32, WORLD_H + 32);
      ctx.restore();
    }

    // Soft cathedral floor contrast veil so bright laser beams, mirrors & sprites read crisply!
    ctx.fillStyle = state.player.timeSlowActive ? 'rgba(10, 14, 34, 0.42)' : 'rgba(12, 10, 18, 0.24)';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 2. Ornate Art-Nouveau Brass Cathedral Nave Frame & Corner Rosettes
    ctx.save();
    ctx.strokeStyle = state.sanctum.frameTrim;
    ctx.lineWidth = 3.5;
    ctx.strokeRect(ARENA_PAD_X, ARENA_TOP, WORLD_W - ARENA_PAD_X * 2, ARENA_BOTTOM - ARENA_TOP);
    ctx.strokeStyle = 'rgba(255, 232, 150, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ARENA_PAD_X + 6, ARENA_TOP + 6, WORLD_W - (ARENA_PAD_X + 6) * 2, ARENA_BOTTOM - ARENA_TOP - 12);

    // Rotating subtle celestial astrolabe watermark in center of the nave
    ctx.translate(WORLD_W / 2, (ARENA_TOP + ARENA_BOTTOM) / 2);
    ctx.rotate(this.time * (state.player.timeSlowActive ? 0.04 : 0.14));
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

    // 3. Live Geometric Mirror-Ricochet Aim Preview Ray!
    const p = state.player;
    if (state.phase === 'playing' && p.previewRay.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < p.previewRay.length; i++) {
        const seg = p.previewRay[i];
        const col = seg.bounced ? '#ffe073' : '#64f5c4';
        ctx.strokeStyle = col;
        ctx.globalAlpha = p.aiming ? 0.92 : 0.32;
        ctx.lineWidth = p.aiming ? (seg.bounced ? 4.5 : 3.5) : 2;
        ctx.setLineDash([12, 8]);
        ctx.lineDashOffset = -this.time * 48;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();

        if (seg.bounced) {
          ctx.setLineDash([]);
          ctx.fillStyle = '#ffe073';
          ctx.beginPath();
          ctx.arc(seg.x1, seg.y1, 7, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Landing reticle diamond at end of ray
      const last = p.previewRay[p.previewRay.length - 1];
      if (last && p.aiming) {
        ctx.setLineDash([]);
        ctx.strokeStyle = '#ffe073';
        ctx.globalAlpha = 0.95;
        ctx.lineWidth = 2.5;
        ctx.translate(last.x2, last.y2);
        ctx.rotate(Math.PI / 4 + this.time * 2);
        ctx.strokeRect(-9, -9, 18, 18);
      }
      ctx.restore();
    }

    // 4. Brass Mirror Pillars & Enzo's Placed Astrolabe Mirrors!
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
        ctx.drawImage(mirrorImg, m.x - 28, m.y - 30, 56, 60);
      }
    }

    // 5. Hidden Golden Rose Reliquaries!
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

    // 6. Blazing Prism-Slice & Astrolabe Star-Web Laser Beams!
    for (const bm of state.beams) {
      const life = 1 - bm.age / bm.maxAge;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha = life;
      ctx.shadowColor = bm.color;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = bm.width * life + 3;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      // White-gold prismatic core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, bm.width * life * 0.45);
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Expanding Stained-Glass Shock-Rings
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

    // 8. Hand-Painted Art-Nouveau Sentinels & Colossal Archon Bosses!
    for (const e of state.enemies) {
      if (!e.alive) continue;

      // Razor-clear ruby-gold telegraph vector (illuminated extra brightly during Time-Still!)
      if (e.aiState === 'telegraph') {
        const prog = 1 - e.aiTimer / Math.max(0.05, e.telegraphMax);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 78, 102, ${0.5 + prog * 0.5})`;
        ctx.lineWidth = e.isBoss ? 5 : 3.2;
        ctx.setLineDash([10, 7]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.targetX, e.targetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (1.45 - prog * 0.35), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const spr = e.isBoss ? this.bossImgs[e.spriteIndex] : this.castImgs[e.spriteIndex];
      const drawSize = e.radius * (e.isBoss ? 2.95 : 2.75);
      const bob = Math.sin(this.time * 5 + e.id) * (e.isBoss ? 5 : 3);
      const facingRight = e.vx > 20;

      ctx.save();
      ctx.translate(e.x, e.y + bob);
      if (facingRight) ctx.scale(-1, 1);
      if (e.hitFlash > 0) ctx.filter = 'brightness(1.42) saturate(1.15)';
      if (spr && spr.complete && spr.naturalWidth > 0) {
        ctx.drawImage(spr, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      } else {
        ctx.fillStyle = e.isBoss ? '#e06652' : '#78a0e6';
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

    // 9. Hand-Painted Dora & Enzo Prism-Bladers + Orbiting Time-Still Clockwork Rings!
    const heroImg = this.castImgs[0];
    if (p.timeSlowActive || p.sliceInvuln > 0) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(this.time * (p.timeSlowActive ? 1.8 : 4.5));
      ctx.strokeStyle = p.timeSlowActive ? 'rgba(116, 206, 255, 0.85)' : 'rgba(255, 224, 115, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 44, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    if (Math.cos(p.angle) < -0.2) ctx.scale(-1, 1);
    if (p.invulnTimer > 0 && p.sliceInvuln <= 0 && Math.floor(this.time * 20) % 2 === 0) {
      ctx.globalAlpha = 0.58;
    }
    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
      ctx.drawImage(heroImg, -45, -45, 90, 90);
    } else {
      ctx.fillStyle = '#fff5e0';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 10. Projectiles (Faceted Prism Rays, Reflected Ruby Bolts, Enemy Orbs!)
    for (const pr of state.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      if (pr.friendly) {
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(ang);
        ctx.moveTo(pr.radius * 2.0, 0);
        ctx.lineTo(0, -pr.radius * 0.85);
        ctx.lineTo(-pr.radius * 1.2, 0);
        ctx.lineTo(0, pr.radius * 0.85);
        ctx.closePath();
      } else {
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.restore();
    }

    // 11. Faceted Stained-Glass Shatter Shards
    for (const s of this.shards) {
      const life = 1 - s.age / s.maxAge;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.rot);
      ctx.globalAlpha = Math.min(1, life * 1.4);
      ctx.fillStyle = s.color;
      ctx.strokeStyle = 'rgba(20, 12, 16, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.7, 0);
      ctx.lineTo(0, s.size);
      ctx.lineTo(-s.size * 0.7, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 12. Crisp Floating Damage & Tactical Popups
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      const life = 1 - pop.age / pop.maxAge;
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.5);
      ctx.font = `900 ${Math.round(18 * pop.scale)}px Georgia, system-ui, serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(18, 12, 20, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 13. Subtle Leaded-Cathedral Vignette
    const vig = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.36, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(10, 8, 16, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    ctx.restore();
  }
}
