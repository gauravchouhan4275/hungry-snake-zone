export type GameState = 'menu' | 'playing' | 'gameover';

export type SkinPattern =
  | 'stripe'
  | 'royal'
  | 'cyber'
  | 'rainbow'
  | 'watermelon'
  | 'galaxy'
  | 'lava'
  | 'spotted'
  | 'viper'
  | 'smooth';

export type AccessoryId = 'none' | 'shades' | 'crown' | 'horns' | 'halo';

export type PotionId = 'magnet' | 'zoom' | 'mult' | 'ghost';

export type DockPowerUpId = 'magnet' | 'speed' | 'zoom';

export interface PowerUpInventory {
  magnet: number;
  speed: number;
  zoom: number;
}

export type FoodId =
  | 'burger'
  | 'pizza'
  | 'cupcake'
  | 'donut'
  | 'kiwi'
  | 'carrot'
  | 'cherry'
  | 'cheese'
  | 'coin'
  | 'gem';

export interface SaveData {
  name: string;
  coins: number;
  bestScore: number;
  totalKills: number;
  muted: boolean;
  unlockedSkins: string[];
  unlockedAccs: AccessoryId[];
  skin: string;
  acc: AccessoryId;
  lastDailyGiftDate: string | null;
  lastDailyGiftReward: string | null;
  trialSkinId: string | null;
  trialSkinDate: string | null;
  powerups: PowerUpInventory;
}

export interface SkinDef {
  id: string;
  name: string;
  price: number;
  colors: string[];
  pattern: SkinPattern;
  glow: string;
  preview: string;
}

export interface AccessoryDef {
  id: AccessoryId;
  name: string;
  price: number;
  icon: string;
}

export interface FoodTypeDef {
  id: FoodId;
  val: number;
  radius: number;
  weight: number;
  isCoin?: boolean;
  isGem?: boolean;
}

export interface PotionTypeDef {
  id: PotionId;
  color: string;
  glow: string;
  label: string;
  icon: string;
  duration: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface FoodItem {
  x: number;
  y: number;
  type: FoodId | 'orb';
  val: number;
  r: number;
  isCoin: boolean;
  isGem: boolean;
  isLootOrb?: boolean;
  phase: number;
  color: string | null;
  _eaten?: boolean;
}

export interface PotionItem {
  x: number;
  y: number;
  pt: PotionTypeDef;
  phase: number;
}

export interface PiggyBankItem {
  x: number;
  y: number;
  phase: number;
  bonusCoins: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface SpeedStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  length: number;
  width: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

export interface ChestState {
  x: number;
  y: number;
  r: number;
  pulse: number;
}

export interface BuffMap {
  magnet: number;
  zoom: number;
  mult: number;
  ghost: number;
  frenzy: number;
  speed: number;
}

export interface MissionSnapshot {
  tier: number;
  title: string;
  current: number;
  target: number;
  timeLeft: number;
  totalTime: number;
  rewardCoins: number;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  score: number;
  isPlayer: boolean;
}

export interface ActiveBuffBadge {
  id: string;
  label: string;
  icon: string;
  seconds: number;
  color: string;
}

export interface HudSnapshot {
  score: number;
  rank: number;
  coins: number;
  piggyBankCoins: number;
  kills: number;
  aliveCount: number;
  leaderboard: LeaderboardEntry[];
  playerExtraRow: LeaderboardEntry | null;
  buffs: ActiveBuffBadge[];
  mission: MissionSnapshot;
  powerups: PowerUpInventory;
  dockTimers: PowerUpInventory;
}

export interface GameOverStats {
  reason: string;
  finalScore: number;
  bestRank: number;
  kills: number;
  coinsEarned: number;
  piggyBankCoins: number;
  canRevive: boolean;
}

export interface KillStreakPopup {
  id: number;
  title: string;
  subtitle: string;
  theme: 'double' | 'triple' | 'mega' | 'unstoppable' | 'king';
}
