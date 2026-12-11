import type {
  AccessoryDef,
  AccessoryId,
  FoodTypeDef,
  PotionTypeDef,
  SaveData,
  SkinDef,
} from './types';

export const ARENA_RADIUS = 13000;
export const BOT_COUNT = 54;
export const TOTAL_ARENA_PLAYERS = 132;
export const FOOD_TARGET = 4200;
export const FOOD_GROWTH_MULTIPLIER = 1.6;
export const POTION_TARGET = 46;
export const PIGGY_TARGET = 28;
export const CHEST_INTERVAL = 45; // seconds
export const FOOD_VISUAL_SCALE = 1.8;

export interface GiantBossSeed {
  name: string;
  score: number;
  mass: number;
  skinId: string;
}

export const GIANT_BOSS_SEEDS: GiantBossSeed[] = [
  { name: 'KingCobra99', score: 1051116, mass: 1120, skinId: 'gold' },
  { name: 'MegaViperX', score: 894520, mass: 980, skinId: 'lava' },
  { name: 'DragonCoil', score: 762340, mass: 890, skinId: 'rainbow' },
  { name: 'CyberTitan', score: 638910, mass: 810, skinId: 'cyber' },
  { name: 'FrostEmperor', score: 524780, mass: 740, skinId: 'frost' },
  { name: 'GalaxyLord', score: 441290, mass: 680, skinId: 'galaxy' },
  { name: 'Chompzilla', score: 378640, mass: 620, skinId: 'viper' },
  { name: 'PizzaOverlord', score: 319450, mass: 570, skinId: 'watermelon' },
  { name: 'RoyalPython', score: 269087, mass: 520, skinId: 'bumblebee' },
];

export const STORAGE_KEY = 'worms_arena_3d_save_v1';

export function getLocalDateKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const POWERUP_REFILL_COST = 40;

export interface MissionDef {
  tier: number;
  title: string;
  target: number;
  duration: number;
  rewardCoins: number;
}

export const ARENA_MISSIONS: MissionDef[] = [
  { tier: 1, title: 'Reach a weight of 40,000', target: 40000, duration: 240, rewardCoins: 350 },
  { tier: 2, title: 'Reach a weight of 100,000', target: 100000, duration: 300, rewardCoins: 600 },
  { tier: 3, title: 'Reach a weight of 250,000', target: 250000, duration: 360, rewardCoins: 1000 },
];

export const DEFAULT_SAVE: SaveData = {
  name: 'PlayerOne',
  coins: 120,
  bestScore: 0,
  totalKills: 0,
  muted: false,
  unlockedSkins: ['candy'],
  unlockedAccs: ['none'],
  skin: 'candy',
  acc: 'none',
  lastDailyGiftDate: null,
  lastDailyGiftReward: null,
  trialSkinId: null,
  trialSkinDate: null,
  powerups: { magnet: 3, speed: 3, zoom: 3 },
};

export function hasActiveSkinTrial(save: SaveData, skinId: string): boolean {
  return Boolean(
    save.trialSkinId &&
      save.trialSkinId === skinId &&
      save.trialSkinDate === getLocalDateKey()
  );
}

export function isSkinUsable(save: SaveData, skinId: string): boolean {
  return save.unlockedSkins.includes(skinId) || hasActiveSkinTrial(save, skinId);
}

export function loadSaveData(): SaveData {
  const today = getLocalDateKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const unlockedSkins = Array.isArray(parsed.unlockedSkins)
        ? parsed.unlockedSkins
        : ['candy'];
      const unlockedAccs: AccessoryId[] = Array.isArray(parsed.unlockedAccs)
        ? parsed.unlockedAccs
        : ['none'];
      const trialValid = parsed.trialSkinDate === today && Boolean(parsed.trialSkinId);
      const trialSkinId = trialValid ? (parsed.trialSkinId ?? null) : null;
      const trialSkinDate = trialValid ? today : null;
      const desiredSkin = parsed.skin || 'candy';
      const skinUsable =
        unlockedSkins.includes(desiredSkin) || (trialValid && trialSkinId === desiredSkin);

      const rawPowerups = parsed.powerups;
      const powerups = {
        magnet:
          typeof rawPowerups?.magnet === 'number' ? Math.max(0, Math.floor(rawPowerups.magnet)) : 3,
        speed:
          typeof rawPowerups?.speed === 'number' ? Math.max(0, Math.floor(rawPowerups.speed)) : 3,
        zoom: typeof rawPowerups?.zoom === 'number' ? Math.max(0, Math.floor(rawPowerups.zoom)) : 3,
      };

      return {
        ...DEFAULT_SAVE,
        ...parsed,
        unlockedSkins,
        unlockedAccs,
        trialSkinId,
        trialSkinDate,
        powerups,
        skin: skinUsable ? desiredSkin : unlockedSkins[0] || 'candy',
      };
    }
  } catch {
    // Ignore storage read errors in private/restricted modes
  }
  return {
    ...DEFAULT_SAVE,
    unlockedSkins: [...DEFAULT_SAVE.unlockedSkins],
    unlockedAccs: [...DEFAULT_SAVE.unlockedAccs],
    powerups: { ...DEFAULT_SAVE.powerups },
  };
}

export function persistSaveData(save: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export const SKINS: SkinDef[] = [
  {
    id: 'candy',
    name: 'Candy Stripe',
    price: 0,
    colors: ['#ff2e4c', '#ffffff'],
    pattern: 'stripe',
    glow: '#ff4d6d',
    preview: 'repeating-linear-gradient(45deg,#ff2e4c 0 10px,#ffffff 10px 20px)',
  },
  {
    id: 'gold',
    name: 'Royal Gold',
    price: 200,
    colors: ['#ffe875', '#f5a623', '#b86800'],
    pattern: 'royal',
    glow: '#ffd447',
    preview: 'linear-gradient(135deg,#fff3a8,#f5a623,#9e5700)',
  },
  {
    id: 'cyber',
    name: 'Neon Cyber',
    price: 250,
    colors: ['#161b3a', '#00f0ff', '#ff2bd6'],
    pattern: 'cyber',
    glow: '#00f0ff',
    preview: 'linear-gradient(135deg,#161b3a 25%,#00f0ff 50%,#ff2bd6 85%)',
  },
  {
    id: 'rainbow',
    name: 'Rainbow Dragon',
    price: 350,
    colors: ['#ff3b3b', '#ff9f1a', '#ffe600', '#2ee866', '#21b6ff', '#a84dff'],
    pattern: 'rainbow',
    glow: '#ff66e5',
    preview: 'linear-gradient(135deg,#ff3b3b,#ffe600,#2ee866,#21b6ff,#a84dff)',
  },
  {
    id: 'watermelon',
    name: 'Watermelon',
    price: 150,
    colors: ['#26b847', '#ff3b5c', '#18752e'],
    pattern: 'watermelon',
    glow: '#4cff7a',
    preview: 'linear-gradient(135deg,#18752e 35%,#ff3b5c 70%)',
  },
  {
    id: 'bumblebee',
    name: 'Bumblebee',
    price: 120,
    colors: ['#ffd91c', '#1e1e26'],
    pattern: 'stripe',
    glow: '#ffd91c',
    preview: 'repeating-linear-gradient(45deg,#ffd91c 0 10px,#1e1e26 10px 20px)',
  },
  {
    id: 'galaxy',
    name: 'Cosmic Galaxy',
    price: 400,
    colors: ['#251159', '#6728c9', '#1ca8ff'],
    pattern: 'galaxy',
    glow: '#9d6bff',
    preview: 'radial-gradient(circle at 30% 30%,#ff7ae6,#4e1eb8,#12082e)',
  },
  {
    id: 'lava',
    name: 'Magma Core',
    price: 300,
    colors: ['#261a1c', '#ff5912', '#ffcc33'],
    pattern: 'lava',
    glow: '#ff6a1a',
    preview: 'linear-gradient(135deg,#261a1c 30%,#ff5912 70%,#ffcc33)',
  },
  {
    id: 'mint',
    name: 'Mint Choco',
    price: 180,
    colors: ['#54f2c8', '#422419'],
    pattern: 'spotted',
    glow: '#54f2c8',
    preview: 'radial-gradient(circle at 60% 40%,#422419 18%,#54f2c8 20%)',
  },
  {
    id: 'bubblegum',
    name: 'Bubblegum Pop',
    price: 220,
    colors: ['#ff6ec7', '#6be8ff'],
    pattern: 'stripe',
    glow: '#ff85d0',
    preview: 'linear-gradient(135deg,#ff6ec7,#6be8ff)',
  },
  {
    id: 'viper',
    name: 'Toxic Viper',
    price: 280,
    colors: ['#96ff1c', '#124a24'],
    pattern: 'viper',
    glow: '#a6ff2e',
    preview: 'linear-gradient(135deg,#96ff1c,#124a24)',
  },
  {
    id: 'frost',
    name: 'Frost Yeti',
    price: 320,
    colors: ['#e8fbff', '#5cc8ff', '#2d78c9'],
    pattern: 'smooth',
    glow: '#85e0ff',
    preview: 'linear-gradient(135deg,#ffffff,#5cc8ff,#2d78c9)',
  },
];

export const ACCESSORIES: AccessoryDef[] = [
  { id: 'none', name: 'None', price: 0, icon: '🚫' },
  { id: 'shades', name: 'Cool Shades', price: 150, icon: '🕶️' },
  { id: 'crown', name: 'Royal Crown', price: 350, icon: '👑' },
  { id: 'horns', name: 'Viking Horns', price: 280, icon: '🤘' },
  { id: 'halo', name: 'Angel Halo', price: 300, icon: '😇' },
];

export const FOOD_TYPES: FoodTypeDef[] = [
  { id: 'burger', val: 3.5, radius: 17, weight: 16 },
  { id: 'pizza', val: 3.2, radius: 17, weight: 15 },
  { id: 'cupcake', val: 3.0, radius: 16, weight: 16 },
  { id: 'donut', val: 2.8, radius: 16, weight: 14 },
  { id: 'kiwi', val: 2.9, radius: 16, weight: 15 },
  { id: 'carrot', val: 2.8, radius: 16, weight: 15 },
  { id: 'cherry', val: 2.4, radius: 15, weight: 10 },
  { id: 'cheese', val: 2.6, radius: 16, weight: 13 },
  { id: 'coin', val: 2.0, radius: 14, weight: 15, isCoin: true },
  { id: 'gem', val: 6.5, radius: 18, weight: 9, isGem: true },
];

export const POTION_TYPES: PotionTypeDef[] = [
  { id: 'magnet', color: '#b44cff', glow: '#d88aff', label: 'Magnet', icon: '🧲', duration: 12 },
  { id: 'zoom', color: '#21b6ff', glow: '#75e3ff', label: 'Zoom Out', icon: '🔭', duration: 14 },
  { id: 'mult', color: '#ffbf1c', glow: '#ffe76b', label: '5x Score', icon: '✨', duration: 15 },
  { id: 'ghost', color: '#38ffe2', glow: '#9effef', label: 'Ghost Shield', icon: '🛡️', duration: 8 },
];

export const BOT_NAMES = [
  'NoodleKing', 'SlitherPro', 'ChompZilla', 'SirWiggles', 'NeonFang', 'CandyCrush',
  'SnackAttack', 'GigaBite', 'PixelViper', 'AstroWorm', 'TurboSnek', 'CheeseHunter',
  'DonutBoss', 'CyberCoil', 'VelvetBoa', 'PizzaLord', 'HyperTail', 'OmegaFang',
  'LuckyLoop', 'ZebraCoil', 'ShadowScale', 'FrostBite', 'HoneyBee', 'VortexSnek',
  'MegaMunch', 'BlazeWorm', 'RoyalCobra', 'PuddingPop', 'StarChomp', 'KawaiiSnek',
  'TacoTitan', 'WaffleFang', 'CosmicCoil', 'BerryBite', 'LavaLoom', 'MangoDash',
  'MochiGlide', 'VoltSerpent', 'SugarRush', 'BobaBeast', 'CrunchKing', 'JadeFang',
  'SolarTwist', 'GlazeGoblin', 'BiscuitBoa',
];

export function getSkin(id: string): SkinDef {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}

export function getAcc(id: AccessoryId | string): AccessoryDef {
  return ACCESSORIES.find((a) => a.id === id) || ACCESSORIES[0];
}

export function shadeColor(hex: string, delta: number): string {
  if (!hex.startsWith('#') || hex.length < 7) {
    return delta >= 0 ? 'rgb(255,255,255)' : 'rgb(40,40,60)';
  }
  const num = parseInt(hex.slice(1, 7), 16);
  const r = Math.min(255, Math.max(0, (num >> 16) + delta));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00ff) + delta));
  const b = Math.min(255, Math.max(0, (num & 0x0000ff) + delta));
  return `rgb(${r},${g},${b})`;
}
