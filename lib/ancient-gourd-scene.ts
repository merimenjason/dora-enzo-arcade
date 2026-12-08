/**
 * Game 129 · Defense of the Ancient Gourd — 2.5D Top-Down Canvas Renderer
 * Offscreen-cached painted 2.5D Andean Valley (Radiant emerald terraces, flowing river,
 * Dire volcanic crags, Roshan crater, stepped base cliffs), dynamic Dota Fog of War,
 * 2.5D extruded towers & Ancient Gourd shrines, articulated sprites for all 6 rodent heroes,
 * Fissure walls, Ravage stone-spikes, Thundergod lightning, and live Minimap & Portrait rendering.
 */

import {
  CREEP_VISION_RADIUS,
  HERO_DEFS,
  HERO_VISION_RADIUS,
  TOWER_VISION_RADIUS,
  WARD_VISION_RADIUS,
  WORLD_SIZE,
  getPlayerHero,
  isPointVisibleToRadiant,
  type AncientGourdGame,
  type CreepUnit,
  type HeroId,
  type TowerUnit,
} from './ancient-gourd-game';

function seededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

function drawSegmentedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  hp: number,
  maxHp: number,
  mp: number | null,
  maxMp: number | null,
  isAlly: boolean,
  isHero: boolean,
  level?: number,
): void {
  const pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const h = isHero ? 7 : 4.5;

  // Frame
  ctx.fillStyle = 'rgba(5, 8, 16, 0.9)';
  ctx.fillRect(x - w * 0.5 - 1.5, y - 1.5, w + 3, h + (mp !== null ? 6 : 3));

  // HP fill
  ctx.fillStyle = isAlly ? '#22c55e' : '#f43f5e';
  ctx.fillRect(x - w * 0.5, y, w * pct, h);

  // Subtle Dota 250-HP tick marks on hero & tower bars
  if (isHero) {
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 1;
    const ticks = Math.min(8, Math.max(3, Math.floor(maxHp / 250)));
    for (let i = 1; i < ticks; i++) {
      const tx = x - w * 0.5 + (w * i) / ticks;
      ctx.beginPath();
      ctx.moveTo(tx, y);
      ctx.lineTo(tx, y + h);
      ctx.stroke();
    }
  }

  // Mana bar
  if (mp !== null && maxMp !== null && maxMp > 0) {
    const mpPct = Math.max(0, Math.min(1, mp / maxMp));
    ctx.fillStyle = '#0ea5e9';
    ctx.fillRect(x - w * 0.5, y + h + 1, w * mpPct, 3);
  }

  // Level badge pill on left of hero bar
  if (isHero && level !== undefined) {
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = isAlly ? '#fde047' : '#fb7185';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x - w * 0.5 - 8, y + 4, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 9px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(level), x - w * 0.5 - 8, y + 4.5);
  }
}

export function drawHeroCharacter(
  ctx: CanvasRenderingContext2D,
  heroId: HeroId,
  x: number,
  y: number,
  facing: number,
  r: number,
  time: number,
  opts?: {
    bkb?: boolean;
    evasion?: boolean;
    spin?: boolean;
    shield?: boolean;
    rampage?: boolean;
    hitFlash?: boolean;
    aegis?: boolean;
    isDire?: boolean;
  },
): void {
  const def = HERO_DEFS[heroId];
  const bkb = opts?.bkb ?? false;
  const evasion = opts?.evasion ?? false;
  const spin = opts?.spin ?? false;
  const shield = opts?.shield ?? false;
  const rampage = opts?.rampage ?? false;
  const hitFlash = opts?.hitFlash ?? false;
  const aegis = opts?.aegis ?? false;

  ctx.save();
  ctx.translate(x, y);

  // Grounded 2.5D shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(2, 9, r * 1.05, r * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Giant golden BKB Spell Immunity Avatar aura!
  if (bkb) {
    ctx.scale(1.24, 1.24);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.9);
    g.addColorStop(0, 'rgba(254, 240, 138, 0.7)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Aegis of the Golden Acorn faint golden halo
  if (aegis) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Active spell auras (Windrun, Omnislice spin, Shield, Warpath Rampage)
  if (evasion) {
    ctx.strokeStyle = 'rgba(244, 114, 182, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r + 9, time * 10, time * 10 + 4.4);
    ctx.stroke();
  }
  if (shield) {
    ctx.strokeStyle = 'rgba(253, 186, 116, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, r + 7, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (rampage) {
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, r + 10 + Math.sin(time * 18) * 2, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (spin) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 82, time * 16, time * 16 + 4.8);
    ctx.stroke();
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 74, time * 16 + 1, time * 16 + 5.2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.rotate(facing);

  // Subtle team rim ring under hero
  ctx.strokeStyle = opts?.isDire
    ? 'rgba(244, 63, 94, 0.72)'
    : 'rgba(74, 222, 128, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r + 2.5, 0, Math.PI * 2);
  ctx.stroke();

  // Hero-specific weapon / silhouette gear
  if (heroId === 'dora') {
    // Golden Windranger Bow held forward
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(12, 0, 14, -1.05, 1.05);
    ctx.stroke();
  } else if (heroId === 'enzo') {
    // Heavy Andean Earthshaker Totem slung on shoulder
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-4, 9, 26, 7);
    ctx.strokeRect(-4, 9, 26, 7);
  } else if (heroId === 'marmot') {
    // Brass Anchor weapon
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(4, 12);
    ctx.lineTo(24, 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(22, 12, 6, -1.2, 1.2);
    ctx.stroke();
  } else if (heroId === 'glider') {
    // Outstretched moonlight patagium glider mantle!
    ctx.fillStyle = 'rgba(88, 28, 135, 0.85)';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, -16);
    ctx.lineTo(-14, -22);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-14, 22);
    ctx.lineTo(4, 16);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Cloak / Armored Shoulders
  ctx.fillStyle = hitFlash ? '#ffffff' : def.cloakHex;
  ctx.strokeStyle = def.accentHex;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(-2.5, 0, r * 0.72, r * 0.94, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Species Ears (Big round plush chinchilla ears for Dora & Enzo, spiky quills for Spike, etc.)
  if (heroId === 'spike') {
    ctx.fillStyle = '#fb923c';
    for (let i = -2; i <= 2; i++) {
      const a = Math.PI + i * 0.36;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
      ctx.lineTo(Math.cos(a + 0.16) * 12, Math.sin(a + 0.16) * 12);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const earRx = heroId === 'dora' || heroId === 'enzo' ? 7.6 : 5.6;
    const earRy = heroId === 'dora' || heroId === 'enzo' ? 6.0 : 4.6;
    for (const s of [-1, 1]) {
      ctx.fillStyle = hitFlash ? '#ffffff' : def.furHex;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(-3, s * (r * 0.7), earRx, earRy, s * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = def.earHex;
      ctx.beginPath();
      ctx.ellipse(
        -2.4,
        s * (r * 0.7),
        earRx * 0.54,
        earRy * 0.54,
        s * 0.35,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }

  // Shaded Head
  const hGrad = ctx.createRadialGradient(5, -2, 2, 2, 0, r * 0.65);
  hGrad.addColorStop(0, '#ffffff');
  hGrad.addColorStop(0.45, hitFlash ? '#ffffff' : def.furHex);
  hGrad.addColorStop(1, '#334155');
  ctx.fillStyle = hGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(3, 0, r * 0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Master Yuzu's signature golden yuzu citrus fruit balanced on his head!
  if (heroId === 'yuzu') {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(1, 0, 5.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.ellipse(1, -4, 3.2, 1.8, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Eyes + Catchlights
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(8.2, -4.2, 2.3, 0, Math.PI * 2);
  ctx.arc(8.2, 4.2, 2.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(8.9, -4.6, 0.95, 0, Math.PI * 2);
  ctx.arc(8.9, 3.8, 0.95, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export class AncientGourdScene {
  private mapCache: HTMLCanvasElement | null = null;
  private fogCanvas: HTMLCanvasElement | null = null;
  private fogCtx: CanvasRenderingContext2D | null = null;
  public camX = 830;
  public camY = WORLD_SIZE - 830;
  private camInit = false;

  private ensureMapCache(): HTMLCanvasElement | null {
    if (typeof document === 'undefined') return null;
    if (this.mapCache) return this.mapCache;

    const scale = 0.5;
    const S = Math.round(WORLD_SIZE * scale);
    const c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    ctx.scale(scale, scale);
    const rnd = seededRng(12988);

    // 1. Diagonal Radiant Emerald Meadow -> Andean River -> Dire Obsidian Crag backdrop
    const bg = ctx.createLinearGradient(0, WORLD_SIZE, WORLD_SIZE, 0);
    bg.addColorStop(0, '#163823');
    bg.addColorStop(0.4, '#1e462d');
    bg.addColorStop(0.5, '#182b38');
    bg.addColorStop(0.6, '#2e1924');
    bg.addColorStop(1, '#1a0c16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD_SIZE, WORLD_SIZE);

    // Subtle painterly grass/stone mottling patches
    for (let i = 0; i < 420; i++) {
      const px = rnd() * WORLD_SIZE;
      const py = rnd() * WORLD_SIZE;
      const isRad = px + py > WORLD_SIZE;
      ctx.fillStyle = isRad
        ? 'rgba(74, 222, 128, 0.04)'
        : 'rgba(244, 63, 94, 0.04)';
      ctx.beginPath();
      ctx.ellipse(
        px,
        py,
        24 + rnd() * 58,
        16 + rnd() * 36,
        rnd() * Math.PI,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // 2. 2.5D Raised Base Terraces (Radiant SW & Dire NE!)
    // Radiant Terrace
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.arc(240, WORLD_SIZE - 220, 420, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#255236';
    ctx.strokeStyle = '#d4a359';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(240, WORLD_SIZE - 240, 410, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dire Terrace
    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.arc(WORLD_SIZE - 240, 260, 420, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#361826';
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(WORLD_SIZE - 240, 240, 410, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 3. Andean River carving NW -> SE with recessed stone banks
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0c2330';
    ctx.lineWidth = 178;
    ctx.beginPath();
    ctx.moveTo(90, 90);
    ctx.lineTo(WORLD_SIZE - 90, WORLD_SIZE - 90);
    ctx.stroke();

    ctx.strokeStyle = '#0f5478';
    ctx.lineWidth = 148;
    ctx.beginPath();
    ctx.moveTo(90, 90);
    ctx.lineTo(WORLD_SIZE - 90, WORLD_SIZE - 90);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 88;
    ctx.beginPath();
    ctx.moveTo(90, 90);
    ctx.lineTo(WORLD_SIZE - 90, WORLD_SIZE - 90);
    ctx.stroke();

    // 4. Three Carved Stone Lanes (Mid diagonal + Top & Bot perimeters)
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(214, 192, 152, 0.28)';
    ctx.lineWidth = 122;
    ctx.beginPath();
    ctx.moveTo(260, WORLD_SIZE - 260);
    ctx.lineTo(WORLD_SIZE - 260, 260);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(270, WORLD_SIZE - 270);
    ctx.lineTo(270, 270);
    ctx.lineTo(WORLD_SIZE - 270, 270);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(270, WORLD_SIZE - 270);
    ctx.lineTo(WORLD_SIZE - 270, WORLD_SIZE - 270);
    ctx.lineTo(WORLD_SIZE - 270, 270);
    ctx.stroke();

    // Mid-lane ancient stone stepping bridge across the river
    ctx.save();
    ctx.translate(WORLD_SIZE * 0.5, WORLD_SIZE * 0.5);
    ctx.rotate(-Math.PI / 4);
    ctx.fillStyle = 'rgba(180, 165, 138, 0.45)';
    ctx.fillRect(-105, -52, 210, 104);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.28)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-105, -52, 210, 104);
    ctx.restore();

    // 5. Glowing Radiant & Dire Healing Fountains
    const drawFountain = (fx: number, fy: number, col: string) => {
      const fg = ctx.createRadialGradient(fx, fy, 12, fx, fy, 105);
      fg.addColorStop(0, col);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(fx, fy, 105, 0, Math.PI * 2);
      ctx.fill();
    };
    drawFountain(170, WORLD_SIZE - 170, 'rgba(74, 222, 128, 0.52)');
    drawFountain(WORLD_SIZE - 170, 170, 'rgba(244, 63, 94, 0.52)');

    // 6. Roshan's Volcanic Stone Pit
    ctx.fillStyle = 'rgba(14, 7, 22, 0.82)';
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(1520, 1410, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 7. Decorative 2.5D Jungle Trees (strictly outside lanes & river!)
    for (let i = 0; i < 160; i++) {
      const tx = 140 + rnd() * (WORLD_SIZE - 280);
      const ty = 140 + rnd() * (WORLD_SIZE - 280);
      // Skip lanes, river, bases, and Roshan pit
      if (Math.abs(tx - ty) < 135) continue; // river
      if (Math.abs(tx + ty - WORLD_SIZE) < 125) continue; // mid lane
      if (
        tx < 370 ||
        tx > WORLD_SIZE - 370 ||
        ty < 370 ||
        ty > WORLD_SIZE - 370
      )
        continue; // side lanes
      if (Math.hypot(tx - 1520, ty - 1410) < 140) continue; // Roshan

      const isRad = tx + ty > WORLD_SIZE;
      const tr = 18 + rnd() * 14;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(tx + 6, ty + 10, tr, tr * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isRad ? '#14532d' : '#3b1526';
      ctx.beginPath();
      ctx.arc(tx, ty, tr, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isRad ? '#22c55e' : '#881337';
      ctx.beginPath();
      ctx.arc(tx - 4, ty - 5, tr * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }

    this.mapCache = c;
    return c;
  }

  private drawTower(
    ctx: CanvasRenderingContext2D,
    t: TowerUnit,
    time: number,
  ): void {
    const isRad = t.team === 'radiant';
    const r = t.radius;

    ctx.save();
    ctx.translate(t.x, t.y);

    // 2.5D Cast Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    ctx.ellipse(8, 12, r * 1.1, r * 0.75, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base Stone Pedestal
    ctx.fillStyle = isRad ? '#365314' : '#4c0519';
    ctx.strokeStyle = isRad ? '#d9a441' : '#f43f5e';
    ctx.lineWidth = t.isAncient ? 4 : 3;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 2.5D Extruded Spire Column rising upward
    const spireH = t.isAncient ? 34 : 24;
    const colGrad = ctx.createLinearGradient(-r * 0.6, -spireH, r * 0.6, 0);
    colGrad.addColorStop(
      0,
      t.hitFlash > 0 ? '#ffffff' : isRad ? '#f5d682' : '#9f1239',
    );
    colGrad.addColorStop(1, isRad ? '#713f12' : '#2e0814');
    ctx.fillStyle = colGrad;
    ctx.beginPath();
    ctx.roundRect(-r * 0.56, -spireH, r * 1.12, spireH + 6, 8);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Floating Glowing Ancient Gourd / Crystal Beacon atop Spire!
    const bob = Math.sin(time * 3.5 + t.x) * 4;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = ctx.createRadialGradient(
      0,
      -spireH - 8 + bob,
      4,
      0,
      -spireH - 8 + bob,
      r * 0.9,
    );
    glow.addColorStop(
      0,
      isRad ? 'rgba(254, 240, 138, 0.95)' : 'rgba(251, 113, 133, 0.95)',
    );
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -spireH - 8 + bob, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = isRad ? '#fde047' : '#fb7185';
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 1.6;
    if (t.isAncient) {
      // Sculpted Golden Gourd Shrine Emblem!
      ctx.beginPath();
      ctx.arc(0, -spireH - 4 + bob, 14, 0, Math.PI * 2);
      ctx.arc(0, -spireH - 18 + bob, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, -spireH - 8 + bob, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
    drawSegmentedBar(
      ctx,
      t.x,
      t.y - spireH - 34,
      t.isAncient ? 86 : 54,
      t.hp,
      t.maxHp,
      null,
      null,
      isRad,
      true,
    );
  }

  private drawCreep(ctx: CanvasRenderingContext2D, c: CreepUnit): void {
    const isRad = c.team === 'radiant';
    const isNeutral = c.team === 'neutral';
    ctx.save();
    ctx.translate(c.x, c.y);

    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath();
    ctx.ellipse(2, 5, c.radius, c.radius * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle =
      c.hitFlash > 0
        ? '#ffffff'
        : isNeutral
          ? '#a16207'
          : isRad
            ? '#22c55e'
            : '#e11d48';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute tiny woodland minion ears
    ctx.beginPath();
    ctx.arc(-c.radius * 0.55, -c.radius * 0.72, 4, 0, Math.PI * 2);
    ctx.arc(c.radius * 0.55, -c.radius * 0.72, 4, 0, Math.PI * 2);
    ctx.fill();

    // Ranged caster glowing staff crystal
    if (c.ranged) {
      ctx.fillStyle = isRad ? '#fef08a' : '#fda4af';
      ctx.beginPath();
      ctx.arc(
        Math.cos(c.facing) * 10,
        Math.sin(c.facing) * 10,
        3.6,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    ctx.restore();
    drawSegmentedBar(
      ctx,
      c.x,
      c.y - c.radius - 10,
      28,
      c.hp,
      c.maxHp,
      null,
      null,
      isRad,
      false,
    );
  }

  render(
    ctx: CanvasRenderingContext2D,
    g: AncientGourdGame,
    viewW: number,
    viewH: number,
    dt: number,
    snapCamera = false,
  ): void {
    const player = getPlayerHero(g);
    if (!this.camInit || snapCamera) {
      this.camX = player.x;
      this.camY = player.y;
      this.camInit = true;
    } else if (player.respawnTimer <= 0) {
      const follow = Math.min(1, dt * 6.5);
      this.camX += (player.x - this.camX) * follow;
      this.camY += (player.y - this.camY) * follow;
    }
    this.camX = Math.max(
      viewW * 0.45,
      Math.min(WORLD_SIZE - viewW * 0.45, this.camX),
    );
    this.camY = Math.max(
      viewH * 0.45,
      Math.min(WORLD_SIZE - viewH * 0.45, this.camY),
    );

    const ox = viewW * 0.5 - this.camX;
    const oy = viewH * 0.5 - this.camY;

    ctx.save();
    ctx.fillStyle = '#090c14';
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.translate(ox, oy);

    // 1. Cached Painted 2.5D Andean Valley Terrain
    const map = this.ensureMapCache();
    if (map) {
      ctx.drawImage(map, 0, 0, WORLD_SIZE, WORLD_SIZE);
    }

    // Animated river shimmer glints
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.lineWidth = 2;
    const shift = (g.time * 28) % 90;
    for (let k = 180; k < WORLD_SIZE - 180; k += 90) {
      const rx = k + shift;
      ctx.beginPath();
      ctx.moveTo(rx - 14, rx - 14);
      ctx.lineTo(rx + 14, rx + 14);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Enzo's Fissure Rock-Spire Walls
    for (const f of g.fissures) {
      const a = Math.min(1, f.life / 0.8);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Observer Lantern Wards
    for (const w of g.wards) {
      ctx.save();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.beginPath();
      ctx.arc(w.x, w.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(w.x, w.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 4. River Power Rune (visible if in Radiant vision!)
    if (g.rune && isPointVisibleToRadiant(g, g.rune.x, g.rune.y)) {
      const pulse = 1 + Math.sin(g.time * 7) * 0.16;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g.rune.color;
      ctx.beginPath();
      ctx.arc(g.rune.x, g.rune.y, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(g.rune.x, g.rune.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    // 5. Towers & Ancient Gourd Shrines
    for (const t of g.towers) {
      if (t.hp > 0) this.drawTower(ctx, t, g.time);
    }

    // 6. Roshan Iron-Condor Boss (visible when Radiant has pit vision)
    if (
      g.roshan.hp > 0 &&
      g.roshan.respawnTimer <= 0 &&
      isPointVisibleToRadiant(g, g.roshan.x, g.roshan.y)
    ) {
      const ro = g.roshan;
      ctx.save();
      ctx.translate(ro.x, ro.y);
      ctx.rotate(ro.facing);
      ctx.fillStyle = ro.hitFlash > 0 ? '#ffffff' : '#3b0764';
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      // Wide Iron-Condor wings
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-4, s * 14);
        ctx.lineTo(-28, s * 42);
        ctx.lineTo(-10, s * 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, ro.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Golden iron beak
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(22, -8);
      ctx.lineTo(42, 0);
      ctx.lineTo(22, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      drawSegmentedBar(
        ctx,
        ro.x,
        ro.y - 46,
        74,
        ro.hp,
        ro.maxHp,
        null,
        null,
        false,
        true,
      );
    }

    // 7. Creeps (respecting Fog of War for Dire/Neutral creeps!)
    for (const c of g.creeps) {
      if (c.team !== 'radiant' && !isPointVisibleToRadiant(g, c.x, c.y))
        continue;
      this.drawCreep(ctx, c);
    }

    // 8. Heroes (Player + Allies + visible Dire Enemies!)
    for (const h of g.heroes) {
      if (h.respawnTimer > 0) continue;
      if (h.team === 'dire' && !isPointVisibleToRadiant(g, h.x, h.y)) continue;

      // Subtle player attack range guide
      if (h.isPlayer) {
        ctx.strokeStyle = 'rgba(254, 240, 138, 0.14)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.range, 0, Math.PI * 2);
        ctx.stroke();
      }

      drawHeroCharacter(ctx, h.heroId, h.x, h.y, h.facing, h.radius, g.time, {
        bkb: h.bkbTimer > 0,
        evasion: h.evasionTimer > 0,
        spin: h.spinTimer > 0,
        shield: h.shieldTimer > 0,
        rampage: h.rampageTimer > 0,
        hitFlash: h.hitFlash > 0,
        aegis: h.aegis,
        isDire: h.team === 'dire',
      });

      drawSegmentedBar(
        ctx,
        h.x,
        h.y - 38,
        54,
        h.hp,
        h.maxHp,
        h.mp,
        h.maxMp,
        h.team === 'radiant',
        true,
        h.level,
      );

      if (h.stunTimer > 0) {
        ctx.fillStyle = '#fde047';
        ctx.font = '900 10px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.fillText('★ STUNNED', h.x, h.y - 46);
      }
    }

    // 9. Projectiles & Additive Spell Effects
    for (const pr of g.projectiles) {
      if (pr.team === 'dire' && !isPointVisibleToRadiant(g, pr.x, pr.y))
        continue;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(pr.x, pr.y, pr.radius * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const ef of g.effects) {
      const a = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      if (ef.kind === 'ring' || ef.kind === 'spike') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = (ef.kind === 'spike' ? 9 : 4.5) * a;
        ctx.beginPath();
        ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (ef.kind === 'bolt') {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 10 * a;
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y - 260);
        ctx.lineTo(ef.x + 12, ef.y - 130);
        ctx.lineTo(ef.x - 10, ef.y - 55);
        ctx.lineTo(ef.x, ef.y);
        ctx.stroke();
      } else if (ef.x2 !== undefined && ef.y2 !== undefined) {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = ef.r * a;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ef.x, ef.y);
        ctx.lineTo(ef.x2, ef.y2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 10. Floating Gold, Deny, & Crit Popups
    for (const pop of g.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pop.life / pop.maxLife) * 1.4);
      ctx.font = `900 ${Math.round(13 * pop.scale)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#050812';
      ctx.lineWidth = 3.5;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    ctx.restore();

    // 11. Dynamic Dota Fog of War Screen-Space Layer!
    this.renderFogOfWar(ctx, g, viewW, viewH, ox, oy);
  }

  private renderFogOfWar(
    ctx: CanvasRenderingContext2D,
    g: AncientGourdGame,
    viewW: number,
    viewH: number,
    ox: number,
    oy: number,
  ): void {
    if (typeof document === 'undefined') return;
    const fw = Math.max(1, Math.round(viewW * 0.5));
    const fh = Math.max(1, Math.round(viewH * 0.5));
    if (
      !this.fogCanvas ||
      this.fogCanvas.width !== fw ||
      this.fogCanvas.height !== fh
    ) {
      this.fogCanvas = document.createElement('canvas');
      this.fogCanvas.width = fw;
      this.fogCanvas.height = fh;
      this.fogCtx = this.fogCanvas.getContext('2d');
    }
    const fctx = this.fogCtx;
    if (!fctx || !this.fogCanvas) return;

    fctx.globalCompositeOperation = 'source-over';
    fctx.clearRect(0, 0, fw, fh);
    fctx.fillStyle = 'rgba(6, 10, 20, 0.56)';
    fctx.fillRect(0, 0, fw, fh);

    fctx.globalCompositeOperation = 'destination-out';
    const punch = (wx: number, wy: number, rad: number) => {
      const sx = (wx + ox) * 0.5;
      const sy = (wy + oy) * 0.5;
      const sr = rad * 0.5;
      if (sx + sr < 0 || sx - sr > fw || sy + sr < 0 || sy - sr > fh) return;
      const gr = fctx.createRadialGradient(sx, sy, sr * 0.55, sx, sy, sr);
      gr.addColorStop(0, 'rgba(0,0,0,1)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      fctx.fillStyle = gr;
      fctx.beginPath();
      fctx.arc(sx, sy, sr, 0, Math.PI * 2);
      fctx.fill();
    };

    for (const h of g.heroes) {
      if (h.team === 'radiant' && h.respawnTimer <= 0) {
        punch(h.x, h.y, HERO_VISION_RADIUS);
      }
    }
    for (const t of g.towers) {
      if (t.team === 'radiant' && t.hp > 0) {
        punch(t.x, t.y, TOWER_VISION_RADIUS);
      }
    }
    for (const c of g.creeps) {
      if (c.team === 'radiant' && c.hp > 0) {
        punch(c.x, c.y, CREEP_VISION_RADIUS);
      }
    }
    for (const w of g.wards) {
      if (w.team === 'radiant' && w.life > 0) {
        punch(w.x, w.y, WARD_VISION_RADIUS);
      }
    }

    ctx.drawImage(this.fogCanvas, 0, 0, viewW, viewH);
  }

  renderMinimap(
    mmCtx: CanvasRenderingContext2D,
    g: AncientGourdGame,
    size: number,
  ): void {
    const s = size / WORLD_SIZE;
    mmCtx.fillStyle = '#0b1518';
    mmCtx.fillRect(0, 0, size, size);

    // River & lanes
    mmCtx.strokeStyle = '#0e4c6d';
    mmCtx.lineWidth = 9;
    mmCtx.beginPath();
    mmCtx.moveTo(6, 6);
    mmCtx.lineTo(size - 6, size - 6);
    mmCtx.stroke();

    mmCtx.strokeStyle = 'rgba(200, 180, 140, 0.28)';
    mmCtx.lineWidth = 4;
    mmCtx.beginPath();
    mmCtx.moveTo(14, size - 14);
    mmCtx.lineTo(size - 14, 14);
    mmCtx.stroke();
    mmCtx.strokeRect(16, 16, size - 32, size - 32);

    // Towers
    for (const t of g.towers) {
      if (t.hp <= 0) continue;
      mmCtx.fillStyle = t.team === 'radiant' ? '#4ade80' : '#f43f5e';
      const sz = t.isAncient ? 8 : 5;
      mmCtx.fillRect(t.x * s - sz * 0.5, t.y * s - sz * 0.5, sz, sz);
    }

    // Creeps
    for (const c of g.creeps) {
      if (c.team !== 'radiant' && !isPointVisibleToRadiant(g, c.x, c.y))
        continue;
      mmCtx.fillStyle = c.team === 'radiant' ? '#86efac' : '#fda4af';
      mmCtx.fillRect(c.x * s - 1, c.y * s - 1, 2.5, 2.5);
    }

    // Heroes
    for (const h of g.heroes) {
      if (h.respawnTimer > 0) continue;
      if (h.team === 'dire' && !isPointVisibleToRadiant(g, h.x, h.y)) continue;
      mmCtx.fillStyle = h.isPlayer
        ? '#fde047'
        : h.team === 'radiant'
          ? '#38bdf8'
          : '#fb7185';
      mmCtx.beginPath();
      mmCtx.arc(h.x * s, h.y * s, h.isPlayer ? 4.8 : 3.6, 0, Math.PI * 2);
      mmCtx.fill();
    }

    // Camera viewport box
    mmCtx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    mmCtx.lineWidth = 1.2;
    mmCtx.strokeRect(this.camX * s - 22, this.camY * s - 14, 44, 28);
  }
}

export function renderHeroPortrait(
  ctx: CanvasRenderingContext2D,
  heroId: HeroId,
  size: number,
): void {
  const def = HERO_DEFS[heroId];
  ctx.clearRect(0, 0, size, size);
  const bg = ctx.createRadialGradient(
    size * 0.5,
    size * 0.4,
    4,
    size * 0.5,
    size * 0.5,
    size * 0.55,
  );
  bg.addColorStop(0, def.cloakHex);
  bg.addColorStop(1, '#090d16');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  drawHeroCharacter(
    ctx,
    heroId,
    size * 0.5,
    size * 0.56,
    -Math.PI * 0.5,
    size * 0.3,
    0,
  );
}
