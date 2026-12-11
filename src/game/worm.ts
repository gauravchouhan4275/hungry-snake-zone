import { ARENA_RADIUS, getAcc, getSkin, shadeColor } from './config';
import type { SoundEngine } from './sound';
import type { SpatialGrid } from './spatialGrid';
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

  public path: Point2D[] = [];
  public segments: Point2D[] = [];
  public boosting = false;
  private wasBoosting = false;
  private boostDrainAcc = 0;

  public mouthOpen = 0;
  public lookAngle: number;
  public blinkTimer: number;

  public buffs: BuffMap = { magnet: 0, zoom: 0, mult: 0, ghost: 0, frenzy: 0, speed: 0 };

  private aiTimer = 0;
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
    return Math.min(210, Math.max(12, Math.floor(10 + Math.pow(this.mass, 0.68) * 1.25)));
  }

  public get segSpacing(): number {
    return this.radius * 0.64;
  }

  public initPath(): void {
    this.path = [];
    const totalLen = (this.segCount + 2) * this.segSpacing;
    const step = 6;
    const steps = Math.ceil(totalLen / step);
    for (let i = 0; i <= steps; i++) {
      this.path.push({
        x: this.x - Math.cos(this.angle) * i * step,
        y: this.y - Math.sin(this.angle) * i * step,
      });
    }
    this.rebuildSegments();
  }

  public rebuildSegments(): void {
    const count = this.segCount;
    const spacing = this.segSpacing;
    this.segments.length = 0;
    this.segments.push({ x: this.x, y: this.y });

    let pathIdx = 0;
    let accDist = 0;
    let prevX = this.x;
    let prevY = this.y;

    for (let s = 1; s < count; s++) {
      const needed = spacing;
      let placed = false;
      while (pathIdx < this.path.length) {
        const p = this.path[pathIdx];
        const dx = p.x - prevX;
        const dy = p.y - prevY;
        const d = Math.hypot(dx, dy);
        if (accDist + d >= needed) {
          const remain = needed - accDist;
          const t = d > 0.0001 ? remain / d : 0;
          const sx = prevX + dx * t;
          const sy = prevY + dy * t;
          this.segments.push({ x: sx, y: sy });
          prevX = sx;
          prevY = sy;
          accDist = 0;
          placed = true;
          break;
        } else {
          accDist += d;
          prevX = p.x;
          prevY = p.y;
          pathIdx++;
        }
      }
      if (!placed) {
        const last = this.segments[this.segments.length - 1];
        this.segments.push({ x: last.x, y: last.y });
      }
    }

    if (pathIdx + 12 < this.path.length) {
      this.path.length = pathIdx + 12;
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

  public update(dt: number, world: WormWorldView): void {
    if (!this.alive) return;

    const buffKeys: Array<keyof BuffMap> = ['magnet', 'zoom', 'mult', 'ghost', 'frenzy', 'speed'];
    for (let i = 0; i < buffKeys.length; i++) {
      const k = buffKeys[i];
      if (this.buffs[k] > 0) this.buffs[k] = Math.max(0, this.buffs[k] - dt);
    }

    if (!this.isPlayer) {
      this.runAI(dt, world);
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

    let diff = this.targetAngle - this.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const turnSpeed = Math.max(3.4, 6.0 - this.radius * 0.055);
    const maxTurn = turnSpeed * dt;
    if (Math.abs(diff) <= maxTurn) this.angle = this.targetAngle;
    else this.angle += Math.sign(diff) * maxTurn;

    // Instant 2.8x rocket acceleration when boosting!
    const baseSpeed = 205;
    const speed = canBoost ? baseSpeed * 2.8 : baseSpeed;
    this.x += Math.cos(this.angle) * speed * dt;
    this.y += Math.sin(this.angle) * speed * dt;

    const first = this.path[0];
    if (!first || Math.hypot(this.x - first.x, this.y - first.y) >= 2.5) {
      this.path.unshift({ x: this.x, y: this.y });
    } else {
      first.x = this.x;
      first.y = this.y;
    }

    this.rebuildSegments();

    // Instant ignition whoosh & burst streaks when engaging boost
    if (justStartedBoost) {
      if (this.isPlayer) world.audio.playBoostStart();
      const perp = this.angle + Math.PI / 2;
      for (let k = 0; k < 6; k++) {
        const side = (Math.random() - 0.5) * this.radius * 2.1;
        const bx = this.x - Math.cos(this.angle) * (this.radius * 0.7) + Math.cos(perp) * side;
        const by = this.y - Math.sin(this.angle) * (this.radius * 0.7) + Math.sin(perp) * side;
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
      const streakChance = this.isPlayer ? 0.95 : 0.45;
      if (Math.random() < streakChance) {
        const perp = this.angle + Math.PI / 2;
        const tail = this.segments[this.segments.length - 1];
        const midSeg = this.segments[Math.min(this.segments.length - 1, Math.floor(this.segments.length * 0.35))];

        // Wind streak off worm flanks
        const sideOffset = (Math.random() < 0.5 ? -1 : 1) * (this.radius * (0.85 + Math.random() * 0.45));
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

        // Blazing neon fire jet behind tail
        const fireCols = ['#ffea70', '#ff9d1c', '#ff4229', this.skin.glow];
        const fCol = fireCols[Math.floor(Math.random() * fireCols.length)];
        world.spawnSpeedStreak(
          tail.x + (Math.random() - 0.5) * this.radius * 0.7,
          tail.y + (Math.random() - 0.5) * this.radius * 0.7,
          this.angle,
          fCol,
          28 + Math.random() * 30,
          3.4 + Math.random() * 2.2,
          0.25
        );
      }

      if (Math.random() < (this.isPlayer ? 0.85 : 0.45)) {
        const tail = this.segments[this.segments.length - 1];
        const sparkCol = Math.random() < 0.5 ? '#ff9d1c' : this.skin.glow;
        world.spawnParticle(tail.x, tail.y, sparkCol, 5 + Math.random() * 4, 0.34);
      }
    }

    if (isFrenzy && Math.random() < 0.7) {
      const cols = ['#ffd447', '#ff4fa3', '#38e8ff'];
      world.spawnParticle(
        this.x + (Math.random() - 0.5) * this.radius * 2,
        this.y + (Math.random() - 0.5) * this.radius * 2,
        cols[Math.floor(Math.random() * cols.length)],
        5,
        0.45
      );
    }

    this.blinkTimer -= dt;
    if (this.blinkTimer < -0.14) this.blinkTimer = 2.5 + Math.random() * 4;
  }

  private runAI(dt: number, world: WormWorldView): void {
    this.aiTimer -= dt;
    if (this.aiTimer > 0) return;
    this.aiTimer = 0.08 + Math.random() * 0.07;

    // 1. Arena wall avoidance
    const distCenter = Math.hypot(this.x, this.y);
    if (distCenter > ARENA_RADIUS - 290) {
      const toCenter = Math.atan2(-this.y, -this.x);
      this.targetAngle = toCenter + (Math.random() - 0.5) * 0.4;
      this.boosting = distCenter > ARENA_RADIUS - 130;
      return;
    }

    // 2. Danger avoidance against nearby enemy bodies
    const queryR = 230 + this.radius * 2;
    const nearbySegs = world.segGrid.query(this.x, this.y, queryR, world.tmpSegList);
    let dangerX = 0;
    let dangerY = 0;
    let dangerCount = 0;

    for (let i = 0; i < nearbySegs.length; i++) {
      const seg = nearbySegs[i];
      if (seg.worm === this || !seg.worm.alive) continue;
      if (this.buffs.ghost > 0) continue;
      const dx = seg.x - this.x;
      const dy = seg.y - this.y;
      const d2 = dx * dx + dy * dy;
      const safeDist = this.radius + seg.worm.radius + 105;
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

    // 3. Opportunistic attack / cut-off
    let huntTarget: Worm | null = null;
    let bestDist = 420;
    if (this.mass > 40 && (this.aiPersona === 'hunter' || this.aiPersona === 'trapper')) {
      for (let i = 0; i < world.worms.length; i++) {
        const other = world.worms[i];
        if (other === this || !other.alive) continue;
        const d = Math.hypot(other.x - this.x, other.y - this.y);
        if (d < bestDist && (this.aiPersona === 'trapper' ? this.mass > other.mass * 1.3 : d < 320)) {
          bestDist = d;
          huntTarget = other;
        }
      }
    }

    if (huntTarget && Math.random() < 0.6) {
      const leadX = huntTarget.x + Math.cos(huntTarget.angle) * 140;
      const leadY = huntTarget.y + Math.sin(huntTarget.angle) * 140;
      this.targetAngle = Math.atan2(leadY - this.y, leadX - this.x);
      this.boosting = this.mass > 55 && bestDist < 260;
      return;
    }

    // 4. Seek highest-value food nearby
    const foods = world.foodGrid.query(this.x, this.y, 340, world.tmpFoodList);
    let bestFood: FoodItem | null = null;
    let bestScore = -1;
    for (let i = 0; i < foods.length; i++) {
      const f = foods[i];
      const d = Math.hypot(f.x - this.x, f.y - this.y);
      const s = (f.val * 35) / (d + 40);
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
    viewX: number,
    viewY: number,
    viewHalfW: number,
    viewHalfH: number,
    time: number
  ): void {
    if (!this.alive) return;
    const r = this.radius;
    const isGhost = this.buffs.ghost > 0;
    const isFrenzy = this.buffs.frenzy > 0;

    ctx.save();
    if (isGhost) ctx.globalAlpha = 0.55 + Math.sin(time * 12) * 0.12;

    const segs = this.segments;
    const pad = r * 2.5;
    for (let i = segs.length - 1; i >= 0; i--) {
      const s = segs[i];
      if (Math.abs(s.x - viewX) > viewHalfW + pad || Math.abs(s.y - viewY) > viewHalfH + pad) {
        continue;
      }

      const taper = i > segs.length - 6 ? 0.65 + ((segs.length - i) / 6) * 0.35 : 1;
      const sr = r * taper;
      const baseColor = isFrenzy
        ? `hsl(${(time * 240 + i * 24) % 360}, 95%, 58%)`
        : this.getSegmentColor(i);

      // Drop shadow beneath body
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.arc(s.x + 3, s.y + 6, sr * 1.02, 0, Math.PI * 2);
      ctx.fill();

      // Boost / Frenzy / Speed Surge aura
      if ((this.boosting || isFrenzy || this.buffs.speed > 0) && i % 2 === 0) {
        ctx.fillStyle = isFrenzy ? 'rgba(255, 220, 70, 0.28)' : `${this.skin.glow}38`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, sr * 1.28, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3D Glossy Sphere Radial Gradient
      const grad = ctx.createRadialGradient(
        s.x - sr * 0.34,
        s.y - sr * 0.34,
        sr * 0.1,
        s.x,
        s.y,
        sr
      );
      if (isFrenzy) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.45, baseColor);
        grad.addColorStop(1, 'rgba(30, 10, 45, 0.85)');
      } else {
        grad.addColorStop(0, shadeColor(baseColor, 55));
        grad.addColorStop(0.55, baseColor);
        grad.addColorStop(1, shadeColor(baseColor, -65));
      }

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(s.x, s.y, sr, 0, Math.PI * 2);
      ctx.fill();

      // Specular glossy highlight
      ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
      ctx.beginPath();
      ctx.ellipse(s.x - sr * 0.3, s.y - sr * 0.32, sr * 0.32, sr * 0.18, -0.5, 0, Math.PI * 2);
      ctx.fill();

      // Galaxy sparkles
      if (this.skin.pattern === 'galaxy' && i % 2 === 0) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.beginPath();
        ctx.arc(
          s.x + Math.sin(i * 3) * sr * 0.35,
          s.y + Math.cos(i * 5) * sr * 0.35,
          1.8,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    if (Math.abs(this.x - viewX) <= viewHalfW + pad && Math.abs(this.y - viewY) <= viewHalfH + pad) {
      this.drawFace(ctx, r);
      this.drawAccessory(ctx, r, time);
      if (this.isLeader) {
        this.drawLeaderCrown(ctx, r, time);
      }
    }

    if (isGhost) {
      ctx.strokeStyle = 'rgba(80, 255, 235, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    // Nameplate
    if (
      this.name &&
      Math.abs(this.x - viewX) <= viewHalfW + 90 &&
      Math.abs(this.y - viewY) <= viewHalfH + 90
    ) {
      ctx.save();
      const label = this.isLeader ? `👑 ${this.name}` : this.name;
      const yOff = this.isLeader ? r + 26 : r + 18;
      ctx.font = `800 ${Math.max(11, Math.min(15, r * 0.55))}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillText(label, this.x + 1, this.y - yOff + 1);
      ctx.fillStyle = this.isLeader ? '#ffe566' : this.isPlayer ? '#5bff95' : '#ffffff';
      ctx.fillText(label, this.x, this.y - yOff);
      ctx.restore();
    }
  }

  private drawLeaderCrown(ctx: CanvasRenderingContext2D, r: number, time: number): void {
    ctx.save();
    const bob = Math.sin(time * 5) * 2.5;
    const crownY = -r * 0.92 + bob;
    const cw = Math.max(22, r * 1.18);
    const ch = Math.max(16, r * 0.78);

    ctx.translate(this.x, this.y + crownY);

    // Radiant golden aura behind #1 crown
    const aura = ctx.createRadialGradient(0, -ch * 0.4, 2, 0, -ch * 0.4, cw * 0.95);
    aura.addColorStop(0, 'rgba(255, 232, 117, 0.72)');
    aura.addColorStop(0.55, 'rgba(255, 190, 30, 0.28)');
    aura.addColorStop(1, 'rgba(255, 180, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -ch * 0.4, cw * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Glowing golden crown silhouette
    ctx.shadowColor = '#ffd447';
    ctx.shadowBlur = 16;
    const cg = ctx.createLinearGradient(-cw / 2, -ch, cw / 2, 2);
    cg.addColorStop(0, '#fff7b2');
    cg.addColorStop(0.5, '#ffd447');
    cg.addColorStop(1, '#e08600');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-cw * 0.46, 0);
    ctx.lineTo(-cw * 0.54, -ch * 0.82);
    ctx.lineTo(-cw * 0.22, -ch * 0.38);
    ctx.lineTo(0, -ch * 1.05);
    ctx.lineTo(cw * 0.22, -ch * 0.38);
    ctx.lineTo(cw * 0.54, -ch * 0.82);
    ctx.lineTo(cw * 0.46, 0);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#8c4b00';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Crown jewels (Ruby center, Sapphire & Emerald sides)
    const jr = Math.max(2.3, r * 0.11);
    ctx.fillStyle = '#ff2a55';
    ctx.beginPath();
    ctx.arc(0, -ch * 0.3, jr * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#38e8ff';
    ctx.beginPath();
    ctx.arc(-cw * 0.26, -ch * 0.24, jr * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4cff7a';
    ctx.beginPath();
    ctx.arc(cw * 0.26, -ch * 0.24, jr * 0.85, 0, Math.PI * 2);
    ctx.fill();

    // Shimmering crown tip pearls
    ctx.fillStyle = '#ffffff';
    [
      [-cw * 0.54, -ch * 0.84],
      [0, -ch * 1.07],
      [cw * 0.54, -ch * 0.84],
    ].forEach(([px, py]) => {
      ctx.beginPath();
      ctx.arc(px, py, jr * 0.72, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();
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

    [-1, 1].forEach((side) => {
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
    });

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
      [-1, 1].forEach((s) => {
        ctx.beginPath();
        ctx.roundRect(ex - lr * 0.7, ey * s - lr * 0.85, lr * 1.4, lr * 1.7, 4);
        ctx.fill();
        ctx.stroke();
      });
      ctx.fillRect(ex - 2, -ey * 0.5, 4, ey);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(ex - lr * 0.3, -ey - lr * 0.4, 3, lr * 0.9);
      ctx.fillRect(ex - lr * 0.3, ey - lr * 0.4, 3, lr * 0.9);
    } else if (this.acc.id === 'crown') {
      ctx.rotate(-Math.PI / 2);
      ctx.translate(0, -r * 0.58);
      const cw = r * 0.9;
      const ch = r * 0.62;
      const cg = ctx.createLinearGradient(-cw / 2, -ch, cw / 2, 0);
      cg.addColorStop(0, '#ffe875');
      cg.addColorStop(1, '#e69100');
      ctx.fillStyle = cg;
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
      [-1, 1].forEach((s) => {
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
      });
    } else if (this.acc.id === 'halo') {
      ctx.rotate(-Math.PI / 2);
      ctx.strokeStyle = '#ffe96b';
      ctx.shadowColor = '#ffd447';
      ctx.shadowBlur = 10;
      ctx.lineWidth = Math.max(3, r * 0.14);
      ctx.beginPath();
      ctx.ellipse(0, -r * 1.08 + Math.sin(time * 4) * 2, r * 0.55, r * 0.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
