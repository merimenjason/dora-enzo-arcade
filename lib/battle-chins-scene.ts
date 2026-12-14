// The Battle Chins scene: Canvas 2D drawing only. Renders painted Singapore backdrops, Block 92 & Rival forts,
// 4-frame side-on animated painted buddies, animated rivals & bosses, knockback arcs and Dust Bath Cannon FX.
import {
  ALLY_BASE_X, ENEMY_BASE_X, GROUND_Y, LANE_W,
  type BattleChins, type Unit,
} from './battle-chins-game';

const LANE_H = 380;

export const IMG: Record<string, HTMLImageElement> = {};
const loading: Record<string, Promise<boolean>> = {};

export function loadImg(key: string, src: string): Promise<boolean> {
  if (!loading[key]) {
    loading[key] = new Promise((res) => {
      const im = new Image();
      im.onload = () => { IMG[key] = im; res(true); };
      im.onerror = () => res(false);
      im.src = src;
    });
  }
  return loading[key];
}

/** 4-frame horizontal sprite sheets (frame 0: idle/walk, 1: attack, 2: special/evolved, 3: knockback) */
const SHEET4: Record<string, { src: string; facesRight: boolean }> = {
  'ally-puff':      { src: '/art/critter-cup/anim-mochi.webp',    facesRight: true },
  'ally-boon':      { src: '/art/critter-cup/anim-capybara.webp', facesRight: true },
  'ally-tupai':     { src: '/art/critter-cup/anim-hamster.webp',  facesRight: true },
  'ally-kopi':      { src: '/art/critter-cup/anim-glider.webp',   facesRight: true },
  'ally-enzo':      { src: '/art/critter-cup/anim-enzo.webp',     facesRight: true },
  'ally-dora':      { src: '/art/critter-cup/anim-dora.webp',     facesRight: true },
  'enemy-hornbill': { src: '/art/critter-cup/anim-condor.webp',   facesRight: true },
};

/** Multi-file pose sprites from Takraw for classic arcade rivals & bosses */
const MULTI_SPR: Record<string, { run1: string; run2: string; atk: string; kb: string }> = {
  'enemy-otter':   { run1: '/takraw/otter-run1.webp',      run2: '/takraw/otter-run2.webp',      atk: '/takraw/otter-kick.webp',       kb: '/takraw/otter-sad.webp' },
  'enemy-macaque': { run1: '/takraw/macaque-run1.webp',    run2: '/takraw/macaque-run2.webp',    atk: '/takraw/macaque-spike.webp',    kb: '/takraw/macaque-sad.webp' },
  'enemy-monitor': { run1: '/takraw/monitor-run1.webp',    run2: '/takraw/monitor-run2.webp',    atk: '/takraw/monitor-spike.webp',    kb: '/takraw/monitor-sad.webp' },
  'enemy-gecko':   { run1: '/takraw/gecko-run1.webp',      run2: '/takraw/gecko-run2.webp',      atk: '/takraw/gecko-spike.webp',      kb: '/takraw/gecko-sad.webp' },
  'enemy-marsey':  { run1: '/takraw/marseycats-run1.webp', run2: '/takraw/marseycats-run2.webp', atk: '/takraw/marseycats-spike.webp', kb: '/takraw/marseycats-sad.webp' },
};

const STAGE_BG: Record<string, string> = {
  heartland: '/art/kopi/bg-1a.webp',
  voiddeck:  '/art/kopi/bg-4a.webp',
  sentosa:   '/battle-chins/bg-sentosa.webp',
};

/** Portrait thumbnail URL for each ally slot & upgrade card */
export const ALLY_PORTRAIT: Record<string, string> = {
  puff:  '/art/critter-cup/anim-mochi.webp',
  boon:  '/art/critter-cup/anim-capybara.webp',
  tupai: '/art/critter-cup/anim-hamster.webp',
  kopi:  '/art/critter-cup/anim-glider.webp',
  enzo:  '/art/critter-cup/anim-enzo.webp',
  dora:  '/art/critter-cup/anim-dora.webp',
};

export function loadAllArt(): Promise<unknown> {
  const ps: Promise<boolean>[] = [];
  for (const [k, src] of Object.entries(STAGE_BG)) ps.push(loadImg('bg-' + k, src));
  for (const [k, def] of Object.entries(SHEET4)) ps.push(loadImg(k, def.src));
  for (const [k, m] of Object.entries(MULTI_SPR)) {
    ps.push(loadImg(k + '-run1', m.run1), loadImg(k + '-run2', m.run2), loadImg(k + '-atk', m.atk), loadImg(k + '-kb', m.kb));
  }
  return Promise.race([Promise.all(ps), new Promise((r) => setTimeout(r, 8000))]);
}

function drawFort(cx: CanvasRenderingContext2D, x: number, isAlly: boolean, hp: number, maxHp: number, t: number, cannonPct: number, chapter: number) {
  cx.save();
  cx.translate(x, GROUND_Y + 6);
  const low = hp / Math.max(1, maxHp) < 0.35;
  const jitter = low ? Math.sin(t * 34) * 1.8 : 0;
  cx.translate(jitter, 0);

  // Ground shadow
  cx.fillStyle = 'rgba(18, 12, 8, 0.32)';
  cx.beginPath(); cx.ellipse(0, 2, 54, 12, 0, 0, Math.PI * 2); cx.fill();

  const outline = '#261a14';
  cx.strokeStyle = outline;
  cx.lineWidth = 3.5;
  cx.lineJoin = 'round';

  if (isAlly) {
    // Block 92 Singapore HDB Pavilion Chin Fort
    cx.fillStyle = '#efe5cf';
    cx.beginPath(); cx.roundRect(-40, -130, 80, 130, [14, 14, 4, 4]); cx.fill(); cx.stroke();
    // Stone base bricks
    cx.fillStyle = '#cbb38a';
    cx.fillRect(-38, -46, 76, 44);
    cx.strokeRect(-38, -46, 76, 44);
    // Battlements
    cx.fillStyle = '#f5ecd9';
    for (const bx of [-38, -12, 14]) {
      cx.beginPath(); cx.roundRect(bx, -142, 24, 18, 5); cx.fill(); cx.stroke();
    }
    // Terracotta pagoda roof
    cx.fillStyle = '#d45c38';
    cx.beginPath(); cx.moveTo(-52, -136); cx.lineTo(0, -182); cx.lineTo(52, -136); cx.closePath(); cx.fill(); cx.stroke();
    // Cute chinchilla ears sculpted on roof peak
    cx.fillStyle = '#fbf4e4';
    cx.beginPath(); cx.ellipse(-20, -172, 10, 14, -0.3, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.beginPath(); cx.ellipse(20, -172, 10, 14, 0.3, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.fillStyle = '#f3a6a0';
    cx.beginPath(); cx.ellipse(-20, -172, 5.5, 8.5, -0.3, 0, Math.PI * 2); cx.fill();
    cx.beginPath(); cx.ellipse(20, -172, 5.5, 8.5, 0.3, 0, Math.PI * 2); cx.fill();

    // Brass Dust Bath Cannon barrel pointing left
    cx.fillStyle = '#d49a34';
    cx.beginPath(); cx.roundRect(-64, -88, 34, 22, 6); cx.fill(); cx.stroke();
    cx.fillStyle = '#3b2c26';
    cx.beginPath(); cx.ellipse(-64, -77, 6, 10, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
    if (cannonPct >= 100) {
      const glow = 0.55 + 0.45 * Math.sin(t * 10);
      cx.save();
      cx.fillStyle = `rgba(255, 214, 70, ${glow})`;
      cx.beginPath(); cx.arc(-66, -77, 13, 0, Math.PI * 2); cx.fill();
      cx.restore();
    }

    // Wooden arched entrance + BLK 92 plaque
    cx.fillStyle = '#4a372f';
    cx.beginPath(); cx.roundRect(-16, -44, 32, 44, [15, 15, 0, 0]); cx.fill(); cx.stroke();
    cx.fillStyle = '#261a14';
    cx.fillRect(-26, -112, 52, 18);
    cx.fillStyle = '#fef3c7';
    cx.font = '800 11px "Barlow Condensed", sans-serif';
    cx.textAlign = 'center';
    cx.fillText('BLK 92', 0, -99);
  } else {
    // Rival Critter Fort (themed by chapter: wood/stone/sandcastle)
    cx.fillStyle = chapter === 3 ? '#e4c285' : chapter === 2 ? '#64748b' : '#8d6e63';
    cx.beginPath(); cx.roundRect(-42, -124, 84, 124, [12, 12, 4, 4]); cx.fill(); cx.stroke();
    // Red spiky battlements + waving flag
    cx.fillStyle = '#dc2626';
    for (const bx of [-38, -12, 14]) {
      cx.beginPath(); cx.roundRect(bx, -138, 22, 18, 4); cx.fill(); cx.stroke();
    }
    cx.strokeStyle = outline;
    cx.beginPath(); cx.moveTo(0, -138); cx.lineTo(0, -172); cx.stroke();
    cx.fillStyle = '#ef4444';
    const wave = Math.sin(t * 7) * 3;
    cx.beginPath(); cx.moveTo(0, -172); cx.lineTo(32, -162 + wave); cx.lineTo(0, -152); cx.closePath(); cx.fill(); cx.stroke();

    // Cheeky Battle-Cats angry eyes painted on the enemy base
    cx.fillStyle = '#ffffff';
    cx.beginPath(); cx.arc(-12, -80, 9.5, 0, Math.PI * 2); cx.arc(16, -80, 9.5, 0, Math.PI * 2); cx.fill(); cx.stroke();
    cx.fillStyle = '#18181b';
    cx.beginPath(); cx.arc(-9, -80, 4, 0, Math.PI * 2); cx.arc(19, -80, 4, 0, Math.PI * 2); cx.fill();
    cx.lineWidth = 4;
    cx.beginPath(); cx.moveTo(-24, -94); cx.lineTo(-3, -87); cx.moveTo(28, -94); cx.lineTo(7, -87); cx.stroke();

    // Gate
    cx.lineWidth = 3;
    cx.fillStyle = '#292524';
    cx.beginPath(); cx.roundRect(-16, -42, 32, 42, [14, 14, 0, 0]); cx.fill(); cx.stroke();
  }

  // Damage cracks when low HP
  if (low) {
    cx.strokeStyle = '#1c1917';
    cx.lineWidth = 2.5;
    cx.beginPath();
    cx.moveTo(-18, -60); cx.lineTo(-6, -48); cx.lineTo(-14, -32);
    cx.moveTo(20, -68); cx.lineTo(10, -52); cx.lineTo(22, -40);
    cx.stroke();
  }

  // Overhead Fort HP bar
  const bw = 88;
  cx.fillStyle = 'rgba(15, 12, 10, 0.78)';
  cx.beginPath(); cx.roundRect(-bw / 2, -196, bw, 11, 5); cx.fill();
  cx.fillStyle = isAlly ? '#22c55e' : '#ef4444';
  const pct = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  cx.beginPath(); cx.roundRect(-bw / 2 + 2, -194, (bw - 4) * pct, 7, 3); cx.fill();
  cx.restore();
}

function drawUnit(cx: CanvasRenderingContext2D, u: Unit, t: number) {
  cx.save();
  const kbArc = u.kbT > 0 ? Math.sin((u.kbT / 0.42) * Math.PI) * 38 : 0;
  const walkBob = u.kbT > 0 ? 0 : Math.abs(Math.sin(u.anim)) * (u.flying ? 9 : 5.5);
  const floatH = u.flying ? 26 : 0;
  cx.translate(u.x, u.y - kbArc - walkBob - floatH);

  // Soft ground shadow
  cx.fillStyle = 'rgba(15, 10, 8, 0.28)';
  cx.beginPath();
  cx.ellipse(0, kbArc + walkBob + floatH + 2, 22 * u.size, 6.5 * u.size, 0, 0, Math.PI * 2);
  cx.fill();

  // Evolved golden aura ring under feet for Lv.10+ buddies
  if (u.side === 'ally' && u.evolved) {
    cx.save();
    cx.strokeStyle = `rgba(250, 204, 21, ${0.55 + 0.3 * Math.sin(t * 8)})`;
    cx.lineWidth = 3;
    cx.beginPath();
    cx.ellipse(0, kbArc + walkBob + floatH + 2, 26 * u.size, 8 * u.size, 0, 0, Math.PI * 2);
    cx.stroke();
    cx.restore();
  }

  // Squash & stretch / knockback spin
  let sx = 1, sy = 1;
  if (u.kbT > 0) {
    cx.rotate((u.side === 'ally' ? 1 : -1) * 0.46);
  } else if (u.windup > 0) {
    const k = u.windup / Math.max(0.05, u.windupDur);
    cx.rotate((u.side === 'ally' ? 1 : -1) * (0.18 * k - 0.1));
    sx = 1.07; sy = 0.94;
  } else {
    // subtle waddle tilt
    cx.rotate(Math.sin(u.anim) * 0.05);
  }
  cx.scale(sx, sy);

  const drawH = (u.boss ? 98 : 74) * u.size;
  const s4 = SHEET4[u.spr];
  const ms = MULTI_SPR[u.spr];
  let drew = false;

  if (s4 && IMG[u.spr]) {
    const im = IMG[u.spr];
    const fw = im.width / 4, fh = im.height;
    // Choose animation frame: 3 = knockback, 1/2 = attack windup/strike, 0 = march
    let frame = 0;
    if (u.kbT > 0) frame = 3;
    else if (u.windup > 0) frame = u.id === 'tupai' ? (u.windup < 0.09 ? 2 : 1) : (u.evolved && u.windup < 0.1 ? 2 : 1);
    else if (u.atkCd > u.atkRate - 0.18) frame = u.id === 'tupai' ? 2 : 1;

    const scale = drawH / fh;
    const dw = fw * scale, dh = fh * scale;
    cx.save();
    // Flip horizontally if ally (source sheets face right, allies march left!)
    const flip = u.side === 'ally' ? (s4.facesRight ? -1 : 1) : (s4.facesRight ? 1 : -1);
    cx.scale(flip, 1);
    if (u.hitT > 0) cx.filter = 'brightness(1.85) saturate(0.4)';
    cx.drawImage(im, frame * fw, 0, fw, fh, -dw / 2, -dh + 4, dw, dh);
    cx.restore();
    drew = true;
  } else if (ms) {
    const poseKey = u.kbT > 0 ? '-kb' : (u.windup > 0 || u.atkCd > u.atkRate - 0.18) ? '-atk' : (Math.floor(u.anim * 0.7) % 2 === 0 ? '-run1' : '-run2');
    const im = IMG[u.spr + poseKey] || IMG[u.spr + '-run1'];
    if (im) {
      const scale = drawH / im.height;
      const dw = im.width * scale, dh = im.height * scale;
      cx.save();
      if (u.hitT > 0) cx.filter = 'brightness(1.85) saturate(0.4)';
      cx.drawImage(im, -dw / 2, -dh + 4, dw, dh);
      cx.restore();
      drew = true;
    }
  }

  // Fallback painted vector body while image loads
  if (!drew) {
    const s = u.size;
    cx.fillStyle = u.hitT > 0 ? '#ffffff' : u.color;
    cx.strokeStyle = '#1c1917';
    cx.lineWidth = 2.8;
    cx.beginPath(); cx.ellipse(0, -24 * s, 20 * s, 19 * s, 0, 0, Math.PI * 2); cx.fill(); cx.stroke();
  }

  // Marsey Cat King golden crown!
  if (u.id === 'marsey') {
    const cy = -drawH + 6;
    cx.fillStyle = '#facc15';
    cx.strokeStyle = '#261a14';
    cx.lineWidth = 2.5;
    cx.beginPath();
    cx.moveTo(-16, cy + 8); cx.lineTo(-19, cy - 10); cx.lineTo(-6, cy);
    cx.lineTo(0, cy - 14); cx.lineTo(6, cy); cx.lineTo(19, cy - 10); cx.lineTo(16, cy + 8);
    cx.closePath(); cx.fill(); cx.stroke();
  }

  // Boss HP bar
  if (u.boss) {
    const bw = 68;
    const by = -drawH - 14;
    cx.fillStyle = 'rgba(15, 10, 8, 0.78)';
    cx.beginPath(); cx.roundRect(-bw / 2, by, bw, 8, 4); cx.fill();
    cx.fillStyle = '#ef4444';
    cx.beginPath(); cx.roundRect(-bw / 2 + 1.5, by + 1.5, (bw - 3) * Math.max(0, u.hp / u.maxHp), 5, 2); cx.fill();
  }

  cx.restore();
}

export function renderBattle(cx: CanvasRenderingContext2D, game: BattleChins) {
  const G = game.G;
  cx.save();
  if (G.shake > 0) {
    cx.translate((Math.random() - 0.5) * 11 * G.shake, (Math.random() - 0.5) * 8 * G.shake);
  }
  cx.clearRect(-20, -20, LANE_W + 40, LANE_H + 40);

  // Painted Singapore stage backdrop
  const bgImg = IMG['bg-' + G.stage.bg];
  if (bgImg) {
    // Cover-fit smoothly into 960x380 while keeping bottom battle lane visible
    const scale = Math.max(LANE_W / bgImg.width, LANE_H / bgImg.height);
    const dw = bgImg.width * scale, dh = bgImg.height * scale;
    cx.drawImage(bgImg, (LANE_W - dw) / 2, LANE_H - dh, dw, dh);
    // Subtle dark vignette at bottom edge for crisp unit contrast
    const groundGrad = cx.createLinearGradient(0, GROUND_Y - 35, 0, LANE_H);
    groundGrad.addColorStop(0, 'rgba(0,0,0,0)');
    groundGrad.addColorStop(1, 'rgba(18,12,8,0.34)');
    cx.fillStyle = groundGrad;
    cx.fillRect(0, GROUND_Y - 35, LANE_W, LANE_H - GROUND_Y + 35);
  } else {
    const gr = cx.createLinearGradient(0, 0, 0, GROUND_Y);
    gr.addColorStop(0, '#9bd0f5'); gr.addColorStop(1, '#e6f4ff');
    cx.fillStyle = gr; cx.fillRect(0, 0, LANE_W, LANE_H);
    cx.fillStyle = '#5da363'; cx.fillRect(0, GROUND_Y - 12, LANE_W, LANE_H - GROUND_Y + 12);
  }

  // Forts
  drawFort(cx, ENEMY_BASE_X, false, G.enemyHp, G.enemyMax, G.t, 0, G.stage.chapter);
  drawFort(cx, ALLY_BASE_X, true, G.allyHp, G.allyMax, G.t, G.cannon, G.stage.chapter);

  // Units depth-sorted by Y
  const sorted = G.units.slice().sort((a, b) => a.y - b.y);
  for (const u of sorted) drawUnit(cx, u, G.t);

  // Visual FX
  for (const f of G.fx) {
    const k = Math.min(1, f.t / f.life);
    cx.save();
    if (f.type === 'beam') {
      const bx = f.x - k * 770;
      const grb = cx.createLinearGradient(f.x, 0, bx, 0);
      grb.addColorStop(0, `rgba(251, 191, 36, ${0.95 * (1 - k)})`);
      grb.addColorStop(1, 'rgba(255, 251, 235, 0)');
      cx.fillStyle = grb;
      cx.fillRect(bx, f.y - 38, f.x - bx, 76);
      cx.fillStyle = `rgba(255, 251, 235, ${1 - k})`;
      cx.beginPath(); cx.arc(bx, f.y, 48 * (1 - k * 0.35), 0, Math.PI * 2); cx.fill();
    } else if (f.type === 'wave' || f.type === 'shock') {
      const r = (f.r || 14) + k * (f.maxR || 82);
      cx.strokeStyle = f.color; cx.globalAlpha = 1 - k; cx.lineWidth = 6.5 * (1 - k) + 1.5;
      cx.beginPath(); cx.arc(f.x, f.y, r, 0, Math.PI * 2); cx.stroke();
    } else if (f.type === 'spark' || f.type === 'puff') {
      cx.fillStyle = f.color; cx.globalAlpha = 1 - k;
      cx.beginPath(); cx.arc(f.x, f.y, 8 + k * 20, 0, Math.PI * 2); cx.fill();
    } else if (f.type === 'acorn' && f.x1 != null && f.y1 != null) {
      const ax = f.x + (f.x1 - f.x) * k;
      const ay = f.y + (f.y1 - f.y) * k - Math.sin(k * Math.PI) * 32;
      cx.fillStyle = '#b45309'; cx.strokeStyle = '#261a14'; cx.lineWidth = 2;
      cx.beginPath(); cx.arc(ax, ay, 6.5, 0, Math.PI * 2); cx.fill(); cx.stroke();
    } else if (f.type === 'soul') {
      cx.globalAlpha = 1 - k; cx.fillStyle = f.color;
      cx.beginPath(); cx.arc(f.x, f.y - k * 52, 8.5, 0, Math.PI * 2); cx.fill();
    } else if (f.type === 'text' && f.txt) {
      cx.globalAlpha = 1 - k;
      cx.font = '800 17px "Barlow Condensed", sans-serif';
      cx.textAlign = 'center';
      cx.lineWidth = 4.5; cx.strokeStyle = '#18100c'; cx.strokeText(f.txt, f.x, f.y - k * 30);
      cx.fillStyle = f.color; cx.fillText(f.txt, f.x, f.y - k * 30);
    }
    cx.restore();
  }

  // Atmospheric rain on rainy stages
  if (G.stage.rain) {
    cx.strokeStyle = 'rgba(205, 232, 255, 0.34)';
    cx.lineWidth = 1.6;
    cx.beginPath();
    for (let i = 0; i < 55; i++) {
      const rx = ((i * 79 + G.t * 155) % (LANE_W + 40)) - 20;
      const ry = (i * 43 + G.t * 480) % LANE_H;
      cx.moveTo(rx, ry); cx.lineTo(rx - 5, ry + 15);
    }
    cx.stroke();
  }

  cx.restore();
}
