// Breathtaking 60 FPS Ukiyo-e Woodblock, Sumi-e Ink-Wash & Kintsugi Gold-Leaf Renderer for SILKSPINE (Game 164).
// Features seamless mirrored panoramic Ukiyo-e scroll backdrops, subtle washi paper grain, glowing temple lantern anchors,
// taut vermilion/gold-leaf silk tether physics, tapering sumi-e calligraphy slash ribbons, orbiting Colossus weak-point seals,
// vermilion Hanko seal stamps, golden petal/ink splatter particles, and Ink-Focus bullet-time dramatic wash!

import {
  FLOOR_Y,
  SilkspineState,
  WORLD_H,
  WORLD_W,
  bossSealWorldPos,
  hasDual,
} from './silkspine-game.js';

interface Particle {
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
  kind: 'ink' | 'gold' | 'petal';
}

export class SilkspineRenderer {
  private ctx: CanvasRenderingContext2D;
  private actImgs: HTMLImageElement[] = [];
  private castImgs: HTMLImageElement[] = [];
  private bossImgs: HTMLImageElement[] = [];

  private trail: { x: number; y: number; cleaving: boolean; focus: boolean }[] = [];
  private particles: Particle[] = [];
  private time = 0;
  private lastSceneVersion = -1;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    for (let i = 0; i < 4; i++) {
      const im = new Image();
      im.src = `/art/silkspine/act-${i}.webp`;
      this.actImgs.push(im);
    }
    for (let i = 0; i < 9; i++) {
      const im = new Image();
      im.src = `/art/silkspine/cast-${i}.webp`;
      this.castImgs.push(im);
    }
    for (let i = 0; i < 4; i++) {
      const im = new Image();
      im.src = `/art/silkspine/boss-${i}.webp`;
      this.bossImgs.push(im);
    }
  }

  public allSpritesLoaded(): boolean {
    const ok = (arr: HTMLImageElement[]) => arr.every((im) => im.complete && im.naturalWidth > 32);
    return ok(this.actImgs) && ok(this.castImgs) && ok(this.bossImgs);
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    kind: Particle['kind'],
    speed = 290
  ) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= 260) this.particles.shift();
      const a = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.9) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 65,
        size: kind === 'petal' ? 5 + Math.random() * 5 : 3.5 + Math.random() * 5.5,
        color,
        age: 0,
        maxAge: 0.38 + Math.random() * 0.45,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 12,
        kind,
      });
    }
  }

  public render(state: SilkspineState, dt: number): void {
    this.time += dt;
    if (this.lastSceneVersion !== state.sceneVersion) {
      this.lastSceneVersion = state.sceneVersion;
      this.trail = [];
    }

    // Spawn tactile calligraphy ink splatters, gold-leaf sparks & sakura petals from events!
    for (const ev of state.events) {
      if (ev.type === 'tether') {
        this.spawnBurst(ev.x, ev.y, 12, '#ff5247', 'gold', 220);
      } else if (ev.type === 'cleave') {
        this.spawnBurst(ev.x, ev.y, 18, '#ffd257', 'gold', 340);
        this.spawnBurst(ev.x, ev.y, 14, '#1b1414', 'ink', 260);
      } else if (ev.type === 'seal_shatter') {
        this.spawnBurst(ev.x, ev.y, 36, '#ffe066', 'gold', 440);
        this.spawnBurst(ev.x, ev.y, 16, '#ff5247', 'petal', 310);
      } else if (ev.type === 'hit' || ev.type === 'crit') {
        this.spawnBurst(ev.x, ev.y, ev.type === 'crit' ? 22 : 10, ev.type === 'crit' ? '#ffe066' : '#fff3d6', 'gold', 300);
        this.spawnBurst(ev.x, ev.y, 7, '#1b1313', 'ink', 210);
      } else if (ev.type === 'ko' || ev.type === 'boss_ko') {
        this.spawnBurst(ev.x, ev.y, ev.type === 'boss_ko' ? 56 : 24, '#ffd257', 'gold', 440);
        this.spawnBurst(ev.x, ev.y, ev.type === 'boss_ko' ? 26 : 12, '#ff9ec7', 'petal', 300);
      } else if (ev.type === 'parry') {
        this.spawnBurst(ev.x, ev.y, 18, '#5be0ff', 'gold', 340);
      } else if (ev.type === 'secret' || ev.type === 'stamp' || ev.type === 'dual_unlock') {
        this.spawnBurst(ev.x, ev.y, 28, '#ffe066', 'gold', 360);
      }
    }

    // Gentle drifting ambient petals / embers across the scroll
    if (Math.random() < dt * 7 && this.particles.length < 220) {
      this.particles.push({
        x: Math.random() * WORLD_W,
        y: -12,
        vx: -28 - Math.random() * 35,
        vy: 38 + Math.random() * 42,
        size: 5 + Math.random() * 4,
        color: state.actIndex === 2 ? '#ffae42' : state.actIndex === 1 ? '#a8ecff' : '#ffb8d4',
        age: 0,
        maxAge: 5.5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.5,
        kind: 'petal',
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.age += dt;
      if (pt.age >= pt.maxAge) {
        this.particles.splice(i, 1);
        continue;
      }
      if (pt.kind !== 'petal') pt.vy += 420 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
    }

    // Record tapering Sumi-e Brush & Gold-Leaf ribbon trail
    if (state.phase === 'playing') {
      if (this.trail.length > 0 && Math.hypot(this.trail[0].x - state.player.x, this.trail[0].y - state.player.y) > 160) {
        this.trail = [];
      }
      this.trail.unshift({
        x: state.player.x,
        y: state.player.y,
        cleaving: state.player.cleaveTimer > 0 || state.player.cleaveCharge > 0.65,
        focus: state.player.focusActive,
      });
      if (this.trail.length > 26) this.trail.pop();
    }

    const ctx = this.ctx;
    const scaleX = this.canvas.width / WORLD_W;
    const scaleY = this.canvas.height / WORLD_H;

    ctx.save();
    const shake = state.cameraShake * 11;
    ctx.scale(scaleX, scaleY);
    ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

    // 1. Seamless Mirrored Panoramic Ukiyo-e Woodblock Scroll Backdrop!
    const skyG = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    skyG.addColorStop(0, state.act.paperTop);
    skyG.addColorStop(1, state.act.paperBottom);
    ctx.fillStyle = skyG;
    ctx.fillRect(-24, -24, WORLD_W + 48, WORLD_H + 48);

    const actImg = this.actImgs[state.actIndex % this.actImgs.length];
    if (actImg && actImg.complete && actImg.naturalWidth > 0) {
      // Single full-bleed 16:9 Ukiyo-e panoramic scroll with gentle camera parallax (no duplicated moons/eclipses!)
      const px = -((state.player.x / WORLD_W) - 0.5) * 44;
      ctx.save();
      ctx.globalAlpha = state.player.focusActive ? 0.58 : 0.93;
      ctx.drawImage(actImg, px - 36, -24, WORLD_W + 72, FLOOR_Y + 48);
      ctx.restore();
    }

    // Subtle warm washi-parchment atmospheric haze for crisp foreground figure-ground separation
    const wash = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    wash.addColorStop(0, 'rgba(20, 14, 18, 0.22)');
    wash.addColorStop(0.55, 'rgba(250, 232, 198, 0.06)');
    wash.addColorStop(1, 'rgba(18, 12, 14, 0.34)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, WORLD_W, FLOOR_Y);

    // Ink-Focus Bullet-Time dramatic indigo-ink wash!
    if (state.player.focusActive) {
      ctx.fillStyle = 'rgba(12, 14, 34, 0.34)';
      ctx.fillRect(-20, -20, WORLD_W + 40, WORLD_H + 40);
    }

    // 2. Painted Wooden Pagoda Eaves / Coral Bridge Deck Floor
    const deckG = ctx.createLinearGradient(0, FLOOR_Y - 6, 0, WORLD_H);
    deckG.addColorStop(0, state.act.deckTop);
    deckG.addColorStop(1, state.act.deckBottom);
    ctx.fillStyle = deckG;
    ctx.fillRect(-20, FLOOR_Y, WORLD_W + 40, WORLD_H - FLOOR_Y + 30);

    // Lacquer vermilion & gold trim rail along the eaves
    ctx.fillStyle = state.act.deckTrim;
    ctx.fillRect(-20, FLOOR_Y, WORLD_W + 40, 8);
    ctx.fillStyle = 'rgba(255, 224, 130, 0.55)';
    ctx.fillRect(-20, FLOOR_Y + 8, WORLD_W + 40, 2.5);
    // Decorative woodbeam brackets along the floor
    ctx.fillStyle = 'rgba(15, 7, 5, 0.42)';
    for (let x = 20; x < WORLD_W; x += 96) {
      ctx.fillRect(x, FLOOR_Y + 14, 24, 58);
      ctx.strokeStyle = 'rgba(255, 210, 110, 0.22)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 2, FLOOR_Y + 16, 20, 54);
    }

    // 3. Hanging Brass Temple Lantern Grapple Anchors!
    const lanternImg = this.castImgs[7];
    for (const a of state.anchors) {
      // Delicate black ink rope suspending lantern from upper scroll border
      ctx.strokeStyle = 'rgba(28, 18, 14, 0.65)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(a.x, -10);
      ctx.lineTo(a.x, a.y - 24);
      ctx.stroke();

      // Warm amber lantern aura & grapple range highlight
      const distP = Math.hypot(state.player.x - a.x, state.player.y - a.y);
      const inRange = distP < 450;
      const auraR = (inRange ? 46 : 34) + a.glow * 24;
      const lg = ctx.createRadialGradient(a.x, a.y, 4, a.x, a.y, auraR);
      lg.addColorStop(0, inRange ? 'rgba(255, 226, 128, 0.65)' : 'rgba(255, 194, 96, 0.35)');
      lg.addColorStop(1, 'rgba(255, 160, 64, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(a.x, a.y, auraR, 0, Math.PI * 2);
      ctx.fill();

      if (inRange) {
        ctx.strokeStyle = `rgba(255, 214, 92, ${0.32 + 0.25 * Math.sin(this.time * 6 + a.phase)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(a.x, a.y, 30, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (lanternImg && lanternImg.complete && lanternImg.naturalWidth > 0) {
        ctx.drawImage(lanternImg, a.x - 28, a.y - 30, 56, 60);
      } else {
        ctx.fillStyle = '#ff8c38';
        ctx.beginPath();
        ctx.arc(a.x, a.y, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Hidden Origami Reliquary Secrets!
    const secretImg = this.castImgs[8];
    for (const sec of state.secrets) {
      if (sec.found) continue;
      const pulse = 0.5 + 0.5 * Math.sin(sec.pulse + this.time * 4);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 226, 108, ${0.42 + pulse * 0.45})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sec.x, sec.y, 26 + pulse * 12, 0, Math.PI * 2);
      ctx.stroke();
      if (secretImg && secretImg.complete && secretImg.naturalWidth > 0) {
        ctx.drawImage(secretImg, sec.x - 28, sec.y - 28, 56, 56);
      }
      ctx.restore();
    }

    // 5. Lingering Sumi-e Ink Blades
    for (const b of state.inkBlades) {
      const life = 1 - b.age / b.maxAge;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle + this.time * 4.5);
      ctx.globalAlpha = Math.min(1, life * 1.4);
      ctx.strokeStyle = '#18131d';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.72, -1.1, 1.3);
      ctx.stroke();
      ctx.strokeStyle = '#d4c8ff';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, b.radius * 0.74, -1.0, 1.2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Expanding Kintsugi Slash Rings & Vermilion Hanko Seals!
    for (const r of state.slashRings) {
      const life = 1 - r.age / r.maxAge;
      ctx.save();
      ctx.globalAlpha = life * 0.92;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = (r.isStamp ? 6 : 4) + life * 6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      if (r.isStamp && r.kanji) {
        // Vermilion square Hanko stamp emblem in center!
        const sz = 44 + (1 - life) * 26;
        ctx.fillStyle = 'rgba(196, 36, 32, 0.85)';
        ctx.strokeStyle = '#ffe073';
        ctx.lineWidth = 3;
        ctx.fillRect(r.x - sz / 2, r.y - sz / 2, sz, sz);
        ctx.strokeRect(r.x - sz / 2, r.y - sz / 2, sz, sz);
        ctx.fillStyle = '#fff5d6';
        ctx.font = `900 ${Math.round(sz * 0.62)}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(r.kanji, r.x, r.y + 2);
      }
      ctx.restore();
    }

    // 7. Enzo's Vermilion / Gilded-Thread Silk Grapple Rope!
    const p = state.player;
    if (p.tetherActive) {
      const gilded = hasDual(state, 'gilded-thread');
      ctx.save();
      ctx.lineCap = 'round';
      ctx.shadowColor = gilded ? '#ffe066' : '#ff5247';
      ctx.shadowBlur = gilded ? 18 : 12;
      ctx.strokeStyle = gilded ? '#ffe066' : '#ff463b';
      ctx.lineWidth = gilded ? 6 : 4.2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      // Slight catenary vibration along the taut silk line
      const mx = (p.x + p.tetherX) * 0.5 + Math.sin(this.time * 32) * 4;
      const my = (p.y + p.tetherY) * 0.5 + Math.cos(this.time * 32) * 4;
      ctx.quadraticCurveTo(mx, my, p.tetherX, p.tetherY);
      ctx.stroke();

      // Golden silk knot ring at anchor point
      ctx.fillStyle = '#ffe878';
      ctx.beginPath();
      ctx.arc(p.tetherX, p.tetherY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Tapering Sumi-e Brush & Kintsugi Gold-Leaf Motion Ribbon Trail!
    if (this.trail.length > 2) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.trail.length - 1; i++) {
        const a = this.trail[i];
        const b = this.trail[i + 1];
        const frac = 1 - i / this.trail.length;
        // Bold sumi-e ink outer stroke
        ctx.strokeStyle = `rgba(22, 16, 20, ${frac * 0.65})`;
        ctx.lineWidth = frac * (a.cleaving ? 26 : 14);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        // Luminous kintsugi gold-leaf core stroke
        ctx.strokeStyle = a.cleaving
          ? `rgba(255, 224, 102, ${frac * 0.92})`
          : a.focus
            ? `rgba(176, 160, 255, ${frac * 0.72})`
            : `rgba(255, 102, 84, ${frac * 0.58})`;
        ctx.lineWidth = frac * (a.cleaving ? 13 : 6);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 9. Hand-Painted Yokai & Colossal Ukiyo-e Bosses (with Glowing Orbiting Weak-Point Seal!)
    for (const e of state.enemies) {
      if (!e.alive) continue;

      // Crisp crimson telegraph arc before attacks!
      if (e.aiState === 'telegraph') {
        const prog = 1 - e.aiTimer / Math.max(0.05, e.telegraphMax);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 68, 56, ${0.45 + prog * 0.5})`;
        ctx.lineWidth = e.isBoss ? 5 : 3;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.targetX, e.targetY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius * (1.45 - prog * 0.38), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      const spr = e.isBoss ? this.bossImgs[e.spriteIndex] : this.castImgs[e.spriteIndex];
      const drawSize = e.radius * (e.isBoss ? 2.95 : 2.75);
      const bob = Math.sin(this.time * 5.2 + e.id) * (e.isBoss ? 6 : 4);
      const facingRight = e.vx > 22;

      ctx.save();
      ctx.translate(e.x, e.y + bob);
      if (facingRight) ctx.scale(-1, 1);
      if (e.hitFlash > 0) ctx.filter = 'brightness(2.2) saturate(0.4)';
      if (spr && spr.complete && spr.naturalWidth > 0) {
        ctx.drawImage(spr, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      } else {
        ctx.fillStyle = e.isBoss ? '#d9483b' : '#b85042';
        ctx.beginPath();
        ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Glowing Orbiting Kintsugi Weak-Point Seal on Colossi!
      if (e.isBoss && e.sealCd <= 0) {
        const sp = bossSealWorldPos(e);
        const pulse = 0.75 + 0.25 * Math.sin(this.time * 10);
        ctx.save();
        const sg = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, 34 * pulse);
        sg.addColorStop(0, '#fff7ba');
        sg.addColorStop(0.5, 'rgba(255, 206, 64, 0.85)');
        sg.addColorStop(1, 'rgba(255, 82, 56, 0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 34 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffe878';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 20, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#c42420';
        ctx.fillRect(sp.x - 11, sp.y - 11, 22, 22);
        ctx.fillStyle = '#fff5d6';
        ctx.font = '900 15px Georgia, serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('破', sp.x, sp.y + 1);
        ctx.restore();
      }

      if (!e.isBoss && e.hp < e.maxHp) {
        const bw = 50;
        ctx.fillStyle = 'rgba(20, 10, 8, 0.82)';
        ctx.fillRect(e.x - bw / 2, e.y - e.radius - 16, bw, 7);
        ctx.fillStyle = '#ff6245';
        ctx.fillRect(e.x - bw / 2 + 1, e.y - e.radius - 15, (bw - 2) * Math.max(0, e.hp / e.maxHp), 5);
      }
      if (e.stunTimer > 0) {
        ctx.fillStyle = '#ffe870';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★ STAGGERED ★', e.x, e.y - e.radius - 22);
      }
    }

    // 10. Hand-Painted Dora & Enzo Hero Duo!
    const heroImg = this.castImgs[0];
    const spd = Math.hypot(p.vx, p.vy);
    const stretch = p.cleaveTimer > 0 ? 1.24 : 1 + Math.min(0.14, spd / 3200);
    const squash = 1 / Math.sqrt(stretch);

    if (p.cleaveTimer > 0 || p.cleaveCharge > 0.45) {
      const auraR = p.cleaveTimer > 0 ? 58 : 42;
      const ag = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, auraR);
      ag.addColorStop(0, p.cleaveTimer > 0 ? 'rgba(255, 232, 118, 0.92)' : 'rgba(255, 110, 82, 0.65)');
      ag.addColorStop(1, 'rgba(255, 200, 80, 0)');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(p.x, p.y, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle * 0.45);
    if (Math.cos(p.angle) < -0.2) ctx.scale(-1, 1);
    ctx.scale(stretch, squash);
    if (p.invulnTimer > 0 && p.cleaveTimer <= 0 && Math.floor(this.time * 20) % 2 === 0) {
      ctx.globalAlpha = 0.58;
    }
    if (heroImg && heroImg.complete && heroImg.naturalWidth > 0) {
      ctx.drawImage(heroImg, -46, -44, 92, 88);
    } else {
      ctx.fillStyle = '#fff5e0';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 11. Projectiles (Origami Cranes, Hokusai Waves, Silk Needles, Ink Bolts, Enemy Orbs!)
    for (const pr of state.projectiles) {
      ctx.save();
      ctx.fillStyle = pr.color;
      ctx.shadowColor = pr.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      if (pr.kind === 'wave') {
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(ang);
        ctx.strokeStyle = pr.color;
        ctx.lineWidth = 8;
        ctx.arc(0, 0, pr.radius, -1.0, 1.0);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(2, 0, pr.radius * 0.88, -0.8, 0.8);
        ctx.stroke();
      } else if (pr.kind === 'crane' || pr.kind === 'silk_needle' || pr.kind === 'ink_bolt') {
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(ang);
        ctx.moveTo(pr.radius * 1.9, 0);
        ctx.lineTo(-pr.radius * 0.4, -pr.radius * 1.15);
        ctx.lineTo(-pr.radius * 0.9, 0);
        ctx.lineTo(-pr.radius * 0.4, pr.radius * 1.15);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 12. Jagged Raijin Lightning Arcs
    for (const arc of state.lightningArcs) {
      const alpha = 1 - arc.age / arc.maxAge;
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ffe866';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.moveTo(arc.x1, arc.y1);
      for (let s = 1; s < 5; s++) {
        const t = s / 5;
        ctx.lineTo(
          arc.x1 + (arc.x2 - arc.x1) * t + (Math.random() - 0.5) * 28,
          arc.y1 + (arc.y2 - arc.y1) * t + (Math.random() - 0.5) * 28
        );
      }
      ctx.lineTo(arc.x2, arc.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 13. Calligraphy Ink Drops, Gold Leaf Shards & Sakura Petals
    for (const pt of this.particles) {
      const life = 1 - pt.age / pt.maxAge;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      ctx.globalAlpha = Math.min(1, life * 1.4);
      ctx.fillStyle = pt.color;
      if (pt.kind === 'petal') {
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-pt.size / 2, -pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }

    // 14. Crisp Ink-Outlined Damage & Kanji Popups
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      const life = 1 - pop.age / pop.maxAge;
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.5);
      ctx.font = `900 ${Math.round(18 * pop.scale)}px Georgia, system-ui, serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20, 11, 10, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 15. Subtle Woodblock Scroll Border Vignette
    const vig = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.36, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(14, 8, 8, 0.36)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    ctx.restore();
  }
}
