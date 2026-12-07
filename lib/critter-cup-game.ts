/**
 * Critter Cup: Rodent Rumble — Pure Deterministic Zero-DOM Auto-Battler Engine
 *
 * - 6 Shop Tiers unlocking across a 10-Round Championship Cup + Endless Mode
 * - 24 unique rodent fighters (Dora, Enzo, Master Yuzu, Pygmy Spike, Sugar Glider,
 *   Pip Mortar, Kopi Gerbil, DJ Wheek, Captain Marmot, Mochi Bunny, Red Fox, Lord Iron-Beak
 *   and their ascended variants) with Lv.1 ★ -> Lv.2 ★★ -> Lv.3 ★★★ Golden Evolutions
 * - 12 Snacks & Equippable Battle Perks (Cedar Shield, Velvet Dust, Chili Splash, Quill Cloak)
 * - 6 Team Synergies (Chinchilla Duo, Onsen Zen, Spiky Vanguard, Aero Snipers, Kopi Rush, Royal Crown)
 * - Freeze Shop slots, duplicate merging (shop->squad & squad->squad), bonus tier-up recruits,
 *   and deterministic choreographed BattleStep[] playback for the 60fps painted Canvas arena.
 */

export type CritterArtId =
  | 'dora'
  | 'enzo'
  | 'capybara'
  | 'hedgehog'
  | 'glider'
  | 'hamster'
  | 'gerbil'
  | 'guineapig'
  | 'marmot'
  | 'mochi'
  | 'fox'
  | 'condor';

export type SynergyId =
  | 'chinchilla'
  | 'onsen'
  | 'vanguard'
  | 'aero'
  | 'rush'
  | 'royal';

export type BattlePerk = 'shield' | 'dodge' | 'chili' | 'thorns';

export type TriggerKind =
  | 'start-buff-ahead'
  | 'start-snipe-back'
  | 'start-snipe-front'
  | 'start-buff-all'
  | 'ally-hurt-fury'
  | 'ally-ahead-heal'
  | 'hurt-thorns'
  | 'before-atk-buff'
  | 'faint-splash'
  | 'faint-buff-all'
  | 'end-turn-gold'
  | 'end-turn-buff'
  | 'front-fortify';

export interface FighterDef {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  art: CritterArtId;
  synergies: SynergyId[];
  atk: number;
  hp: number;
  accent: string;
  trigger: TriggerKind;
  power: number; // Base magnitude scaled by unit level (1x / 2x / 3x)
  desc: string;
}

export interface SnackDef {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  cost: number;
  icon: string;
  kind: 'stat' | 'perk' | 'xp' | 'team-stat';
  atk?: number;
  hp?: number;
  xp?: number;
  perk?: BattlePerk;
  desc: string;
}

export interface FighterUnit {
  uid: number;
  defId: string;
  name: string;
  tier: number;
  art: CritterArtId;
  synergies: SynergyId[];
  accent: string;
  atk: number;
  hp: number;
  maxHp: number;
  lv: 1 | 2 | 3;
  xp: number; // 0..1 = Lv.1, 2..4 = Lv.2, 5 = Lv.3 MAX
  perk: BattlePerk | null;
  trigger: TriggerKind;
  power: number;
  desc: string;
}

export interface ShopUnitSlot {
  unit: FighterUnit | null;
  frozen: boolean;
  bonus?: boolean;
}

export interface ShopSnackSlot {
  snack: SnackDef | null;
  frozen: boolean;
}

export interface SynergyStatus {
  id: SynergyId;
  name: string;
  count: number;
  threshold: number;
  active: boolean;
  tier2: boolean;
  desc: string;
}

export interface RivalWaveDef {
  round: number;
  name: string;
  subtitle: string;
  arenaTheme: 'courtyard' | 'lantern' | 'canyon' | 'storm' | 'skydome';
  units: Array<{
    defId: string;
    lv?: 1 | 2 | 3;
    bonusAtk?: number;
    bonusHp?: number;
    perk?: BattlePerk;
  }>;
}

export interface UnitSnap {
  uid: number;
  defId: string;
  name: string;
  art: CritterArtId;
  accent: string;
  atk: number;
  hp: number;
  maxHp: number;
  lv: 1 | 2 | 3;
  perk: BattlePerk | null;
}

export type BattleStepKind =
  | 'intro'
  | 'synergy'
  | 'skill'
  | 'projectile'
  | 'clash'
  | 'ko'
  | 'advance'
  | 'outcome';

export interface BattleStep {
  kind: BattleStepKind;
  actorSide?: 'player' | 'enemy';
  actorIdx?: number;
  targetSide?: 'player' | 'enemy';
  targetIdx?: number;
  projectileStyle?: 'frost' | 'acorn' | 'bolt' | 'quill' | 'steam' | 'gale';
  color?: string;
  badgePlayer?: string;
  badgeEnemy?: string;
  badgeTarget?: string;
  dmgToEnemy?: number;
  dmgToPlayer?: number;
  blockedEnemy?: boolean;
  blockedPlayer?: boolean;
  dodgedEnemy?: boolean;
  dodgedPlayer?: boolean;
  label: string;
  player: Array<UnitSnap | null>;
  enemy: Array<UnitSnap | null>;
  winner?: 'player' | 'enemy' | 'draw';
}

export interface BattleRecord {
  round: number;
  waveName: string;
  arenaTheme: RivalWaveDef['arenaTheme'];
  steps: BattleStep[];
  winner: 'player' | 'enemy' | 'draw';
}

export type GamePhase = 'TITLE' | 'PREP' | 'BATTLE' | 'CUP_WIN' | 'RUN_OVER';

export interface CritterCupSave {
  cupsWon: number;
  bestWins: number;
  bestEndlessRound: number;
  totalBattles: number;
  goldenCodex: string[]; // defIds evolved to Lv.3 ★★★
  championCodex: string[]; // defIds that won a 10-trophy Cup
}

export interface CritterCupGame {
  seed: number;
  rngState: number;
  uidSeq: number;
  phase: GamePhase;
  endless: boolean;
  round: number;
  wins: number;
  targetWins: number;
  hearts: number;
  maxHearts: number;
  acorns: number;
  squad: Array<FighterUnit | null>; // Index 0 = Frontline, Index 4 = Backline
  shopUnits: ShopUnitSlot[];
  shopSnacks: ShopSnackSlot[];
  lastBattle: BattleRecord | null;
  statusMessage: string;
  mergesThisRun: number;
}

export const SAVE_KEY = 'critter-cup-v1';
export const MAX_SQUAD = 5;
export const UNIT_COST = 3;
export const ROLL_COST = 1;
export const BASE_ROUND_ACORNS = 10;

export const SYNERGY_META: Record<
  SynergyId,
  { name: string; threshold: number; tier2At: number; desc: string }
> = {
  chinchilla: {
    name: 'Chinchilla Duo',
    threshold: 2,
    tier2At: 3,
    desc: 'Start: Chinchillas gain +2/+2 (+4/+4 at 3).',
  },
  onsen: {
    name: 'Onsen Zen',
    threshold: 2,
    tier2At: 3,
    desc: 'Start: Squad gains +3 HP (+6 HP at 3) & warm steam glow.',
  },
  vanguard: {
    name: 'Spiky Vanguard',
    threshold: 2,
    tier2At: 3,
    desc: 'Start: Frontline gains Cedar Shield (+4 HP at 3).',
  },
  aero: {
    name: 'Aero Snipers',
    threshold: 2,
    tier2At: 3,
    desc: 'Aero snipes & splash bombs deal +2 (+4 at 3) bonus damage.',
  },
  rush: {
    name: 'Kopi Rush',
    threshold: 2,
    tier2At: 3,
    desc: 'Start: Rush teammates gain +2 ATK (+4 ATK at 3).',
  },
  royal: {
    name: 'Royal Crown',
    threshold: 2,
    tier2At: 3,
    desc: 'Start: Entire squad gains +2/+2 (+5/+5 at 3).',
  },
};

export const FIGHTER_DEFS: FighterDef[] = [
  // ==================== TIER 1 ====================
  {
    id: 'pip-scout',
    name: 'Pip Mortar',
    tier: 1,
    art: 'hamster',
    synergies: ['aero'],
    atk: 3,
    hp: 3,
    accent: '#ffcb6b',
    trigger: 'faint-splash',
    power: 3,
    desc: 'Faint: Lobs cheek-acorn dealing 3/6/9 splash damage to front foe.',
  },
  {
    id: 'mochi-hop',
    name: 'Mochi Hop',
    tier: 1,
    art: 'mochi',
    synergies: ['rush'],
    atk: 3,
    hp: 4,
    accent: '#ff8a80',
    trigger: 'end-turn-gold',
    power: 1,
    desc: 'End of Prep: Stashes +1/+2/+3 bonus Acorns for next round.',
  },
  {
    id: 'spike-kit',
    name: 'Pygmy Spike',
    tier: 1,
    art: 'hedgehog',
    synergies: ['vanguard'],
    atk: 2,
    hp: 5,
    accent: '#ff9466',
    trigger: 'hurt-thorns',
    power: 2,
    desc: 'Hurt: Fires 2/4/6 quill thorns straight back at the attacker.',
  },
  {
    id: 'yuzu-pup',
    name: 'Onsen Capy',
    tier: 1,
    art: 'capybara',
    synergies: ['onsen'],
    atk: 2,
    hp: 5,
    accent: '#ffe066',
    trigger: 'ally-ahead-heal',
    power: 2,
    desc: 'Ally Ahead Hurt: Restores +2/+4/+6 HP with warm yuzu steam.',
  },

  // ==================== TIER 2 ====================
  {
    id: 'dora-velvet',
    name: 'Dora Ribbon',
    tier: 2,
    art: 'dora',
    synergies: ['chinchilla'],
    atk: 4,
    hp: 5,
    accent: '#ff8ec0',
    trigger: 'start-buff-ahead',
    power: 2,
    desc: 'Start: Grants ally ahead +2/+2 (scales w/ Lv) & Velvet Dodge.',
  },
  {
    id: 'enzo-brawler',
    name: 'Enzo Brawler',
    tier: 2,
    art: 'enzo',
    synergies: ['chinchilla'],
    atk: 5,
    hp: 5,
    accent: '#66e8ff',
    trigger: 'ally-hurt-fury',
    power: 2,
    desc: 'Any Ally Hurt: Gains +2/+4/+6 ATK with surging brawler aura.',
  },
  {
    id: 'kopi-spark',
    name: 'Kopi Gerbil',
    tier: 2,
    art: 'gerbil',
    synergies: ['rush'],
    atk: 5,
    hp: 3,
    accent: '#6ef3ff',
    trigger: 'start-snipe-front',
    power: 3,
    desc: 'Start: Zaps front enemy for 3/6/9 instant espresso-bolt damage.',
  },
  {
    id: 'glider-dart',
    name: 'Sugar Glider',
    tier: 2,
    art: 'glider',
    synergies: ['aero'],
    atk: 4,
    hp: 4,
    accent: '#8ef5c8',
    trigger: 'start-snipe-back',
    power: 3,
    desc: 'Start: Snipes enemy backline for 3/6/9 frost-dart damage.',
  },

  // ==================== TIER 3 ====================
  {
    id: 'master-yuzu',
    name: 'Master Yuzu',
    tier: 3,
    art: 'capybara',
    synergies: ['onsen'],
    atk: 4,
    hp: 8,
    accent: '#ffe066',
    trigger: 'ally-ahead-heal',
    power: 4,
    desc: 'Ally Ahead Hurt: Restores +4/+8/+12 HP with golden onsen steam.',
  },
  {
    id: 'dj-wheek',
    name: 'DJ Wheek',
    tier: 3,
    art: 'guineapig',
    synergies: ['rush'],
    atk: 4,
    hp: 6,
    accent: '#c59cff',
    trigger: 'before-atk-buff',
    power: 2,
    desc: 'Before Front Clash: Drops a sonic beat giving front ally +2/+4/+6 ATK.',
  },
  {
    id: 'capt-marmot',
    name: 'Capt. Marmot',
    tier: 3,
    art: 'marmot',
    synergies: ['vanguard'],
    atk: 4,
    hp: 9,
    accent: '#e0a958',
    trigger: 'front-fortify',
    power: 3,
    desc: 'Start: Fortifies self with Cedar Shield & +3/+6/+9 bonus HP.',
  },
  {
    id: 'pip-bomber',
    name: 'Acorn Bomber',
    tier: 3,
    art: 'hamster',
    synergies: ['aero'],
    atk: 5,
    hp: 5,
    accent: '#ffb84d',
    trigger: 'faint-splash',
    power: 6,
    desc: 'Faint: Detonates mega acorn for 6/12/18 damage to front enemy.',
  },

  // ==================== TIER 4 ====================
  {
    id: 'dora-mirage',
    name: 'Dora Mirage',
    tier: 4,
    art: 'dora',
    synergies: ['chinchilla', 'onsen'],
    atk: 6,
    hp: 7,
    accent: '#ff75b5',
    trigger: 'start-buff-all',
    power: 2,
    desc: 'Start: Twirls silk ribbons giving entire squad +2/+2 (x Lv).',
  },
  {
    id: 'enzo-meteor',
    name: 'Enzo Meteor',
    tier: 4,
    art: 'enzo',
    synergies: ['chinchilla', 'vanguard'],
    atk: 7,
    hp: 8,
    accent: '#4de3ff',
    trigger: 'ally-hurt-fury',
    power: 4,
    desc: 'Any Ally Hurt: Powers up +4/+8/+12 ATK for a meteor slam.',
  },
  {
    id: 'iron-quill',
    name: 'Iron-Quill',
    tier: 4,
    art: 'hedgehog',
    synergies: ['vanguard'],
    atk: 5,
    hp: 10,
    accent: '#ff7043',
    trigger: 'hurt-thorns',
    power: 5,
    desc: 'Hurt: Unleashes 5/10/15 piercing iron-quill thorns at attacker.',
  },
  {
    id: 'glider-frost',
    name: 'Glacier Glider',
    tier: 4,
    art: 'glider',
    synergies: ['aero'],
    atk: 6,
    hp: 6,
    accent: '#6bf7e6',
    trigger: 'start-snipe-back',
    power: 6,
    desc: 'Start: Fires glacial spear at enemy backline for 6/12/18 damage.',
  },

  // ==================== TIER 5 ====================
  {
    id: 'fox-trickster',
    name: 'Red Fox Ace',
    tier: 5,
    art: 'fox',
    synergies: ['rush'],
    atk: 9,
    hp: 7,
    accent: '#ff6b4a',
    trigger: 'start-snipe-front',
    power: 7,
    desc: 'Start: Ambush slash hits enemy frontline for 7/14/21 damage.',
  },
  {
    id: 'onsen-elder',
    name: 'Yuzu Sensei',
    tier: 5,
    art: 'capybara',
    synergies: ['onsen', 'royal'],
    atk: 6,
    hp: 11,
    accent: '#ffe678',
    trigger: 'end-turn-buff',
    power: 2,
    desc: 'End of Prep: Permanently trains entire squad +2/+2 (x Lv)!',
  },
  {
    id: 'mochi-champ',
    name: 'Mochi Master',
    tier: 5,
    art: 'mochi',
    synergies: ['rush', 'royal'],
    atk: 8,
    hp: 8,
    accent: '#ff7066',
    trigger: 'before-atk-buff',
    power: 4,
    desc: 'Before Front Clash: Grants front ally +4/+8/+12 ATK.',
  },
  {
    id: 'marmot-paladin',
    name: 'Paladin Marmot',
    tier: 5,
    art: 'marmot',
    synergies: ['vanguard', 'royal'],
    atk: 7,
    hp: 13,
    accent: '#f5be4f',
    trigger: 'faint-buff-all',
    power: 4,
    desc: 'Faint: Rallies all surviving teammates for +4/+4 (x Lv)!',
  },

  // ==================== TIER 6 ====================
  {
    id: 'golden-dora',
    name: 'Golden Dora',
    tier: 6,
    art: 'dora',
    synergies: ['chinchilla', 'royal'],
    atk: 9,
    hp: 10,
    accent: '#ffe066',
    trigger: 'start-buff-all',
    power: 4,
    desc: 'Start: Golden Ribbon Blessing grants entire squad +4/+4 (x Lv)!',
  },
  {
    id: 'apex-enzo',
    name: 'Apex Enzo',
    tier: 6,
    art: 'enzo',
    synergies: ['chinchilla', 'royal'],
    atk: 11,
    hp: 11,
    accent: '#7cf3ff',
    trigger: 'front-fortify',
    power: 7,
    desc: 'Start: Gains Cedar Shield & +7/+14/+21 HP champion surge!',
  },
  {
    id: 'sky-condor',
    name: 'Lord Iron-Beak',
    tier: 6,
    art: 'condor',
    synergies: ['aero', 'royal'],
    atk: 12,
    hp: 10,
    accent: '#ff8a4c',
    trigger: 'start-snipe-back',
    power: 10,
    desc: 'Start: Gale-Wing dive blasts enemy backline for 10/20/30 damage!',
  },
  {
    id: 'dj-supernova',
    name: 'DJ Supernova',
    tier: 6,
    art: 'guineapig',
    synergies: ['rush', 'royal'],
    atk: 9,
    hp: 10,
    accent: '#d6a4ff',
    trigger: 'faint-buff-all',
    power: 6,
    desc: 'Faint: Drops golden encore giving surviving allies +6/+6 (x Lv)!',
  },
];

export const FIGHTER_BY_ID: Record<string, FighterDef> = Object.fromEntries(
  FIGHTER_DEFS.map((f) => [f.id, f]),
);

export const SNACK_DEFS: SnackDef[] = [
  {
    id: 'apple-acorn',
    name: 'Andean Acorn',
    tier: 1,
    cost: 2,
    icon: '🌰',
    kind: 'stat',
    atk: 2,
    hp: 1,
    desc: 'Give ally +2 ATK / +1 HP permanently.',
  },
  {
    id: 'honey-herb',
    name: 'Honey Herb',
    tier: 1,
    cost: 2,
    icon: '🌿',
    kind: 'stat',
    atk: 1,
    hp: 2,
    desc: 'Give ally +1 ATK / +2 HP permanently.',
  },
  {
    id: 'yuzu-citrus',
    name: 'Yuzu Citrus',
    tier: 2,
    cost: 3,
    icon: '🍊',
    kind: 'stat',
    atk: 2,
    hp: 2,
    desc: 'Give ally +2 ATK / +2 HP permanently.',
  },
  {
    id: 'kopi-shot',
    name: 'Kopi Espresso',
    tier: 2,
    cost: 2,
    icon: '☕',
    kind: 'stat',
    atk: 3,
    hp: 0,
    desc: 'Give ally +3 ATK permanently.',
  },
  {
    id: 'cedar-shield',
    name: 'Cedar Shield',
    tier: 3,
    cost: 3,
    icon: '🛡️',
    kind: 'perk',
    perk: 'shield',
    desc: 'Equip: Blocks the first hit in battle completely.',
  },
  {
    id: 'velvet-dust',
    name: 'Velvet Dust',
    tier: 3,
    cost: 3,
    icon: '✨',
    kind: 'perk',
    perk: 'dodge',
    desc: 'Equip: Dodges first hit & grants +2 ATK counter.',
  },
  {
    id: 'chili-pepper',
    name: 'Chili Pepper',
    tier: 4,
    cost: 3,
    icon: '🌶️',
    kind: 'perk',
    perk: 'chili',
    desc: 'Equip: Deals 5 splash damage to enemy behind target.',
  },
  {
    id: 'quill-cloak',
    name: 'Quill Cloak',
    tier: 4,
    cost: 3,
    icon: '🦔',
    kind: 'perk',
    perk: 'thorns',
    desc: 'Equip: Reflects 5 quill damage whenever hit.',
  },
  {
    id: 'golden-gourd',
    name: 'Gourd Tea',
    tier: 5,
    cost: 4,
    icon: '🫖',
    kind: 'team-stat',
    atk: 2,
    hp: 2,
    desc: 'Give your ENTIRE squad +2 ATK / +2 HP permanently!',
  },
  {
    id: 'star-cookie',
    name: 'Star Cookie',
    tier: 5,
    cost: 3,
    icon: '⭐',
    kind: 'xp',
    xp: 2,
    desc: 'Grants +2 XP & +2/+2 toward next ★ Evolution!',
  },
  {
    id: 'royal-feast',
    name: 'Royal Feast',
    tier: 6,
    cost: 5,
    icon: '🍱',
    kind: 'team-stat',
    atk: 3,
    hp: 3,
    desc: 'Give your ENTIRE squad +3 ATK / +3 HP permanently!',
  },
  {
    id: 'champion-crown',
    name: 'Gourd Crown',
    tier: 6,
    cost: 5,
    icon: '👑',
    kind: 'stat',
    atk: 5,
    hp: 5,
    perk: 'shield',
    desc: 'Give ally +5 ATK / +5 HP AND Cedar Shield!',
  },
];

export const RIVAL_WAVES: RivalWaveDef[] = [
  {
    round: 1,
    name: 'Cedar Courtyard Rookies',
    subtitle: 'Round 1 · Opening Bout',
    arenaTheme: 'courtyard',
    units: [
      { defId: 'spike-kit', bonusAtk: 0, bonusHp: 0 },
      { defId: 'pip-scout', bonusAtk: 0, bonusHp: 0 },
      { defId: 'yuzu-pup', bonusAtk: 0, bonusHp: 0 },
    ],
  },
  {
    round: 2,
    name: 'Kopi Street Sprinters',
    subtitle: 'Round 2 · Caffeine Clash',
    arenaTheme: 'lantern',
    units: [
      { defId: 'mochi-hop', bonusAtk: 1, bonusHp: 1 },
      { defId: 'kopi-spark', bonusAtk: 0, bonusHp: 1 },
      { defId: 'pip-scout', bonusAtk: 1, bonusHp: 0 },
    ],
  },
  {
    round: 3,
    name: 'Yuzu Steam Disciples',
    subtitle: 'Round 3 · Hot-Spring Duel',
    arenaTheme: 'courtyard',
    units: [
      { defId: 'spike-kit', lv: 2, bonusAtk: 1, bonusHp: 2 },
      { defId: 'yuzu-pup', bonusAtk: 1, bonusHp: 2 },
      { defId: 'glider-dart', bonusAtk: 1, bonusHp: 1 },
      { defId: 'pip-scout', bonusAtk: 1, bonusHp: 1 },
    ],
  },
  {
    round: 4,
    name: 'Velvet Trail Challengers',
    subtitle: 'Round 4 · Quarter-Bracket',
    arenaTheme: 'canyon',
    units: [
      { defId: 'capt-marmot', bonusAtk: 1, bonusHp: 2 },
      { defId: 'enzo-brawler', bonusAtk: 1, bonusHp: 2 },
      { defId: 'dora-velvet', bonusAtk: 1, bonusHp: 1 },
      { defId: 'glider-dart', bonusAtk: 1, bonusHp: 1 },
    ],
  },
  {
    round: 5,
    name: 'DJ Wheek’s Bass Crew',
    subtitle: 'Round 5 · Halfway Cup',
    arenaTheme: 'lantern',
    units: [
      { defId: 'capt-marmot', bonusAtk: 2, bonusHp: 3, perk: 'shield' },
      { defId: 'kopi-spark', lv: 2, bonusAtk: 2, bonusHp: 2 },
      { defId: 'dj-wheek', bonusAtk: 2, bonusHp: 2 },
      { defId: 'pip-bomber', bonusAtk: 2, bonusHp: 1 },
    ],
  },
  {
    round: 6,
    name: 'Canyon Quill Brigade',
    subtitle: 'Round 6 · Thorny Fortress',
    arenaTheme: 'canyon',
    units: [
      { defId: 'iron-quill', bonusAtk: 2, bonusHp: 4, perk: 'thorns' },
      { defId: 'master-yuzu', bonusAtk: 2, bonusHp: 3 },
      { defId: 'glider-frost', bonusAtk: 2, bonusHp: 2 },
      { defId: 'pip-bomber', lv: 2, bonusAtk: 2, bonusHp: 2 },
      { defId: 'dj-wheek', bonusAtk: 2, bonusHp: 2 },
    ],
  },
  {
    round: 7,
    name: 'Red Fox Syndicate',
    subtitle: 'Round 7 · Bandit Ambush',
    arenaTheme: 'storm',
    units: [
      { defId: 'capt-marmot', lv: 2, bonusAtk: 3, bonusHp: 5, perk: 'shield' },
      { defId: 'fox-trickster', bonusAtk: 3, bonusHp: 3, perk: 'dodge' },
      { defId: 'enzo-meteor', bonusAtk: 3, bonusHp: 3 },
      { defId: 'dora-mirage', bonusAtk: 2, bonusHp: 3 },
      { defId: 'glider-frost', bonusAtk: 3, bonusHp: 2 },
    ],
  },
  {
    round: 8,
    name: 'Bellspire Thunder Squad',
    subtitle: 'Round 8 · Semifinals',
    arenaTheme: 'storm',
    units: [
      { defId: 'marmot-paladin', bonusAtk: 4, bonusHp: 6, perk: 'shield' },
      { defId: 'mochi-champ', lv: 2, bonusAtk: 4, bonusHp: 4 },
      { defId: 'fox-trickster', bonusAtk: 4, bonusHp: 4, perk: 'chili' },
      { defId: 'onsen-elder', bonusAtk: 3, bonusHp: 5 },
      { defId: 'dj-wheek', lv: 2, bonusAtk: 3, bonusHp: 4 },
    ],
  },
  {
    round: 9,
    name: 'Golden Gourd Guardians',
    subtitle: 'Round 9 · Penultimate Trial',
    arenaTheme: 'skydome',
    units: [
      { defId: 'apex-enzo', bonusAtk: 5, bonusHp: 7, perk: 'shield' },
      { defId: 'golden-dora', bonusAtk: 4, bonusHp: 6, perk: 'dodge' },
      { defId: 'iron-quill', lv: 2, bonusAtk: 5, bonusHp: 7 },
      { defId: 'onsen-elder', lv: 2, bonusAtk: 4, bonusHp: 6 },
      { defId: 'glider-frost', lv: 2, bonusAtk: 5, bonusHp: 5 },
    ],
  },
  {
    round: 10,
    name: 'Lord Iron-Beak’s Sky-Fleet',
    subtitle: 'Round 10 · CRITTER CUP FINALS',
    arenaTheme: 'skydome',
    units: [
      {
        defId: 'marmot-paladin',
        lv: 2,
        bonusAtk: 6,
        bonusHp: 9,
        perk: 'shield',
      },
      { defId: 'sky-condor', lv: 2, bonusAtk: 6, bonusHp: 8, perk: 'dodge' },
      { defId: 'fox-trickster', lv: 2, bonusAtk: 6, bonusHp: 7, perk: 'chili' },
      { defId: 'dj-supernova', bonusAtk: 5, bonusHp: 7 },
      { defId: 'golden-dora', bonusAtk: 5, bonusHp: 7 },
    ],
  },
];

export function maxShopTierForRound(round: number): 1 | 2 | 3 | 4 | 5 | 6 {
  if (round <= 1) return 1;
  if (round <= 3) return 2;
  if (round <= 5) return 3;
  if (round <= 7) return 4;
  if (round <= 8) return 5;
  return 6;
}

export function unitShopCountForRound(round: number): number {
  if (round <= 2) return 3;
  if (round <= 5) return 4;
  return 5;
}

export function xpToLevel(xp: number): 1 | 2 | 3 {
  if (xp >= 5) return 3;
  if (xp >= 2) return 2;
  return 1;
}

export function freshSave(): CritterCupSave {
  return {
    cupsWon: 0,
    bestWins: 0,
    bestEndlessRound: 0,
    totalBattles: 0,
    goldenCodex: [],
    championCodex: [],
  };
}

export function parseSave(raw: string | null): CritterCupSave | null {
  if (!raw) return null;
  try {
    const d = JSON.parse(raw) as Partial<CritterCupSave>;
    const validIds = new Set(FIGHTER_DEFS.map((f) => f.id));
    const cleanIds = (arr: unknown): string[] =>
      Array.isArray(arr)
        ? [
            ...new Set(
              arr.filter(
                (x): x is string => typeof x === 'string' && validIds.has(x),
              ),
            ),
          ]
        : [];
    return {
      cupsWon: Math.max(0, Math.floor(Number(d.cupsWon) || 0)),
      bestWins: Math.max(0, Math.floor(Number(d.bestWins) || 0)),
      bestEndlessRound: Math.max(
        0,
        Math.floor(Number(d.bestEndlessRound) || 0),
      ),
      totalBattles: Math.max(0, Math.floor(Number(d.totalBattles) || 0)),
      goldenCodex: cleanIds(d.goldenCodex),
      championCodex: cleanIds(d.championCodex),
    };
  } catch {
    return null;
  }
}

export function recordSave(
  prev: CritterCupSave,
  g: CritterCupGame,
  cupCleared = false,
): CritterCupSave {
  const golden = new Set(prev.goldenCodex);
  const champ = new Set(prev.championCodex);
  for (const u of g.squad) {
    if (!u) continue;
    if (u.lv >= 3) golden.add(u.defId);
    if (cupCleared) champ.add(u.defId);
  }
  return {
    cupsWon: prev.cupsWon + (cupCleared ? 1 : 0),
    bestWins: Math.max(prev.bestWins, g.wins),
    bestEndlessRound: Math.max(prev.bestEndlessRound, g.endless ? g.round : 0),
    totalBattles: prev.totalBattles + 1,
    goldenCodex: [...golden],
    championCodex: [...champ],
  };
}

function nextRng(g: CritterCupGame): number {
  g.rngState = (g.rngState + 0x6d2b79f5) | 0;
  let t = Math.imul(g.rngState ^ (g.rngState >>> 15), 1 | g.rngState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function pickFrom<T>(g: CritterCupGame, list: T[]): T {
  return list[Math.floor(nextRng(g) * list.length) % list.length];
}

export function createUnitFromDef(
  g: CritterCupGame,
  def: FighterDef,
  lv: 1 | 2 | 3 = 1,
): FighterUnit {
  const bonus = (lv - 1) * 2;
  return {
    uid: g.uidSeq++,
    defId: def.id,
    name: def.name,
    tier: def.tier,
    art: def.art,
    synergies: [...def.synergies],
    accent: def.accent,
    atk: def.atk + bonus,
    hp: def.hp + bonus,
    maxHp: def.hp + bonus,
    lv,
    xp: lv === 1 ? 0 : lv === 2 ? 2 : 5,
    perk: null,
    trigger: def.trigger,
    power: def.power,
    desc: def.desc,
  };
}

export function rollShop(g: CritterCupGame, preserveFrozen = false): void {
  const maxTier = maxShopTierForRound(g.round);
  const unitPool = FIGHTER_DEFS.filter((f) => f.tier <= maxTier);
  const snackPool = SNACK_DEFS.filter((s) => s.tier <= maxTier);
  const count = unitShopCountForRound(g.round);

  const nextUnits: ShopUnitSlot[] = [];
  for (let i = 0; i < count; i++) {
    const old = g.shopUnits[i];
    if (preserveFrozen && old?.frozen && old.unit) {
      nextUnits.push({ unit: old.unit, frozen: true, bonus: old.bonus });
    } else {
      // Slight bias toward higher newly-unlocked tiers so rounds feel exciting
      const highTier = unitPool.filter(
        (f) => f.tier >= Math.max(1, maxTier - 1),
      );
      const pool =
        highTier.length > 0 && nextRng(g) < 0.62 ? highTier : unitPool;
      nextUnits.push({
        unit: createUnitFromDef(g, pickFrom(g, pool), 1),
        frozen: false,
      });
    }
  }
  g.shopUnits = nextUnits;

  const nextSnacks: ShopSnackSlot[] = [];
  for (let i = 0; i < 2; i++) {
    const old = g.shopSnacks[i];
    if (preserveFrozen && old?.frozen && old.snack) {
      nextSnacks.push({ snack: old.snack, frozen: true });
    } else {
      nextSnacks.push({ snack: pickFrom(g, snackPool), frozen: false });
    }
  }
  g.shopSnacks = nextSnacks;
}

function spawnBonusTierUpRecruit(g: CritterCupGame): void {
  const bonusTier = Math.min(6, maxShopTierForRound(g.round) + 1);
  const pool = FIGHTER_DEFS.filter((f) => f.tier === bonusTier);
  const def = pickFrom(g, pool.length > 0 ? pool : FIGHTER_DEFS);
  const bonusUnit = createUnitFromDef(g, def, 1);
  // Put into first empty shop slot or append bonus slot
  const emptyIdx = g.shopUnits.findIndex((s) => !s.unit);
  if (emptyIdx >= 0) {
    g.shopUnits[emptyIdx] = { unit: bonusUnit, frozen: false, bonus: true };
  } else if (g.shopUnits.length < 6) {
    g.shopUnits.push({ unit: bonusUnit, frozen: false, bonus: true });
  }
}

export function newGame(seed = 12401): CritterCupGame {
  const g: CritterCupGame = {
    seed,
    rngState: seed | 0,
    uidSeq: 1,
    phase: 'TITLE',
    endless: false,
    round: 1,
    wins: 0,
    targetWins: 10,
    hearts: 5,
    maxHearts: 5,
    acorns: BASE_ROUND_ACORNS,
    squad: [null, null, null, null, null],
    shopUnits: [],
    shopSnacks: [],
    lastBattle: null,
    statusMessage: 'Welcome to the Critter Cup! Draft your rodent squad.',
    mergesThisRun: 0,
  };
  rollShop(g, false);
  return g;
}

export function startRun(g: CritterCupGame, seed?: number): void {
  const fresh = newGame(seed ?? g.seed + 37);
  Object.assign(g, fresh);
  g.phase = 'PREP';
  // Give the player Dora & Enzo in Round 1 shop slot 0 & 1? No—even better:
  // start with a friendly starter duo or pure 10-Acorn Round 1 draft!
  // Starting with 10 Acorns + Dora Ribbon & Enzo Brawler available right in Round 1 feels awesome!
  const dora = createUnitFromDef(g, FIGHTER_BY_ID['dora-velvet'], 1);
  const enzo = createUnitFromDef(g, FIGHTER_BY_ID['enzo-brawler'], 1);
  g.squad[0] = enzo;
  g.squad[1] = dora;
  g.acorns = 7; // 2 starter heroes + 7 Acorns left to buy 2 more critters or snacks right away!
  rollShop(g, false);
  g.statusMessage =
    'Round 1 Prep! Dora & Enzo lead your squad—recruit teammates, buy snacks, or hit Fight!';
}

export function computeSynergies(
  squad: Array<FighterUnit | null>,
): SynergyStatus[] {
  const counts: Record<SynergyId, number> = {
    chinchilla: 0,
    onsen: 0,
    vanguard: 0,
    aero: 0,
    rush: 0,
    royal: 0,
  };
  for (const u of squad) {
    if (!u) continue;
    for (const s of u.synergies) {
      counts[s] += 1;
    }
  }
  return (Object.keys(SYNERGY_META) as SynergyId[]).map((id) => {
    const meta = SYNERGY_META[id];
    const count = counts[id];
    return {
      id,
      name: meta.name,
      count,
      threshold: meta.threshold,
      active: count >= meta.threshold,
      tier2: count >= meta.tier2At,
      desc: meta.desc,
    };
  });
}

export function rerollShop(g: CritterCupGame): boolean {
  if (g.phase !== 'PREP' || g.acorns < ROLL_COST) return false;
  g.acorns -= ROLL_COST;
  rollShop(g, true);
  g.statusMessage = 'Shop rerolled! Frozen slots stayed locked.';
  return true;
}

export function toggleFreezeUnit(g: CritterCupGame, shopIdx: number): boolean {
  if (g.phase !== 'PREP') return false;
  const slot = g.shopUnits[shopIdx];
  if (!slot || !slot.unit) return false;
  slot.frozen = !slot.frozen;
  g.statusMessage = slot.frozen
    ? `Froze ${slot.unit.name} for next round.`
    : `Unfroze ${slot.unit.name}.`;
  return true;
}

export function toggleFreezeSnack(g: CritterCupGame, shopIdx: number): boolean {
  if (g.phase !== 'PREP') return false;
  const slot = g.shopSnacks[shopIdx];
  if (!slot || !slot.snack) return false;
  slot.frozen = !slot.frozen;
  g.statusMessage = slot.frozen
    ? `Froze ${slot.snack.name} for next round.`
    : `Unfroze ${slot.snack.name}.`;
  return true;
}

export function buyUnitToSlot(
  g: CritterCupGame,
  shopIdx: number,
  squadIdx: number,
): { ok: boolean; merged?: boolean; leveledUp?: boolean } {
  if (g.phase !== 'PREP') return { ok: false };
  if (squadIdx < 0 || squadIdx >= MAX_SQUAD) return { ok: false };
  const slot = g.shopUnits[shopIdx];
  if (!slot || !slot.unit || g.acorns < UNIT_COST) return { ok: false };

  const incoming = slot.unit;
  const existing = g.squad[squadIdx];

  if (!existing) {
    g.acorns -= UNIT_COST;
    g.squad[squadIdx] = incoming;
    g.shopUnits[shopIdx] = { unit: null, frozen: false };
    g.statusMessage = `Recruited ${incoming.name} into Slot ${squadIdx + 1}!`;
    return { ok: true, merged: false, leveledUp: false };
  }

  // Merge matching defId into higher XP / ★ Evolution!
  if (existing.defId === incoming.defId && existing.lv < 3) {
    g.acorns -= UNIT_COST;
    const prevLv = existing.lv;
    existing.xp = Math.min(5, existing.xp + 1);
    existing.lv = xpToLevel(existing.xp);
    existing.atk = Math.max(existing.atk, incoming.atk) + 1;
    existing.hp = Math.max(existing.hp, incoming.hp) + 1;
    existing.maxHp = existing.hp;
    const leveledUp = existing.lv > prevLv;
    if (leveledUp) {
      existing.atk += 1;
      existing.hp += 2;
      existing.maxHp = existing.hp;
      spawnBonusTierUpRecruit(g);
    }
    g.mergesThisRun += 1;
    g.shopUnits[shopIdx] = { unit: null, frozen: false };
    g.statusMessage = leveledUp
      ? `${existing.name} EVOLVED to Lv.${existing.lv} ${'★'.repeat(existing.lv)}! Bonus next-tier recruit unlocked in shop!`
      : `Merged ${existing.name}! (+1/+1, XP ${existing.xp}/${existing.lv === 1 ? 2 : 5})`;
    return { ok: true, merged: true, leveledUp };
  }

  return { ok: false };
}

export function buySnackForSlot(
  g: CritterCupGame,
  snackIdx: number,
  squadIdx: number,
): boolean {
  if (g.phase !== 'PREP') return false;
  const slot = g.shopSnacks[snackIdx];
  if (!slot || !slot.snack || g.acorns < slot.snack.cost) return false;
  const snack = slot.snack;

  if (snack.kind === 'team-stat') {
    const alive = g.squad.filter((u): u is FighterUnit => u !== null);
    if (alive.length === 0) return false;
    g.acorns -= snack.cost;
    for (const u of alive) {
      u.atk += snack.atk ?? 0;
      u.hp += snack.hp ?? 0;
      u.maxHp = u.hp;
    }
    g.shopSnacks[snackIdx] = { snack: null, frozen: false };
    g.statusMessage = `${snack.icon} ${snack.name} boosted your entire squad +${snack.atk}/+${snack.hp}!`;
    return true;
  }

  if (squadIdx < 0 || squadIdx >= MAX_SQUAD) return false;
  const target = g.squad[squadIdx];
  if (!target) return false;

  g.acorns -= snack.cost;
  if (snack.kind === 'stat') {
    target.atk += snack.atk ?? 0;
    target.hp += snack.hp ?? 0;
    target.maxHp = target.hp;
    if (snack.perk) target.perk = snack.perk;
    g.statusMessage = `${snack.icon} Fed ${snack.name} to ${target.name}!`;
  } else if (snack.kind === 'perk' && snack.perk) {
    target.perk = snack.perk;
    g.statusMessage = `${snack.icon} Equipped ${snack.name} onto ${target.name}!`;
  } else if (snack.kind === 'xp') {
    const prevLv = target.lv;
    target.xp = Math.min(5, target.xp + (snack.xp ?? 2));
    target.lv = xpToLevel(target.xp);
    target.atk += 2;
    target.hp += 2;
    target.maxHp = target.hp;
    if (target.lv > prevLv) {
      spawnBonusTierUpRecruit(g);
      g.statusMessage = `⭐ ${target.name} evolved to Lv.${target.lv} ${'★'.repeat(target.lv)} from Star Cookie!`;
    } else {
      g.statusMessage = `⭐ ${target.name} gained +2 XP & +2/+2!`;
    }
  }
  g.shopSnacks[snackIdx] = { snack: null, frozen: false };
  return true;
}

export function swapOrMergeSquadSlots(
  g: CritterCupGame,
  idxA: number,
  idxB: number,
): { ok: boolean; merged?: boolean; leveledUp?: boolean } {
  if (g.phase !== 'PREP') return { ok: false };
  if (
    idxA < 0 ||
    idxA >= MAX_SQUAD ||
    idxB < 0 ||
    idxB >= MAX_SQUAD ||
    idxA === idxB
  ) {
    return { ok: false };
  }
  const a = g.squad[idxA];
  const b = g.squad[idxB];
  if (a && b && a.defId === b.defId && b.lv < 3) {
    const prevLv = b.lv;
    b.xp = Math.min(5, b.xp + a.xp + 1);
    b.lv = xpToLevel(b.xp);
    b.atk = Math.max(a.atk, b.atk) + 1;
    b.hp = Math.max(a.hp, b.hp) + 1;
    b.maxHp = b.hp;
    if (!b.perk && a.perk) b.perk = a.perk;
    const leveledUp = b.lv > prevLv;
    if (leveledUp) {
      b.atk += 1;
      b.hp += 2;
      b.maxHp = b.hp;
      spawnBonusTierUpRecruit(g);
    }
    g.squad[idxA] = null;
    g.mergesThisRun += 1;
    g.statusMessage = leveledUp
      ? `${b.name} EVOLVED to Lv.${b.lv} ${'★'.repeat(b.lv)}!`
      : `Merged ${b.name} teammates (+1/+1)!`;
    return { ok: true, merged: true, leveledUp };
  }

  g.squad[idxA] = b;
  g.squad[idxB] = a;
  g.statusMessage = 'Formation reordered!';
  return { ok: true, merged: false, leveledUp: false };
}

export function sellSquadUnit(g: CritterCupGame, squadIdx: number): boolean {
  if (g.phase !== 'PREP') return false;
  if (squadIdx < 0 || squadIdx >= MAX_SQUAD) return false;
  const u = g.squad[squadIdx];
  if (!u) return false;
  g.acorns += u.lv;
  g.squad[squadIdx] = null;
  g.statusMessage = `Sold ${u.name} for +${u.lv}✦ Acorns.`;
  return true;
}

export function getRivalWaveForRound(round: number): RivalWaveDef {
  const idx = Math.min(RIVAL_WAVES.length - 1, Math.max(0, round - 1));
  const base = RIVAL_WAVES[idx];
  if (round <= RIVAL_WAVES.length) return base;
  const extra = round - RIVAL_WAVES.length;
  return {
    ...base,
    round,
    name: `Endless Wave ${round} · Sky-Fleet`,
    subtitle: `Endless Round ${round} · Champion Gauntlet`,
    units: base.units.map((u) => ({
      ...u,
      bonusAtk: (u.bonusAtk ?? 0) + extra * 3,
      bonusHp: (u.bonusHp ?? 0) + extra * 4,
    })),
  };
}

function toSnap(u: FighterUnit | null): UnitSnap | null {
  if (!u || u.hp <= 0) return null;
  return {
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
  };
}

function snapSide(arr: Array<FighterUnit | null>): Array<UnitSnap | null> {
  const res: Array<UnitSnap | null> = [];
  for (let i = 0; i < MAX_SQUAD; i++) {
    res.push(toSnap(arr[i] ?? null));
  }
  return res;
}

function packFront(arr: Array<FighterUnit | null>): Array<FighterUnit | null> {
  const alive = arr.filter((u): u is FighterUnit => Boolean(u && u.hp > 0));
  while (alive.length < MAX_SQUAD) {
    (alive as Array<FighterUnit | null>).push(null);
  }
  return alive;
}

function cloneSquadForBattle(
  arr: Array<FighterUnit | null>,
): Array<FighterUnit | null> {
  return packFront(
    arr.map((u) => (u ? { ...u, synergies: [...u.synergies] } : null)),
  );
}

function buildEnemySquad(
  g: CritterCupGame,
  wave: RivalWaveDef,
): Array<FighterUnit | null> {
  const out: Array<FighterUnit | null> = [];
  for (const spec of wave.units) {
    const def = FIGHTER_BY_ID[spec.defId] ?? FIGHTER_DEFS[0];
    const u = createUnitFromDef(g, def, spec.lv ?? 1);
    u.atk += spec.bonusAtk ?? 0;
    u.hp += spec.bonusHp ?? 0;
    u.maxHp = u.hp;
    if (spec.perk) u.perk = spec.perk;
    out.push(u);
  }
  while (out.length < MAX_SQUAD) out.push(null);
  return out;
}

/**
 * Trigger End-of-Prep passives (bonus Acorns / permanent squad training) &
 * run a complete deterministic auto-battle simulation returning choreographed BattleSteps.
 */
export function startBattleRound(g: CritterCupGame): BattleRecord | null {
  if (g.phase !== 'PREP') return null;
  if (g.squad.every((u) => u === null)) return null;

  // Apply End-of-Prep permanent triggers before cloning for battle
  let bonusNextAcorns = 0;
  for (const u of g.squad) {
    if (!u) continue;
    if (u.trigger === 'end-turn-gold') {
      bonusNextAcorns += u.power * u.lv;
    } else if (u.trigger === 'end-turn-buff') {
      const amt = u.power * u.lv;
      for (const ally of g.squad) {
        if (!ally) continue;
        ally.atk += amt;
        ally.hp += amt;
        ally.maxHp = ally.hp;
      }
    }
  }

  const wave = getRivalWaveForRound(g.round);
  let p = cloneSquadForBattle(g.squad);
  let e = buildEnemySquad(g, wave);
  const steps: BattleStep[] = [];

  steps.push({
    kind: 'intro',
    label: `${wave.subtitle} — vs ${wave.name}!`,
    player: snapSide(p),
    enemy: snapSide(e),
  });

  // 1. Apply Active Team Synergies for player squad
  const syns = computeSynergies(p);
  const aeroBonus = syns.find((s) => s.id === 'aero' && s.active)
    ? syns.find((s) => s.id === 'aero')?.tier2
      ? 4
      : 2
    : 0;

  for (const syn of syns) {
    if (!syn.active) continue;
    if (syn.id === 'chinchilla') {
      const b = syn.tier2 ? 4 : 2;
      for (const u of p) {
        if (u && u.synergies.includes('chinchilla')) {
          u.atk += b;
          u.hp += b;
          u.maxHp = Math.max(u.maxHp, u.hp);
        }
      }
      steps.push({
        kind: 'synergy',
        actorSide: 'player',
        color: '#ff8ec0',
        badgePlayer: `DUO +${b}/+${b}!`,
        label: `Chinchilla Duo Synergy! Dora & Enzo gain +${b}/+${b}!`,
        player: snapSide(p),
        enemy: snapSide(e),
      });
    } else if (syn.id === 'onsen') {
      const b = syn.tier2 ? 6 : 3;
      for (const u of p) {
        if (u) {
          u.hp += b;
          u.maxHp = Math.max(u.maxHp, u.hp);
        }
      }
      steps.push({
        kind: 'synergy',
        actorSide: 'player',
        color: '#ffe066',
        badgePlayer: `ONSEN +${b} HP!`,
        label: `Onsen Zen Synergy! Squad relaxes for +${b} HP!`,
        player: snapSide(p),
        enemy: snapSide(e),
      });
    } else if (syn.id === 'vanguard' && p[0]) {
      if (!p[0].perk) p[0].perk = 'shield';
      if (syn.tier2) {
        p[0].hp += 4;
        p[0].maxHp = Math.max(p[0].maxHp, p[0].hp);
      }
      steps.push({
        kind: 'synergy',
        actorSide: 'player',
        actorIdx: 0,
        color: '#e0a958',
        badgePlayer: syn.tier2 ? 'SHIELD +4 HP' : 'SHIELD!',
        label: `Spiky Vanguard Synergy! ${p[0].name} raises a Cedar Shield!`,
        player: snapSide(p),
        enemy: snapSide(e),
      });
    } else if (syn.id === 'rush') {
      const b = syn.tier2 ? 4 : 2;
      for (const u of p) {
        if (u && u.synergies.includes('rush')) u.atk += b;
      }
      steps.push({
        kind: 'synergy',
        actorSide: 'player',
        color: '#6ef3ff',
        badgePlayer: `RUSH +${b} ATK!`,
        label: `Kopi Rush Synergy! Rush teammates gain +${b} ATK!`,
        player: snapSide(p),
        enemy: snapSide(e),
      });
    } else if (syn.id === 'royal') {
      const b = syn.tier2 ? 5 : 2;
      for (const u of p) {
        if (u) {
          u.atk += b;
          u.hp += b;
          u.maxHp = Math.max(u.maxHp, u.hp);
        }
      }
      steps.push({
        kind: 'synergy',
        actorSide: 'player',
        color: '#ffe066',
        badgePlayer: `ROYAL +${b}/+${b}!`,
        label: `Royal Crown Synergy! Entire squad gains +${b}/+${b}!`,
        player: snapSide(p),
        enemy: snapSide(e),
      });
    }
  }

  // 2. Start-of-Battle Unit Passives (Player then Enemy)
  const runStartPassives = (
    side: 'player' | 'enemy',
    allies: Array<FighterUnit | null>,
    foes: Array<FighterUnit | null>,
    sniperBonus: number,
  ) => {
    for (let i = 0; i < MAX_SQUAD; i++) {
      const u = allies[i];
      if (!u || u.hp <= 0) continue;
      const mag = u.power * u.lv;

      if (u.trigger === 'start-buff-ahead' && i > 0 && allies[i - 1]) {
        const ahead = allies[i - 1]!;
        ahead.atk += mag;
        ahead.hp += mag;
        ahead.maxHp = Math.max(ahead.maxHp, ahead.hp);
        if (!ahead.perk) ahead.perk = 'dodge';
        steps.push({
          kind: 'skill',
          actorSide: side,
          actorIdx: i,
          targetSide: side,
          targetIdx: i - 1,
          color: u.accent,
          badgeTarget: `+${mag}/+${mag} ✨`,
          label: `${u.name} blesses ${ahead.name} with +${mag}/+${mag} & Velvet Dodge!`,
          player: snapSide(p),
          enemy: snapSide(e),
        });
      } else if (u.trigger === 'start-buff-all') {
        for (const a of allies) {
          if (!a) continue;
          a.atk += mag;
          a.hp += mag;
          a.maxHp = Math.max(a.maxHp, a.hp);
        }
        steps.push({
          kind: 'skill',
          actorSide: side,
          actorIdx: i,
          color: u.accent,
          badgePlayer: side === 'player' ? `+${mag}/+${mag}!` : undefined,
          badgeEnemy: side === 'enemy' ? `+${mag}/+${mag}!` : undefined,
          label: `${u.name} inspires the whole squad with +${mag}/+${mag}!`,
          player: snapSide(p),
          enemy: snapSide(e),
        });
      } else if (u.trigger === 'front-fortify') {
        if (!u.perk) u.perk = 'shield';
        u.hp += mag;
        u.maxHp = Math.max(u.maxHp, u.hp);
        steps.push({
          kind: 'skill',
          actorSide: side,
          actorIdx: i,
          targetSide: side,
          targetIdx: i,
          color: u.accent,
          badgeTarget: `🛡️ +${mag} HP`,
          label: `${u.name} fortifies with Cedar Shield & +${mag} HP!`,
          player: snapSide(p),
          enemy: snapSide(e),
        });
      } else if (u.trigger === 'start-snipe-back') {
        const foeIdxs = foes
          .map((f, idx) => (f && f.hp > 0 ? idx : -1))
          .filter((idx) => idx >= 0);
        if (foeIdxs.length > 0) {
          const targetIdx = foeIdxs[foeIdxs.length - 1];
          const target = foes[targetIdx]!;
          const dmg = mag + (u.synergies.includes('aero') ? sniperBonus : 0);
          let dealt = dmg;
          let badge = `-${dmg}`;
          if (target.perk === 'shield') {
            target.perk = null;
            dealt = 0;
            badge = 'BLOCKED 🛡️';
          } else if (target.perk === 'dodge') {
            target.perk = null;
            target.atk += 2;
            dealt = 0;
            badge = 'DODGE ✨';
          } else {
            target.hp = Math.max(0, target.hp - dmg);
          }
          steps.push({
            kind: 'projectile',
            actorSide: side,
            actorIdx: i,
            targetSide: side === 'player' ? 'enemy' : 'player',
            targetIdx,
            projectileStyle: u.art === 'condor' ? 'gale' : 'frost',
            color: u.accent,
            badgeTarget: badge,
            label: `${u.name} snipes ${target.name} in the backline (${dealt > 0 ? `-${dealt} HP` : badge})!`,
            player: snapSide(p),
            enemy: snapSide(e),
          });
          if (target.hp <= 0) {
            if (side === 'player') e = packFront(e);
            else p = packFront(p);
            steps.push({
              kind: 'ko',
              targetSide: side === 'player' ? 'enemy' : 'player',
              targetIdx,
              label: `${target.name} is knocked out!`,
              player: snapSide(p),
              enemy: snapSide(e),
            });
          }
        }
      } else if (
        u.trigger === 'start-snipe-front' &&
        foes[0] &&
        foes[0].hp > 0
      ) {
        const target = foes[0];
        const dmg = mag;
        let dealt = dmg;
        let badge = `-${dmg} ⚡`;
        if (target.perk === 'shield') {
          target.perk = null;
          dealt = 0;
          badge = 'BLOCKED 🛡️';
        } else if (target.perk === 'dodge') {
          target.perk = null;
          target.atk += 2;
          dealt = 0;
          badge = 'DODGE ✨';
        } else {
          target.hp = Math.max(0, target.hp - dmg);
        }
        steps.push({
          kind: 'projectile',
          actorSide: side,
          actorIdx: i,
          targetSide: side === 'player' ? 'enemy' : 'player',
          targetIdx: 0,
          projectileStyle: 'bolt',
          color: u.accent,
          badgeTarget: badge,
          label: `${u.name} zaps ${target.name} (${dealt > 0 ? `-${dealt} HP` : badge})!`,
          player: snapSide(p),
          enemy: snapSide(e),
        });
        if (target.hp <= 0) {
          if (side === 'player') e = packFront(e);
          else p = packFront(p);
          steps.push({
            kind: 'ko',
            targetSide: side === 'player' ? 'enemy' : 'player',
            targetIdx: 0,
            label: `${target.name} is knocked out!`,
            player: snapSide(p),
            enemy: snapSide(e),
          });
        }
      }
    }
  };

  runStartPassives('player', p, e, aeroBonus);
  runStartPassives('enemy', e, p, 0);

  // 3. Main Frontline Clash Loop!
  let clashGuard = 0;
  while (p[0] && e[0] && clashGuard++ < 42) {
    const p0 = p[0];
    const e0 = e[0];

    // Before-attack buff passives (DJ Wheek / Mochi Master)
    for (let i = 0; i < MAX_SQUAD; i++) {
      const pu = p[i];
      if (pu && pu.trigger === 'before-atk-buff') {
        const boost = pu.power * pu.lv;
        p0.atk += boost;
        steps.push({
          kind: 'skill',
          actorSide: 'player',
          actorIdx: i,
          targetSide: 'player',
          targetIdx: 0,
          color: pu.accent,
          badgeTarget: `+${boost} ATK 🎵`,
          label: `${pu.name} drops a beat boosting ${p0.name} +${boost} ATK!`,
          player: snapSide(p),
          enemy: snapSide(e),
        });
      }
    }

    const resolveHit = (
      defender: FighterUnit,
      attackerAtk: number,
    ): { dmg: number; blocked: boolean; dodged: boolean } => {
      if (defender.perk === 'shield') {
        defender.perk = null;
        return { dmg: 0, blocked: true, dodged: false };
      }
      if (defender.perk === 'dodge') {
        defender.perk = null;
        defender.atk += 2;
        return { dmg: 0, blocked: false, dodged: true };
      }
      defender.hp = Math.max(0, defender.hp - attackerAtk);
      return { dmg: attackerAtk, blocked: false, dodged: false };
    };

    const hitE = resolveHit(e0, p0.atk);
    const hitP = resolveHit(p0, e0.atk);

    steps.push({
      kind: 'clash',
      actorSide: 'player',
      actorIdx: 0,
      targetSide: 'enemy',
      targetIdx: 0,
      dmgToEnemy: hitE.dmg,
      dmgToPlayer: hitP.dmg,
      blockedEnemy: hitE.blocked,
      blockedPlayer: hitP.blocked,
      dodgedEnemy: hitE.dodged,
      dodgedPlayer: hitP.dodged,
      badgeEnemy: hitE.blocked
        ? 'BLOCKED 🛡️'
        : hitE.dodged
          ? 'DODGE ✨'
          : `-${hitE.dmg}`,
      badgePlayer: hitP.blocked
        ? 'BLOCKED 🛡️'
        : hitP.dodged
          ? 'DODGE ✨'
          : `-${hitP.dmg}`,
      label: `${p0.name} clashes with ${e0.name}!`,
      player: snapSide(p),
      enemy: snapSide(e),
    });

    // Chili pepper splash behind target
    if (hitE.dmg > 0 && p0.perk === 'chili' && e[1] && e[1].hp > 0) {
      e[1].hp = Math.max(0, e[1].hp - 5);
      steps.push({
        kind: 'projectile',
        actorSide: 'player',
        actorIdx: 0,
        targetSide: 'enemy',
        targetIdx: 1,
        projectileStyle: 'acorn',
        color: '#ff5247',
        badgeTarget: '-5 🌶️',
        label: `Chili Pepper splashes ${e[1].name} for 5 damage!`,
        player: snapSide(p),
        enemy: snapSide(e),
      });
    }
    if (hitP.dmg > 0 && e0.perk === 'chili' && p[1] && p[1].hp > 0) {
      p[1].hp = Math.max(0, p[1].hp - 5);
      steps.push({
        kind: 'projectile',
        actorSide: 'enemy',
        actorIdx: 0,
        targetSide: 'player',
        targetIdx: 1,
        projectileStyle: 'acorn',
        color: '#ff5247',
        badgeTarget: '-5 🌶️',
        label: `Enemy Chili Pepper splashes ${p[1].name} for 5 damage!`,
        player: snapSide(p),
        enemy: snapSide(e),
      });
    }

    // Hurt-triggered Thorns (unit passive or Quill Cloak)
    if (hitP.dmg > 0 && e0.hp > 0) {
      const thornDmg =
        (p0.trigger === 'hurt-thorns' ? p0.power * p0.lv : 0) +
        (p0.perk === 'thorns' ? 5 : 0);
      if (thornDmg > 0) {
        e0.hp = Math.max(0, e0.hp - thornDmg);
        steps.push({
          kind: 'projectile',
          actorSide: 'player',
          actorIdx: 0,
          targetSide: 'enemy',
          targetIdx: 0,
          projectileStyle: 'quill',
          color: '#ff9466',
          badgeTarget: `-${thornDmg} 🦔`,
          label: `${p0.name} reflects ${thornDmg} quill damage at ${e0.name}!`,
          player: snapSide(p),
          enemy: snapSide(e),
        });
      }
    }
    if (hitE.dmg > 0 && p0.hp > 0) {
      const thornDmg =
        (e0.trigger === 'hurt-thorns' ? e0.power * e0.lv : 0) +
        (e0.perk === 'thorns' ? 5 : 0);
      if (thornDmg > 0) {
        p0.hp = Math.max(0, p0.hp - thornDmg);
        steps.push({
          kind: 'projectile',
          actorSide: 'enemy',
          actorIdx: 0,
          targetSide: 'player',
          targetIdx: 0,
          projectileStyle: 'quill',
          color: '#ff9466',
          badgeTarget: `-${thornDmg} 🦔`,
          label: `${e0.name} reflects ${thornDmg} quill damage at ${p0.name}!`,
          player: snapSide(p),
          enemy: snapSide(e),
        });
      }
    }

    // Ally-ahead heal (Master Yuzu / Onsen Capy) when p0 survives a hit
    if (
      hitP.dmg > 0 &&
      p0.hp > 0 &&
      p[1] &&
      p[1].hp > 0 &&
      p[1].trigger === 'ally-ahead-heal'
    ) {
      const heal = p[1].power * p[1].lv;
      p0.hp += heal;
      p0.maxHp = Math.max(p0.maxHp, p0.hp);
      steps.push({
        kind: 'projectile',
        actorSide: 'player',
        actorIdx: 1,
        targetSide: 'player',
        targetIdx: 0,
        projectileStyle: 'steam',
        color: '#88f7bf',
        badgeTarget: `+${heal} HP 🍊`,
        label: `${p[1].name} steams ${p0.name} back for +${heal} HP!`,
        player: snapSide(p),
        enemy: snapSide(e),
      });
    }

    // Ally-hurt Fury (Enzo Brawler / Enzo Meteor)
    if (hitP.dmg > 0) {
      for (let i = 1; i < MAX_SQUAD; i++) {
        const pu = p[i];
        if (pu && pu.hp > 0 && pu.trigger === 'ally-hurt-fury') {
          const fury = pu.power * pu.lv;
          pu.atk += fury;
          steps.push({
            kind: 'skill',
            actorSide: 'player',
            actorIdx: i,
            targetSide: 'player',
            targetIdx: i,
            color: pu.accent,
            badgeTarget: `+${fury} FURY!`,
            label: `${pu.name} surges with +${fury} ATK Fury!`,
            player: snapSide(p),
            enemy: snapSide(e),
          });
        }
      }
    }

    // Faint triggers (Acorn Splash / Rally Buff)
    const handleFaints = (
      side: 'player' | 'enemy',
      allies: Array<FighterUnit | null>,
      foes: Array<FighterUnit | null>,
      sniperBonus: number,
    ) => {
      for (let i = 0; i < MAX_SQUAD; i++) {
        const u = allies[i];
        if (!u || u.hp > 0) continue;
        const mag = u.power * u.lv;
        if (u.trigger === 'faint-splash') {
          const foeIdx = foes.findIndex((f) => f && f.hp > 0);
          if (foeIdx >= 0) {
            const target = foes[foeIdx]!;
            const dmg = mag + (u.synergies.includes('aero') ? sniperBonus : 0);
            target.hp = Math.max(0, target.hp - dmg);
            steps.push({
              kind: 'projectile',
              actorSide: side,
              actorIdx: i,
              targetSide: side === 'player' ? 'enemy' : 'player',
              targetIdx: foeIdx,
              projectileStyle: 'acorn',
              color: '#ffe066',
              badgeTarget: `-${dmg} 💥`,
              label: `${u.name} fires a parting Acorn Bomb for ${dmg} damage!`,
              player: snapSide(p),
              enemy: snapSide(e),
            });
          }
        } else if (u.trigger === 'faint-buff-all') {
          let buffed = false;
          for (const a of allies) {
            if (a && a.hp > 0) {
              a.atk += mag;
              a.hp += mag;
              a.maxHp = Math.max(a.maxHp, a.hp);
              buffed = true;
            }
          }
          if (buffed) {
            steps.push({
              kind: 'skill',
              actorSide: side,
              actorIdx: i,
              color: u.accent,
              badgePlayer:
                side === 'player' ? `RALLY +${mag}/+${mag}` : undefined,
              badgeEnemy:
                side === 'enemy' ? `RALLY +${mag}/+${mag}` : undefined,
              label: `${u.name} rallies surviving teammates for +${mag}/+${mag}!`,
              player: snapSide(p),
              enemy: snapSide(e),
            });
          }
        }
      }
    };

    const anyDeadBefore =
      p.some((u) => u && u.hp <= 0) || e.some((u) => u && u.hp <= 0);
    if (anyDeadBefore) {
      handleFaints('player', p, e, aeroBonus);
      handleFaints('enemy', e, p, 0);
      p = packFront(p);
      e = packFront(e);
      steps.push({
        kind: 'advance',
        label: 'Squads step forward into the arena!',
        player: snapSide(p),
        enemy: snapSide(e),
      });
    }
  }

  const pAlive = Boolean(p[0]);
  const eAlive = Boolean(e[0]);
  const winner: 'player' | 'enemy' | 'draw' =
    pAlive && !eAlive ? 'player' : !pAlive && eAlive ? 'enemy' : 'draw';

  steps.push({
    kind: 'outcome',
    winner,
    label:
      winner === 'player'
        ? `VICTORY! Your squad defeated ${wave.name}!`
        : winner === 'draw'
          ? `DRAW! Both squads fought to a standstill!`
          : `DEFEAT! ${wave.name} claimed this round!`,
    player: snapSide(p),
    enemy: snapSide(e),
  });

  const record: BattleRecord = {
    round: g.round,
    waveName: wave.name,
    arenaTheme: wave.arenaTheme,
    steps,
    winner,
  };
  g.lastBattle = record;
  g.phase = 'BATTLE';

  // Store bonus acorns temporarily via acorns update upon finishBattleRound
  g.acorns = BASE_ROUND_ACORNS + bonusNextAcorns;
  return record;
}

/**
 * Commit the battle result after the Canvas choreography finishes (or is skipped)
 * and transition cleanly to PREP, CUP_WIN, or RUN_OVER.
 */
export function finishBattleRound(g: CritterCupGame): {
  cupCleared: boolean;
  runOver: boolean;
  winner: 'player' | 'enemy' | 'draw';
} {
  const rec = g.lastBattle;
  if (!rec || g.phase !== 'BATTLE') {
    return { cupCleared: false, runOver: false, winner: 'draw' };
  }

  if (rec.winner === 'player') {
    g.wins += 1;
  } else if (rec.winner === 'enemy') {
    g.hearts = Math.max(0, g.hearts - 1);
  }

  if (!g.endless && g.wins >= g.targetWins) {
    g.phase = 'CUP_WIN';
    g.statusMessage =
      'GOLDEN CRITTER CUP CHAMPIONS!! Continue into Endless Mode or start a new run!';
    return { cupCleared: true, runOver: false, winner: rec.winner };
  }

  if (g.hearts <= 0) {
    g.phase = 'RUN_OVER';
    g.statusMessage = `Run ended on Round ${g.round} with ${g.wins} Trophies!`;
    return { cupCleared: false, runOver: true, winner: rec.winner };
  }

  g.round += 1;
  g.phase = 'PREP';
  rollShop(g, true);
  g.statusMessage = `Round ${g.round} Prep · Shop Tier ${maxShopTierForRound(g.round)} unlocked! You have ${g.acorns}✦ Acorns.`;
  return { cupCleared: false, runOver: false, winner: rec.winner };
}

export function continueEndless(g: CritterCupGame): boolean {
  if (g.phase !== 'CUP_WIN') return false;
  g.endless = true;
  g.round += 1;
  g.hearts = Math.max(g.hearts, 3);
  g.phase = 'PREP';
  rollShop(g, true);
  g.statusMessage = `Endless Champion Round ${g.round}! How far can your squad go?`;
  return true;
}
