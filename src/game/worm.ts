import { ARENA_RADIUS, getAcc, getSkin } from './config';
import type { SoundEngine } from './sound';
import type { SpatialGrid } from './spatialGrid';
import {
  FRENZY_SEG_BUCKETS,
  SEG_DRAW_SCALE,
  getSegmentSprite,
  type SpriteMap,
} from './sprites';
import type { AccessoryDef, AccessoryId, BuffMap, FoodItem, Point2D, SkinDef } from './types';

export interface SegmentGridEntry {
  x: number;
  y: number;
  worm: Worm;
  idx: number;
}

export interface WormWorldView {
  worms: Worm[];
  foodGrid: SpatialGrid<FoodItem>;
  segGrid: SpatialGrid<SegmentGridEntry>;
  tmpFoodList: FoodItem[];
  tmpSegList: SegmentGridEntry[];
  audio: SoundEngine;
  spawnDropOrb: (x: number, y: number, val: number, color: string) => void;
  spawnParticle: (x: number, y: number, color: string, size?: number, life?: number) => void;
  spawnSpeedStreak: (
    x: number,
    y: number,
    angle: number,
    color: string,
    length: number,
    width: number,
    life: number
  ) => void;
}

export interface WormOptions {
  id: string;
  name: string;
  isPlayer?: boolean;
  skinId: string;
  accId?: AccessoryId;
  x?: number;
  y?: number;
  angle?: number;
  mass?: number;
  isBoss?: boolean;
  scoreOffset?: number;
  persona?: 'hunter' | 'forager' | 'trapper';
}

const BUFF_KEYS: ReadonlyArray<keyof BuffMap> = [
  'magnet',
  'zoom',
  'mult',
  'ghost',
  'frenzy',
  'speed',
];

let aiSlotCounter = 0;

export class Worm {
  public readonly id: string;
  public name: string;
  public readonly isPlayer: boolean;
  public readonly isBoss: boolean;
  public scoreOffset: number;
  public skin: SkinDef;
  public acc: AccessoryDef;

  public x: number;
  public y: number;
  public angle: number;
  public targetAngle: number;

  public mass: number;
  public alive = true;
  public kills = 0;
  public isLeader = false;

  // Tail-to-head path array (newest head position pushed to the END for O(1) push, zero unshift!)
  public path: Point2D[] = [];
  public segments: Point2D[] = [];

  // Cached world bounding box for O(1) offscreen frustum culling
  public minX = 0;
  public maxX = 0;
  public minY = 0;
  public maxY = 0;

  public boosting = false;
  private wasBoosting = false;
  private boostDrainAcc = 0;

  public mouthOpen = 0;
  public lookAngle: number;
  public blinkTimer: number;

  public buffs: BuffMap = { magnet: 0, zoom: 0, mult: 0, ghost: 0, frenzy: 0, speed: 0 };

  // Staggered 3rd-frame AI slot (0, 1, or 2) so each bot runs AI every 3rd frame
  private readonly aiFrameSlot: number;
  private readonly aiPersona: 'hunter' | 'forager' | 'trapper';
  private readonly aiTurnBias: number;

  constructor(opts: WormOptions) {
    this.id = opts.id;
    this.name = opts.name;
    this.isPlayer = !!opts.isPlayer;
    this.isBoss = !!opts.isBoss;
    this.scoreOffset = opts.scoreOffset ?? 0;
    this.skin = getSkin(opts.skinId);
    this.acc = getAcc(opts.accId || 'none');

    this.x = opts.x ?? 0;
    this.y = opts.y ?? 0;
    this.angle = opts.angle !== undefined ? opts.angle : Math.random() * Math.PI * 2;
    this.targetAngle = this.angle;
    this.lookAngle = this.angle;

    this.mass = opts.mass ?? 30;
    this.blinkTimer = 2 + Math.random() * 4;

    this.aiFrameSlot = aiSlotCounter++ % 3;
    const personas: Array<'hunter' | 'forager' | 'trapper'> = ['hunter', 'forager', 'trapper'];
    this.aiPersona = opts.persona ?? personas[Math.floor(Math.random() * personas.length)];
    this.aiTurnBias = (Math.random() - 0.5) * 0.6;

    this.initPath();
  }

  public get displayScore(): number {
    return Math.floor(this.mass * 10) + this.scoreOffset;
  }

  public get radius(): number {
    return Math.min(52, 13.5 + Math.pow(this.mass, 0.37) * 2.25);
  }

  public get segCount(): number {
    return Math.min(180, Math.max(12, Math.floor(10 + Math.pow(this.mass, 0.68) * 1.2)));
  }

  public get segSpacing(): number {
    return this.radius * 0.65;
  }

  public initPath(): void {
    this.path.length = 0;
    const totalLen = (this.segCount + 2) * this.segSpacing;
    const step = 4;
    const steps = Math.ceil(totalLen / step);
    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);
    // Stored tail -> head so index path.length - 1 is always the head
    for (let i = steps; i >= 0; i--) {
      this.path.push({
        x: this.x - cosA * i * step,
        y: this.y - sinA * i * step,
      });
    }
    this.rebuildSegments();
  }

  public rebuildSegments(): void {
    const count = this.segCount;
    const spacing = this.segSpacing;

    // Grow or shrink reusable segments array in-place (zero per-frame heap allocations!)
    while (this.segments.length < count) {
      this.segments.push({ x: this.x, y: this.y });
    }
    if (this.segments.length > count) {
      this.segments.length = count;
    }

    const headSeg = this.segments[0];
    headSeg.x = this.x;
    headSeg.y = this.y;

    let minX = this.x;
    let maxX = this.x;
    let minY = this.y;
    let maxY = this.y;

    let pathIdx = this.path.length - 1;
    let accDist = 0;
    let prevX = this.x;
    let prevY = this.y;

    for (let s = 1; s < count; s++) {
      const targetSeg = this.segments[s];
      let placed = false;

      while (pathIdx >= 0) {
        const p = this.path[pathIdx];
        const dx = p.x - prevX;
        const dy = p.y - prevY;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (accDist + d >= spacing) {
          const remain = spacing - accDist;
          const t = d > 0.0001 ? remain / d : 0;
          const sx = prevX + dx * t;
          const sy = prevY + dy * t;
          targetSeg.x = sx;
          targetSeg.y = sy;
          prevX = sx;
          prevY = sy;
          accDist = 0;
          placed = true;
          break;
        } else {
          accDist += d;
          prevX = p.x;
          prevY = p.y;
          pathIdx--;
        }
      }

      if (!placed) {
        const last = this.segments[s - 1];
        targetSeg.x = last.x;
        targetSeg.y = last.y;
      }

      if (targetSeg.x < minX) minX = targetSeg.x;
      if (targetSeg.x > maxX) maxX = targetSeg.x;
      if (targetSeg.y < minY) minY = targetSeg.y;
      if (targetSeg.y > maxY) maxY = targetSeg.y;
    }

    this.minX = minX;
    this.maxX = maxX;
    this.minY = minY;
    this.maxY = maxY;

    // Periodically compact old tail points only when excess exceeds 96 entries (amortized O(1))
    const trimCount = pathIdx - 16;
    if (trimCount > 96) {
      this.path.splice(0, trimCount);
    }
  }

  public getSegmentColor(index: number): string {
    const cols = this.skin.colors;
    switch (this.skin.pattern) {
      case 'stripe':
        return cols[Math.floor(index / 2) % cols.length];
      case 'royal':
        return index % 5 === 0 ? cols[2] : index % 2 === 0 ? cols[0] : cols[1];
      case 'cyber':
        return index % 4 === 0 ? cols[1] : index % 4 === 2 ? cols[2] : cols[0];
      case 'rainbow':
        return cols[index % cols.length];
      case 'watermelon':
        return index % 6 === 0 ? cols[2] : index % 3 === 0 ? cols[0] : cols[1];
      case 'galaxy':
        return cols[index % cols.length];
      case 'lava':
        return index % 3 === 0 ? cols[1] : index % 5 === 0 ? cols[2] : cols[0];
      case 'spotted':
        return index % 4 === 1 ? cols[1] : cols[0];
      case 'viper':
        return index % 3 === 0 ? cols[1] : cols[0];
      default:
        return cols[index % cols.length];
    }
  }

  public update(dt: number, world: WormWorldView, frameCount: number): void {
    if (!this.alive) return;

    for (let i = 0; i < BUFF_KEYS.length; i++) {
      const k = BUFF_KEYS[i];
      if (this.buffs[k] > 0) this.buffs[k] = Math.max(0, this.buffs[k] - dt);
    }

    // Run AI pathfinding/steering updates strictly every 3rd frame (staggered across bots)
    if (!this.isPlayer && frameCount % 3 === this.aiFrameSlot) {
      this.runAI(world);
    }

    const isFrenzy = this.buffs.frenzy > 0;
    const isSpeedSurge = this.buffs.speed > 0;
    const minBoostMass = 14;
    const canBoost = (this.boosting && this.mass > minBoostMass) || isFrenzy || isSpeedSurge;
    if (this.boosting && this.mass <= minBoostMass && !isFrenzy && !isSpeedSurge) {
      this.boosting = false;
    }

    const justStartedBoost = canBoost && !this.wasBoosting;
    this.wasBoosting = canBoost;

    // Smooth shortest-angle angular interpolation capped at maxTurnRate = 3.2 rad/s (never snaps!)
    const angleDiff = Math.atan2(
      Math.sin(this.targetAngle - this.angle),
      Math.cos(this.targetAngle - this.angle)
    );
    const r = this.radius;
    const maxTurnRate = 3.2; // radians per second — wide, buttery-smooth natural circular curves
    const maxStep = maxTurnRate * dt;
    const smoothStep = angleDiff * Math.min(1, dt * 8.5);
    const totalTurnStep = Math.max(-maxStep, Math.min(maxStep, smoothStep));

    // Instant 2.8x rocket acceleration when boosting
    const baseSpeed = 205;
    const speed = canBoost ? baseSpeed * 2.8 : baseSpeed;
    const totalMoveDist = speed * dt;

    // Sub-step curved movement whenever step > 4.5px so high-speed turns record silky-smooth circular arcs
    const subSteps = totalMoveDist > 4.5 ? Math.min(4, Math.ceil(totalMoveDist / 4.5)) : 1;
    const subTurn = totalTurnStep / subSteps;
    const subDist = totalMoveDist / subSteps;

    for (let stepIdx = 0; stepIdx < subSteps; stepIdx++) {
      this.angle += subTurn;
      this.x += Math.cos(this.angle) * subDist;
      this.y += Math.sin(this.angle) * subDist;

      const lastIdx = this.path.length - 1;
      const headPt = lastIdx >= 0 ? this.path[lastIdx] : null;
      if (!headPt) {
        this.path.push({ x: this.x, y: this.y });
      } else {
        const pdx = this.x - headPt.x;
        const pdy = this.y - headPt.y;
        if (pdx * pdx + pdy * pdy >= 6.25) {
          this.path.push({ x: this.x, y: this.y });
        } else {
          headPt.x = this.x;
          headPt.y = this.y;
        }
      }
    }

    // Keep angle normalized cleanly in [-PI, PI]
    this.angle = Math.atan2(Math.sin(this.angle), Math.cos(this.angle));
    const cosA = Math.cos(this.angle);
    const sinA = Math.sin(this.angle);

    this.rebuildSegments();

    // Instant ignition whoosh & burst streaks when engaging boost
    if (justStartedBoost) {
      if (this.isPlayer) world.audio.playBoostStart();
      const perp = this.angle + Math.PI / 2;
      const cosP = Math.cos(perp);
      const sinP = Math.sin(perp);
      const burstCount = this.isPlayer ? 6 : 3;
      for (let k = 0; k < burstCount; k++) {
        const side = (Math.random() - 0.5) * r * 2.1;
        const bx = this.x - cosA * (r * 0.7) + cosP * side;
        const by = this.y - sinA * (r * 0.7) + sinP * side;
        const streakColor = k % 2 === 0 ? '#7ef9ff' : '#ffae00';
        world.spawnSpeedStreak(
          bx,
          by,
          this.angle,
          streakColor,
          44 + Math.random() * 34,
          3.2 + Math.random() * 2,
          0.26
        );
      }
    }

    // Gentle mass drain & blazing neon fire/wind trail while boosting
    if (canBoost) {
      if (this.boosting && !isFrenzy && !isSpeedSurge && this.mass > minBoostMass) {
        this.boostDrainAcc += dt * 2.4;
        if (this.boostDrainAcc >= 1) {
          this.boostDrainAcc -= 1;
          this.mass = Math.max(minBoostMass, this.mass - 0.35);
          const tail = this.segments[this.segments.length - 1];
          world.spawnDropOrb(
            tail.x + (Math.random() - 0.5) * 10,
            tail.y + (Math.random() - 0.5) * 10,
            0.55,
            this.getSegmentColor(this.segments.length - 1)
          );
        }
        if (this.isPlayer) world.audio.playBoostTick();
      }

      // Neon fire & wind speed streaks along flanks and tail
      const streakChance = this.isPlayer ? 0.85 : 0.3;
      if (Math.random() < streakChance) {
        const perp = this.angle + Math.PI / 2;
        const tail = this.segments[this.segments.length - 1];
        const midSeg =
          this.segments[Math.min(this.segments.length - 1, Math.floor(this.segments.length * 0.35))];

        const sideOffset = (Math.random() < 0.5 ? -1 : 1) * (r * (0.85 + Math.random() * 0.45));
        const wx = midSeg.x + Math.cos(perp) * sideOffset;
        const wy = midSeg.y + Math.sin(perp) * sideOffset;
        const windCol = Math.random() < 0.55 ? '#7ef9ff' : '#ffffff';
        world.spawnSpeedStreak(
          wx,
          wy,
          this.angle,
          windCol,
          36 + Math.random() * 34,
          2.4 + Math.random() * 1.4,
          0.22
        );

        const fireCols = ['#ffea70', '#ff9d1c', '#ff4229', this.skin.glow];
        const fCol = fireCols[Math.floor(Math.random() * fireCols.length)];
        world.spawnSpeedStreak(
          tail.x + (Math.random() - 0.5) * r * 0.7,
          tail.y + (Math.random() - 0.5) * r * 0.7,
          this.angle,
          fCol,
          28 + Math.random() * 30,
          3.4 + Math.random() * 2.2,
          0.25
        );
      }

      if (Math.random() < (this.isPlayer ? 0.7 : 0.25)) {
        const tail = this.segments[this.segments.length - 1];
        const sparkCol = Math.random() < 0.5 ? '#ff9d1c' : this.skin.glow;
        world.spawnParticle(tail.x, tail.y, sparkCol, 5 + Math.random() * 4, 0.32);
      }
    }

    if (isFrenzy && Math.random() < 0.55) {
      const cols = ['#ffd447', '#ff4fa3', '#38e8ff'];
      world.spawnParticle(
        this.x + (Math.random() - 0.5) * r * 2,
        this.y + (Math.random() - 0.5) * r * 2,
        cols[Math.floor(Math.random() * cols.length)],
        5,
        0.42
      );
    }

    this.blinkTimer -= dt;
    if (this.blinkTimer < -0.14) this.blinkTimer = 2.5 + Math.random() * 4;
  }

  private runAI(world: WormWorldView): void {
    // 1. Arena wall avoidance (squared distance avoids sqrt when far from wall)
    const wallWarn = ARENA_RADIUS - 290;
    const distCenterSq = this.x * this.x + this.y * this.y;
    if (distCenterSq > wallWarn * wallWarn) {
      const toCenter = Math.atan2(-this.y, -this.x);
      this.targetAngle = toCenter + (Math.random() - 0.5) * 0.4;
      const wallUrgent = ARENA_RADIUS - 130;
      this.boosting = distCenterSq > wallUrgent * wallUrgent;
      return;
    }

    const r = this.radius;

    // 2. Danger avoidance against nearby enemy bodies
    if (this.buffs.ghost <= 0) {
      const queryR = 230 + r * 2;
      const nearbySegs = world.segGrid.query(this.x, this.y, queryR, world.tmpSegList);
      let dangerX = 0;
      let dangerY = 0;
      let dangerCount = 0;

      for (let i = 0; i < nearbySegs.length; i++) {
        const seg = nearbySegs[i];
        if (seg.worm === this || !seg.worm.alive) continue;
        const dx = seg.x - this.x;
        const dy = seg.y - this.y;
        const d2 = dx * dx + dy * dy;
        const safeDist = r + seg.worm.radius + 105;
        if (d2 < safeDist * safeDist && d2 > 1) {
          const d = Math.sqrt(d2);
          const angTo = Math.atan2(dy, dx);
          let rel = angTo - this.angle;
          while (rel > Math.PI) rel -= Math.PI * 2;
          while (rel < -Math.PI) rel += Math.PI * 2;
          if (Math.abs(rel) < Math.PI * 0.65) {
            const weight = (safeDist - d) / safeDist;
            dangerX -= (dx / d) * weight;
            dangerY -= (dy / d) * weight;
            dangerCount++;
          }
        }
      }

      if (dangerCount > 0) {
        this.targetAngle = Math.atan2(dangerY, dangerX);
        this.boosting = this.mass > 45 && Math.random() < 0.45;
        return;
      }
    }

    // 3. Opportunistic attack / cut-off
    let huntTarget: Worm | null = null;
    let bestDistSq = 420 * 420;
    if (this.mass > 40 && (this.aiPersona === 'hunter' || this.aiPersona === 'trapper')) {
      for (let i = 0; i < world.worms.length; i++) {
        const other = world.worms[i];
        if (other === this || !other.alive) continue;
        const dx = other.x - this.x;
        const dy = other.y - this.y;
        const d2 = dx * dx + dy * dy;
        if (
          d2 < bestDistSq &&
          (this.aiPersona === 'trapper' ? this.mass > other.mass * 1.3 : d2 < 320 * 320)
        ) {
          bestDistSq = d2;
          huntTarget = other;
        }
      }
    }

    if (huntTarget && Math.random() < 0.6) {
      const leadX = huntTarget.x + Math.cos(huntTarget.angle) * 140;
      const leadY = huntTarget.y + Math.sin(huntTarget.angle) * 140;
      this.targetAngle = Math.atan2(leadY - this.y, leadX - this.x);
      this.boosting = this.mass > 55 && bestDistSq < 260 * 260;
      return;
    }

    // 4. Seek highest-value food nearby
    const foods = world.foodGrid.query(this.x, this.y, 340, world.tmpFoodList);
    let bestFood: FoodItem | null = null;
    let bestScore = -1;
    for (let i = 0; i < foods.length; i++) {
      const f = foods[i];
      if (f._eaten) continue;
      const dx = f.x - this.x;
      const dy = f.y - this.y;
      const s = (f.val * 35) / (Math.sqrt(dx * dx + dy * dy) + 40);
      if (s > bestScore) {
        bestScore = s;
        bestFood = f;
      }
    }

    if (bestFood) {
      this.targetAngle = Math.atan2(bestFood.y - this.y, bestFood.x - this.x);
      this.boosting = bestFood.val >= 4 && this.mass > 45 && Math.random() < 0.35;
    } else {
      this.targetAngle += this.aiTurnBias * 0.25 + (Math.random() - 0.5) * 0.4;
      this.boosting = false;
    }
  }

  public draw(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteMap,
    viewX: number,
    viewY: number,
    viewHalfW: number,
    viewHalfH: number,
    time: number
  ): void {
    if (!this.alive) return;
    const r = this.radius;
    const pad = r * 2.5;

    // Fast whole-worm bounding-box frustum cull (skips offscreen bots in 4 comparisons!)
    if (
      this.maxX < viewX - viewHalfW - pad ||
      this.minX > viewX + viewHalfW + pad ||
      this.maxY < viewY - viewHalfH - pad ||
      this.minY > viewY + viewHalfH + pad
    ) {
      return;
    }

    const isGhost = this.buffs.ghost > 0;
    const isFrenzy = this.buffs.frenzy > 0;
    const hasAura = this.boosting || isFrenzy || this.buffs.speed > 0;
    const auraColor = isFrenzy ? 'rgba(255, 220, 70, 0.28)' : `${this.skin.glow}38`;
    const isGalaxy = this.skin.pattern === 'galaxy';

    if (isGhost) {
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(time * 12) * 0.12;
    }

    const segs = this.segments;
    const segLen = segs.length;
    const minVisX = viewX - viewHalfW - pad;
    const maxVisX = viewX + viewHalfW + pad;
    const minVisY = viewY - viewHalfH - pad;
    const maxVisY = viewY + viewHalfH + pad;
    const frenzyBase = Math.floor(time * 8);

    // Draw pre-rendered glossy 3D segment sprites (ZERO per-frame gradients or shadowBlur!)
    for (let i = segLen - 1; i >= 0; i--) {
      const s = segs[i];
      if (s.x < minVisX || s.x > maxVisX || s.y < minVisY || s.y > maxVisY) {
        continue;
      }

      const taper = i > segLen - 6 ? 0.65 + ((segLen - i) / 6) * 0.35 : 1;
      const sr = r * taper;

      // Boost / Frenzy / Speed Surge lightweight aura circle
      if (hasAura && (i & 1) === 0) {
        ctx.fillStyle = auraColor;
        ctx.beginPath();
        ctx.arc(s.x, s.y, sr * 1.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Single GPU-accelerated drawImage blit from pre-rendered glossy 3D sphere sprite
      const segSprite = isFrenzy
        ? sprites['seg_frenzy_' + (((frenzyBase + i) % FRENZY_SEG_BUCKETS) + FRENZY_SEG_BUCKETS) % FRENZY_SEG_BUCKETS]
        : getSegmentSprite(sprites, this.getSegmentColor(i));
      const drawSize = sr * SEG_DRAW_SCALE;
      const halfDraw = drawSize * 0.5;
      ctx.drawImage(segSprite, s.x - halfDraw, s.y - halfDraw, drawSize, drawSize);

      // Galaxy sparkles
      if (isGalaxy && (i & 1) === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.fillRect(
          s.x + Math.sin(i * 3) * sr * 0.35 - 1.5,
          s.y + Math.cos(i * 5) * sr * 0.35 - 1.5,
          3,
          3
        );
      }
    }

    const headVisible =
      this.x >= minVisX && this.x <= maxVisX && this.y >= minVisY && this.y <= maxVisY;
    if (headVisible) {
      this.drawFace(ctx, r);
      this.drawAccessory(ctx, r, time);
      if (this.isLeader) {
        this.drawLeaderCrown(ctx, sprites, r, time);
      }
    }

    if (isGhost) {
      ctx.strokeStyle = 'rgba(80, 255, 235, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Nameplate (only when head is visible)
    if (this.name && headVisible) {
      const label = this.isLeader ? `👑 ${this.name}` : this.name;
      const yOff = this.isLeader ? r + 26 : r + 18;
      ctx.font = `800 ${Math.max(11, Math.min(15, r * 0.55))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(label, this.x + 1, this.y - yOff + 1);
      ctx.fillStyle = this.isLeader ? '#ffe566' : this.isPlayer ? '#5bff95' : '#ffffff';
      ctx.fillText(label, this.x, this.y - yOff);
    }
  }

  private drawLeaderCrown(
    ctx: CanvasRenderingContext2D,
    sprites: SpriteMap,
    r: number,
    time: number
  ): void {
    const crownSprite = sprites.leader_crown;
    if (!crownSprite) return;
    const bob = Math.sin(time * 5) * 2.5;
    const scale = Math.max(0.45, r / 26);
    const drawSz = 78 * scale;
    ctx.drawImage(
      crownSprite,
      this.x - drawSz * 0.5,
      this.y - r * 0.92 + bob - drawSz * 0.68,
      drawSz,
      drawSz
    );
  }

  public drawFace(ctx: CanvasRenderingContext2D, r: number): void {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    // Animated mouth when approaching food
    if (this.mouthOpen > 0.05) {
      const mOpen = this.mouthOpen;
      ctx.fillStyle = '#5c071b';
      ctx.beginPath();
      ctx.ellipse(r * 0.56, 0, r * 0.28 * mOpen + 2, r * 0.38 * mOpen + 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff6384';
      ctx.beginPath();
      ctx.arc(r * 0.5, 0, r * 0.16 * mOpen + 1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(30, 10, 20, 0.65)';
      ctx.lineWidth = Math.max(1.8, r * 0.09);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(r * 0.42, 0, r * 0.28, -0.55, 0.55);
      ctx.stroke();
    }

    // Expressive cartoon eyes
    const eyeX = r * 0.22;
    const eyeY = r * 0.44;
    const eyeR = r * 0.34;
    const isBlinking = this.blinkTimer < 0;

    let relLook = this.lookAngle - this.angle;
    while (relLook > Math.PI) relLook -= Math.PI * 2;
    while (relLook < -Math.PI) relLook += Math.PI * 2;
    const pDist = eyeR * 0.34;
    const pxOff = Math.cos(relLook) * pDist;
    const pyOff = Math.sin(relLook) * pDist;

    for (let side = -1; side <= 1; side += 2) {
      const ey = eyeY * side;
      if (isBlinking) {
        ctx.strokeStyle = '#181a2e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(eyeX - eyeR * 0.5, ey);
        ctx.lineTo(eyeX + eyeR * 0.5, ey);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(eyeX, ey, eyeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = '#101224';
        ctx.beginPath();
        ctx.arc(eyeX + pxOff, ey + pyOff, eyeR * 0.54, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(
          eyeX + pxOff - eyeR * 0.18,
          ey + pyOff - eyeR * 0.18,
          eyeR * 0.2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    ctx.restore();
  }

  public drawAccessory(ctx: CanvasRenderingContext2D, r: number, time: number): void {
    if (!this.acc || this.acc.id === 'none') return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(this.angle);

    if (this.acc.id === 'shades') {
      const ex = r * 0.25;
      const ey = r * 0.44;
      const lr = r * 0.36;
      ctx.fillStyle = '#111420';
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 2;
      for (let s = -1; s <= 1; s += 2) {
        ctx.beginPath();
        ctx.roundRect(ex - lr * 0.7, ey * s - lr * 0.85, lr * 1.4, lr * 1.7, 4);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillRect(ex - 2, -ey * 0.5, 4, ey);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(ex - lr * 0.3, -ey - lr * 0.4, 3, lr * 0.9);
      ctx.fillRect(ex - lr * 0.3, ey - lr * 0.4, 3, lr * 0.9);
    } else if (this.acc.id === 'crown') {
      ctx.rotate(-Math.PI / 2);
      ctx.translate(0, -r * 0.58);
      const cw = r * 0.9;
      const ch = r * 0.62;
      ctx.fillStyle = '#ffd447';
      ctx.beginPath();
      ctx.moveTo(-cw / 2, 0);
      ctx.lineTo(-cw / 2, -ch * 0.8);
      ctx.lineTo(-cw * 0.2, -ch * 0.35);
      ctx.lineTo(0, -ch);
      ctx.lineTo(cw * 0.2, -ch * 0.35);
      ctx.lineTo(cw / 2, -ch * 0.8);
      ctx.lineTo(cw / 2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#8a4c00';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#ff2a55';
      ctx.beginPath();
      ctx.arc(0, -ch * 0.25, r * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.acc.id === 'horns') {
      for (let s = -1; s <= 1; s += 2) {
        ctx.fillStyle = '#f7ebd2';
        ctx.strokeStyle = '#694e2c';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-r * 0.1, s * r * 0.55);
        ctx.quadraticCurveTo(-r * 0.4, s * r * 1.35, r * 0.3, s * r * 1.25);
        ctx.quadraticCurveTo(-r * 0.05, s * r * 0.95, r * 0.15, s * r * 0.55);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (this.acc.id === 'halo') {
      // Soft outer glow stroke + bright core stroke (zero shadowBlur overhead!)
      ctx.rotate(-Math.PI / 2);
      const hy = -r * 1.08 + Math.sin(time * 4) * 2;
      ctx.strokeStyle = 'rgba(255, 212, 71, 0.35)';
      ctx.lineWidth = Math.max(7, r * 0.32);
      ctx.beginPath();
      ctx.ellipse(0, hy, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffe96b';
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, hy, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
