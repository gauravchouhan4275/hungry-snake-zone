import {
  ACCESSORIES,
  ARENA_MISSIONS,
  ARENA_RADIUS,
  BOT_COUNT,
  BOT_NAMES,
  CHEST_INTERVAL,
  FOOD_GROWTH_MULTIPLIER,
  FOOD_TARGET,
  FOOD_TYPES,
  FOOD_VISUAL_SCALE,
  GIANT_BOSS_SEEDS,
  PIGGY_TARGET,
  POTION_TARGET,
  POTION_TYPES,
  POWERUP_REFILL_COST,
  SKINS,
  TOTAL_ARENA_PLAYERS,
  getAcc,
  getSkin,
} from './config';
import { SoundEngine } from './sound';
import { SpatialGrid } from './spatialGrid';
import {
  LOOT_ORB_DRAW_SCALE,
  SEG_DRAW_SCALE,
  buildAllSprites,
  createHexPattern,
  getLootOrbSprite,
  getSegmentSprite,
  type SpriteMap,
} from './sprites';
import type {
  ActiveBuffBadge,
  ChestState,
  DockPowerUpId,
  FloatText,
  FoodItem,
  FoodTypeDef,
  GameOverStats,
  GameState,
  HudSnapshot,
  KillStreakPopup,
  LeaderboardEntry,
  Particle,
  PiggyBankItem,
  PotionItem,
  SaveData,
  SpeedStreak,
} from './types';
import { Worm, type SegmentGridEntry, type WormWorldView } from './worm';

export interface EngineCallbacks {
  getSave: () => SaveData;
  onSaveChange: (updater: (prev: SaveData) => SaveData) => void;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onBanner: (message: string) => void;
  onPiggyBankActivated: (bankedCoins: number) => void;
  onKillStreak: (popup: KillStreakPopup) => void;
  onGameOver: (stats: GameOverStats) => void;
  onBoostStateChange: (active: boolean) => void;
}

export class WormsArenaEngine implements WormWorldView {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private minimapCanvas: HTMLCanvasElement | null = null;
  private minimapCtx: CanvasRenderingContext2D | null = null;
  private previewCanvas: HTMLCanvasElement | null = null;
  private previewCtx: CanvasRenderingContext2D | null = null;
  private previewWorm: Worm | null = null;
  private vignetteCanvas: HTMLCanvasElement | null = null;

  private readonly callbacks: EngineCallbacks;
  public readonly audio = new SoundEngine();

  private sprites: SpriteMap;
  private hexPattern: CanvasPattern | null;

  private dpr = 1;
  private width = window.innerWidth;
  private height = window.innerHeight;
  private rafId = 0;
  private lastTime = performance.now();
  private hudAccum = 0;
  private foodRecycleAccum = 0;
  private frameCount = 0;

  public state: GameState = 'menu';
  private paused = false;
  public time = 0;
  public worms: Worm[] = [];
  public player: Worm | null = null;
  public foods: FoodItem[] = [];
  public potions: PotionItem[] = [];
  public piggyBanks: PiggyBankItem[] = [];
  public particles: Particle[] = [];
  public speedStreaks: SpeedStreak[] = [];
  public floatTexts: FloatText[] = [];
  public chest: ChestState | null = null;
  public chestTimer = 16;
  public chestProgress = 0;

  private foodClusters: Array<{ x: number; y: number }> = [];
  private distantRivals: Array<{ name: string; score: number }> = [];

  public readonly foodGrid = new SpatialGrid<FoodItem>(280);
  public readonly segGrid = new SpatialGrid<SegmentGridEntry>(240);
  public readonly tmpFoodList: FoodItem[] = [];
  public readonly tmpSegList: SegmentGridEntry[] = [];
  private readonly visibleFoodList: FoodItem[] = [];
  private readonly segEntryPool: SegmentGridEntry[] = [];

  private camX = 0;
  private camY = 0;
  private camZoom = 0.85;
  private boostCameraBlend = 0;

  private sessionCoins = 0;
  private piggyBankActive = false;
  private piggyBankCoins = 0;
  private piggyFoodTick = 0;
  private sessionKills = 0;
  private bestRank = TOTAL_ARENA_PLAYERS;
  private revivedThisRun = false;
  private killStreakCount = 0;
  private killStreakTimer = 0;
  private wasArenaKing = false;
  private streakPopupSeq = 0;
  private missionIdx = 0;
  private missionTimeLeft = ARENA_MISSIONS[0].duration;

  // Input state (hybrid tethered floating joystick + direct finger-following)
  private joy = {
    active: false,
    id: null as number | null,
    startX: 0,
    startY: 0,
    currX: 0,
    currY: 0,
    dx: 0,
    dy: 0,
    dragged: false,
  };
  private boostPressed = false;
  private doubleTapBoostId: number | null = null;
  private lastTapTime = 0;
  private lastTouchTime = 0;
  private mouseDown = false;
  private keys: Record<string, boolean> = {};

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not acquire 2D canvas context.');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.audio.muted = callbacks.getSave().muted;

    this.sprites = buildAllSprites();
    this.hexPattern = createHexPattern(this.ctx);

    this.handleResize();
    this.initArena(true);
    this.bindEvents();
    this.startLoop();
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvas = canvas;
    this.minimapCtx = canvas ? canvas.getContext('2d') : null;
  }

  public setPreviewCanvas(canvas: HTMLCanvasElement | null): void {
    this.previewCanvas = canvas;
    this.previewCtx = canvas ? canvas.getContext('2d') : null;
  }

  public setMuted(muted: boolean): void {
    this.audio.muted = muted;
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.joy.active = false;
      this.joy.id = null;
      this.boostPressed = false;
      this.doubleTapBoostId = null;
      this.callbacks.onBoostStateChange(false);
    }
  }

  private isAnyBoostActive(): boolean {
    return !!(
      this.boostPressed ||
      this.doubleTapBoostId !== null ||
      this.keys['Space'] ||
      this.keys['ShiftLeft'] ||
      this.keys['ShiftRight']
    );
  }

  public setBoostPressed(active: boolean): void {
    this.audio.unlock();
    this.boostPressed = active;
    this.callbacks.onBoostStateChange(this.isAnyBoostActive());
  }

  public startGame(): void {
    this.audio.unlock();
    this.state = 'playing';
    this.joy.active = false;
    this.joy.id = null;
    this.boostPressed = false;
    this.doubleTapBoostId = null;
    this.boostCameraBlend = 0;
    this.callbacks.onBoostStateChange(false);
    this.initArena(false);
    this.audio.playPowerup();
    this.emitHudSnapshot();
  }

  public returnToMenu(): void {
    this.state = 'menu';
    this.boostPressed = false;
    this.doubleTapBoostId = null;
    this.boostCameraBlend = 0;
    this.joy.active = false;
    this.joy.id = null;
    this.callbacks.onBoostStateChange(false);
    this.initArena(true);
  }

  public revivePlayer(): void {
    if (!this.player || this.revivedThisRun) return;
    this.revivedThisRun = true;
    const savedMass = this.player.mass;
    const pos = this.randomArenaPoint(500);

    this.player.alive = true;
    this.player.x = pos.x;
    this.player.y = pos.y;
    this.player.mass = savedMass;
    this.player.buffs.ghost = 3.5;
    this.player.initPath();

    this.camX = pos.x;
    this.camY = pos.y;
    this.state = 'playing';
    this.boostPressed = false;
    this.doubleTapBoostId = null;
    this.boostCameraBlend = 0;
    this.callbacks.onBoostStateChange(false);
    this.audio.playPowerup();
    this.callbacks.onBanner('🛡️ REVIVED WITH 100% SIZE!');
    this.emitHudSnapshot();
  }

  public activateDockPowerUp(type: DockPowerUpId): void {
    this.audio.unlock();
    if (this.state !== 'playing' || !this.player || !this.player.alive) return;

    const p = this.player;
    const save = this.callbacks.getSave();
    const count = save.powerups[type];
    const hasStock = count > 0;

    if (!hasStock && save.coins < POWERUP_REFILL_COST) {
      this.audio.playCrash();
      this.addFloatText(p.x, p.y - 34, `NEED ${POWERUP_REFILL_COST} 🪙`, '#ff6b6b', 16);
      return;
    }

    if (hasStock) {
      this.callbacks.onSaveChange((prev) => ({
        ...prev,
        powerups: { ...prev.powerups, [type]: Math.max(0, prev.powerups[type] - 1) },
      }));
    } else {
      this.callbacks.onSaveChange((prev) => ({
        ...prev,
        coins: Math.max(0, prev.coins - POWERUP_REFILL_COST),
      }));
    }

    if (type === 'magnet') {
      p.buffs.magnet = Math.max(p.buffs.magnet, 14);
      this.addFloatText(p.x, p.y - 34, '🧲 SUPER MAGNET!', '#d88aff', 20);
      for (let i = 0; i < 14; i++) this.spawnParticle(p.x, p.y, '#d88aff', 6, 0.55);
    } else if (type === 'speed') {
      p.buffs.speed = Math.max(p.buffs.speed, 10);
      this.audio.playBoostStart();
      this.addFloatText(p.x, p.y - 34, '⚡ TURBO SPEED!', '#ffe566', 20);
      for (let i = 0; i < 14; i++) this.spawnParticle(p.x, p.y, '#ffae00', 6, 0.55);
    } else if (type === 'zoom') {
      p.buffs.zoom = Math.max(p.buffs.zoom, 16);
      this.addFloatText(p.x, p.y - 34, '🔭 WIDE VISION!', '#62f2ff', 20);
      for (let i = 0; i < 14; i++) this.spawnParticle(p.x, p.y, '#62f2ff', 6, 0.55);
    }

    this.audio.playPowerup();
    this.emitHudSnapshot();
  }

  private pickFoodType(): FoodTypeDef {
    let total = 0;
    for (let i = 0; i < FOOD_TYPES.length; i++) total += FOOD_TYPES[i].weight;
    let r = Math.random() * total;
    for (let i = 0; i < FOOD_TYPES.length; i++) {
      r -= FOOD_TYPES[i].weight;
      if (r <= 0) return FOOD_TYPES[i];
    }
    return FOOD_TYPES[0];
  }

  private randomArenaPoint(margin = 160): { x: number; y: number } {
    const a = Math.random() * Math.PI * 2;
    const dist = Math.sqrt(Math.random()) * (ARENA_RADIUS - margin);
    return { x: Math.cos(a) * dist, y: Math.sin(a) * dist };
  }

  private spawnNearPlayerClusterPoint(): { x: number; y: number } {
    if (this.player && this.player.alive) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 780 + Math.random() * 1750;
      const fx = this.player.x + Math.cos(ang) * dist;
      const fy = this.player.y + Math.sin(ang) * dist;
      const rad = Math.sqrt(fx * fx + fy * fy);
      const maxR = ARENA_RADIUS - 160;
      if (rad > maxR) {
        return { x: (fx / rad) * maxR, y: (fy / rad) * maxR };
      }
      return { x: fx, y: fy };
    }
    return this.randomArenaPoint(120);
  }

  private recycleDistantFood(): void {
    if (this.state !== 'playing' || !this.player || !this.player.alive) return;
    const px = this.player.x;
    const py = this.player.y;
    const farDistSq = 3400 * 3400;
    let moved = 0;
    const maxMove = 36;

    // Pick 3 mini-cluster centers just beyond the player's current screen so food feels lush everywhere
    const c1 = this.spawnNearPlayerClusterPoint();
    const c2 = this.spawnNearPlayerClusterPoint();
    const c3 = this.spawnNearPlayerClusterPoint();
    const centers = [c1, c2, c3];

    for (let i = 0; i < this.foods.length && moved < maxMove; i++) {
      const f = this.foods[i];
      if (f._eaten || f.isLootOrb) continue;
      const dx = f.x - px;
      const dy = f.y - py;
      if (dx * dx + dy * dy > farDistSq) {
        const ctr = centers[moved % 3];
        const a = Math.random() * Math.PI * 2;
        const d = Math.sqrt(Math.random()) * 260;
        const nx = ctr.x + Math.cos(a) * d;
        const ny = ctr.y + Math.sin(a) * d;
        if (nx * nx + ny * ny < (ARENA_RADIUS - 150) * (ARENA_RADIUS - 150)) {
          f.x = nx;
          f.y = ny;
          moved++;
        }
      }
    }
  }

  public spawnFood(x?: number, y?: number, typeOverride?: FoodTypeDef): void {
    const pos = x !== undefined && y !== undefined ? { x, y } : this.randomArenaPoint(120);
    const t = typeOverride ?? this.pickFoodType();
    const item: FoodItem = {
      x: pos.x,
      y: pos.y,
      type: t.id,
      val: t.val,
      r: t.radius,
      isCoin: !!t.isCoin,
      isGem: !!t.isGem,
      phase: Math.random() * Math.PI * 2,
      color: null,
    };
    this.foods.push(item);
    this.foodGrid.insert(item.x, item.y, item);
  }

  public spawnDropOrb(
    x: number,
    y: number,
    val: number,
    color: string,
    isLootOrb = false
  ): void {
    // Prevent unbounded boost-trail orb bloat while preserving defeated-worm loot
    if (!isLootOrb && this.foods.length > FOOD_TARGET + 250) return;
    const r = isLootOrb
      ? Math.min(34, 15 + Math.sqrt(val) * 5.2)
      : Math.min(20, 9 + Math.sqrt(val) * 3.5);
    const item: FoodItem = {
      x,
      y,
      type: 'orb',
      val,
      r,
      isCoin: false,
      isGem: false,
      isLootOrb,
      phase: Math.random() * Math.PI * 2,
      color: color || '#ffd447',
    };
    this.foods.push(item);
    this.foodGrid.insert(item.x, item.y, item);
  }

  private spawnPotion(): void {
    const pos = this.randomArenaPoint(300);
    const pt = POTION_TYPES[Math.floor(Math.random() * POTION_TYPES.length)];
    this.potions.push({
      x: pos.x,
      y: pos.y,
      pt,
      phase: Math.random() * Math.PI * 2,
    });
  }

  private spawnPiggyBank(nearPos?: { x: number; y: number }): void {
    const anchor =
      nearPos ??
      (this.foodClusters.length > 0
        ? this.foodClusters[Math.floor(Math.random() * this.foodClusters.length)]
        : this.randomArenaPoint(420));
    const px = anchor.x + (Math.random() - 0.5) * 260;
    const py = anchor.y + (Math.random() - 0.5) * 260;
    this.piggyBanks.push({
      x: px,
      y: py,
      phase: Math.random() * Math.PI * 2,
      bonusCoins: 35,
    });
    // Surround newly spawned Piggy Bank with a juicy mini-cluster of treats
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.random() * 0.4;
      const d = 65 + Math.random() * 85;
      this.spawnFood(px + Math.cos(a) * d, py + Math.sin(a) * d);
    }
  }

  public spawnParticle(
    x: number,
    y: number,
    color: string,
    size = 6,
    life = 0.5,
    vx = 0,
    vy = 0
  ): void {
    if (this.particles.length > 140) return;
    this.particles.push({
      x,
      y,
      vx: vx || (Math.random() - 0.5) * 90,
      vy: vy || (Math.random() - 0.5) * 90,
      color,
      size,
      life,
      maxLife: life,
    });
  }

  public spawnSpeedStreak(
    x: number,
    y: number,
    angle: number,
    color: string,
    length: number,
    width: number,
    life: number
  ): void {
    if (this.speedStreaks.length > 120) return;
    const backSpeed = 160 + Math.random() * 140;
    this.speedStreaks.push({
      x,
      y,
      vx: -Math.cos(angle) * backSpeed,
      vy: -Math.sin(angle) * backSpeed,
      angle,
      length,
      width,
      color,
      life,
      maxLife: life,
    });
  }

  private addFloatText(x: number, y: number, text: string, color = '#ffffff', size = 18): void {
    this.floatTexts.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
  }

  private spawnBossBot(seedIndex: number): void {
    const seed = GIANT_BOSS_SEEDS[seedIndex % GIANT_BOSS_SEEDS.length];
    const pos = this.randomArenaPoint(900);
    if (this.player && this.player.alive) {
      const d = Math.hypot(pos.x - this.player.x, pos.y - this.player.y);
      if (d < 1200) {
        pos.x = -pos.x;
        pos.y = -pos.y;
      }
    }
    const baseMassScore = Math.floor(seed.mass * 10);
    this.worms.push(
      new Worm({
        id: 'boss_' + seedIndex + '_' + Math.random().toString(36).slice(2, 6),
        name: seed.name,
        isPlayer: false,
        isBoss: true,
        scoreOffset: Math.max(0, seed.score - baseMassScore),
        skinId: seed.skinId,
        accId: seedIndex === 0 ? 'crown' : seedIndex % 2 === 0 ? 'shades' : 'horns',
        x: pos.x,
        y: pos.y,
        mass: seed.mass,
        persona: 'hunter',
      })
    );
  }

  private spawnBot(initial = false): void {
    const pos = this.randomArenaPoint(420);
    if (this.player && this.player.alive) {
      const d = Math.hypot(pos.x - this.player.x, pos.y - this.player.y);
      if (d < 560) {
        pos.x = -pos.x;
        pos.y = -pos.y;
      }
    }
    const skin = SKINS[Math.floor(Math.random() * SKINS.length)];
    const acc =
      Math.random() < 0.45
        ? ACCESSORIES[Math.floor(Math.random() * ACCESSORIES.length)]
        : ACCESSORIES[0];
    const startMass = initial
      ? Math.random() < 0.22
        ? 220 + Math.random() * 280
        : 32 + Math.random() * 140
      : 30 + Math.random() * 95;
    const scoreBoost = initial && Math.random() < 0.35 ? Math.floor(Math.random() * 140000) : 0;

    this.worms.push(
      new Worm({
        id: 'bot_' + Math.random().toString(36).slice(2, 8),
        name: BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)],
        isPlayer: false,
        scoreOffset: scoreBoost,
        skinId: skin.id,
        accId: acc.id,
        x: pos.x,
        y: pos.y,
        mass: startMass,
      })
    );
  }

  private initArena(isMenuDemo = false): void {
    this.worms = [];
    this.foods = [];
    this.foodGrid.clear();
    this.potions = [];
    this.piggyBanks = [];
    this.particles = [];
    this.speedStreaks = [];
    this.floatTexts = [];
    this.chest = null;
    this.chestTimer = isMenuDemo ? 999 : 16;
    this.chestProgress = 0;

    // Generate 48 rich food cluster hotspots (10 dense clusters near spawn + 38 across arena)
    this.foodClusters = [
      { x: 340, y: -220 },
      { x: -380, y: 260 },
      { x: 180, y: 460 },
      { x: -420, y: -390 },
      { x: 860, y: 120 },
      { x: -840, y: -160 },
      { x: 120, y: -920 },
      { x: -160, y: 940 },
      { x: 1350, y: -640 },
      { x: -1280, y: 720 },
    ];
    for (let i = 0; i < 38; i++) {
      this.foodClusters.push(this.randomArenaPoint(520));
    }

    // Spawn dense juicy clusters near player start (320 items) + rich clusters across the arena (680 items)
    const nearSpawnCount = Math.floor(FOOD_TARGET * 0.32);
    for (let i = 0; i < nearSpawnCount; i++) {
      const c = this.foodClusters[i % 10];
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * 340;
      this.spawnFood(c.x + Math.cos(ang) * dist, c.y + Math.sin(ang) * dist);
    }
    const worldClusterCount = Math.floor(FOOD_TARGET * 0.78);
    for (let i = nearSpawnCount; i < worldClusterCount; i++) {
      const c = this.foodClusters[10 + (i % (this.foodClusters.length - 10))];
      const ang = Math.random() * Math.PI * 2;
      const dist = Math.sqrt(Math.random()) * 420;
      this.spawnFood(c.x + Math.cos(ang) * dist, c.y + Math.sin(ang) * dist);
    }
    for (let i = worldClusterCount; i < FOOD_TARGET; i++) this.spawnFood();

    for (let i = 0; i < POTION_TARGET; i++) this.spawnPotion();
    // Spawn 2 Piggy Banks near start so players experience them early, plus remaining across food clusters
    this.spawnPiggyBank({ x: 420, y: -220 });
    this.spawnPiggyBank({ x: -720, y: 540 });
    for (let i = 2; i < PIGGY_TARGET; i++) this.spawnPiggyBank();

    // Spawn 9 Giant Boss AI Worms + remaining standard roaming bots
    for (let i = 0; i < GIANT_BOSS_SEEDS.length; i++) {
      this.spawnBossBot(i);
    }
    for (let i = GIANT_BOSS_SEEDS.length; i < BOT_COUNT; i++) {
      this.spawnBot(true);
    }

    // Populate lightweight distant arena contenders to reach 132 total live players in the arena
    const rivalCount = Math.max(0, TOTAL_ARENA_PLAYERS - BOT_COUNT - 1);
    this.distantRivals = [];
    for (let i = 0; i < rivalCount; i++) {
      const t = i / Math.max(1, rivalCount - 1);
      // Smooth exponential score curve from ~240,000 down to ~420
      const baseScore = Math.floor(420 + Math.pow(1 - t, 2.3) * 238000 + Math.random() * 850);
      const baseName = BOT_NAMES[(i * 7 + 3) % BOT_NAMES.length];
      this.distantRivals.push({
        name: `${baseName}${10 + ((i * 13) % 89)}`,
        score: baseScore,
      });
    }

    if (!isMenuDemo) {
      const save = this.callbacks.getSave();
      this.sessionCoins = 0;
      this.piggyBankActive = false;
      this.piggyBankCoins = 0;
      this.piggyFoodTick = 0;
      this.sessionKills = 0;
      this.bestRank = TOTAL_ARENA_PLAYERS;
      this.revivedThisRun = false;
      this.killStreakCount = 0;
      this.killStreakTimer = 0;
      this.wasArenaKing = false;
      this.missionIdx = 0;
      this.missionTimeLeft = ARENA_MISSIONS[0].duration;

      this.player = new Worm({
        id: 'player',
        name: save.name || 'PlayerOne',
        isPlayer: true,
        skinId: save.skin,
        accId: save.acc,
        x: 0,
        y: 0,
        mass: 32,
      });
      this.player.buffs.ghost = 2.5;
      this.worms.push(this.player);
      this.camX = 0;
      this.camY = 0;
      this.camZoom = 1;
    } else {
      this.player = null;
      this.camX = 0;
      this.camY = 0;
      this.camZoom = 0.85;
    }
  }

  private burstWormIntoFood(worm: Worm): void {
    const segs = worm.segments;
    const totalVal = Math.max(18, worm.mass * 0.72);
    const dropCount = Math.min(54, Math.max(12, Math.floor(segs.length * 0.62)));
    const perOrb = totalVal / dropCount;
    const coinFood = FOOD_TYPES.find((f) => f.isCoin) ?? FOOD_TYPES[0];

    for (let i = 0; i < dropCount; i++) {
      const s = segs[Math.floor((i / dropCount) * segs.length)];
      const ox = s.x + (Math.random() - 0.5) * worm.radius * 1.5;
      const oy = s.y + (Math.random() - 0.5) * worm.radius * 1.5;
      if (i % 4 === 0) {
        this.spawnFood(ox, oy, coinFood); // Big gleaming Coin
      } else {
        this.spawnDropOrb(ox, oy, perOrb, worm.getSegmentColor(i), true);
      }
      if (i % 2 === 0) {
        this.spawnParticle(ox, oy, worm.getSegmentColor(i), 10, 0.75);
      }
    }
  }

  private updateTreasureChest(dt: number): void {
    if (!this.chest) {
      this.chestTimer -= dt;
      if (this.chestTimer <= 0) {
        let pos = this.randomArenaPoint(560);
        // Spawn within exciting, reachable distance of the player on the massive arena
        if (this.player && this.player.alive) {
          const ang = Math.random() * Math.PI * 2;
          const dist = 950 + Math.random() * 1400;
          const cx = this.player.x + Math.cos(ang) * dist;
          const cy = this.player.y + Math.sin(ang) * dist;
          const rad = Math.hypot(cx, cy);
          const maxR = ARENA_RADIUS - 620;
          if (rad > maxR) {
            pos = { x: (cx / rad) * maxR, y: (cy / rad) * maxR };
          } else {
            pos = { x: cx, y: cy };
          }
        }
        this.chest = { x: pos.x, y: pos.y, r: 34, pulse: 0 };
        this.chestProgress = 0;
        this.callbacks.onBanner('💎 GOLDEN CHEST SPAWNED! ENCIRCLE IT!');
        this.audio.playPowerup();
      }
      return;
    }

    this.chest.pulse += dt * 4;
    const p = this.player;
    if (!p || !p.alive) {
      this.chestProgress = 0;
      return;
    }

    const cx = this.chest.x;
    const cy = this.chest.y;
    const segs = p.segments;
    if (segs.length < 10) {
      this.chestProgress = 0;
      return;
    }

    let prevAngle = Math.atan2(segs[0].y - cy, segs[0].x - cx);
    let cumAngle = 0;
    let maxAbsCum = 0;
    let withinRange = true;

    for (let i = 1; i < segs.length; i++) {
      const dx = segs[i].x - cx;
      const dy = segs[i].y - cy;
      if (dx * dx + dy * dy > 520 * 520) {
        withinRange = false;
        break;
      }
      const ang = Math.atan2(dy, dx);
      let d = ang - prevAngle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      cumAngle += d;
      prevAngle = ang;
      if (Math.abs(cumAngle) > maxAbsCum) maxAbsCum = Math.abs(cumAngle);

      if (maxAbsCum >= 5.67) {
        this.triggerChestReward(cx, cy, p);
        return;
      }
    }

    this.chestProgress = withinRange ? Math.min(1, maxAbsCum / 5.67) : 0;
  }

  private triggerChestReward(cx: number, cy: number, player: Worm): void {
    this.chest = null;
    this.chestTimer = CHEST_INTERVAL;
    this.chestProgress = 0;

    this.audio.playExplosionFanfare(true);
    this.callbacks.onBanner('🔥 TREASURE ENCIRCLED! FRENZY MODE!');
    this.addFloatText(cx, cy - 30, '+50 🪙 FRENZY!', '#ffd447', 24);

    this.sessionCoins += 50;
    this.callbacks.onSaveChange((prev) => ({
      ...prev,
      coins: prev.coins + 50,
      powerups: {
        magnet: prev.powerups.magnet + 1,
        speed: prev.powerups.speed + 1,
        zoom: prev.powerups.zoom + 1,
      },
    }));

    player.buffs.frenzy = 12;
    player.buffs.magnet = Math.max(player.buffs.magnet, 12);
    player.buffs.mult = Math.max(player.buffs.mult, 12);

    const coinFood = FOOD_TYPES.find((f) => f.isCoin) ?? FOOD_TYPES[0];
    const gemFood = FOOD_TYPES.find((f) => f.isGem) ?? FOOD_TYPES[0];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + Math.random() * 0.2;
      const d = 30 + Math.random() * 140;
      const fx = cx + Math.cos(a) * d;
      const fy = cy + Math.sin(a) * d;
      this.spawnFood(fx, fy, i % 4 === 0 ? gemFood : coinFood);
      this.spawnParticle(fx, fy, '#ffd447', 8, 0.8);
    }
  }

  private killWorm(victim: Worm, killer: Worm | null, reason: string): void {
    if (!victim.alive) return;
    victim.alive = false;
    this.burstWormIntoFood(victim);

    if (killer && killer.alive) {
      killer.kills++;
      if (killer.isPlayer) {
        this.sessionKills++;
        this.killStreakCount++;
        this.killStreakTimer = 12;

        const bonus = Math.min(40, 8 + Math.floor(victim.mass * 0.08));
        this.sessionCoins += bonus;
        if (this.piggyBankActive) {
          this.piggyBankCoins += 15;
        }
        this.callbacks.onSaveChange((prev) => ({
          ...prev,
          coins: prev.coins + bonus,
          totalKills: prev.totalKills + 1,
        }));
        this.audio.playExplosionFanfare(false);
        this.addFloatText(
          victim.x,
          victim.y - 24,
          `DEFEATED ${victim.name}! +${bonus}🪙`,
          '#ff63a5',
          20
        );

        // Trigger Epic Kill Streak neon pop-ups!
        if (this.killStreakCount === 2) {
          this.streakPopupSeq++;
          this.audio.playStreakFanfare(false);
          this.callbacks.onKillStreak({
            id: this.streakPopupSeq,
            title: 'DOUBLE KILL!',
            subtitle: '2X TAKEDOWN STREAK',
            theme: 'double',
          });
        } else if (this.killStreakCount === 3) {
          this.streakPopupSeq++;
          this.audio.playStreakFanfare(false);
          this.callbacks.onKillStreak({
            id: this.streakPopupSeq,
            title: 'TRIPLE KILL!',
            subtitle: '3X ARENA DOMINATION',
            theme: 'triple',
          });
        } else if (this.killStreakCount === 4) {
          this.streakPopupSeq++;
          this.audio.playStreakFanfare(false);
          this.callbacks.onKillStreak({
            id: this.streakPopupSeq,
            title: 'MEGA KILL!',
            subtitle: '4X UNREAL COMBO',
            theme: 'mega',
          });
        } else if (this.killStreakCount >= 5) {
          this.streakPopupSeq++;
          this.audio.playStreakFanfare(true);
          this.callbacks.onKillStreak({
            id: this.streakPopupSeq,
            title: 'UNSTOPPABLE!',
            subtitle: `${this.killStreakCount}X RAMPAGE`,
            theme: 'unstoppable',
          });
        }
      }
    }

    if (victim.isPlayer && this.state === 'playing') {
      this.audio.playCrash();
      this.state = 'gameover';
      this.boostPressed = false;
      this.doubleTapBoostId = null;
      this.boostCameraBlend = 0;
      this.callbacks.onBoostStateChange(false);

      const finalScore = victim.displayScore;
      const piggyPayout = this.piggyBankCoins;
      if (piggyPayout > 0) {
        this.sessionCoins += piggyPayout;
        this.piggyBankCoins = 0;
      }

      this.callbacks.onSaveChange((prev) => ({
        ...prev,
        coins: prev.coins + piggyPayout,
        bestScore: Math.max(prev.bestScore, finalScore),
      }));

      this.callbacks.onGameOver({
        reason: reason || 'Outmaneuvered in the arena!',
        finalScore,
        bestRank: this.bestRank,
        kills: this.sessionKills,
        coinsEarned: this.sessionCoins,
        piggyBankCoins: piggyPayout,
        canRevive: !this.revivedThisRun,
      });
    }
  }

  private update(dt: number): void {
    this.time += dt;
    this.frameCount++;

    // Keep dense food clusters continuously available around the player with 1,000 total foods
    if (this.state === 'playing') {
      this.foodRecycleAccum += dt;
      if (this.foodRecycleAccum >= 1.2) {
        this.foodRecycleAccum = 0;
        this.recycleDistantFood();
      }
    }

    if (this.player && this.player.alive) {
      let ix = 0;
      let iy = 0;
      if (this.joy.active) {
        if (this.joy.dragged) {
          if (this.joy.dx * this.joy.dx + this.joy.dy * this.joy.dy > 9) {
            // Tethered floating virtual joystick vector (instant 360-degree circles!)
            ix = this.joy.dx;
            iy = this.joy.dy;
          }
        } else {
          // Direct finger-following when tapping & holding anywhere on screen
          const screenPX = this.width * 0.5 + (this.player.x - this.camX) * this.camZoom;
          const screenPY = this.height * 0.5 + (this.player.y - this.camY) * this.camZoom;
          const fdx = this.joy.currX - screenPX;
          const fdy = this.joy.currY - screenPY;
          if (fdx * fdx + fdy * fdy > 100) {
            ix = fdx;
            iy = fdy;
          }
        }
      } else {
        if (this.keys['ArrowLeft'] || this.keys['KeyA']) ix -= 1;
        if (this.keys['ArrowRight'] || this.keys['KeyD']) ix += 1;
        if (this.keys['ArrowUp'] || this.keys['KeyW']) iy -= 1;
        if (this.keys['ArrowDown'] || this.keys['KeyS']) iy += 1;
      }
      if (ix !== 0 || iy !== 0) {
        this.player.targetAngle = Math.atan2(iy, ix);
      }
      this.player.boosting = this.isAnyBoostActive();
    }

    // Build spatial grids (zero-allocation SegmentGridEntry object pooling!)
    this.foodGrid.clear();
    for (let i = 0; i < this.foods.length; i++) {
      const f = this.foods[i];
      this.foodGrid.insert(f.x, f.y, f);
    }

    this.segGrid.clear();
    let segPoolIdx = 0;
    for (let i = 0; i < this.worms.length; i++) {
      const w = this.worms[i];
      if (!w.alive) continue;
      const segs = w.segments;
      for (let s = 0; s < segs.length; s++) {
        const seg = segs[s];
        let entry = this.segEntryPool[segPoolIdx];
        if (!entry) {
          entry = { x: seg.x, y: seg.y, worm: w, idx: s };
          this.segEntryPool.push(entry);
        } else {
          entry.x = seg.x;
          entry.y = seg.y;
          entry.worm = w;
          entry.idx = s;
        }
        segPoolIdx++;
        this.segGrid.insert(seg.x, seg.y, entry);
      }
    }

    // Update worms (AI steering executes staggered every 3rd frame via frameCount)
    for (let i = 0; i < this.worms.length; i++) {
      this.worms[i].update(dt, this, this.frameCount);
    }

    // Food eating, magnet attraction & dynamic expressive face
    let coinsDelta = 0;
    for (let wi = 0; wi < this.worms.length; wi++) {
      const w = this.worms[wi];
      if (!w.alive) continue;

      const wRad = w.radius;
      const hasMagnet = w.buffs.magnet > 0;
      const pullRadius = hasMagnet ? wRad + 210 : wRad + 32;
      const pullRadiusSq = pullRadius * pullRadius;
      const eatRadius = wRad + 14;
      const nearby = this.foodGrid.query(w.x, w.y, Math.max(pullRadius, 150), this.tmpFoodList);

      let nearestDistSq = 99999999;
      let nearestFood: FoodItem | null = null;

      for (let fi = 0; fi < nearby.length; fi++) {
        const f = nearby[fi];
        if (f._eaten) continue;
        const dx = f.x - w.x;
        const dy = f.y - w.y;
        const dSq = dx * dx + dy * dy;

        if (dSq < nearestDistSq) {
          nearestDistSq = dSq;
          nearestFood = f;
        }

        const hitRadius =
          f.type === 'orb' ? f.r * (f.isLootOrb ? 0.9 : 0.65) : f.r * FOOD_VISUAL_SCALE * 0.52;
        const totalEatR = eatRadius + hitRadius;

        if (dSq < pullRadiusSq && dSq > 1) {
          const d = Math.sqrt(dSq);
          const pullSpeed = hasMagnet ? 460 : 180;
          f.x -= (dx / d) * pullSpeed * dt;
          f.y -= (dy / d) * pullSpeed * dt;
        }

        if (dSq < totalEatR * totalEatR) {
          f._eaten = true;
          const mult = w.buffs.mult > 0 ? 5 : 1;
          const growthScale = f.type === 'orb' && !f.isLootOrb ? 1 : FOOD_GROWTH_MULTIPLIER;
          w.mass += f.val * growthScale * mult;

          if (w.isPlayer) {
            if (f.isCoin) {
              const coinAmt = f.isGem ? 5 : 2;
              coinsDelta += coinAmt;
              this.sessionCoins += coinAmt;
              if (this.piggyBankActive) this.piggyBankCoins += coinAmt;
              this.audio.playCoin();
              this.addFloatText(f.x, f.y - 10, `+${coinAmt} 🪙`, '#ffd447', 15);
            } else if (f.isGem) {
              coinsDelta += 5;
              this.sessionCoins += 5;
              if (this.piggyBankActive) this.piggyBankCoins += 5;
              this.audio.playCoin();
              this.addFloatText(f.x, f.y - 10, '+5 💎', '#38e8ff', 17);
            } else {
              if (this.piggyBankActive) {
                this.piggyFoodTick++;
                if (this.piggyFoodTick >= 5) {
                  this.piggyFoodTick = 0;
                  this.piggyBankCoins += 2;
                }
              }
              this.audio.playEat(f.val > 4);
              if (mult > 1 && Math.random() < 0.25) {
                this.addFloatText(f.x, f.y - 10, 'x5!', '#ffd447', 14);
              }
            }
          }
        }
      }

      if (nearestFood) {
        w.lookAngle = Math.atan2(nearestFood.y - w.y, nearestFood.x - w.x);
        const mouthReach = wRad + 95;
        const mouthTarget =
          nearestDistSq < mouthReach * mouthReach
            ? Math.max(0, 1 - (Math.sqrt(nearestDistSq) - wRad) / 95)
            : 0;
        w.mouthOpen += (mouthTarget - w.mouthOpen) * Math.min(1, dt * 14);
      } else {
        w.lookAngle = w.angle;
        w.mouthOpen += (0 - w.mouthOpen) * Math.min(1, dt * 10);
      }

      // Potions (squared distance check)
      const potHitSq = (wRad + 26) * (wRad + 26);
      for (let pi = this.potions.length - 1; pi >= 0; pi--) {
        const pot = this.potions[pi];
        const dx = pot.x - w.x;
        const dy = pot.y - w.y;
        if (dx * dx + dy * dy < potHitSq) {
          w.buffs[pot.pt.id] = pot.pt.duration;
          if (w.isPlayer) {
            this.audio.playPowerup();
            this.addFloatText(
              pot.x,
              pot.y - 16,
              `${pot.pt.icon} ${pot.pt.label.toUpperCase()}!`,
              pot.pt.glow,
              20
            );
          }
          for (let k = 0; k < 10; k++) {
            this.spawnParticle(pot.x, pot.y, pot.pt.glow, 6, 0.5);
          }
          this.potions.splice(pi, 1);
        }
      }

      // Glowing Piggy Bank Tokens (Player pickup)
      if (w.isPlayer) {
        const piggyHitSq = (wRad + 34) * (wRad + 34);
        for (let bi = this.piggyBanks.length - 1; bi >= 0; bi--) {
          const pb = this.piggyBanks[bi];
          const dx = pb.x - w.x;
          const dy = pb.y - w.y;
          if (dx * dx + dy * dy < piggyHitSq) {
            this.piggyBankActive = true;
            this.piggyBankCoins += pb.bonusCoins;
            this.audio.playCoin();
            this.audio.playPowerup();
            this.addFloatText(
              pb.x,
              pb.y - 20,
              `🐷 +${pb.bonusCoins} 🪙 BANKED!`,
              '#ff85d0',
              21
            );
            for (let k = 0; k < 14; k++) {
              this.spawnParticle(
                pb.x,
                pb.y,
                k % 2 === 0 ? '#ff6ec7' : '#ffd447',
                7,
                0.62
              );
            }
            this.piggyBanks.splice(bi, 1);
            this.callbacks.onPiggyBankActivated(this.piggyBankCoins);
          }
        }
      }
    }

    if (coinsDelta > 0) {
      this.callbacks.onSaveChange((prev) => ({ ...prev, coins: prev.coins + coinsDelta }));
    }

    // Remove eaten foods in O(1) swap-and-pop & replenish up to FOOD_TARGET (1,000) densely around player
    for (let i = this.foods.length - 1; i >= 0; i--) {
      if (this.foods[i]._eaten) {
        const last = this.foods.length - 1;
        if (i !== last) this.foods[i] = this.foods[last];
        this.foods.pop();
      }
    }
    while (this.foods.length < FOOD_TARGET) {
      if (this.player && this.player.alive && Math.random() < 0.65) {
        const p = this.spawnNearPlayerClusterPoint();
        this.spawnFood(p.x, p.y);
      } else {
        this.spawnFood();
      }
    }
    while (this.potions.length < POTION_TARGET) this.spawnPotion();
    while (this.piggyBanks.length < PIGGY_TARGET) this.spawnPiggyBank();

    // Worm vs Wall & Worm vs Worm Body Collisions
    for (let wi = 0; wi < this.worms.length; wi++) {
      const w = this.worms[wi];
      if (!w.alive) continue;

      const maxWallR = ARENA_RADIUS - w.radius * 0.6;
      if (w.x * w.x + w.y * w.y >= maxWallR * maxWallR) {
        this.killWorm(w, null, 'Crashed into the Danger Barrier');
        continue;
      }

      if (w.buffs.ghost > 0) continue;

      const hitSegs = this.segGrid.query(w.x, w.y, w.radius + 54, this.tmpSegList);
      for (let si = 0; si < hitSegs.length; si++) {
        const seg = hitSegs[si];
        if (seg.worm === w || !seg.worm.alive) continue;
        const dx = seg.x - w.x;
        const dy = seg.y - w.y;
        const hitDist = w.radius * 0.78 + seg.worm.radius * 0.82;
        if (dx * dx + dy * dy < hitDist * hitDist) {
          this.killWorm(w, seg.worm, `Ran into ${seg.worm.name}`);
          break;
        }
      }
    }

    // Remove dead bots & repopulate (preserve 9 Giant Bosses)
    for (let i = this.worms.length - 1; i >= 0; i--) {
      if (!this.worms[i].alive && !this.worms[i].isPlayer) {
        this.worms.splice(i, 1);
      }
    }
    const bossAlive = this.worms.filter((w) => w.isBoss).length;
    for (let i = bossAlive; i < GIANT_BOSS_SEEDS.length; i++) {
      this.spawnBossBot(i);
    }
    const botAlive = this.worms.filter((w) => !w.isPlayer).length;
    for (let i = botAlive; i < BOT_COUNT; i++) this.spawnBot(false);

    if (this.state === 'playing') {
      this.updateTreasureChest(dt);
      if (this.killStreakTimer > 0) {
        this.killStreakTimer -= dt;
        if (this.killStreakTimer <= 0) {
          this.killStreakCount = 0;
        }
      }

      // Live Top-Center Mission Countdown & Weight Goal Completion
      const activeMission = ARENA_MISSIONS[this.missionIdx] ?? ARENA_MISSIONS[0];
      this.missionTimeLeft -= dt;
      if (this.missionTimeLeft <= 0) {
        this.missionTimeLeft = activeMission.duration;
      }
      if (this.player && this.player.alive) {
        const currentWeight = this.player.displayScore;
        if (currentWeight >= activeMission.target) {
          this.sessionCoins += activeMission.rewardCoins;
          this.callbacks.onSaveChange((prev) => ({
            ...prev,
            coins: prev.coins + activeMission.rewardCoins,
            powerups: {
              magnet: prev.powerups.magnet + 1,
              speed: prev.powerups.speed + 1,
              zoom: prev.powerups.zoom + 1,
            },
          }));
          this.audio.playStreakFanfare(true);
          this.callbacks.onBanner(
            `🏆 MISSION COMPLETE! +${activeMission.rewardCoins} 🪙 & +1 ALL POWER-UPS!`
          );
          if (this.missionIdx < ARENA_MISSIONS.length - 1) {
            this.missionIdx++;
          }
          this.missionTimeLeft = ARENA_MISSIONS[this.missionIdx].duration;
        }
      }
    }

    // Update #1 Ranked Arena King Crown across all worms (by displayScore)
    let topWorm: Worm | null = null;
    for (let i = 0; i < this.worms.length; i++) {
      const w = this.worms[i];
      if (!w.alive) {
        w.isLeader = false;
        continue;
      }
      if (!topWorm || w.displayScore > topWorm.displayScore) {
        topWorm = w;
      }
    }
    for (let i = 0; i < this.worms.length; i++) {
      this.worms[i].isLeader = this.worms[i] === topWorm;
    }

    if (this.state === 'playing' && this.player && this.player.alive) {
      const isKingNow = topWorm === this.player && this.player.mass > 45;
      if (isKingNow && !this.wasArenaKing) {
        this.wasArenaKing = true;
        this.streakPopupSeq++;
        this.audio.playStreakFanfare(true);
        this.callbacks.onKillStreak({
          id: this.streakPopupSeq,
          title: '👑 ARENA KING!',
          subtitle: '#1 LONGEST WORM IN THE ARENA',
          theme: 'king',
        });
      } else if (topWorm !== this.player) {
        this.wasArenaKing = false;
      }
    }

    // Particles, speed streaks & floating texts (O(1) swap-and-pop removal)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) {
        const last = this.particles.length - 1;
        if (i !== last) this.particles[i] = this.particles[last];
        this.particles.pop();
      }
    }
    for (let i = this.speedStreaks.length - 1; i >= 0; i--) {
      const st = this.speedStreaks[i];
      st.x += st.vx * dt;
      st.y += st.vy * dt;
      st.life -= dt;
      if (st.life <= 0) {
        const last = this.speedStreaks.length - 1;
        if (i !== last) this.speedStreaks[i] = this.speedStreaks[last];
        this.speedStreaks.pop();
      }
    }
    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.y -= 42 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        const last = this.floatTexts.length - 1;
        if (i !== last) this.floatTexts[i] = this.floatTexts[last];
        this.floatTexts.pop();
      }
    }

    // Camera follow & dynamic high-speed zoom-out
    if (this.state === 'playing' && this.player && this.player.alive) {
      const isPlayerRocket =
        (this.player.boosting && this.player.mass > 14) ||
        this.player.buffs.frenzy > 0 ||
        this.player.buffs.speed > 0;
      const targetBlend = isPlayerRocket ? 1 : 0;
      this.boostCameraBlend += (targetBlend - this.boostCameraBlend) * Math.min(1, dt * 6);

      this.camX += (this.player.x - this.camX) * Math.min(1, dt * 9.5);
      this.camY += (this.player.y - this.camY) * Math.min(1, dt * 9.5);
      let targetZoom = Math.max(0.55, 1.04 - (this.player.radius - 16) * 0.012);
      if (this.player.buffs.zoom > 0) targetZoom *= 0.68;
      // Subtle high-speed zoom-out so the player sees further ahead while boosting
      targetZoom *= 1 - 0.14 * this.boostCameraBlend;
      if (this.width < 550 || this.height < 480) targetZoom *= 0.84;
      this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 4.2);
    } else if (this.state === 'menu') {
      this.boostCameraBlend = 0;
      this.camX = Math.cos(this.time * 0.14) * 1600;
      this.camY = Math.sin(this.time * 0.11) * 1600;
      this.camZoom = 0.78;
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;

    ctx.save();
    // Deep Royal Blue backdrop outside the glowing arena wall
    ctx.fillStyle = '#0b3159';
    ctx.fillRect(0, 0, W, H);

    ctx.translate(W / 2, H / 2);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    const viewHalfW = W / 2 / this.camZoom;
    const viewHalfH = H / 2 / this.camZoom;
    const camDistFromOrigin = Math.sqrt(this.camX * this.camX + this.camY * this.camY);
    const maxViewExtent = Math.sqrt(viewHalfW * viewHalfW + viewHalfH * viewHalfH);
    const nearArenaWall = camDistFromOrigin + maxViewExtent + 80 >= ARENA_RADIUS;

    // 1. Vibrant Royal Blue Textured Honeycomb Arena Floor (#16599c to #0f4278)
    // Skip expensive circular clip when camera is well inside the arena
    if (nearArenaWall) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
      ctx.clip();
    }

    if (this.hexPattern) {
      ctx.fillStyle = this.hexPattern;
      ctx.fillRect(
        this.camX - viewHalfW - 40,
        this.camY - viewHalfH - 40,
        viewHalfW * 2 + 80,
        viewHalfH * 2 + 80
      );
    }

    if (nearArenaWall) {
      ctx.restore();

      // 2. Glowing Danger Boundary Wall (multi-pass crisp strokes — ZERO shadowBlur GPU stall!)
      ctx.beginPath();
      ctx.arc(0, 0, ARENA_RADIUS, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 87, 34, 0.26)';
      ctx.lineWidth = 36;
      ctx.stroke();

      ctx.strokeStyle = '#ff421c';
      ctx.lineWidth = 14;
      ctx.stroke();

      ctx.strokeStyle = '#ffd080';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    // 3. Pre-Rendered 1.8x Juicy Foods & Cached Glowing Loot Orbs (Spatial Grid Viewport Culling)
    const foodPad = 115;
    const visibleFoods = this.foodGrid.queryRect(
      this.camX - viewHalfW - foodPad,
      this.camY - viewHalfH - foodPad,
      this.camX + viewHalfW + foodPad,
      this.camY + viewHalfH + foodPad,
      this.visibleFoodList
    );
    for (let i = 0; i < visibleFoods.length; i++) {
      const f = visibleFoods[i];
      if (
        f._eaten ||
        Math.abs(f.x - this.camX) > viewHalfW + foodPad ||
        Math.abs(f.y - this.camY) > viewHalfH + foodPad
      ) {
        continue;
      }

      const bob = Math.sin(this.time * 3.5 + f.phase) * 3;
      const pulse = 1 + Math.sin(this.time * 4 + f.phase) * 0.08;

      if (f.type === 'orb') {
        const r = f.r * pulse;
        const orbCol = f.color || '#ffd447';

        if (f.isLootOrb) {
          // Pre-rendered radiant 3D loot orb sprite (ZERO per-frame createRadialGradient!)
          const orbSprite = getLootOrbSprite(this.sprites, orbCol);
          const drawSz = r * LOOT_ORB_DRAW_SCALE;
          ctx.drawImage(orbSprite, f.x - drawSz * 0.5, f.y + bob - drawSz * 0.5, drawSz, drawSz);
        } else {
          const isHex = orbCol.startsWith('#') && orbCol.length >= 7;
          ctx.fillStyle = isHex ? `${orbCol}44` : 'rgba(255,212,71,0.28)';
          ctx.beginPath();
          ctx.arc(f.x, f.y + bob, r * 1.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = orbCol;
          ctx.beginPath();
          ctx.arc(f.x, f.y + bob, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.72)';
          ctx.beginPath();
          ctx.arc(f.x - r * 0.3, f.y + bob - r * 0.3, r * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const sprite = this.sprites[f.type];
        if (sprite) {
          const sz = f.r * 2.35 * FOOD_VISUAL_SCALE * pulse;
          ctx.drawImage(sprite, f.x - sz * 0.5, f.y + bob - sz * 0.5, sz, sz);
        }
      }
    }

    // 4. Power-Up Potions
    for (let i = 0; i < this.potions.length; i++) {
      const pot = this.potions[i];
      if (
        Math.abs(pot.x - this.camX) > viewHalfW + 60 ||
        Math.abs(pot.y - this.camY) > viewHalfH + 60
      ) {
        continue;
      }
      const bob = Math.sin(this.time * 3 + pot.phase) * 4;
      const haloR = 30 + Math.sin(this.time * 5 + pot.phase) * 5;
      ctx.fillStyle = `${pot.pt.glow}33`;
      ctx.beginPath();
      ctx.arc(pot.x, pot.y + bob, haloR, 0, Math.PI * 2);
      ctx.fill();
      const sprite = this.sprites['potion_' + pot.pt.id];
      if (sprite) {
        ctx.drawImage(sprite, pot.x - 32, pot.y + bob - 32, 64, 64);
      }
    }

    // 4.5 Glowing Pink & Gold Piggy Bank Tokens (pre-rendered halo + sprite, ZERO gradients!)
    const piggySprite = this.sprites.piggybank;
    const piggyHalo = this.sprites.piggy_halo;
    if (piggySprite) {
      for (let i = 0; i < this.piggyBanks.length; i++) {
        const pb = this.piggyBanks[i];
        if (
          Math.abs(pb.x - this.camX) > viewHalfW + 85 ||
          Math.abs(pb.y - this.camY) > viewHalfH + 85
        ) {
          continue;
        }
        const bob = Math.sin(this.time * 3.8 + pb.phase) * 4.5;
        const pulse = 1 + Math.sin(this.time * 4.5 + pb.phase) * 0.08;

        if (piggyHalo) {
          const haloSz = 92 * pulse;
          ctx.drawImage(piggyHalo, pb.x - haloSz * 0.5, pb.y + bob - haloSz * 0.5, haloSz, haloSz);
        }

        const sz = 76 * pulse;
        ctx.drawImage(piggySprite, pb.x - sz * 0.5, pb.y + bob - sz * 0.5, sz, sz);
      }
    }

    // 5. Golden Treasure Chest & Encirclement Ring (pre-rendered halo + sprite)
    if (this.chest) {
      const c = this.chest;
      if (
        Math.abs(c.x - this.camX) <= viewHalfW + 120 &&
        Math.abs(c.y - this.camY) <= viewHalfH + 120
      ) {
        const pulse = 1 + Math.sin(c.pulse) * 0.08;
        const chestHalo = this.sprites.chest_halo;
        if (chestHalo) {
          const hSz = 166 * pulse;
          ctx.drawImage(chestHalo, c.x - hSz * 0.5, c.y - hSz * 0.5, hSz, hSz);
        }

        ctx.save();
        ctx.strokeStyle = 'rgba(255, 220, 90, 0.5)';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.arc(c.x, c.y, 70, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (this.chestProgress > 0.06) {
          ctx.strokeStyle = '#5bff95';
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(c.x, c.y, 70, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.chestProgress);
          ctx.stroke();
        }

        const chestSprite = this.sprites.chest;
        if (chestSprite) {
          ctx.drawImage(chestSprite, c.x - 48 * pulse, c.y - 48 * pulse, 96 * pulse, 96 * pulse);
        }

        ctx.font = '900 13px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffe566';
        ctx.fillText('ENCIRCLE TO OPEN!', c.x, c.y - 54);
      }
    }

    // 5.5 Neon Fire & Wind Speed-Streak Trails (behind worms)
    if (this.speedStreaks.length > 0) {
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < this.speedStreaks.length; i++) {
        const st = this.speedStreaks[i];
        if (
          Math.abs(st.x - this.camX) > viewHalfW + 120 ||
          Math.abs(st.y - this.camY) > viewHalfH + 120
        ) {
          continue;
        }
        const t = Math.max(0, st.life / st.maxLife);
        const len = st.length * (0.45 + 0.55 * t);
        const ex = st.x - Math.cos(st.angle) * len;
        const ey = st.y - Math.sin(st.angle) * len;

        // Outer neon glow stroke
        ctx.globalAlpha = t * 0.38;
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.width * 2.5 * t;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        // Bright white-hot core streak
        ctx.globalAlpha = t * 0.92;
        ctx.strokeStyle = st.color;
        ctx.lineWidth = st.width * t;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 6. Worms (bots first, player on top — all using pre-rendered segment sprites!)
    for (let i = 0; i < this.worms.length; i++) {
      const w = this.worms[i];
      if (!w.isPlayer) {
        w.draw(ctx, this.sprites, this.camX, this.camY, viewHalfW, viewHalfH, this.time);
      }
    }
    if (this.player) {
      this.player.draw(ctx, this.sprites, this.camX, this.camY, viewHalfW, viewHalfH, this.time);
    }

    // 7. Particles (cull offscreen particles)
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (
        Math.abs(p.x - this.camX) > viewHalfW + 30 ||
        Math.abs(p.y - this.camY) > viewHalfH + 30
      ) {
        continue;
      }
      const ratio = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = ratio;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * ratio, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 8. Floating pickup texts
    for (let i = 0; i < this.floatTexts.length; i++) {
      const ft = this.floatTexts[i];
      ctx.globalAlpha = Math.min(1, (ft.life / ft.maxLife) * 1.4);
      ctx.font = `900 ${ft.size}px "Outfit", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillText(ft.text, ft.x + 1.5, ft.y + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // 8.5 High-Speed Radial Wind Lines at Screen Perimeter when Player Boosts
    if (this.state === 'playing' && this.boostCameraBlend > 0.05) {
      ctx.save();
      ctx.lineCap = 'round';
      const cx = W / 2;
      const cy = H / 2;
      const maxRad = Math.hypot(cx, cy);
      const lineCount = 14;
      for (let i = 0; i < lineCount; i++) {
        const ang = (i / lineCount) * Math.PI * 2 + Math.sin(this.time * 5 + i) * 0.04;
        const phase = (this.time * 4.5 + i * 0.37) % 1;
        const innerR = maxRad * (0.64 + phase * 0.22);
        const outerR = innerR + 48 + phase * 42;
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(126, 249, 255, 0.32)' : 'rgba(255, 210, 90, 0.28)';
        ctx.globalAlpha = this.boostCameraBlend * (1 - phase) * 0.85;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * innerR, cy + Math.sin(ang) * innerR);
        ctx.lineTo(cx + Math.cos(ang) * outerR, cy + Math.sin(ang) * outerR);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 9. Cached Soft Royal Blue Screen Vignette (ZERO per-frame radial gradient!)
    if (this.vignetteCanvas) {
      ctx.drawImage(this.vignetteCanvas, 0, 0, W, H);
    }

    // Directional compass arrow to Golden Treasure Chest (pre-rendered sprite, ZERO shadowBlur!)
    if (this.state === 'playing' && this.chest && this.player && this.player.alive) {
      const dx = this.chest.x - this.camX;
      const dy = this.chest.y - this.camY;
      const screenDist = Math.hypot(dx * this.camZoom, dy * this.camZoom);
      if (screenDist > Math.min(W, H) * 0.44) {
        const ang = Math.atan2(dy, dx);
        const rad = Math.min(W, H) * 0.36;
        const ax = W / 2 + Math.cos(ang) * rad;
        const ay = H / 2 + Math.sin(ang) * rad;
        const arrowSprite = this.sprites.compass_arrow;
        if (arrowSprite) {
          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(ang);
          ctx.drawImage(arrowSprite, -32, -32, 64, 64);
          ctx.restore();
        }
      }
    }

    // Floating Virtual Joystick visual (pre-rendered thumb knob sprite!)
    if (this.state === 'playing' && this.joy.active) {
      const j = this.joy;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(j.startX, j.startY, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const maxR = 46;
      const dist = Math.sqrt(j.dx * j.dx + j.dy * j.dy);
      const scale = dist > maxR ? maxR / dist : 1;
      const kx = j.startX + j.dx * scale;
      const ky = j.startY + j.dy * scale;

      const knobSprite = this.sprites.joy_knob;
      if (knobSprite) {
        ctx.drawImage(knobSprite, kx - 32, ky - 32, 64, 64);
      }
    }
  }

  private emitHudSnapshot(): void {
    if (!this.player) return;
    const p = this.player;
    const score = p.displayScore;
    const save = this.callbacks.getSave();

    // Gently nudge distant arena contenders so the 132-player leaderboard feels live
    for (let i = 0; i < this.distantRivals.length; i++) {
      if (Math.random() < 0.15) {
        this.distantRivals[i].score += Math.floor(Math.random() * 140);
      }
    }

    const aliveWorms = this.worms.filter((w) => w.alive);
    const combinedEntries: Array<{ name: string; score: number; isPlayer: boolean }> = [
      ...aliveWorms.map((w) => ({
        name: w.name,
        score: w.displayScore,
        isPlayer: w.isPlayer,
      })),
      ...this.distantRivals.map((r) => ({
        name: r.name,
        score: r.score,
        isPlayer: false,
      })),
    ];

    combinedEntries.sort((a, b) => b.score - a.score);
    const playerRank = combinedEntries.findIndex((entry) => entry.isPlayer) + 1;
    if (playerRank > 0 && playerRank < this.bestRank) this.bestRank = playerRank;

    const leaderboard: LeaderboardEntry[] = combinedEntries.slice(0, 9).map((entry, idx) => ({
      rank: idx + 1,
      name: entry.name,
      score: entry.score,
      isPlayer: entry.isPlayer,
    }));

    const playerExtraRow: LeaderboardEntry | null =
      playerRank > 9 && p.alive
        ? { rank: playerRank, name: p.name, score, isPlayer: true }
        : null;

    const buffs: ActiveBuffBadge[] = [];
    if (p.buffs.frenzy > 0) {
      buffs.push({
        id: 'frenzy',
        label: 'FRENZY',
        icon: '🔥',
        seconds: Math.ceil(p.buffs.frenzy),
        color: '#ffd447',
      });
    }
    if (p.buffs.speed > 0) {
      buffs.push({
        id: 'speed',
        label: 'TURBO',
        icon: '⚡',
        seconds: Math.ceil(p.buffs.speed),
        color: '#ffe566',
      });
    }
    POTION_TYPES.forEach((pt) => {
      if (p.buffs[pt.id] > 0) {
        buffs.push({
          id: pt.id,
          label: pt.label,
          icon: pt.icon,
          seconds: Math.ceil(p.buffs[pt.id]),
          color: pt.glow,
        });
      }
    });

    const activeMission = ARENA_MISSIONS[this.missionIdx] ?? ARENA_MISSIONS[0];

    this.callbacks.onHudUpdate({
      score,
      rank: playerRank > 0 ? playerRank : 0,
      coins: save.coins,
      piggyBankCoins: this.piggyBankCoins,
      kills: this.sessionKills,
      aliveCount: combinedEntries.length,
      leaderboard,
      playerExtraRow,
      buffs,
      mission: {
        tier: activeMission.tier,
        title: activeMission.title,
        current: score,
        target: activeMission.target,
        timeLeft: Math.max(0, Math.ceil(this.missionTimeLeft)),
        totalTime: activeMission.duration,
        rewardCoins: activeMission.rewardCoins,
      },
      powerups: save.powerups,
      dockTimers: {
        magnet: Math.ceil(p.buffs.magnet),
        speed: Math.ceil(p.buffs.speed),
        zoom: Math.ceil(p.buffs.zoom),
      },
    });

    const sortedPhysical = aliveWorms.sort((a, b) => b.displayScore - a.displayScore);
    this.renderMinimap(sortedPhysical, p);
  }

  private renderMinimap(sorted: Worm[], player: Worm): void {
    const mCtx = this.minimapCtx;
    if (!mCtx) return;

    const size = 128;
    const half = size / 2;
    const mapR = 56;

    mCtx.clearRect(0, 0, size, size);

    // Translucent dark-blue square radar backdrop
    mCtx.fillStyle = 'rgba(4, 22, 48, 0.88)';
    mCtx.fillRect(0, 0, size, size);

    // Subtle radar grid crosshairs & concentric scan circle
    mCtx.strokeStyle = 'rgba(110, 194, 255, 0.16)';
    mCtx.lineWidth = 1;
    mCtx.beginPath();
    mCtx.moveTo(half, 6);
    mCtx.lineTo(half, size - 6);
    mCtx.moveTo(6, half);
    mCtx.lineTo(size - 6, half);
    mCtx.stroke();

    mCtx.strokeStyle = 'rgba(110, 194, 255, 0.28)';
    mCtx.beginPath();
    mCtx.arc(half, half, mapR, 0, Math.PI * 2);
    mCtx.stroke();
    mCtx.beginPath();
    mCtx.arc(half, half, mapR * 0.5, 0, Math.PI * 2);
    mCtx.stroke();

    // Food Cluster Hotspots
    mCtx.fillStyle = 'rgba(130, 225, 255, 0.34)';
    for (let i = 0; i < this.foodClusters.length; i += 2) {
      const c = this.foodClusters[i];
      const fx = half + (c.x / ARENA_RADIUS) * mapR;
      const fy = half + (c.y / ARENA_RADIUS) * mapR;
      mCtx.beginPath();
      mCtx.arc(fx, fy, 1.5, 0, Math.PI * 2);
      mCtx.fill();
    }

    // Piggy Bank Tokens (Glowing Pink Dots)
    mCtx.fillStyle = 'rgba(255, 110, 199, 0.85)';
    for (let i = 0; i < this.piggyBanks.length; i++) {
      const pb = this.piggyBanks[i];
      const bx = half + (pb.x / ARENA_RADIUS) * mapR;
      const by = half + (pb.y / ARENA_RADIUS) * mapR;
      mCtx.beginPath();
      mCtx.arc(bx, by, 1.9, 0, Math.PI * 2);
      mCtx.fill();
    }

    // Giant Boss Worms & Large AI Worms (Gold / White Dots)
    sorted.forEach((w, idx) => {
      if (w.isPlayer) return;
      const mx = half + (w.x / ARENA_RADIUS) * mapR;
      const my = half + (w.y / ARENA_RADIUS) * mapR;
      if (idx === 0) {
        mCtx.fillStyle = 'rgba(255, 212, 71, 0.38)';
        mCtx.beginPath();
        mCtx.arc(mx, my, 6, 0, Math.PI * 2);
        mCtx.fill();
        mCtx.fillStyle = '#ffd447';
        mCtx.beginPath();
        mCtx.arc(mx, my, 3.4, 0, Math.PI * 2);
        mCtx.fill();
      } else if (w.isBoss) {
        mCtx.fillStyle = '#ffe566';
        mCtx.beginPath();
        mCtx.arc(mx, my, 2.7, 0, Math.PI * 2);
        mCtx.fill();
      } else if (w.mass > 140) {
        mCtx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        mCtx.beginPath();
        mCtx.arc(mx, my, 2.0, 0, Math.PI * 2);
        mCtx.fill();
      }
    });

    // Golden Treasure Chest
    if (this.chest) {
      const cx = half + (this.chest.x / ARENA_RADIUS) * mapR;
      const cy = half + (this.chest.y / ARENA_RADIUS) * mapR;
      mCtx.fillStyle = '#ffd447';
      mCtx.beginPath();
      mCtx.arc(cx, cy, 4 + Math.sin(this.time * 8), 0, Math.PI * 2);
      mCtx.fill();
    }

    // Player (Bright Green Dot with Crisp White Ring)
    if (player.alive) {
      const px = half + (player.x / ARENA_RADIUS) * mapR;
      const py = half + (player.y / ARENA_RADIUS) * mapR;
      mCtx.fillStyle = 'rgba(47, 224, 102, 0.35)';
      mCtx.beginPath();
      mCtx.arc(px, py, 6.8, 0, Math.PI * 2);
      mCtx.fill();

      mCtx.fillStyle = '#2fe066';
      mCtx.strokeStyle = '#ffffff';
      mCtx.lineWidth = 1.6;
      mCtx.beginPath();
      mCtx.arc(px, py, 3.9, 0, Math.PI * 2);
      mCtx.fill();
      mCtx.stroke();
    }
  }

  private renderPreviewWorm(): void {
    const pCtx = this.previewCtx;
    if (!pCtx) return;

    pCtx.clearRect(0, 0, 300, 124);
    const save = this.callbacks.getSave();
    const skin = getSkin(save.skin);
    const acc = getAcc(save.acc);

    if (!this.previewWorm) {
      this.previewWorm = new Worm({
        id: 'preview',
        name: '',
        isPlayer: false,
        skinId: skin.id,
        accId: acc.id,
        x: 225,
        y: 62,
        angle: 0,
        mass: 38,
      });
    } else {
      this.previewWorm.skin = skin;
      this.previewWorm.acc = acc;
    }
    const temp = this.previewWorm;

    for (let i = 9; i >= 0; i--) {
      const sx = 225 - i * 18;
      const sy = 62 + Math.sin(this.time * 4 + i * 0.55) * 11;
      const sr = 20 * (i > 7 ? 0.78 : 1);
      const col = temp.getSegmentColor(i);
      const segSprite = getSegmentSprite(this.sprites, col);
      const drawSz = sr * SEG_DRAW_SCALE;
      pCtx.drawImage(segSprite, sx - drawSz * 0.5, sy - drawSz * 0.5, drawSz, drawSz);
    }

    temp.x = 225;
    temp.y = 62 + Math.sin(this.time * 4) * 11;
    temp.drawFace(pCtx, 20);
    temp.drawAccessory(pCtx, 20, this.time);
  }

  private startLoop(): void {
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      if (!(this.paused && this.state === 'playing')) {
        this.update(dt);
      }
      this.render();

      if (this.state === 'playing') {
        this.hudAccum += dt;
        if (this.hudAccum >= 0.14) {
          this.hudAccum = 0;
          this.emitHudSnapshot();
        }
      } else if (this.state === 'menu') {
        this.renderPreviewWorm();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private rebuildVignetteCanvas(): void {
    const c = this.vignetteCanvas ?? document.createElement('canvas');
    // Render vignette at 1/2 resolution for crisp yet ultra-fast full-screen blit
    const vw = Math.max(2, Math.round(this.width * 0.5));
    const vh = Math.max(2, Math.round(this.height * 0.5));
    c.width = vw;
    c.height = vh;
    const vg = c.getContext('2d');
    if (vg) {
      const grad = vg.createRadialGradient(
        vw / 2,
        vh / 2,
        Math.min(vw, vh) * 0.42,
        vw / 2,
        vh / 2,
        Math.max(vw, vh) * 0.78
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(7, 29, 58, 0.38)');
      vg.fillStyle = grad;
      vg.fillRect(0, 0, vw, vh);
    }
    this.vignetteCanvas = c;
  }

  // Event Handlers
  private handleResize = (): void => {
    // Cap DevicePixelRatio to max 1.25 so high-DPI Android WebView GPUs stay locked at 60 FPS
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const vp = window.visualViewport;
    this.width = Math.round(vp ? vp.width : window.innerWidth);
    this.height = Math.round(vp ? vp.height : window.innerHeight);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.rebuildVignetteCanvas();
  };

  private handlePreventGesture = (e: Event): void => {
    e.preventDefault();
  };

  private handleTouchStart = (e: TouchEvent): void => {
    this.audio.unlock();
    if (this.state !== 'playing') return;
    if (e.cancelable) e.preventDefault();
    const now = performance.now();
    this.lastTouchTime = now;

    // Guard against any stale touch ID left over from a dropped Android WebView touchcancel
    if (this.joy.active && this.joy.id !== null) {
      let stillDown = false;
      for (let k = 0; k < e.touches.length; k++) {
        if (e.touches[k].identifier === this.joy.id) {
          stillDown = true;
          break;
        }
      }
      if (!stillDown) {
        this.joy.active = false;
        this.joy.id = null;
        this.joy.dragged = false;
      }
    }

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];

      // Double-tap and hold anywhere on the playfield triggers rocket boost!
      const isDoubleTap = now - this.lastTapTime <= 320;
      this.lastTapTime = now;

      if (isDoubleTap && this.doubleTapBoostId === null) {
        this.doubleTapBoostId = t.identifier;
        this.callbacks.onBoostStateChange(this.isAnyBoostActive());
      }

      // Allow smooth 360-degree steering from ANYWHERE on the playfield canvas (no dead zones!)
      if (!this.joy.active) {
        this.joy.active = true;
        this.joy.id = t.identifier;
        this.joy.startX = t.clientX;
        this.joy.startY = t.clientY;
        this.joy.currX = t.clientX;
        this.joy.currY = t.clientY;
        this.joy.dx = 0;
        this.joy.dy = 0;
        this.joy.dragged = false;

        // Immediately turn toward finger on touchstart (direct finger-following)
        if (this.player && this.player.alive) {
          const screenPX = this.width * 0.5 + (this.player.x - this.camX) * this.camZoom;
          const screenPY = this.height * 0.5 + (this.player.y - this.camY) * this.camZoom;
          const fdx = t.clientX - screenPX;
          const fdy = t.clientY - screenPY;
          if (fdx * fdx + fdy * fdy > 100) {
            this.player.targetAngle = Math.atan2(fdy, fdx);
          }
        }
      }
    }
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (this.state !== 'playing') return;
    if (!this.joy.active) return;
    this.lastTouchTime = performance.now();

    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === this.joy.id) {
        if (e.cancelable) e.preventDefault();
        this.joy.currX = t.clientX;
        this.joy.currY = t.clientY;

        let dx = t.clientX - this.joy.startX;
        let dy = t.clientY - this.joy.startY;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist >= 5) {
          this.joy.dragged = true;
          // Tethered floating joystick: anchor follows finger smoothly at 48px so circling turns 360° instantly!
          const maxR = 48;
          if (dist > maxR) {
            const pull = (dist - maxR) / dist;
            this.joy.startX += dx * pull;
            this.joy.startY += dy * pull;
            dx = t.clientX - this.joy.startX;
            dy = t.clientY - this.joy.startY;
          }
          this.joy.dx = dx;
          this.joy.dy = dy;

          if (this.player && this.player.alive) {
            this.player.targetAngle = Math.atan2(dy, dx);
          }
        }
      }
    }
  };

  private handleTouchEnd = (e: TouchEvent): void => {
    let boostChanged = false;
    let handledSteeringTouch = false;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const id = e.changedTouches[i].identifier;
      if (id === this.joy.id) {
        this.joy.active = false;
        this.joy.id = null;
        this.joy.dragged = false;
        handledSteeringTouch = true;
      }
      if (id === this.doubleTapBoostId) {
        this.doubleTapBoostId = null;
        boostChanged = true;
        handledSteeringTouch = true;
      }
    }

    // Safety net: if all fingers are lifted, ensure no phantom touch ID remains stuck
    if (e.touches.length === 0) {
      if (this.joy.active) {
        this.joy.active = false;
        this.joy.id = null;
        this.joy.dragged = false;
      }
      if (this.doubleTapBoostId !== null) {
        this.doubleTapBoostId = null;
        boostChanged = true;
      }
    }

    if (handledSteeringTouch && this.state === 'playing' && e.cancelable) {
      e.preventDefault();
    }
    if (boostChanged) {
      this.callbacks.onBoostStateChange(this.isAnyBoostActive());
    }
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (performance.now() - this.lastTouchTime < 600) return;
    if (this.state !== 'playing' || this.joy.active || !this.player) return;
    const dx = e.clientX - this.width / 2;
    const dy = e.clientY - this.height / 2;
    if (dx * dx + dy * dy > 16) {
      this.player.targetAngle = Math.atan2(dy, dx);
    }
  };

  private handleMouseDown = (): void => {
    if (performance.now() - this.lastTouchTime < 600) return;
    this.audio.unlock();
    if (this.state !== 'playing') return;
    this.mouseDown = true;
    this.keys['Space'] = true;
    this.callbacks.onBoostStateChange(this.isAnyBoostActive());
  };

  private handleMouseUp = (): void => {
    if (this.mouseDown) {
      this.mouseDown = false;
      this.keys['Space'] = false;
      this.callbacks.onBoostStateChange(this.isAnyBoostActive());
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.state !== 'playing') return;
    this.keys[e.code] = true;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.callbacks.onBoostStateChange(this.isAnyBoostActive());
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
    if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      this.callbacks.onBoostStateChange(this.isAnyBoostActive());
    }
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('gesturestart', this.handlePreventGesture, { passive: false });
    this.canvas.addEventListener('gesturechange', this.handlePreventGesture, { passive: false });
    this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    window.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    window.addEventListener('touchend', this.handleTouchEnd, { passive: false });
    window.addEventListener('touchcancel', this.handleTouchEnd, { passive: false });
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('gesturestart', this.handlePreventGesture);
    this.canvas.removeEventListener('gesturechange', this.handlePreventGesture);
    this.canvas.removeEventListener('touchstart', this.handleTouchStart);
    window.removeEventListener('touchmove', this.handleTouchMove);
    window.removeEventListener('touchend', this.handleTouchEnd);
    window.removeEventListener('touchcancel', this.handleTouchEnd);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    window.removeEventListener('mouseup', this.handleMouseUp);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
  }
}
