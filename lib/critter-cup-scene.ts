/**
 * Critter Cup: Rodent Rumble — 60 FPS Storybook-Anime Painted Canvas Arena Renderer
 *
 * - Renders 5 animated tournament stadiums (Cedar Courtyard, Neon Lantern Plaza,
 *   Redrock Canyon, Bellspire Storm Ring, Grand Andes Sky-Dome)
 * - Drives all 12 hand-painted 4-frame transparent WebP sprite strips (48 frames)
 *   with spring-damped breathing, attack lunges, skill casts, hurt recoils,
 *   shield shatters, velvet dodges, parabolic projectiles, and KO tumble poofs
 * - Supports interactive direct clicking on left-side squad medallions during PREP
 *   and smooth step-by-step playback of deterministic BattleRecord choreography.
 */

import {
  CRITTER_FRAME_COUNT,
  getCritterStrip,
  preloadCritterCupArt,
} from './critter-cup-art';
import {
  FIGHTER_BY_ID,
  MAX_SQUAD,
  getRivalWaveForRound,
  type BattlePerk,
  type BattleRecord,
  type BattleStep,
  type CritterCupGame,
  type RivalWaveDef,
  type UnitSnap,
} from './critter-cup-game';

export const STAGE_W = 1280;
export const STAGE_H = 520;
const INK = '#11131f';

// Left squad slots: index 0 is Frontline (closest to center), index 4 is Backline (far left)
export const PLAYER_SLOT_X = [505, 405, 305, 205, 105];
// Right squad slots: index 0 is Frontline (closest to center), index 4 is Backline (far right)
export const ENEMY_SLOT_X = [775, 875, 975, 1075, 1175];
export const FLOOR_Y = 398;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  kind: 'spark' | 'ring' | 'smoke' | 'confetti' | 'star';
  rot: number;
  vrot: number;
}

interface FloatingBadge {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

interface FlyingProjectile {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
  t: number;
  dur: number;
  style: NonNullable<BattleStep['projectileStyle']>;
  color: string;
}

interface UnitAnimState {
  x: number;
  y: number;
  sx: number;
  sy: number;
  rot: number;
  pop: number;
}

export interface PlaybackCallbacks {
  onStepSound?: (step: BattleStep) => void;
  onStepLabel?: (label: string) => void;
  onBattleComplete?: () => void;
}

function damp(cur: number, target: number, lambda: number, dt: number): number {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

function stepDuration(kind: BattleStep['kind']): number {
  switch (kind) {
    case 'intro':
      return 0.72;
    case 'synergy':
      return 0.68;
    case 'skill':
      return 0.62;
    case 'projectile':
      return 0.64;
    case 'clash':
      return 0.78;
    case 'ko':
      return 0.44;
    case 'advance':
      return 0.42;
    case 'outcome':
      return 1.25;
  }
}

export class CritterCupScene {
  private particles: Particle[] = [];
  private badges: FloatingBadge[] = [];
  private projectiles: FlyingProjectile[] = [];
  private anims = new Map<number, UnitAnimState>();
  private shake = 0;
  private flash = 0;

  // Battle choreography playback cursor
  private record: BattleRecord | null = null;
  private stepIdx = 0;
  private stepTimer = 0;
  private stepTriggered = false;
  private speedMul = 1;
  private callbacks: PlaybackCallbacks = {};
  private completedNotified = false;

  // Visual hints during PREP
  selectedSlot: number | null = null;
  highlightSlots: number[] = [];
  mergeSlots: number[] = [];

  constructor() {
    preloadCritterCupArt();
  }

  setSpeed(mul: 1 | 2): void {
    this.speedMul = mul;
  }

  reset(): void {
    this.particles = [];
    this.badges = [];
    this.projectiles = [];
    this.anims.clear();
    this.shake = 0;
    this.flash = 0;
    this.record = null;
    this.stepIdx = 0;
    this.stepTimer = 0;
    this.stepTriggered = false;
    this.completedNotified = false;
  }

  startPlayback(rec: BattleRecord, cbs: PlaybackCallbacks): void {
    this.record = rec;
    this.stepIdx = 0;
    this.stepTimer = 0;
    this.stepTriggered = false;
    this.completedNotified = false;
    this.callbacks = cbs;
    this.projectiles = [];
  }

  skipPlayback(): void {
    if (!this.record) return;
    this.stepIdx = Math.max(0, this.record.steps.length - 1);
    this.stepTimer = stepDuration('outcome');
    this.record = null;
    if (!this.completedNotified) {
      this.completedNotified = true;
      this.callbacks.onBattleComplete?.();
    }
  }

  isPlayingBattle(): boolean {
    return this.record !== null;
  }

  triggerPrepBurst(
    slotIdx: number,
    text: string,
    color = '#ffe066',
    big = false,
  ): void {
    const x = PLAYER_SLOT_X[slotIdx] ?? 305;
    const y = FLOOR_Y - 76;
    this.spawnBurst(x, y, color, big ? 18 : 10, big ? 210 : 130);
    this.badges.push({
      x,
      y: y - 34,
      text,
      color,
      life: 0,
      maxLife: 0.95,
      big,
    });
    if (big) this.flash = 0.4;
  }

  hitTestPlayerSlot(
    canvas: HTMLCanvasElement,
    clientX: number,
    clientY: number,
  ): number | null {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const scale = Math.min(rect.width / STAGE_W, rect.height / STAGE_H);
    const ox = (rect.width - STAGE_W * scale) * 0.5;
    const oy = (rect.height - STAGE_H * scale) * 0.5;
    const wx = (clientX - rect.left - ox) / scale;
    const wy = (clientY - rect.top - oy) / scale;
    if (wy < FLOOR_Y - 175 || wy > FLOOR_Y + 60) return null;
    for (let i = 0; i < MAX_SQUAD; i++) {
      if (Math.abs(wx - PLAYER_SLOT_X[i]) <= 48) return i;
    }
    return null;
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.35;
      const sp = speed * (0.45 + Math.random() * 0.7);
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 45,
        size: 3.5 + Math.random() * 3.5,
        color: i % 3 === 0 ? '#ffffff' : color,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.2,
        kind: i % 4 === 0 ? 'star' : 'spark',
        rot: Math.random() * Math.PI * 2,
        vrot: 6,
      });
    }
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 56,
      color,
      life: 0,
      maxLife: 0.32,
      kind: 'ring',
      rot: 0,
      vrot: 0,
    });
  }

  private spawnConfetti(): void {
    const cols = ['#ffe066', '#ff8ec0', '#66e8ff', '#88f7bf', '#ff9466'];
    for (let i = 0; i < 36; i++) {
      this.particles.push({
        x: 160 + Math.random() * (STAGE_W - 320),
        y: 30 + Math.random() * 120,
        vx: (Math.random() - 0.5) * 90,
        vy: 50 + Math.random() * 110,
        size: 5 + Math.random() * 4,
        color: cols[i % cols.length],
        life: 0,
        maxLife: 1.5 + Math.random() * 0.6,
        kind: 'confetti',
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 9,
      });
    }
  }

  private onStepEnter(st: BattleStep): void {
    this.callbacks.onStepLabel?.(st.label);
    this.callbacks.onStepSound?.(st);

    if (st.kind === 'synergy') {
      this.flash = 0.32;
      const col = st.color ?? '#ffe066';
      for (let i = 0; i < MAX_SQUAD; i++) {
        if (st.player[i]) {
          this.spawnBurst(PLAYER_SLOT_X[i], FLOOR_Y - 72, col, 8, 120);
        }
      }
      if (st.badgePlayer) {
        this.badges.push({
          x: 340,
          y: FLOOR_Y - 160,
          text: st.badgePlayer,
          color: col,
          life: 0,
          maxLife: 1.0,
          big: true,
        });
      }
    } else if (st.kind === 'skill') {
      const col = st.color ?? '#ffe066';
      if (st.targetSide && st.targetIdx !== undefined) {
        const tx =
          st.targetSide === 'player'
            ? PLAYER_SLOT_X[st.targetIdx]
            : ENEMY_SLOT_X[st.targetIdx];
        this.spawnBurst(tx, FLOOR_Y - 72, col, 12, 150);
        if (st.badgeTarget) {
          this.badges.push({
            x: tx,
            y: FLOOR_Y - 140,
            text: st.badgeTarget,
            color: col,
            life: 0,
            maxLife: 0.9,
            big: true,
          });
        }
      } else if (st.badgePlayer || st.badgeEnemy) {
        const isP = Boolean(st.badgePlayer);
        this.badges.push({
          x: isP ? 340 : 940,
          y: FLOOR_Y - 150,
          text: (st.badgePlayer ?? st.badgeEnemy)!,
          color: col,
          life: 0,
          maxLife: 0.95,
          big: true,
        });
      }
    } else if (st.kind === 'projectile') {
      const sx =
        st.actorSide === 'enemy'
          ? ENEMY_SLOT_X[st.actorIdx ?? 0]
          : PLAYER_SLOT_X[st.actorIdx ?? 0];
      const tx =
        st.targetSide === 'enemy'
          ? ENEMY_SLOT_X[st.targetIdx ?? 0]
          : PLAYER_SLOT_X[st.targetIdx ?? 0];
      this.projectiles.push({
        sx,
        sy: FLOOR_Y - 78,
        tx,
        ty: FLOOR_Y - 74,
        t: 0,
        dur: 0.34 / this.speedMul,
        style: st.projectileStyle ?? 'frost',
        color: st.color ?? '#7cf3ff',
      });
      if (st.badgeTarget) {
        this.badges.push({
          x: tx,
          y: FLOOR_Y - 135,
          text: st.badgeTarget,
          color: st.color ?? '#ffe066',
          life: 0,
          maxLife: 0.95,
          big: true,
        });
      }
    } else if (st.kind === 'clash') {
      this.shake = 0.72;
      this.flash = 0.35;
      const midX = (PLAYER_SLOT_X[0] + ENEMY_SLOT_X[0]) * 0.5;
      this.spawnBurst(midX, FLOOR_Y - 74, '#ffe066', 18, 240);
      if (st.badgeEnemy) {
        this.badges.push({
          x: ENEMY_SLOT_X[0],
          y: FLOOR_Y - 144,
          text: st.badgeEnemy,
          color: st.blockedEnemy
            ? '#7cf3ff'
            : st.dodgedEnemy
              ? '#ffe066'
              : '#ff6b6b',
          life: 0,
          maxLife: 0.95,
          big: true,
        });
      }
      if (st.badgePlayer) {
        this.badges.push({
          x: PLAYER_SLOT_X[0],
          y: FLOOR_Y - 144,
          text: st.badgePlayer,
          color: st.blockedPlayer
            ? '#7cf3ff'
            : st.dodgedPlayer
              ? '#ffe066'
              : '#ff6b6b',
          life: 0,
          maxLife: 0.95,
          big: true,
        });
      }
    } else if (st.kind === 'ko') {
      const tx =
        st.targetSide === 'enemy'
          ? ENEMY_SLOT_X[st.targetIdx ?? 0]
          : PLAYER_SLOT_X[st.targetIdx ?? 0];
      this.spawnBurst(tx, FLOOR_Y - 64, '#ffe8b8', 14, 175);
    } else if (st.kind === 'outcome' && st.winner === 'player') {
      this.spawnConfetti();
    }
  }

  private drawArenaBackdrop(
    ctx: CanvasRenderingContext2D,
    theme: RivalWaveDef['arenaTheme'],
    time: number,
  ): void {
    const pal =
      theme === 'courtyard'
        ? {
            skyTop: '#24456b',
            skyBot: '#f0a060',
            floorTop: '#327a56',
            floorBot: '#1d4f38',
            banner: '#ffe066',
          }
        : theme === 'lantern'
          ? {
              skyTop: '#141236',
              skyBot: '#4c216e',
              floorTop: '#264b75',
              floorBot: '#172947',
              banner: '#ff6ea8',
            }
          : theme === 'canyon'
            ? {
                skyTop: '#4a2138',
                skyBot: '#e37e49',
                floorTop: '#9c5a3c',
                floorBot: '#613422',
                banner: '#ffb84d',
              }
            : theme === 'storm'
              ? {
                  skyTop: '#0f1833',
                  skyBot: '#2e4675',
                  floorTop: '#284c7d',
                  floorBot: '#162947',
                  banner: '#66f2ff',
                }
              : {
                  skyTop: '#0d193d',
                  skyBot: '#2c5ba8',
                  floorTop: '#255a85',
                  floorBot: '#132d4a',
                  banner: '#ffe066',
                };

    // Sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, 310);
    sky.addColorStop(0, pal.skyTop);
    sky.addColorStop(1, pal.skyBot);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, STAGE_W, 315);

    // Distant mountains / stadium arches
    ctx.save();
    ctx.fillStyle = 'rgba(12, 16, 36, 0.34)';
    ctx.beginPath();
    ctx.moveTo(0, 290);
    ctx.lineTo(180, 155);
    ctx.lineTo(390, 240);
    ctx.lineTo(640, 130);
    ctx.lineTo(890, 235);
    ctx.lineTo(1110, 150);
    ctx.lineTo(STAGE_W, 260);
    ctx.lineTo(STAGE_W, 315);
    ctx.lineTo(0, 315);
    ctx.closePath();
    ctx.fill();

    // Fluttering festival bunting pennants across top
    ctx.strokeStyle = 'rgba(255, 248, 224, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.quadraticCurveTo(STAGE_W * 0.5, 92, STAGE_W, 42);
    ctx.stroke();
    const flagCols = ['#ffe066', '#ff6ea8', '#66e8ff', '#88f7bf', '#ff9466'];
    for (let i = 1; i < 20; i++) {
      const u = i / 20;
      const fx = STAGE_W * u;
      const fy = 42 + 4 * u * (1 - u) * 50;
      const sway = Math.sin(time * 4.5 + i * 0.7) * 5;
      ctx.fillStyle = flagCols[i % flagCols.length];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx - 11, fy);
      ctx.lineTo(fx + 11, fy);
      ctx.lineTo(fx + sway, fy + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Stadium floodlight cones
    ctx.globalCompositeOperation = 'lighter';
    for (const lx of [260, 640, 1020]) {
      const beam = ctx.createRadialGradient(lx, 12, 8, lx, 220, 270);
      beam.addColorStop(0, 'rgba(255, 248, 210, 0.24)');
      beam.addColorStop(1, 'rgba(255, 248, 210, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(lx - 18, 0);
      ctx.lineTo(lx - 185, 310);
      ctx.lineTo(lx + 185, 310);
      ctx.lineTo(lx + 18, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Cheering rodent stadium bleachers
    ctx.fillStyle = 'rgba(13, 18, 36, 0.68)';
    ctx.fillRect(0, 232, STAGE_W, 84);
    for (let i = 0; i < 56; i++) {
      const cx = 14 + i * 23;
      const hop = Math.abs(Math.sin(time * 5.0 + i * 0.67)) * 5;
      ctx.fillStyle =
        i % 6 === 0
          ? pal.banner
          : i % 6 === 3
            ? '#ff9ec4'
            : 'rgba(232, 240, 255, 0.34)';
      ctx.beginPath();
      ctx.arc(cx, 282 - hop, 6.2, 0, Math.PI * 2);
      ctx.fill();
      // Little round rodent ears on crowd silhouettes!
      ctx.beginPath();
      ctx.arc(cx - 4.5, 276 - hop, 2.5, 0, Math.PI * 2);
      ctx.arc(cx + 4.5, 276 - hop, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Coliseum Arena Floor
    const floorGrad = ctx.createLinearGradient(0, 305, 0, STAGE_H);
    floorGrad.addColorStop(0, pal.floorTop);
    floorGrad.addColorStop(1, pal.floorBot);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, 305, STAGE_W, STAGE_H - 305);

    // Arena wooden rail border
    ctx.fillStyle = '#5e3c24';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.fillRect(0, 298, STAGE_W, 14);
    ctx.strokeRect(-2, 298, STAGE_W + 4, 14);

    // Center Tournament Crest Medallion
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 102, 0.38)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(STAGE_W * 0.5, FLOOR_Y + 4, 86, 30, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(STAGE_W * 0.5, 316);
    ctx.lineTo(STAGE_W * 0.5, STAGE_H - 12);
    ctx.setLineDash([8, 8]);
    ctx.stroke();
    ctx.restore();
  }

  private drawSlotPedestal(
    ctx: CanvasRenderingContext2D,
    x: number,
    side: 'player' | 'enemy',
    idx: number,
    time: number,
  ): void {
    const isSel = side === 'player' && this.selectedSlot === idx;
    const isHi = side === 'player' && this.highlightSlots.includes(idx);
    const isMerge = side === 'player' && this.mergeSlots.includes(idx);

    ctx.save();
    ctx.fillStyle =
      side === 'player'
        ? isSel
          ? 'rgba(255, 224, 102, 0.34)'
          : isMerge
            ? 'rgba(136, 247, 191, 0.32)'
            : isHi
              ? 'rgba(102, 232, 255, 0.25)'
              : 'rgba(15, 22, 46, 0.42)'
        : 'rgba(38, 14, 24, 0.4)';
    ctx.strokeStyle = isSel
      ? '#ffe066'
      : isMerge
        ? '#88f7bf'
        : isHi
          ? '#66e8ff'
          : side === 'player'
            ? 'rgba(150, 210, 255, 0.4)'
            : 'rgba(255, 145, 140, 0.38)';
    ctx.lineWidth = isSel || isMerge || isHi ? 3 : 2;
    const pulse = isSel || isMerge ? Math.sin(time * 8) * 2.2 : 0;
    ctx.beginPath();
    ctx.ellipse(
      x,
      FLOOR_Y + 8,
      42 + pulse,
      15 + pulse * 0.3,
      0,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.stroke();

    // Slot role hint for Frontline
    if (idx === 0) {
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle =
        side === 'player'
          ? 'rgba(255, 224, 102, 0.8)'
          : 'rgba(255, 165, 150, 0.8)';
      ctx.fillText('FRONT', x, FLOOR_Y + 34);
    }
    ctx.restore();
  }

  private drawPerkIcon(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    perk: BattlePerk,
  ): void {
    ctx.save();
    const bg =
      perk === 'shield'
        ? '#1d5da8'
        : perk === 'dodge'
          ? '#b33b7a'
          : perk === 'chili'
            ? '#c9342b'
            : '#c76c24';
    ctx.fillStyle = bg;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const glyph =
      perk === 'shield'
        ? '🛡️'
        : perk === 'dodge'
          ? '✨'
          : perk === 'chili'
            ? '🌶️'
            : '🦔';
    ctx.fillText(glyph, x, y + 1);
    ctx.restore();
  }

  private drawUnit(
    ctx: CanvasRenderingContext2D,
    u: UnitSnap,
    side: 'player' | 'enemy',
    slotIdx: number,
    activeStep: BattleStep | null,
    stepU: number,
    time: number,
    dt: number,
  ): void {
    const baseX =
      side === 'player' ? PLAYER_SLOT_X[slotIdx] : ENEMY_SLOT_X[slotIdx];
    const baseY = FLOOR_Y;

    let rig = this.anims.get(u.uid);
    if (!rig) {
      rig = { x: baseX, y: baseY, sx: 0.72, sy: 1.24, rot: 0, pop: 1 };
      this.anims.set(u.uid, rig);
    }

    // Determine exact animation frame (0=idle, 1=attack, 2=skill, 3=hurt) & kinematic pose!
    let frameIdx = 0;
    let targetX = baseX;
    let targetY = baseY;
    let targetSx = 1;
    let targetSy = 1;
    let targetRot = 0;
    let drawSmear = false;
    let auraGlow = false;

    const dir = side === 'player' ? 1 : -1;
    const isActor =
      activeStep?.actorSide === side && activeStep?.actorIdx === slotIdx;
    const isTarget =
      activeStep?.targetSide === side && activeStep?.targetIdx === slotIdx;

    if (activeStep?.kind === 'clash' && slotIdx === 0) {
      if (stepU < 0.22) {
        // Coiled anticipation
        frameIdx = 0;
        const coil = stepU / 0.22;
        targetX = baseX - dir * 18 * coil;
        targetSx = 1.1;
        targetSy = 0.9;
        targetRot = -dir * 0.1 * coil;
      } else if (stepU < 0.52) {
        // Explosive lunge into center clash!
        frameIdx = 1;
        const lunge = Math.sin(((stepU - 0.22) / 0.3) * Math.PI);
        targetX = baseX + dir * 108 * lunge;
        targetY = baseY - 16 * lunge;
        targetSx = 1 + 0.14 * lunge;
        targetSy = 1 - 0.06 * lunge;
        targetRot = dir * 0.12 * lunge;
        drawSmear = true;
      } else {
        // Hurt recoil (or agile dodge sidestep!)
        const dodged =
          side === 'player' ? activeStep.dodgedPlayer : activeStep.dodgedEnemy;
        const blocked =
          side === 'player'
            ? activeStep.blockedPlayer
            : activeStep.blockedEnemy;
        frameIdx = dodged ? 2 : blocked ? 0 : 3;
        const rec = Math.sin(((stepU - 0.52) / 0.48) * Math.PI);
        targetX = baseX - dir * (dodged ? 28 : 22) * rec;
        targetY = baseY - (dodged ? 24 : 8) * rec;
        targetRot = -dir * 0.14 * rec;
        targetSx = 0.94;
        targetSy = 1.07;
      }
    } else if (
      (activeStep?.kind === 'skill' || activeStep?.kind === 'projectile') &&
      isActor
    ) {
      frameIdx = 2;
      const pulse = Math.sin(stepU * Math.PI);
      targetY = baseY - 14 * pulse;
      targetSx = 1 + 0.09 * pulse;
      targetSy = 1 + 0.06 * pulse;
      auraGlow = true;
    } else if (activeStep?.kind === 'projectile' && isTarget && stepU > 0.48) {
      frameIdx = 3;
      const rec = Math.sin(((stepU - 0.48) / 0.52) * Math.PI);
      targetX = baseX - dir * 18 * rec;
      targetRot = -dir * 0.12 * rec;
    } else if (activeStep?.kind === 'synergy' && side === 'player') {
      frameIdx = 2;
      const hop = Math.sin(stepU * Math.PI);
      targetY = baseY - 18 * hop;
      auraGlow = true;
    } else if (
      activeStep?.kind === 'outcome' &&
      ((activeStep.winner === 'player' && side === 'player') ||
        (activeStep.winner === 'enemy' && side === 'enemy'))
    ) {
      frameIdx = 2;
      targetY = baseY - Math.abs(Math.sin(time * 9 + slotIdx)) * 20;
    } else {
      // Silky 60fps breathing idle on cohesive Frame 0 (zero strobing!)
      frameIdx = 0;
      const phase = time * 4.2 + slotIdx * 0.9 + (side === 'enemy' ? 1.5 : 0);
      const breath = Math.sin(phase);
      targetY = baseY - Math.max(0, breath) * 2.5;
      targetSx = 1 + breath * 0.028;
      targetSy = 1 - breath * 0.028;
      targetRot = Math.sin(phase * 0.5) * 0.02;
    }

    rig.x = damp(rig.x, targetX, 18, dt);
    rig.y = damp(rig.y, targetY, 18, dt);
    rig.sx = damp(rig.sx, targetSx, 18, dt);
    rig.sy = damp(rig.sy, targetSy, 18, dt);
    rig.rot = damp(rig.rot, targetRot, 18, dt);

    ctx.save();
    ctx.translate(rig.x, rig.y);

    // Golden Lv.3 aura ring or skill cast aura
    if (u.lv >= 3 || auraGlow) {
      ctx.save();
      const aura = ctx.createRadialGradient(0, -56, 12, 0, -56, 68);
      const col = u.lv >= 3 ? '#ffe066' : u.accent;
      aura.addColorStop(0, `${col}66`);
      aura.addColorStop(1, `${col}00`);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -56, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ground drop shadow
    const lift = Math.max(0, baseY - rig.y);
    const shScale = Math.max(0.62, 1 - lift * 0.012);
    ctx.fillStyle = 'rgba(8, 11, 24, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 8, 30 * shScale, 10 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Painted 4-frame WebP sprite!
    const targetH = u.art === 'condor' ? 132 : u.lv === 3 ? 122 : 114;
    ctx.save();
    ctx.rotate(rig.rot);
    ctx.scale(dir * rig.sx, rig.sy);
    const strip = getCritterStrip(u.art);
    if (strip) {
      const fw = strip.naturalWidth / CRITTER_FRAME_COUNT;
      const fh = strip.naturalHeight;
      const dw = (fw / fh) * targetH;
      ctx.drawImage(
        strip,
        frameIdx * fw,
        0,
        fw,
        fh,
        -dw * 0.5,
        12 - targetH,
        dw,
        targetH,
      );
    } else {
      ctx.fillStyle = u.accent;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -44, 26, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Crisp crescent slash smear on clash impact
    if (drawSmear) {
      ctx.save();
      ctx.strokeStyle = u.accent;
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.arc(16, -48, 48, -1.1, 0.8);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Star evolution crest above head
    const stars = u.lv === 3 ? '★★★' : u.lv === 2 ? '★★' : '★';
    ctx.font = '900 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = INK;
    ctx.strokeText(stars, 0, -targetH + 4);
    ctx.fillStyle = u.lv === 3 ? '#ffe066' : u.lv === 2 ? '#7cf3ff' : '#e6eefc';
    ctx.fillText(stars, 0, -targetH + 4);

    // Equippable perk emblem (top-right corner of unit)
    if (u.perk) {
      this.drawPerkIcon(ctx, 32 * dir, -targetH + 22, u.perk);
    }

    // Crisp ATK (red) & HP (green) stat pills under feet!
    const drawStatPill = (px: number, bg: string, txt: string) => {
      ctx.save();
      ctx.fillStyle = bg;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(px - 21, 16, 42, 22, 8);
      ctx.fill();
      ctx.stroke();
      ctx.font = '900 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(txt, px, 27.5);
      ctx.restore();
    };
    drawStatPill(-23, '#d94336', `${u.atk}`);
    drawStatPill(23, '#229653', `${u.hp}`);

    // Nameplate below pills
    ctx.font = '800 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = INK;
    ctx.strokeText(u.name, 0, 52);
    ctx.fillStyle = '#f8f3e8';
    ctx.fillText(u.name, 0, 52);

    ctx.restore();
  }

  private drawProjectiles(ctx: CanvasRenderingContext2D, dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t += dt;
      const u = Math.min(1, pr.t / pr.dur);
      const x = pr.sx + (pr.tx - pr.sx) * u;
      const arc = Math.sin(u * Math.PI) * 68;
      const y = pr.sy + (pr.ty - pr.sy) * u - arc;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(u * Math.PI * 3);
      if (pr.style === 'frost') {
        ctx.fillStyle = '#8ef5ff';
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(0, -7);
        ctx.lineTo(-14, 0);
        ctx.lineTo(0, 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (pr.style === 'bolt') {
        ctx.strokeStyle = '#66f2ff';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-16, -6);
        ctx.lineTo(0, 4);
        ctx.lineTo(16, -4);
        ctx.stroke();
      } else if (pr.style === 'steam') {
        ctx.fillStyle = 'rgba(136, 247, 191, 0.85)';
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
      } else if (pr.style === 'gale') {
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 1.4);
        ctx.stroke();
      } else {
        ctx.fillStyle = pr.color;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();

      if (u >= 1) {
        this.spawnBurst(pr.tx, pr.ty, pr.color, 12, 165);
        this.projectiles.splice(i, 1);
      }
    }
  }

  render(
    canvas: HTMLCanvasElement,
    g: CritterCupGame,
    time: number,
    dt: number,
  ): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cw = Math.max(320, Math.floor(canvas.clientWidth));
    const ch = Math.max(200, Math.floor(canvas.clientHeight));
    if (canvas.width !== cw * dpr || canvas.height !== ch * dpr) {
      canvas.width = cw * dpr;
      canvas.height = ch * dpr;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Step battle playback state machine
    let activeStep: BattleStep | null = null;
    let stepU = 0;
    if (this.record) {
      activeStep = this.record.steps[this.stepIdx] ?? null;
      if (activeStep && !this.stepTriggered) {
        this.stepTriggered = true;
        this.onStepEnter(activeStep);
      }
      const dur = activeStep
        ? stepDuration(activeStep.kind) / this.speedMul
        : 0.4;
      this.stepTimer += dt;
      stepU = Math.min(1, this.stepTimer / Math.max(0.05, dur));
      if (this.stepTimer >= dur) {
        this.stepTimer = 0;
        this.stepTriggered = false;
        this.stepIdx += 1;
        if (this.stepIdx >= this.record.steps.length) {
          this.record = null;
          if (!this.completedNotified) {
            this.completedNotified = true;
            this.callbacks.onBattleComplete?.();
          }
        }
      }
    }

    // Decay VFX
    this.shake = Math.max(0, this.shake - dt * 2.8);
    this.flash = Math.max(0, this.flash - dt * 2.6);
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life += dt;
      if (pt.life >= pt.maxLife) this.particles.splice(i, 1);
      else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === 'spark' || pt.kind === 'star') pt.vy += 290 * dt;
        if (pt.kind === 'confetti') pt.vx += Math.sin(time * 6 + i) * 18 * dt;
        pt.rot += pt.vrot * dt;
      }
    }
    for (let i = this.badges.length - 1; i >= 0; i--) {
      const b = this.badges[i];
      b.life += dt;
      b.y -= 30 * dt;
      if (b.life >= b.maxLife) this.badges.splice(i, 1);
    }

    // Clear & viewport fit
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(cw / STAGE_W, ch / STAGE_H);
    const ox = (cw - STAGE_W * scale) * 0.5;
    const oy = (ch - STAGE_H * scale) * 0.5;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.rect(0, 0, STAGE_W, STAGE_H);
    ctx.clip();

    if (this.shake > 0.01) {
      ctx.translate(
        (Math.random() - 0.5) * this.shake * 14,
        (Math.random() - 0.5) * this.shake * 14,
      );
    }

    const wave = getRivalWaveForRound(g.round);
    const theme = this.record?.arenaTheme ?? wave.arenaTheme;
    this.drawArenaBackdrop(ctx, theme, time);

    // Draw 5 left + 5 right slot pedestals
    for (let i = 0; i < MAX_SQUAD; i++) {
      this.drawSlotPedestal(ctx, PLAYER_SLOT_X[i], 'player', i, time);
      this.drawSlotPedestal(ctx, ENEMY_SLOT_X[i], 'enemy', i, time);
    }

    // Resolve visible snapshots (from live battle step OR Prep formation preview)
    let pSnaps: Array<UnitSnap | null>;
    let eSnaps: Array<UnitSnap | null>;
    if (activeStep) {
      pSnaps = activeStep.player;
      eSnaps = activeStep.enemy;
    } else if (g.phase === 'TITLE') {
      // Showcase Dora & Enzo vs Red Fox & Lord Iron-Beak on the animated Title screen!
      pSnaps = [
        {
          uid: 901,
          defId: 'enzo-brawler',
          name: 'Enzo',
          art: 'enzo',
          accent: '#66e8ff',
          atk: 7,
          hp: 8,
          maxHp: 8,
          lv: 2,
          perk: 'shield',
        },
        {
          uid: 902,
          defId: 'dora-velvet',
          name: 'Dora',
          art: 'dora',
          accent: '#ff8ec0',
          atk: 6,
          hp: 7,
          maxHp: 7,
          lv: 2,
          perk: 'dodge',
        },
        {
          uid: 903,
          defId: 'master-yuzu',
          name: 'Master Yuzu',
          art: 'capybara',
          accent: '#ffe066',
          atk: 4,
          hp: 9,
          maxHp: 9,
          lv: 2,
          perk: null,
        },
        {
          uid: 904,
          defId: 'capt-marmot',
          name: 'Capt. Marmot',
          art: 'marmot',
          accent: '#e0a958',
          atk: 5,
          hp: 10,
          maxHp: 10,
          lv: 1,
          perk: null,
        },
        {
          uid: 905,
          defId: 'mochi-hop',
          name: 'Mochi Hop',
          art: 'mochi',
          accent: '#ff8a80',
          atk: 5,
          hp: 6,
          maxHp: 6,
          lv: 1,
          perk: null,
        },
      ];
      eSnaps = [
        {
          uid: 911,
          defId: 'fox-trickster',
          name: 'Red Fox Ace',
          art: 'fox',
          accent: '#ff6b4a',
          atk: 8,
          hp: 7,
          maxHp: 7,
          lv: 2,
          perk: 'dodge',
        },
        {
          uid: 912,
          defId: 'sky-condor',
          name: 'Lord Iron-Beak',
          art: 'condor',
          accent: '#ff8a4c',
          atk: 12,
          hp: 10,
          maxHp: 10,
          lv: 3,
          perk: 'shield',
        },
        {
          uid: 913,
          defId: 'iron-quill',
          name: 'Iron-Quill',
          art: 'hedgehog',
          accent: '#ff7043',
          atk: 5,
          hp: 10,
          maxHp: 10,
          lv: 2,
          perk: 'thorns',
        },
        {
          uid: 914,
          defId: 'dj-wheek',
          name: 'DJ Wheek',
          art: 'guineapig',
          accent: '#c59cff',
          atk: 5,
          hp: 7,
          maxHp: 7,
          lv: 1,
          perk: null,
        },
        {
          uid: 915,
          defId: 'kopi-spark',
          name: 'Kopi Gerbil',
          art: 'gerbil',
          accent: '#6ef3ff',
          atk: 6,
          hp: 5,
          maxHp: 5,
          lv: 1,
          perk: null,
        },
      ];
    } else {
      pSnaps = g.squad.map((u) =>
        u
          ? {
              uid: u.uid,
              defId: u.defId,
              name: u.name,
              art: u.art,
              accent: u.accent,
              atk: u.atk,
              hp: u.hp,
              maxHp: u.maxHp,
              lv: u.lv,
              perk: u.perk,
            }
          : null,
      );
      eSnaps = [0, 1, 2, 3, 4].map((idx) => {
        const spec = wave.units[idx];
        if (!spec) return null;
        const def = FIGHTER_BY_ID[spec.defId];
        const lv = spec.lv ?? 1;
        const lvBonus = (lv - 1) * 2;
        const atk = (def?.atk ?? 4) + lvBonus + (spec.bonusAtk ?? 0);
        const hp = (def?.hp ?? 5) + lvBonus + (spec.bonusHp ?? 0);
        return {
          uid: 8000 + g.round * 10 + idx,
          defId: spec.defId,
          name: def?.name ?? spec.defId,
          art: def?.art ?? 'fox',
          accent: def?.accent ?? '#ff7b72',
          atk,
          hp,
          maxHp: hp,
          lv,
          perk: spec.perk ?? null,
        };
      });
    }

    // Draw backline to frontline so frontliners overlap cleanly in clash!
    for (let i = MAX_SQUAD - 1; i >= 0; i--) {
      if (pSnaps[i]) {
        this.drawUnit(
          ctx,
          pSnaps[i]!,
          'player',
          i,
          activeStep,
          stepU,
          time,
          dt,
        );
      }
      if (eSnaps[i]) {
        this.drawUnit(ctx, eSnaps[i]!, 'enemy', i, activeStep, stepU, time, dt);
      }
    }

    // Flying projectiles
    this.drawProjectiles(ctx, dt);

    // Particles
    for (const pt of this.particles) {
      const u = pt.life / pt.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - u);
      if (pt.kind === 'ring') {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 4 * (1 - u * 0.6);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 10 + u * pt.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pt.kind === 'confetti') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = pt.color;
        ctx.fillRect(
          -pt.size * 0.6,
          -pt.size * 0.35,
          pt.size * 1.2,
          pt.size * 0.7,
        );
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(
          pt.x,
          pt.y,
          Math.max(1.2, pt.size * (1 - u * 0.45)),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.restore();
    }

    // Floating Anime Callout Badges
    for (const b of this.badges) {
      const a = 1 - b.life / b.maxLife;
      ctx.save();
      ctx.globalAlpha = Math.max(0, a);
      ctx.font = b.big
        ? 'italic 900 22px sans-serif'
        : 'italic 900 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = INK;
      ctx.strokeText(b.text, b.x, b.y);
      ctx.fillStyle = b.color;
      ctx.fillText(b.text, b.x, b.y);
      ctx.restore();
    }

    // Center Battle Banner
    if (activeStep && activeStep.kind === 'intro') {
      ctx.save();
      ctx.fillStyle = 'rgba(12, 16, 36, 0.88)';
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(STAGE_W * 0.5 - 290, 96, 580, 56, 14);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'italic 900 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe066';
      ctx.fillText(activeStep.label.toUpperCase(), STAGE_W * 0.5, 131);
      ctx.restore();
    }

    // Impact Flash
    if (this.flash > 0.02) {
      ctx.fillStyle = `rgba(255, 250, 224, ${this.flash * 0.35})`;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }

    ctx.restore();
  }
}
