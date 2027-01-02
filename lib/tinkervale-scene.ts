// Game #166 — Tinkervale: 60 FPS Handcrafted Stop-Motion Miniature Diorama Canvas 2D Renderer

import {
  ARENA_BOTTOM,
  ARENA_LEFT,
  ARENA_RIGHT,
  ARENA_TOP,
  WORLD_H,
  WORLD_W,
  contraptionById,
} from './tinkervale-data';
import {
  contraptionBuildCost,
  contraptionUpgradeCost,
  hasBp,
  type TinkervaleState,
} from './tinkervale-game';

interface DebrisShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color: string;
  age: number;
  maxAge: number;
}

export class TinkervaleRenderer {
  private ctx: CanvasRenderingContext2D;
  private dioramaImgs: HTMLImageElement[] = [];
  private kitImgs: HTMLImageElement[] = [];
  private foeImgs: HTMLImageElement[] = [];
  private bossImgs: HTMLImageElement[] = [];
  private doraImg: HTMLImageElement;
  private enzoImg: HTMLImageElement;
  private debris: DebrisShard[] = [];
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;

    const load = (src: string) => {
      const img = new Image();
      img.src = src;
      return img;
    };

    for (let i = 0; i < 4; i++) this.dioramaImgs.push(load(`/art/tinkervale/diorama-${i}.webp`));
    for (let i = 0; i < 9; i++) this.kitImgs.push(load(`/art/tinkervale/kit-${i}.webp`));
    for (let i = 0; i < 9; i++) this.foeImgs.push(load(`/art/tinkervale/foe-${i}.webp`));
    for (let i = 0; i < 4; i++) this.bossImgs.push(load(`/art/tinkervale/boss-${i}.webp`));
    this.doraImg = load('/art/tinkervale/dora.webp');
    this.enzoImg = load('/art/tinkervale/enzo.webp');
  }

  public allSpritesLoaded(): boolean {
    const all = [...this.dioramaImgs, ...this.kitImgs, ...this.foeImgs, ...this.bossImgs, this.doraImg, this.enzoImg];
    return all.every((img) => img.complete && img.naturalWidth > 0);
  }

  private spawnBurst(x: number, y: number, count: number, palette: string[], speed = 210): void {
    for (let i = 0; i < count; i++) {
      if (this.debris.length >= 160) this.debris.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.35 + Math.random() * 0.75) * speed;
      this.debris.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        size: 3.5 + Math.random() * 5.5,
        color: palette[i % palette.length],
        age: 0,
        maxAge: 0.35 + Math.random() * 0.4,
      });
    }
  }

  public consumeEvents(state: TinkervaleState): void {
    for (const ev of state.events) {
      if (ev.type === 'ko' || ev.type === 'boss_ko') {
        this.spawnBurst(
          ev.x,
          ev.y,
          ev.type === 'boss_ko' ? 32 : 11,
          ['#ffb84d', '#ffe378', '#ff6c47', '#4de6e6', '#d49a5a'],
          ev.type === 'boss_ko' ? 310 : 190
        );
      } else if (ev.type === 'mortar') {
        this.spawnBurst(ev.x, ev.y, 6, ['#ff8c42', '#ffe378'], 120);
      } else if (ev.type === 'domino' || ev.type === 'spring') {
        this.spawnBurst(ev.x, ev.y, 9, ['#ffb84d', '#ffe378', '#fff5d6'], 175);
      } else if (ev.type === 'overclock' || ev.type === 'upgrade') {
        this.spawnBurst(ev.x, ev.y, 10, ['#52e69c', '#ffe378', '#ffffff'], 160);
      }
    }
  }

  public render(state: TinkervaleState, dt: number, hoverPadId: number | null = null): void {
    this.time += dt;
    this.consumeEvents(state);

    for (const d of this.debris) {
      d.age += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vx *= Math.exp(-4.2 * dt);
      d.vy *= Math.exp(-4.2 * dt);
      d.rot += d.vrot * dt;
    }
    this.debris = this.debris.filter((d) => d.age < d.maxAge);

    const ctx = this.ctx;
    ctx.save();

    // Subtle tabletop camera shake
    if (state.cameraShake > 0.2) {
      const sx = (Math.sin(this.time * 91) * state.cameraShake) * 0.65;
      const sy = (Math.cos(this.time * 77) * state.cameraShake) * 0.65;
      ctx.translate(sx, sy);
    }

    // 1. Single Full-Bleed 16:9 Handcrafted Miniature Diorama Tabletop Backdrop
    const bg = this.dioramaImgs[state.dioramaIndex % this.dioramaImgs.length];
    if (bg && bg.complete && bg.naturalWidth > 0) {
      ctx.drawImage(bg, -12, -12, WORLD_W + 24, WORLD_H + 24);
    } else {
      ctx.fillStyle = '#2d2018';
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // Subtle warm darkening wash in center so bright brass sockets, contraptions & foes pop cleanly!
    const centerWash = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 80, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.6);
    centerWash.addColorStop(0, 'rgba(20, 14, 10, 0.24)');
    centerWash.addColorStop(1, 'rgba(12, 8, 6, 0.44)');
    ctx.fillStyle = centerWash;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // 2. Carved Brass & Timber Diorama Frame Trim
    ctx.strokeStyle = state.diorama.frameWood;
    ctx.lineWidth = 3;
    ctx.strokeRect(ARENA_LEFT - 6, ARENA_TOP - 6, ARENA_RIGHT - ARENA_LEFT + 12, ARENA_BOTTOM - ARENA_TOP + 12);

    // 3. Hand-Laid Cobblestone Paths with Animated Marching Brass Chevrons!
    for (const lane of state.diorama.lanes) {
      if (lane.length < 2) continue;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Dark wood-stone curb shadow
      ctx.strokeStyle = state.diorama.roadBorder;
      ctx.lineWidth = 54;
      ctx.beginPath();
      ctx.moveTo(lane[0].x, lane[0].y);
      for (let i = 1; i < lane.length; i++) ctx.lineTo(lane[i].x, lane[i].y);
      ctx.stroke();

      // Warm cobblestone roadbed with subtle hand-laid stone blocks
      ctx.strokeStyle = state.diorama.roadColor;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 42;
      ctx.stroke();

      // Hand-laid cobblestone seam joints for tactile miniature tabletop depth
      ctx.strokeStyle = 'rgba(28, 18, 12, 0.28)';
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 36;
      ctx.setLineDash([4, 24]);
      ctx.lineDashOffset = 0;
      ctx.stroke();
      ctx.setLineDash([]);

      // Subtle warm highlight curb edges
      ctx.strokeStyle = 'rgba(255, 232, 180, 0.16)';
      ctx.lineWidth = 46;
      ctx.stroke();

      // Animated golden brass rail-guide dashes showing invader direction
      ctx.strokeStyle = 'rgba(255, 227, 138, 0.48)';
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 18]);
      ctx.lineDashOffset = -this.time * 42;
      ctx.stroke();
      ctx.setLineDash([]);

      // Spawn Gate Brass Arch marker at lane[0]
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = '#331d14';
      ctx.strokeStyle = state.diorama.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(lane[0].x, lane[0].y, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe378';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▶', lane[0].x + 2, lane[0].y + 1);
      ctx.restore();
    }

    // 4. Bubbling Honey-Tar Resin Puddles (with Stormbrewer Electrification!)
    for (const pud of state.puddles) {
      const life = Math.min(1, (pud.maxAge - pud.age) * 1.4);
      ctx.save();
      ctx.globalAlpha = life * 0.72;
      const g = ctx.createRadialGradient(pud.x, pud.y, 6, pud.x, pud.y, pud.radius);
      g.addColorStop(0, pud.electrified ? 'rgba(106, 232, 255, 0.65)' : 'rgba(255, 212, 82, 0.78)');
      g.addColorStop(0.65, 'rgba(219, 146, 28, 0.56)');
      g.addColorStop(1, 'rgba(160, 92, 12, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pud.x, pud.y, pud.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = pud.electrified ? '#6ae8ff' : '#ffe378';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pud.x, pud.y, pud.radius * (0.76 + Math.sin(this.time * 6 + pud.id) * 0.06), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Inlaid Brass Socket Pads (Interactive Contraption Mounts!)
    const occupiedMap = new Map(state.contraptions.map((c) => [c.padId, c]));
    const selectedSpec = contraptionById(state.selectedContraption);
    const buildCost = contraptionBuildCost(state, state.selectedContraption);

    for (const sock of state.diorama.sockets) {
      const existing = occupiedMap.get(sock.id);
      const isHover = hoverPadId === sock.id;

      ctx.save();
      if (!existing) {
        const canAfford = state.cogs >= buildCost;
        // Range preview ring when hovering an empty pad!
        if (isHover) {
          ctx.fillStyle = canAfford ? 'rgba(82, 230, 156, 0.12)' : 'rgba(255, 92, 108, 0.12)';
          ctx.strokeStyle = canAfford ? selectedSpec.accent : '#ff5c6c';
          ctx.lineWidth = 2;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          ctx.arc(sock.x, sock.y, selectedSpec.range, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Inlaid Brass Socket Plate
        const pulse = 0.65 + Math.sin(this.time * 3.5 + sock.id) * 0.2;
        ctx.fillStyle = isHover ? 'rgba(64, 48, 28, 0.92)' : 'rgba(38, 26, 18, 0.82)';
        ctx.strokeStyle = isHover ? '#ffe378' : canAfford ? `rgba(245, 200, 102, ${pulse})` : 'rgba(160, 130, 96, 0.45)';
        ctx.lineWidth = isHover ? 3 : 2;
        ctx.beginPath();
        ctx.arc(sock.x, sock.y, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner gear cross
        ctx.strokeStyle = isHover ? '#52e69c' : 'rgba(255, 224, 132, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sock.x, sock.y, 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = isHover ? '#fff6dc' : 'rgba(255, 224, 132, 0.72)';
        ctx.font = 'bold 15px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isHover ? selectedSpec.icon : '+', sock.x, sock.y + 1);
      } else if (isHover) {
        const spec = contraptionById(existing.kind);
        ctx.fillStyle = 'rgba(255, 227, 120, 0.08)';
        ctx.strokeStyle = spec.accent;
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.arc(existing.x, existing.y, spec.range * (1 + (existing.tier - 1) * 0.08), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    }

    // 6. Diorama Hearth-Clock Cottage (kit-7) at lane goal!
    const hearth = state.diorama.hearthPos;
    ctx.save();
    const hGlow = ctx.createRadialGradient(hearth.x, hearth.y, 12, hearth.x, hearth.y, 76);
    hGlow.addColorStop(0, 'rgba(255, 220, 120, 0.45)');
    hGlow.addColorStop(1, 'rgba(255, 180, 60, 0)');
    ctx.fillStyle = hGlow;
    ctx.beginPath();
    ctx.arc(hearth.x, hearth.y, 76, 0, Math.PI * 2);
    ctx.fill();
    const hearthImg = this.kitImgs[7];
    if (hearthImg && hearthImg.complete && hearthImg.naturalWidth > 0) {
      ctx.drawImage(hearthImg, hearth.x - 54, hearth.y - 54, 108, 108);
    }
    // Crisp Hearth HP badge beneath cottage
    ctx.fillStyle = 'rgba(24, 16, 12, 0.9)';
    ctx.strokeStyle = state.hearthHp <= 4 ? '#ff5c6c' : '#ffe378';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(hearth.x - 42, hearth.y + 42, 84, 22, 9);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff5dc';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`❤️ ${state.hearthHp}/${state.maxHearthHp}`, hearth.x, hearth.y + 53);
    ctx.restore();

    // 7. Placed Handcrafted Contraptions (kit-1..6)
    for (const c of state.contraptions) {
      const spec = contraptionById(c.kind);
      const img = this.kitImgs[spec.spriteIndex];
      const sc = 1 + c.recoil * 0.16;

      ctx.save();
      ctx.translate(c.x, c.y);

      // Soft tabletop base shadow
      ctx.fillStyle = 'rgba(12, 8, 6, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 22, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Golden Overclock spinning gear-halo!
      if (c.overclockTimer > 0) {
        ctx.save();
        ctx.rotate(this.time * 4.5);
        ctx.strokeStyle = '#52e69c';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (c.jamTimer > 0) {
        ctx.strokeStyle = '#c48aff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 32, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.scale(sc, 2 - sc);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -35, -38, 70, 70);
      } else {
        ctx.fillStyle = spec.accent;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Tier Stars + Upgrade Hint on hover
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillStyle = '#ffe378';
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.92)';
      ctx.lineWidth = 3;
      const stars = '★'.repeat(c.tier);
      ctx.strokeText(stars, c.x, c.y + 34);
      ctx.fillText(stars, c.x, c.y + 34);

      if (hoverPadId === c.padId && c.tier < 3) {
        const uCost = contraptionUpgradeCost(state, c);
        const label = `⬆ Tier ${c.tier + 1} (${uCost}⚙)`;
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillStyle = state.cogs >= uCost ? '#52e69c' : '#ff9696';
        ctx.strokeText(label, c.x, c.y - 38);
        ctx.fillText(label, c.x, c.y - 38);
      }
      ctx.restore();
    }

    // 8. Spinning Golden Brass Cog Pickups (foe-6)
    const cogImg = this.foeImgs[6];
    for (const pk of state.pickups) {
      if (pk.collected) continue;
      ctx.save();
      ctx.translate(pk.x, pk.y + Math.sin(this.time * 6 + pk.id) * 3);
      ctx.rotate(this.time * 2.5 + pk.id);
      if (cogImg && cogImg.complete && cogImg.naturalWidth > 0) {
        ctx.drawImage(cogImg, -14, -14, 28, 28);
      } else {
        ctx.fillStyle = '#ffe378';
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 9. Shockwave Rings
    for (const r of state.rings) {
      const life = 1 - r.age / r.maxAge;
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = life * 0.9;
      ctx.lineWidth = 3 + life * 5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 10. Hand-Painted Wind-Up Invaders & Colossal Wind-Up Bosses!
    const sortedInvaders = [...state.invaders].sort((a, b) => a.y - b.y);
    for (const inv of sortedInvaders) {
      if (!inv.alive) continue;
      const img = inv.isBoss ? this.bossImgs[inv.spriteIndex] : this.foeImgs[inv.spriteIndex];
      const drawSize = inv.radius * (inv.isBoss ? 3.05 : 2.8);
      const wobble = Math.sin(this.time * (inv.isBoss ? 5.5 : 10) + inv.id) * (inv.isBoss ? 0.04 : 0.07);
      const bob = Math.abs(Math.sin(this.time * 8 + inv.id)) * (inv.flying ? 7 : 3.5);

      ctx.save();
      ctx.translate(inv.x, inv.y);

      // Soft contact shadow
      ctx.fillStyle = 'rgba(10, 6, 4, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, inv.radius * 0.72, inv.radius * 0.95, inv.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Status aura rings (honey slow / fire burn / boss phase 2)
      if (inv.slowTimer > 0) {
        ctx.strokeStyle = 'rgba(245, 208, 76, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, inv.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (inv.burnTimer > 0) {
        ctx.strokeStyle = 'rgba(255, 108, 71, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, inv.radius + 10, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.translate(0, -bob);
      ctx.rotate(wobble);
      if (inv.vx < -18) ctx.scale(-1, 1);
      if (inv.hitFlash > 0) ctx.filter = 'brightness(1.38) saturate(1.15)';
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -drawSize / 2, -drawSize / 2 - 4, drawSize, drawSize);
      } else {
        ctx.fillStyle = inv.isBoss ? '#e05a47' : '#ff8c42';
        ctx.beginPath();
        ctx.arc(0, 0, inv.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Crisp HP bar for damaged non-boss invaders
      if (!inv.isBoss && inv.hp < inv.maxHp) {
        const bw = 44;
        ctx.fillStyle = 'rgba(18, 12, 8, 0.88)';
        ctx.fillRect(inv.x - bw / 2, inv.y - inv.radius - 16, bw, 6);
        ctx.fillStyle = inv.armored ? '#5ca9f5' : '#52e69c';
        ctx.fillRect(inv.x - bw / 2 + 1, inv.y - inv.radius - 15, (bw - 2) * Math.max(0, inv.hp / inv.maxHp), 4);
      }
    }

    // 11. Dora & Enzo — Equal Co-Op Miniature Figurines + Orbiting Saw-Escorts + Mallet Swing Arcs!
    if (hasBp(state, 'orbiting-blades')) {
      const orbiters = [
        { who: state.dora, color: '#ffe378' },
        { who: state.enzo, color: '#52e69c' },
      ];
      for (const { who, color } of orbiters) {
        const bx = who.x + Math.cos(who.orbitAngle) * 56;
        const by = who.y + Math.sin(who.orbitAngle) * 56;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(this.time * 14);
        ctx.strokeStyle = color;
        ctx.fillStyle = '#f55c7a';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    for (const sw of state.swings) {
      const life = 1 - sw.age / sw.maxAge;
      ctx.save();
      ctx.translate(sw.x, sw.y);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = life * 0.92;
      ctx.lineWidth = 10 + life * 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius * (0.78 + (1 - life) * 0.22), sw.angle - 1.05, sw.angle + 1.05);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle warm partnership tether line when Dora & Enzo are within duet range
    const pairDist = Math.hypot(state.dora.x - state.enzo.x, state.dora.y - state.enzo.y);
    if (pairDist > 42 && pairDist < 420) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 227, 138, 0.22)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(state.dora.x, state.dora.y + 8);
      ctx.lineTo(state.enzo.x, state.enzo.y + 8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Draw BOTH Dora and Enzo as equal-sized stop-motion figurines sorted by Y!
    const partners = [
      { actor: state.dora, img: this.doraImg, accent: '#ffe378', label: 'DORA' },
      { actor: state.enzo, img: this.enzoImg, accent: '#52e69c', label: 'ENZO' },
    ].sort((a, b) => a.actor.y - b.actor.y);

    for (const { actor, img, accent, label } of partners) {
      const isLead = state.activePartner === actor.id;
      const strideBob = Math.hypot(actor.vx, actor.vy) > 18 ? Math.abs(Math.sin(this.time * 12)) * 4 : Math.sin(this.time * 3.5 + (actor.id === 'dora' ? 0 : 2)) * 1.5;
      ctx.save();
      ctx.translate(actor.x, actor.y);
      ctx.fillStyle = 'rgba(12, 8, 6, 0.45)';
      ctx.beginPath();
      ctx.ellipse(0, 22, 24, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Spotlight ring: solid bright gold/emerald for Active Lead, dashed soft ring for Autonomous Co-Op Partner!
      ctx.strokeStyle = accent;
      ctx.globalAlpha = isLead ? 0.92 : 0.56;
      ctx.lineWidth = isLead ? 2.8 : 1.8;
      if (!isLead) ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(0, 8, isLead ? 31 : 27, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.translate(0, -strideBob);
      if (Math.cos(actor.angle) < -0.2) ctx.scale(-1, 1);
      if (img && img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, -36, -42, 72, 72);
      } else {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Crisp name tag + LEAD crown beneath paws
      ctx.font = isLead ? '900 10px system-ui, sans-serif' : '700 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(18, 12, 8, 0.92)';
      const tag = isLead ? `★ ${label}` : label;
      ctx.strokeText(tag, 0, 34);
      ctx.fillStyle = accent;
      ctx.fillText(tag, 0, 34);
      ctx.restore();
    }

    // 12. Projectiles (Arcing Acorn Shells, Ember Mines, Cannon Bolts, Saw-Discs!)
    const mineImg = this.foeImgs[7];
    for (const pr of state.projectiles) {
      ctx.save();
      if (pr.kind === 'mortar' || pr.kind === 'resin_glob') {
        const prog = Math.min(1, pr.age / Math.max(0.05, pr.maxAge));
        const arcH = Math.sin(prog * Math.PI) * (pr.kind === 'mortar' ? 85 : 48);
        // Ground target shadow
        ctx.fillStyle = 'rgba(15, 10, 6, 0.35)';
        ctx.beginPath();
        ctx.ellipse(pr.x, pr.y + 4, pr.radius * 0.9, pr.radius * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        // Elevated glowing shell
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y - arcH, pr.radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.kind === 'ember_mine') {
        ctx.translate(pr.x, pr.y + Math.sin(this.time * 7 + pr.id) * 2);
        if (mineImg && mineImg.complete && mineImg.naturalWidth > 0) {
          ctx.drawImage(mineImg, -19, -19, 38, 38);
        } else {
          ctx.fillStyle = '#ff9e40';
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const ang = Math.atan2(pr.vy, pr.vx);
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.kind === 'saw_disc' ? this.time * 18 : ang);
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        if (pr.kind === 'cannon') {
          ctx.roundRect(-14, -5, 28, 10, 4);
        } else if (pr.kind === 'key_spark') {
          ctx.moveTo(15, 0);
          ctx.lineTo(0, -8);
          ctx.lineTo(-12, 0);
          ctx.lineTo(0, 8);
          ctx.closePath();
        } else {
          ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.restore();
    }

    // 13. Crackling Tesla Lightning Arcs!
    for (const arc of state.arcs) {
      const life = 1 - arc.age / arc.maxAge;
      if (arc.points.length < 2) continue;
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 14;
      ctx.globalAlpha = life;
      ctx.lineWidth = arc.width * life + 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(arc.points[0].x, arc.points[0].y);
      for (let i = 1; i < arc.points.length; i++) {
        const prev = arc.points[i - 1];
        const cur = arc.points[i];
        const mx = (prev.x + cur.x) / 2 + Math.sin(this.time * 65 + i * 7) * 11;
        const my = (prev.y + cur.y) / 2 + Math.cos(this.time * 55 + i * 11) * 11;
        ctx.lineTo(mx, my);
        ctx.lineTo(cur.x, cur.y);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 14. Tactile Wood / Brass / Ceramic Confetti Shards
    for (const d of this.debris) {
      const life = 1 - d.age / d.maxAge;
      ctx.save();
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.globalAlpha = Math.min(1, life * 1.4);
      ctx.fillStyle = d.color;
      ctx.strokeStyle = 'rgba(20, 12, 8, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-d.size * 0.6, -d.size * 0.45, d.size * 1.2, d.size * 0.9);
      ctx.strokeRect(-d.size * 0.6, -d.size * 0.45, d.size * 1.2, d.size * 0.9);
      ctx.restore();
    }

    // 15. Crisp Floating Popups
    ctx.textAlign = 'center';
    for (const pop of state.popups) {
      const life = 1 - pop.age / pop.maxAge;
      ctx.save();
      ctx.globalAlpha = Math.min(1, life * 1.5);
      ctx.font = `900 ${Math.round(17 * pop.scale)}px Georgia, system-ui, serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(22, 14, 10, 0.92)';
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    // 16. Warm Workshop Desk-Lamp Vignette
    const vig = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.38, WORLD_W / 2, WORLD_H / 2, WORLD_W * 0.7);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(14, 9, 6, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    ctx.restore();
  }
}
