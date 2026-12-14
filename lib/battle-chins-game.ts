// The Battle Chins engine: deterministic 2D lane tug-of-war simulation, progression, upgrades and save loader. No DOM.
import {
  ALLIES, ALLY_BY_ID, BASE_UPGRADE_COST, BASE_UPGRADES, ENEMIES, EVOLVE_LV, STAGES,
  UNIT_MAX_LV, UNIT_UPGRADE_COST, WORKER_TIERS,
  type AllyDef, type AllyId, type BaseUpId, type EnemyDef, type EnemyId, type StageDef, type TreasureTier,
} from './battle-chins-data.js';

export const SAVE_KEY = 'battle-chins-save-v1';
export const LANE_W = 960;
export const GROUND_Y = 296;
export const ENEMY_BASE_X = 96;
export const ALLY_BASE_X = 864;

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface Save {
  pellets: number;
  unitLv: Record<AllyId, number>;
  baseLv: Record<BaseUpId, number>;
  cleared: Record<string, boolean>;
  treasures: Record<string, TreasureTier>;
  sound: boolean;
  speed: 1 | 2;
}

export const freshSave = (): Save => ({
  pellets: 120,
  unitLv: { puff: 1, boon: 1, tupai: 1, kopi: 1, enzo: 1, dora: 1 },
  baseLv: { worker: 1, cannon: 1, fort: 1, study: 1 },
  cleared: {},
  treasures: {},
  sound: true,
  speed: 1,
});

export function parseSave(raw: string | null | undefined): Save {
  const out = freshSave();
  try {
    const d = JSON.parse(raw || '{}');
    if (!d || typeof d !== 'object' || Array.isArray(d)) return out;
    if (typeof d.pellets === 'number' && Number.isFinite(d.pellets)) out.pellets = Math.max(0, Math.floor(d.pellets));
    if (typeof d.sound === 'boolean') out.sound = d.sound;
    if (d.speed === 1 || d.speed === 2) out.speed = d.speed;
    if (d.unitLv && typeof d.unitLv === 'object') {
      for (const a of ALLIES) {
        const v = d.unitLv[a.id];
        if (typeof v === 'number' && Number.isFinite(v)) out.unitLv[a.id] = clamp(Math.floor(v), 1, UNIT_MAX_LV);
      }
    }
    if (d.baseLv && typeof d.baseLv === 'object') {
      for (const b of BASE_UPGRADES) {
        const v = d.baseLv[b.id];
        if (typeof v === 'number' && Number.isFinite(v)) out.baseLv[b.id] = clamp(Math.floor(v), 1, b.maxLv);
      }
    }
    if (d.cleared && typeof d.cleared === 'object') {
      for (const st of STAGES) if (d.cleared[st.id] === true) out.cleared[st.id] = true;
    }
    if (d.treasures && typeof d.treasures === 'object') {
      for (const st of STAGES) {
        const t = d.treasures[st.id];
        if (t === 1 || t === 2 || t === 3) out.treasures[st.id] = t;
      }
    }
  } catch {
    /* invalid JSON -> fresh save */
  }
  return out;
}

/** Chapter treasure multipliers: Ch1 income, Ch2 unit atk, Ch3 fort hp & cannon */
export function treasureBonuses(P: Save) {
  const sumCh = (ch: 1 | 2 | 3) => STAGES.filter((s) => s.chapter === ch).reduce((acc, s) => acc + (P.treasures[s.id] || 0), 0);
  const maxCh = 9; // 3 stages × tier 3
  return {
    incomeMult: 1 + (sumCh(1) / maxCh) * 0.18,
    atkMult: 1 + (sumCh(2) / maxCh) * 0.18,
    fortMult: 1 + (sumCh(3) / maxCh) * 0.24,
  };
}

export function allyUnlocked(P: Save, id: AllyId): boolean {
  const def = ALLY_BY_ID[id];
  if (def.unlockStage <= 0) return true;
  const req = STAGES[def.unlockStage - 1];
  return !!req && !!P.cleared[req.id];
}

export function stageUnlocked(P: Save, idx: number): boolean {
  if (idx <= 0) return true;
  const prev = STAGES[idx - 1];
  return !!prev && !!P.cleared[prev.id];
}

export function unitStats(P: Save, id: AllyId) {
  const d = ALLY_BY_ID[id];
  const lv = P.unitLv[id] || 1;
  const evolved = lv >= EVOLVE_LV;
  const lvScale = 1 + (lv - 1) * 0.12;
  const evoScale = evolved ? 1.2 : 1;
  const tb = treasureBonuses(P);
  return {
    lv,
    evolved,
    hp: Math.round(d.hp * lvScale * evoScale),
    atk: Math.round(d.atk * lvScale * evoScale * tb.atkMult),
    name: evolved ? d.evoName : d.name,
    desc: evolved ? d.evoDesc : d.desc,
  };
}

export function baseStats(P: Save) {
  const tb = treasureBonuses(P);
  const workerMult = (1 + (P.baseLv.worker - 1) * 0.1) * tb.incomeMult;
  const cannonDmg = Math.round((130 + (P.baseLv.cannon - 1) * 25) * tb.fortMult);
  const cannonRate = 6.2 + (P.baseLv.cannon - 1) * 0.37;
  const fortMaxHp = Math.round((1500 + (P.baseLv.fort - 1) * 220) * tb.fortMult);
  const pelletMult = 1 + (P.baseLv.study - 1) * 0.12;
  return { workerMult, cannonDmg, cannonRate, fortMaxHp, pelletMult };
}

export interface Unit {
  uid: number;
  side: 'ally' | 'enemy';
  id: AllyId | EnemyId;
  name: string;
  spr: string;
  evolved: boolean;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  speed: number;
  atkRate: number;
  windupDur: number;
  area: boolean;
  strongVs?: AllyDef['strongVs'];
  trait?: EnemyDef['trait'];
  flying?: boolean;
  boss?: boolean;
  reward: number;
  kbMax: number;
  kbDone: number;
  atkCd: number;
  anim: number;
  windup: number;
  kbT: number;
  hitT: number;
  size: number;
  color: string;
  accent: string;
}

export interface Fx {
  type: 'beam' | 'wave' | 'shock' | 'spark' | 'puff' | 'acorn' | 'soul' | 'text';
  x: number;
  y: number;
  x1?: number;
  y1?: number;
  r?: number;
  maxR?: number;
  txt?: string;
  color: string;
  t: number;
  life: number;
}

export type SfxName = 'deploy' | 'hit' | 'kb' | 'cannon' | 'boss' | 'upgrade' | 'win' | 'lose' | 'coin';

export type BattleEvent =
  | { type: 'sfx'; n: SfxName }
  | { type: 'save' }
  | { type: 'hud' }
  | { type: 'boss'; name: string }
  | {
      type: 'result';
      won: boolean;
      stageIdx: number;
      pellets: number;
      firstClear: boolean;
      treasure: TreasureTier;
      newTreasure: boolean;
      unlockedUnit: AllyId | null;
    };

export interface BattleState {
  mode: 'menu' | 'battle';
  stageIdx: number;
  stage: StageDef;
  t: number;
  cash: number;
  workerLv: number;
  cannon: number;
  allyHp: number;
  allyMax: number;
  enemyHp: number;
  enemyMax: number;
  bossSpawned: boolean;
  bossToastT: number;
  bossName: string;
  shake: number;
  paused: boolean;
  over: 'win' | 'lose' | null;
  cooldowns: number[];
  units: Unit[];
  fx: Fx[];
  deployed: number;
  defeated: number;
}

export type BattleChins = ReturnType<typeof createBattleChins>;

export function createBattleChins(opts: { seed?: number; save?: Save; random?: () => number } = {}) {
  let src = opts.random ?? rng(opts.seed ?? 138);
  const rnd = () => src();
  const P: Save = opts.save ?? freshSave();
  const events: BattleEvent[] = [];
  const emit = (e: BattleEvent) => events.push(e);

  let nextUid = 1;
  let spawnIdx = 0;
  let nextLoopT = 20;

  const G: BattleState = {
    mode: 'menu',
    stageIdx: 0,
    stage: STAGES[0],
    t: 0,
    cash: 180,
    workerLv: 0,
    cannon: 30,
    allyHp: 1500,
    allyMax: 1500,
    enemyHp: STAGES[0].baseHp,
    enemyMax: STAGES[0].baseHp,
    bossSpawned: false,
    bossToastT: 0,
    bossName: '',
    shake: 0,
    paused: false,
    over: null,
    cooldowns: ALLIES.map(() => 0),
    units: [],
    fx: [],
    deployed: 0,
    defeated: 0,
  };

  function workerInfo() {
    const tier = WORKER_TIERS[G.workerLv];
    const bs = baseStats(P);
    return {
      max: Math.round(tier.max * bs.workerMult),
      rate: tier.rate * bs.workerMult,
      cost: tier.cost,
      isMax: tier.cost === 0,
    };
  }

  function startStage(idx: number, seed?: number) {
    const si = clamp(idx, 0, STAGES.length - 1);
    if (seed != null) src = rng(seed);
    const st = STAGES[si];
    const bs = baseStats(P);
    G.mode = 'battle';
    G.stageIdx = si;
    G.stage = st;
    G.t = 0;
    G.workerLv = 0;
    G.cash = Math.min(workerInfo().max, 180);
    G.cannon = 30;
    G.allyHp = bs.fortMaxHp;
    G.allyMax = bs.fortMaxHp;
    G.enemyHp = st.baseHp;
    G.enemyMax = st.baseHp;
    G.bossSpawned = false;
    G.bossToastT = 0;
    G.bossName = '';
    G.shake = 0;
    G.paused = false;
    G.over = null;
    G.cooldowns = ALLIES.map(() => 0);
    G.units = [];
    G.fx = [];
    G.deployed = 0;
    G.defeated = 0;
    spawnIdx = 0;
    nextLoopT = 18;
    emit({ type: 'hud' });
  }

  function toMenu() {
    G.mode = 'menu';
    G.paused = false;
    G.over = null;
    emit({ type: 'hud' });
  }

  function spawnAlly(slotIdx: number): boolean {
    if (G.mode !== 'battle' || G.over || G.paused) return false;
    const def = ALLIES[slotIdx];
    if (!def || !allyUnlocked(P, def.id)) return false;
    if (G.cooldowns[slotIdx] > 0 || G.cash < def.cost) return false;
    const st = unitStats(P, def.id);
    G.cash -= def.cost;
    G.cooldowns[slotIdx] = def.cd;
    G.deployed++;
    G.units.push({
      uid: nextUid++,
      side: 'ally',
      id: def.id,
      name: st.name,
      spr: def.spr,
      evolved: st.evolved,
      x: ALLY_BASE_X - 24,
      y: GROUND_Y + (rnd() * 14 - 7),
      hp: st.hp,
      maxHp: st.hp,
      atk: st.atk,
      range: def.range,
      speed: def.speed,
      atkRate: def.atkRate,
      windupDur: def.windup,
      area: def.area,
      strongVs: def.strongVs,
      reward: 0,
      kbMax: def.kb,
      kbDone: 0,
      atkCd: 0.2,
      anim: rnd() * 6,
      windup: 0,
      kbT: 0,
      hitT: 0,
      size: def.size * (st.evolved ? 1.07 : 1),
      color: def.color,
      accent: def.accent,
    });
    G.fx.push({ type: 'puff', x: ALLY_BASE_X - 24, y: GROUND_Y - 14, t: 0, life: 0.34, color: def.accent });
    emit({ type: 'sfx', n: 'deploy' });
    emit({ type: 'hud' });
    return true;
  }

  function spawnEnemy(typeKey: EnemyId, scale = 1) {
    const def = ENEMIES[typeKey];
    const hp = Math.round(def.hp * scale);
    const atk = Math.round(def.atk * scale);
    G.units.push({
      uid: nextUid++,
      side: 'enemy',
      id: def.id,
      name: def.name,
      spr: def.spr,
      evolved: false,
      x: ENEMY_BASE_X + 26,
      y: GROUND_Y + (rnd() * 14 - 7),
      hp,
      maxHp: hp,
      atk,
      range: def.range,
      speed: def.speed,
      atkRate: def.atkRate,
      windupDur: def.windup,
      area: def.area,
      trait: def.trait,
      flying: def.flying,
      boss: def.boss,
      reward: def.reward,
      kbMax: def.kb,
      kbDone: 0,
      atkCd: 0.25,
      anim: rnd() * 6,
      windup: 0,
      kbT: 0,
      hitT: 0,
      size: def.size,
      color: def.color,
      accent: def.accent,
    });
    if (def.boss) {
      G.shake = 0.45;
      G.bossToastT = 2.6;
      G.bossName = def.name;
      G.fx.push({ type: 'wave', x: ENEMY_BASE_X + 36, y: GROUND_Y - 40, r: 22, maxR: 430, t: 0, life: 0.55, color: '#ef4444' });
      for (const u of G.units) {
        if (u.side === 'ally' && u.x < 570) {
          u.kbT = 0.42;
          u.windup = 0;
        }
      }
      emit({ type: 'boss', name: def.name });
      emit({ type: 'sfx', n: 'boss' });
    }
  }

  function upgradeWorker(): boolean {
    if (G.mode !== 'battle' || G.over || G.paused) return false;
    const wi = workerInfo();
    if (wi.isMax || G.cash < wi.cost) return false;
    G.cash -= wi.cost;
    G.workerLv++;
    G.fx.push({ type: 'text', x: ALLY_BASE_X - 24, y: GROUND_Y - 100, txt: `WORKER Lv.${G.workerLv + 1}!`, color: '#f59e0b', t: 0, life: 1.0 });
    emit({ type: 'sfx', n: 'upgrade' });
    emit({ type: 'hud' });
    return true;
  }

  function fireCannon(): boolean {
    if (G.mode !== 'battle' || G.over || G.paused || G.cannon < 100) return false;
    const bs = baseStats(P);
    G.cannon = 0;
    G.shake = 0.32;
    G.fx.push({ type: 'beam', x: ALLY_BASE_X - 32, y: GROUND_Y - 52, t: 0, life: 0.55, color: '#f59e0b' });
    let hits = 0;
    for (const u of G.units) {
      if (u.side === 'enemy' && u.x > ENEMY_BASE_X + 18) {
        u.hp -= bs.cannonDmg;
        u.kbT = 0.44;
        u.hitT = 0.18;
        u.windup = 0;
        hits++;
      }
    }
    G.fx.push({ type: 'text', x: 480, y: GROUND_Y - 125, txt: hits ? `DUST BATH BLAST! (${hits})` : 'DUST BATH BLAST!', color: '#f59e0b', t: 0, life: 1.1 });
    emit({ type: 'sfx', n: 'cannon' });
    emit({ type: 'hud' });
    return true;
  }

  function damageUnit(target: Unit, rawDmg: number, attacker: Unit) {
    let dmg = rawDmg;
    if (attacker.side === 'ally' && attacker.strongVs && target.trait === attacker.strongVs) {
      dmg = Math.round(dmg * (attacker.strongVs === 'boss' ? 1.35 : 1.5));
    }
    target.hp -= dmg;
    target.hitT = 0.14;
    G.fx.push({ type: 'spark', x: target.x, y: target.y - 26 * target.size, t: 0, life: 0.25, color: attacker.side === 'ally' ? '#fbbf24' : '#f87171' });
    const nextKb = target.maxHp * (1 - (target.kbDone + 1) / target.kbMax);
    if (target.hp > 0 && target.kbDone < target.kbMax - 1 && target.hp <= nextKb) {
      target.kbDone++;
      target.kbT = 0.36;
      target.windup = 0;
      G.fx.push({ type: 'text', x: target.x, y: target.y - 52 * target.size, txt: 'KB!', color: '#38bdf8', t: 0, life: 0.55 });
      emit({ type: 'sfx', n: 'kb' });
    }
  }

  function settle(won: boolean) {
    G.over = won ? 'win' : 'lose';
    const st = G.stage;
    const bs = baseStats(P);
    if (!won) {
      const consolation = Math.round(st.pelletReward * 0.25 * bs.pelletMult);
      P.pellets += consolation;
      emit({ type: 'sfx', n: 'lose' });
      emit({ type: 'save' });
      emit({ type: 'result', won: false, stageIdx: G.stageIdx, pellets: consolation, firstClear: false, treasure: 0, newTreasure: false, unlockedUnit: null });
      return;
    }

    const firstClear = !P.cleared[st.id];
    P.cleared[st.id] = true;
    const pellets = Math.round((st.pelletReward + (firstClear ? st.firstClearBonus : 0)) * bs.pelletMult);
    P.pellets += pellets;

    // Treasure roll: higher chance on healthy fort, never downgrades an owned treasure
    const hpRatio = G.allyHp / G.allyMax;
    const roll = rnd();
    const rolled: TreasureTier = hpRatio >= 0.85 && roll < 0.55 ? 3 : roll < 0.45 ? 3 : roll < 0.78 ? 2 : 1;
    const prevT = P.treasures[st.id] || 0;
    const newTreasure = rolled > prevT;
    if (newTreasure) P.treasures[st.id] = rolled;

    const unlocked = firstClear ? (ALLIES.find((a) => a.unlockStage === G.stageIdx + 1)?.id ?? null) : null;
    emit({ type: 'sfx', n: 'win' });
    emit({ type: 'save' });
    emit({ type: 'result', won: true, stageIdx: G.stageIdx, pellets, firstClear, treasure: rolled, newTreasure, unlockedUnit: unlocked });
  }

  function step(dt: number) {
    if (G.mode !== 'battle' || G.over || G.paused) return;
    G.t += dt;

    const wi = workerInfo();
    const bs = baseStats(P);
    G.cash = Math.min(wi.max, G.cash + wi.rate * dt);
    G.cannon = Math.min(100, G.cannon + bs.cannonRate * dt);
    for (let i = 0; i < G.cooldowns.length; i++) {
      if (G.cooldowns[i] > 0) G.cooldowns[i] = Math.max(0, G.cooldowns[i] - dt);
    }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt);
    if (G.bossToastT > 0) G.bossToastT = Math.max(0, G.bossToastT - dt);

    // Scripted + looping enemy spawns
    while (spawnIdx < G.stage.spawns.length && G.t >= G.stage.spawns[spawnIdx].t) {
      const sp = G.stage.spawns[spawnIdx++];
      spawnEnemy(sp.type, sp.scale ?? 1);
    }
    if (G.t >= nextLoopT) {
      const pool = G.stage.loopPool;
      spawnEnemy(pool[Math.floor(rnd() * pool.length)], G.stage.loopScale ?? 1);
      nextLoopT = G.t + G.stage.loopEvery;
    }

    // Boss trigger
    if (!G.bossSpawned && G.stage.bossType && G.stage.bossAtRatio != null && G.enemyHp <= G.enemyMax * G.stage.bossAtRatio) {
      G.bossSpawned = true;
      spawnEnemy(G.stage.bossType, G.stage.bossScale ?? 1);
    }

    // Step units
    for (const u of G.units) {
      u.anim += dt * 7;
      if (u.hitT > 0) u.hitT = Math.max(0, u.hitT - dt);
      if (u.atkCd > 0) u.atkCd = Math.max(0, u.atkCd - dt);

      if (u.kbT > 0) {
        u.kbT = Math.max(0, u.kbT - dt);
        const pushDir = u.side === 'ally' ? 1 : -1;
        u.x = clamp(u.x + pushDir * 155 * dt, ENEMY_BASE_X + 14, ALLY_BASE_X - 14);
        continue;
      }

      const dir = u.side === 'ally' ? -1 : 1;
      const targets: Unit[] = [];
      for (const o of G.units) {
        if (o.side === u.side || o.hp <= 0 || o.kbT > 0) continue;
        const dist = (o.x - u.x) * dir;
        if (dist >= -18 && dist <= u.range) targets.push(o);
      }
      const distBase = u.side === 'ally' ? u.x - (ENEMY_BASE_X + 24) : (ALLY_BASE_X - 24) - u.x;
      const canHitBase = distBase <= u.range;

      if (targets.length > 0 || canHitBase) {
        if (u.windup > 0) {
          u.windup -= dt;
          if (u.windup <= 0) {
            let hitSomething = false;
            if (u.area) {
              for (const tg of targets) { damageUnit(tg, u.atk, u); hitSomething = true; }
              if (canHitBase) {
                if (u.side === 'ally') G.enemyHp = Math.max(0, G.enemyHp - u.atk);
                else G.allyHp = Math.max(0, G.allyHp - u.atk);
                hitSomething = true;
              }
              if (u.id === 'dora') {
                G.shake = Math.max(G.shake, 0.16);
                G.fx.push({ type: 'shock', x: u.x - 56, y: u.y - 20, t: 0, life: 0.35, color: '#f59e0b' });
              } else if (u.id === 'enzo') {
                G.fx.push({ type: 'shock', x: u.x - 38, y: u.y - 20, t: 0, life: 0.28, color: '#a78bfa' });
              } else if (u.id === 'kopi') {
                G.fx.push({ type: 'shock', x: u.x - 26, y: u.y - 22, t: 0, life: 0.24, color: '#38bdf8' });
              }
            } else {
              if (targets.length > 0) {
                targets.sort((a, b) => Math.abs(a.x - u.x) - Math.abs(b.x - u.x));
                damageUnit(targets[0], u.atk, u);
                hitSomething = true;
                if (u.id === 'tupai') {
                  G.fx.push({ type: 'acorn', x: u.x - 10, y: u.y - 30, x1: targets[0].x, y1: targets[0].y - 22, t: 0, life: 0.18, color: '#d97706' });
                }
              } else if (canHitBase) {
                if (u.side === 'ally') G.enemyHp = Math.max(0, G.enemyHp - u.atk);
                else G.allyHp = Math.max(0, G.allyHp - u.atk);
                hitSomething = true;
                G.fx.push({ type: 'spark', x: u.side === 'ally' ? ENEMY_BASE_X + 20 : ALLY_BASE_X - 20, y: GROUND_Y - 42, t: 0, life: 0.22, color: '#fbbf24' });
              }
            }
            if (hitSomething) emit({ type: 'sfx', n: 'hit' });
            u.atkCd = u.atkRate;
          }
        } else if (u.atkCd <= 0) {
          u.windup = u.windupDur;
        }
      } else {
        u.windup = 0;
        u.x = clamp(u.x + dir * u.speed * dt, ENEMY_BASE_X + 14, ALLY_BASE_X - 14);
      }
    }

    // Remove defeated units and award cash
    const alive: Unit[] = [];
    for (const u of G.units) {
      if (u.hp <= 0) {
        G.fx.push({ type: 'soul', x: u.x, y: u.y - 24, t: 0, life: 0.85, color: u.side === 'enemy' ? '#fde047' : '#e2e8f0' });
        if (u.side === 'enemy') {
          G.defeated++;
          G.cash = Math.min(wi.max, G.cash + u.reward);
          G.fx.push({ type: 'text', x: u.x, y: u.y - 46, txt: `+¢${u.reward}`, color: '#22c55e', t: 0, life: 0.8 });
          emit({ type: 'sfx', n: 'coin' });
        }
      } else {
        alive.push(u);
      }
    }
    G.units = alive;

    // Step FX
    for (const f of G.fx) f.t += dt;
    G.fx = G.fx.filter((f) => f.t < f.life);

    if (G.enemyHp <= 0) settle(true);
    else if (G.allyHp <= 0) settle(false);
  }

  let acc = 0;
  function advance(dt: number) {
    if (G.mode !== 'battle' || G.paused || G.over) { acc = 0; return; }
    acc += dt * P.speed;
    while (acc >= 1 / 60) {
      step(1 / 60);
      acc -= 1 / 60;
    }
  }

  /* ---------- meta shop upgrades ---------- */
  function upgradeUnit(id: AllyId): boolean {
    if (!allyUnlocked(P, id)) return false;
    const cur = P.unitLv[id] || 1;
    if (cur >= UNIT_MAX_LV) return false;
    const cost = UNIT_UPGRADE_COST(id, cur);
    if (P.pellets < cost) return false;
    P.pellets -= cost;
    P.unitLv[id] = cur + 1;
    emit({ type: 'sfx', n: 'upgrade' });
    emit({ type: 'save' });
    emit({ type: 'hud' });
    return true;
  }

  function upgradeBase(id: BaseUpId): boolean {
    const def = BASE_UPGRADES.find((b) => b.id === id);
    if (!def) return false;
    const cur = P.baseLv[id] || 1;
    if (cur >= def.maxLv) return false;
    const cost = BASE_UPGRADE_COST(id, cur);
    if (P.pellets < cost) return false;
    P.pellets -= cost;
    P.baseLv[id] = cur + 1;
    emit({ type: 'sfx', n: 'upgrade' });
    emit({ type: 'save' });
    emit({ type: 'hud' });
    return true;
  }

  function setSpeed(s: 1 | 2) { P.speed = s; emit({ type: 'save' }); emit({ type: 'hud' }); }
  function setSound(on: boolean) { P.sound = on; emit({ type: 'save' }); emit({ type: 'hud' }); }
  function setPaused(on: boolean) { G.paused = on; emit({ type: 'hud' }); }
  function resetSave() {
    const sound = P.sound;
    Object.assign(P, freshSave(), { sound });
    emit({ type: 'save' });
    emit({ type: 'hud' });
  }

  function snapshot() {
    const wi = workerInfo();
    return {
      mode: G.mode,
      stageIdx: G.stageIdx,
      stageId: G.stage.id,
      t: G.t,
      cash: Math.floor(G.cash),
      maxCash: wi.max,
      workerLv: G.workerLv,
      workerCost: wi.cost,
      cannon: Math.floor(G.cannon),
      allyHp: G.allyHp,
      allyMax: G.allyMax,
      enemyHp: G.enemyHp,
      enemyMax: G.enemyMax,
      bossSpawned: G.bossSpawned,
      over: G.over,
      paused: G.paused,
      units: G.units.length,
      allies: G.units.filter((u) => u.side === 'ally').length,
      enemies: G.units.filter((u) => u.side === 'enemy').length,
      pellets: P.pellets,
    };
  }

  return {
    G, P, events,
    workerInfo, startStage, toMenu, spawnAlly, upgradeWorker, fireCannon,
    step, advance, upgradeUnit, upgradeBase, setSpeed, setSound, setPaused, resetSave, snapshot,
  };
}
