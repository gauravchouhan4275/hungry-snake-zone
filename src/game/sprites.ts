import { POTION_TYPES, SKINS, shadeColor } from './config';

export type SpriteMap = Record<string, HTMLCanvasElement>;

export const SEG_SPRITE_SIZE = 96;
export const SEG_SPRITE_RADIUS = 34;
export const SEG_DRAW_SCALE = SEG_SPRITE_SIZE / SEG_SPRITE_RADIUS;

export const LOOT_ORB_SPRITE_SIZE = 128;
export const LOOT_ORB_SPRITE_RADIUS = 26;
export const LOOT_ORB_DRAW_SCALE = LOOT_ORB_SPRITE_SIZE / LOOT_ORB_SPRITE_RADIUS;

export const FRENZY_SEG_BUCKETS = 12;

function drawRoundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  if (typeof g.roundRect === 'function') {
    g.roundRect(x, y, w, h, r);
    return;
  }
  const rad = Math.min(r, w / 2, h / 2);
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

function makeSprite(
  size: number,
  drawFn: (g: CanvasRenderingContext2D, half: number) => void,
  pixelScale = 1
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.round(size * pixelScale);
  c.height = Math.round(size * pixelScale);
  const g = c.getContext('2d');
  if (g) {
    g.scale(pixelScale, pixelScale);
    g.translate(size / 2, size / 2);
    drawFn(g, size / 2);
  }
  return c;
}

export function buildAllSprites(): SpriteMap {
  const cache: SpriteMap = {};
  const FOOD_SPRITE_SCALE = 2;

  // Burger
  cache.burger = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    g.fillStyle = '#d9822b';
    g.beginPath();
    drawRoundRect(g, -18, 6, 36, 10, 6);
    g.fill();

    g.fillStyle = '#5c2c16';
    g.beginPath();
    drawRoundRect(g, -20, 0, 40, 8, 4);
    g.fill();

    g.fillStyle = '#ffd93d';
    g.beginPath();
    g.moveTo(-19, 1);
    g.lineTo(19, 1);
    g.lineTo(10, 7);
    g.lineTo(-2, 2);
    g.lineTo(-12, 7);
    g.closePath();
    g.fill();

    g.fillStyle = '#3fe05d';
    g.beginPath();
    drawRoundRect(g, -20, -4, 40, 5, 3);
    g.fill();

    const bunGrad = g.createRadialGradient(-6, -12, 3, 0, -6, 22);
    bunGrad.addColorStop(0, '#ffcb6b');
    bunGrad.addColorStop(1, '#d97a1e');
    g.fillStyle = bunGrad;
    g.beginPath();
    g.arc(0, -3, 18, Math.PI, 0);
    g.closePath();
    g.fill();

    g.shadowBlur = 0;
    g.fillStyle = '#fff5cc';
    [
      [-8, -12],
      [0, -15],
      [8, -11],
      [-4, -8],
      [5, -7],
    ].forEach(([x, y]) => {
      g.beginPath();
      g.ellipse(x, y, 2, 1.1, 0.3, 0, Math.PI * 2);
      g.fill();
    });
  }, FOOD_SPRITE_SCALE);

  // Pizza
  cache.pizza = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    g.rotate(-0.25);

    const cg = g.createLinearGradient(0, -18, 0, 18);
    cg.addColorStop(0, '#ffe359');
    cg.addColorStop(1, '#f5a623');
    g.fillStyle = cg;
    g.beginPath();
    g.moveTo(-16, -13);
    g.lineTo(16, -13);
    g.lineTo(0, 20);
    g.closePath();
    g.fill();

    g.fillStyle = '#d47924';
    g.beginPath();
    drawRoundRect(g, -18, -19, 36, 8, 4);
    g.fill();

    g.shadowBlur = 0;
    g.fillStyle = '#d92638';
    [
      [-5, -6],
      [6, -4],
      [0, 5],
    ].forEach(([x, y]) => {
      g.beginPath();
      g.arc(x, y, 4.2, 0, Math.PI * 2);
      g.fill();
    });

    g.fillStyle = 'rgba(255,255,255,0.45)';
    [
      [-6, -7],
      [5, -5],
      [-1, 4],
    ].forEach(([x, y]) => {
      g.beginPath();
      g.arc(x, y, 1.3, 0, Math.PI * 2);
      g.fill();
    });
  }, FOOD_SPRITE_SCALE);

  // Cupcake
  cache.cupcake = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    g.fillStyle = '#38b6ff';
    g.beginPath();
    g.moveTo(-14, 1);
    g.lineTo(14, 1);
    g.lineTo(10, 17);
    g.lineTo(-10, 17);
    g.closePath();
    g.fill();

    const fg = g.createRadialGradient(-5, -8, 2, 0, -4, 18);
    fg.addColorStop(0, '#ff9ee2');
    fg.addColorStop(1, '#e83599');
    g.fillStyle = fg;
    g.beginPath();
    g.arc(-7, -2, 9, 0, Math.PI * 2);
    g.arc(7, -2, 9, 0, Math.PI * 2);
    g.arc(0, -9, 10, 0, Math.PI * 2);
    g.fill();

    g.shadowBlur = 0;
    g.fillStyle = '#ff1e3c';
    g.beginPath();
    g.arc(0, -18, 4.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(-1.4, -19.5, 1.4, 0, Math.PI * 2);
    g.fill();
  }, FOOD_SPRITE_SCALE);

  // Donut
  cache.donut = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    g.fillStyle = '#e09848';
    g.beginPath();
    g.arc(0, 0, 18, 0, Math.PI * 2);
    g.fill();

    const ig = g.createRadialGradient(-6, -6, 3, 0, 0, 18);
    ig.addColorStop(0, '#ff85d0');
    ig.addColorStop(1, '#d92b99');
    g.fillStyle = ig;
    g.beginPath();
    g.arc(0, -1, 16, 0, Math.PI * 2);
    g.fill();

    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.arc(0, 0, 6.2, 0, Math.PI * 2);
    g.fill();
    g.globalCompositeOperation = 'source-over';

    g.shadowBlur = 0;
    const cols = ['#fff', '#ffe600', '#42f5ff', '#66ff7a'];
    [
      [-10, -7, 0.4],
      [9, -8, -0.5],
      [11, 5, 0.8],
      [-9, 8, -0.3],
      [2, -12, 0.1],
    ].forEach(([x, y, a], i) => {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      g.fillStyle = cols[i % cols.length];
      g.fillRect(-3, -1.3, 6, 2.6);
      g.restore();
    });
  }, FOOD_SPRITE_SCALE);

  // Kiwi Slice (Vibrant lime-green flesh pops on Royal Blue arena!)
  cache.kiwi = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,0.42)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;

    // Fuzzy brown outer skin
    g.fillStyle = '#8b5a2b';
    g.beginPath();
    g.arc(0, 0, 18.5, 0, Math.PI * 2);
    g.fill();

    // Bright juicy green flesh
    const kg = g.createRadialGradient(-4, -4, 2, 0, 0, 16);
    kg.addColorStop(0, '#c5ff52');
    kg.addColorStop(0.55, '#7de022');
    kg.addColorStop(1, '#3fa614');
    g.fillStyle = kg;
    g.beginPath();
    g.arc(0, 0, 16, 0, Math.PI * 2);
    g.fill();

    // Pale radiant center core
    g.shadowBlur = 0;
    g.fillStyle = '#f2ffbf';
    g.beginPath();
    g.ellipse(0, 0, 6.2, 4.8, 0.3, 0, Math.PI * 2);
    g.fill();

    // Ring of crisp kiwi seeds
    g.fillStyle = '#1b1a14';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.beginPath();
      g.ellipse(Math.cos(a) * 9.5, Math.sin(a) * 9.5, 1.8, 1.0, a, 0, Math.PI * 2);
      g.fill();
    }

    // Glossy specular crescent
    g.fillStyle = 'rgba(255,255,255,0.42)';
    g.beginPath();
    g.ellipse(-6, -7, 5, 2.3, -0.6, 0, Math.PI * 2);
    g.fill();
  }, FOOD_SPRITE_SCALE);

  // Carrot (Bright crisp orange with leafy green top)
  cache.carrot = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,0.42)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    g.rotate(0.58);

    // Leafy green crown
    g.fillStyle = '#22d64b';
    g.beginPath();
    g.ellipse(0, -18, 4.5, 8.5, 0, 0, Math.PI * 2);
    g.ellipse(-6, -15, 3.8, 7.5, -0.5, 0, Math.PI * 2);
    g.ellipse(6, -15, 3.8, 7.5, 0.5, 0, Math.PI * 2);
    g.fill();

    // Tapered juicy orange body
    const cg = g.createLinearGradient(-10, -12, 10, 18);
    cg.addColorStop(0, '#ffae2b');
    cg.addColorStop(0.5, '#ff7315');
    cg.addColorStop(1, '#d94800');
    g.fillStyle = cg;
    g.beginPath();
    g.moveTo(-10, -10);
    g.quadraticCurveTo(0, -14, 10, -10);
    g.quadraticCurveTo(8, 8, 0, 21);
    g.quadraticCurveTo(-8, 8, -10, -10);
    g.closePath();
    g.fill();

    // Crisp ridge marks & highlight
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(130, 35, 0, 0.45)';
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    [
      [-5, -4, 1],
      [0, 3, 5],
      [-4, 10, 1],
    ].forEach(([x1, y, x2]) => {
      g.beginPath();
      g.moveTo(x1, y);
      g.lineTo(x2, y);
      g.stroke();
    });

    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.ellipse(-4, -3, 2.2, 6, 0.15, 0, Math.PI * 2);
    g.fill();
  }, FOOD_SPRITE_SCALE);

  // Cherry
  cache.cherry = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 7;
    g.shadowOffsetY = 3;
    g.strokeStyle = '#38d955';
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-8, 4);
    g.quadraticCurveTo(-2, -14, 4, -18);
    g.stroke();
    g.beginPath();
    g.moveTo(9, 7);
    g.quadraticCurveTo(6, -10, 4, -18);
    g.stroke();

    g.fillStyle = '#4ef26a';
    g.beginPath();
    g.ellipse(9, -15, 7, 3.5, -0.4, 0, Math.PI * 2);
    g.fill();

    [
      [-8, 7],
      [9, 9],
    ].forEach(([cx, cy]) => {
      const rg = g.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 10);
      rg.addColorStop(0, '#ff7a8a');
      rg.addColorStop(0.5, '#f01637');
      rg.addColorStop(1, '#8a041a');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(cx, cy, 9.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.75)';
      g.beginPath();
      g.arc(cx - 3, cy - 3, 2.3, 0, Math.PI * 2);
      g.fill();
    });
  }, FOOD_SPRITE_SCALE);

  // Cheese
  cache.cheese = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 8;
    g.shadowOffsetY = 3;
    g.fillStyle = '#ffd538';
    g.beginPath();
    g.moveTo(-18, 12);
    g.lineTo(18, 12);
    g.lineTo(18, -3);
    g.lineTo(-18, -3);
    g.closePath();
    g.fill();

    const tg = g.createLinearGradient(-14, -15, 14, 0);
    tg.addColorStop(0, '#fff078');
    tg.addColorStop(1, '#ffb71c');
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(-18, -3);
    g.lineTo(18, -3);
    g.lineTo(4, -16);
    g.closePath();
    g.fill();

    g.shadowBlur = 0;
    g.fillStyle = '#d48208';
    [
      [-6, 4, 3.5],
      [6, 6, 2.8],
      [11, 1, 2.2],
      [0, -6, 2.5],
    ].forEach(([x, y, r]) => {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    });
  }, FOOD_SPRITE_SCALE);

  // Coin
  cache.coin = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(255,212,71,0.7)';
    g.shadowBlur = 12;
    const cg = g.createRadialGradient(-5, -6, 2, 0, 0, 16);
    cg.addColorStop(0, '#fff7a8');
    cg.addColorStop(0.55, '#ffd026');
    cg.addColorStop(1, '#c97500');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(0, 0, 15, 0, Math.PI * 2);
    g.fill();

    g.shadowBlur = 0;
    g.strokeStyle = '#ffef99';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 11, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#995200';
    g.font = '900 15px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('$', 0, 1);
  }, FOOD_SPRITE_SCALE);

  // Gem
  cache.gem = makeSprite(64, (g) => {
    g.shadowColor = 'rgba(56,232,255,0.85)';
    g.shadowBlur = 14;
    const gg = g.createLinearGradient(-14, -16, 14, 16);
    gg.addColorStop(0, '#a6ffff');
    gg.addColorStop(0.5, '#1cd4ff');
    gg.addColorStop(1, '#1058d6');
    g.fillStyle = gg;
    g.beginPath();
    g.moveTo(-10, -14);
    g.lineTo(10, -14);
    g.lineTo(18, -3);
    g.lineTo(0, 18);
    g.lineTo(-18, -3);
    g.closePath();
    g.fill();

    g.shadowBlur = 0;
    g.fillStyle = 'rgba(255,255,255,0.5)';
    g.beginPath();
    g.moveTo(-7, -11);
    g.lineTo(7, -11);
    g.lineTo(4, -3);
    g.lineTo(-4, -3);
    g.closePath();
    g.fill();
  }, FOOD_SPRITE_SCALE);

  // Potions
  POTION_TYPES.forEach((pt) => {
    cache['potion_' + pt.id] = makeSprite(72, (g) => {
      g.shadowColor = pt.glow;
      g.shadowBlur = 16;
      g.fillStyle = 'rgba(220,240,255,0.85)';
      g.fillRect(-5, -22, 10, 8);
      g.fillStyle = '#c47f3b';
      g.beginPath();
      drawRoundRect(g, -6, -26, 12, 6, 2);
      g.fill();

      const bg = g.createRadialGradient(-5, -2, 2, 0, 4, 19);
      bg.addColorStop(0, '#ffffff');
      bg.addColorStop(0.28, pt.glow);
      bg.addColorStop(1, pt.color);
      g.fillStyle = bg;
      g.beginPath();
      g.arc(0, 5, 17, 0, Math.PI * 2);
      g.fill();

      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(255,255,255,0.75)';
      g.lineWidth = 2;
      g.stroke();

      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.beginPath();
      g.ellipse(-6, -2, 3, 6, 0.5, 0, Math.PI * 2);
      g.fill();
      g.font = '16px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(pt.icon, 0, 6);
    });
  });

  // Golden Treasure Chest
  cache.chest = makeSprite(108, (g) => {
    g.shadowColor = 'rgba(255, 212, 71, 0.9)';
    g.shadowBlur = 22;
    const cg = g.createLinearGradient(0, -24, 0, 26);
    cg.addColorStop(0, '#c46c22');
    cg.addColorStop(1, '#6e3208');
    g.fillStyle = cg;
    g.beginPath();
    drawRoundRect(g, -30, -18, 60, 42, 9);
    g.fill();

    g.shadowBlur = 0;
    const gg = g.createLinearGradient(-30, 0, 30, 0);
    gg.addColorStop(0, '#ffd447');
    gg.addColorStop(0.5, '#fff5a8');
    gg.addColorStop(1, '#d98c00');
    g.fillStyle = gg;
    g.fillRect(-23, -18, 7, 42);
    g.fillRect(16, -18, 7, 42);
    g.fillRect(-30, -3, 60, 6);

    g.beginPath();
    drawRoundRect(g, -7, -7, 14, 16, 4);
    g.fill();
    g.fillStyle = '#3d1e00';
    g.beginPath();
    g.arc(0, 0, 2.5, 0, Math.PI * 2);
    g.fill();
  });

  // Glowing Pink & Gold Piggy Bank Token
  cache.piggybank = makeSprite(
    84,
    (g) => {
      g.shadowColor = 'rgba(255, 110, 199, 0.85)';
      g.shadowBlur = 16;

      // Golden coin dropping into slot
      const coinG = g.createRadialGradient(-2, -27, 1, 0, -25, 9);
      coinG.addColorStop(0, '#fff9b8');
      coinG.addColorStop(0.6, '#ffd43b');
      coinG.addColorStop(1, '#d97706');
      g.fillStyle = coinG;
      g.beginPath();
      g.arc(0, -24, 8, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#92400e';
      g.lineWidth = 1.5;
      g.stroke();

      // Little piggy feet
      g.shadowBlur = 0;
      g.fillStyle = '#e04f96';
      g.beginPath();
      drawRoundRect(g, -17, 12, 9, 10, 4);
      drawRoundRect(g, 8, 12, 9, 10, 4);
      g.fill();

      // Cute ears
      g.fillStyle = '#ff72b8';
      g.beginPath();
      g.ellipse(-15, -13, 6.5, 9, -0.5, 0, Math.PI * 2);
      g.ellipse(15, -13, 6.5, 9, 0.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ffd1e8';
      g.beginPath();
      g.ellipse(-15, -13, 3.2, 5, -0.5, 0, Math.PI * 2);
      g.ellipse(15, -13, 3.2, 5, 0.5, 0, Math.PI * 2);
      g.fill();

      // Plump glossy pink piggy body
      const bodyG = g.createRadialGradient(-8, -8, 4, 0, 2, 26);
      bodyG.addColorStop(0, '#ffc2e2');
      bodyG.addColorStop(0.45, '#ff69b4');
      bodyG.addColorStop(1, '#c92a7c');
      g.fillStyle = bodyG;
      g.beginPath();
      g.ellipse(0, 2, 24, 20, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffd447';
      g.lineWidth = 2.4;
      g.stroke();

      // Coin slot on crown of piggy
      g.fillStyle = '#5c0e36';
      g.beginPath();
      drawRoundRect(g, -7, -14, 14, 3.8, 2);
      g.fill();

      // Piggy snout
      const snoutG = g.createRadialGradient(-2, 4, 1, 0, 6, 10);
      snoutG.addColorStop(0, '#ffd6ec');
      snoutG.addColorStop(1, '#ff85c0');
      g.fillStyle = snoutG;
      g.beginPath();
      g.ellipse(0, 6, 10, 7.2, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#b52b72';
      g.lineWidth = 1.4;
      g.stroke();

      // Nostrils
      g.fillStyle = '#7a1247';
      g.beginPath();
      g.ellipse(-3.3, 6, 1.8, 2.6, 0, 0, Math.PI * 2);
      g.ellipse(3.3, 6, 1.8, 2.6, 0, 0, Math.PI * 2);
      g.fill();

      // Bright cartoon eyes
      [-10, 10].forEach((ex) => {
        g.fillStyle = '#1b0d1a';
        g.beginPath();
        g.arc(ex, -2, 3.1, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(ex - 1, -3.1, 1.1, 0, Math.PI * 2);
        g.fill();
      });

      // Glossy top shine
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath();
      g.ellipse(-10, -8, 6, 3, -0.45, 0, Math.PI * 2);
      g.fill();
    },
    FOOD_SPRITE_SCALE
  );

  // Pre-rendered Piggy Bank radiant pink-gold halo (eliminates per-frame createRadialGradient)
  cache.piggy_halo = makeSprite(128, (g) => {
    const pg = g.createRadialGradient(0, 0, 8, 0, 0, 62);
    pg.addColorStop(0, 'rgba(255, 212, 71, 0.72)');
    pg.addColorStop(0.5, 'rgba(255, 110, 199, 0.42)');
    pg.addColorStop(1, 'rgba(255, 110, 199, 0)');
    g.fillStyle = pg;
    g.beginPath();
    g.arc(0, 0, 62, 0, Math.PI * 2);
    g.fill();
  });

  // Pre-rendered Golden Treasure Chest radiant halo
  cache.chest_halo = makeSprite(164, (g) => {
    const cg = g.createRadialGradient(0, 0, 10, 0, 0, 80);
    cg.addColorStop(0, 'rgba(255, 225, 90, 0.58)');
    cg.addColorStop(1, 'rgba(255, 180, 20, 0)');
    g.fillStyle = cg;
    g.beginPath();
    g.arc(0, 0, 80, 0, Math.PI * 2);
    g.fill();
  });

  // Pre-rendered #1 Arena King Glowing Crown (bakes radial aura + shadowBlur at startup)
  cache.leader_crown = makeSprite(140, (g) => {
    const cw = 64;
    const ch = 44;
    g.translate(0, 24);

    // Radiant golden aura behind #1 crown
    const aura = g.createRadialGradient(0, -ch * 0.4, 3, 0, -ch * 0.4, cw * 0.92);
    aura.addColorStop(0, 'rgba(255, 232, 117, 0.72)');
    aura.addColorStop(0.55, 'rgba(255, 190, 30, 0.28)');
    aura.addColorStop(1, 'rgba(255, 180, 0, 0)');
    g.fillStyle = aura;
    g.beginPath();
    g.arc(0, -ch * 0.4, cw * 0.92, 0, Math.PI * 2);
    g.fill();

    // Glowing golden crown silhouette
    g.shadowColor = '#ffd447';
    g.shadowBlur = 16;
    const cg = g.createLinearGradient(-cw / 2, -ch, cw / 2, 2);
    cg.addColorStop(0, '#fff7b2');
    cg.addColorStop(0.5, '#ffd447');
    cg.addColorStop(1, '#e08600');
    g.fillStyle = cg;
    g.beginPath();
    g.moveTo(-cw * 0.46, 0);
    g.lineTo(-cw * 0.54, -ch * 0.82);
    g.lineTo(-cw * 0.22, -ch * 0.38);
    g.lineTo(0, -ch * 1.05);
    g.lineTo(cw * 0.22, -ch * 0.38);
    g.lineTo(cw * 0.54, -ch * 0.82);
    g.lineTo(cw * 0.46, 0);
    g.closePath();
    g.fill();

    g.shadowBlur = 0;
    g.strokeStyle = '#8c4b00';
    g.lineWidth = 2.2;
    g.stroke();

    // Crown jewels (Ruby center, Sapphire & Emerald sides)
    const jr = 4.6;
    g.fillStyle = '#ff2a55';
    g.beginPath();
    g.arc(0, -ch * 0.3, jr * 1.15, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#38e8ff';
    g.beginPath();
    g.arc(-cw * 0.26, -ch * 0.24, jr * 0.85, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#4cff7a';
    g.beginPath();
    g.arc(cw * 0.26, -ch * 0.24, jr * 0.85, 0, Math.PI * 2);
    g.fill();

    // Shimmering crown tip pearls
    g.fillStyle = '#ffffff';
    [
      [-cw * 0.54, -ch * 0.84],
      [0, -ch * 1.07],
      [cw * 0.54, -ch * 0.84],
    ].forEach(([px, py]) => {
      g.beginPath();
      g.arc(px, py, jr * 0.72, 0, Math.PI * 2);
      g.fill();
    });
  });

  // Pre-rendered Directional Compass Arrow to Golden Treasure Chest
  cache.compass_arrow = makeSprite(64, (g) => {
    g.fillStyle = '#ffd447';
    g.shadowColor = '#ffaa00';
    g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(16, 0);
    g.lineTo(-10, -10);
    g.lineTo(-5, 0);
    g.lineTo(-10, 10);
    g.closePath();
    g.fill();
  });

  // Pre-rendered Glossy Virtual Joystick Thumb Knob
  cache.joy_knob = makeSprite(64, (g) => {
    const kg = g.createRadialGradient(-5, -5, 3, 0, 0, 24);
    kg.addColorStop(0, '#ffffff');
    kg.addColorStop(1, '#56c8ff');
    g.fillStyle = kg;
    g.beginPath();
    g.arc(0, 0, 24, 0, Math.PI * 2);
    g.fill();
  });

  // Pre-render all unique 3D glossy worm body segment sprites & loot orb sprites at startup!
  const uniqueColors = new Set<string>(['#ffd447']);
  for (let i = 0; i < SKINS.length; i++) {
    const cols = SKINS[i].colors;
    for (let c = 0; c < cols.length; c++) {
      uniqueColors.add(cols[c]);
    }
  }

  uniqueColors.forEach((col) => {
    cache['seg_' + col] = buildWormSegmentSprite(col, false);
    cache['orb_' + col] = buildLootOrbSprite(col);
  });

  // Pre-render 12 rainbow Frenzy segment sprites (zero per-frame radial gradients during Frenzy!)
  for (let b = 0; b < FRENZY_SEG_BUCKETS; b++) {
    const hue = Math.round((b / FRENZY_SEG_BUCKETS) * 360);
    cache['seg_frenzy_' + b] = buildWormSegmentSprite(`hsl(${hue}, 95%, 58%)`, true);
  }

  return cache;
}

export function buildWormSegmentSprite(baseColor: string, isFrenzy = false): HTMLCanvasElement {
  return makeSprite(SEG_SPRITE_SIZE, (g) => {
    const sr = SEG_SPRITE_RADIUS;

    // Baked drop shadow beneath body segment
    g.fillStyle = 'rgba(0, 0, 0, 0.28)';
    g.beginPath();
    g.arc(2.5, 4.8, sr * 1.02, 0, Math.PI * 2);
    g.fill();

    // Baked 3D Glossy Sphere Radial Gradient
    const grad = g.createRadialGradient(-sr * 0.34, -sr * 0.34, sr * 0.1, 0, 0, sr);
    if (isFrenzy) {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, baseColor);
      grad.addColorStop(1, 'rgba(30, 10, 45, 0.85)');
    } else {
      grad.addColorStop(0, shadeColor(baseColor, 55));
      grad.addColorStop(0.55, baseColor);
      grad.addColorStop(1, shadeColor(baseColor, -65));
    }
    g.fillStyle = grad;
    g.beginPath();
    g.arc(0, 0, sr, 0, Math.PI * 2);
    g.fill();

    // Baked specular glossy highlight
    g.fillStyle = 'rgba(255, 255, 255, 0.36)';
    g.beginPath();
    g.ellipse(-sr * 0.3, -sr * 0.32, sr * 0.32, sr * 0.18, -0.5, 0, Math.PI * 2);
    g.fill();
  });
}

export function buildLootOrbSprite(orbCol: string): HTMLCanvasElement {
  const isHex = orbCol.startsWith('#') && orbCol.length >= 7;
  return makeSprite(LOOT_ORB_SPRITE_SIZE, (g) => {
    const r = LOOT_ORB_SPRITE_RADIUS;
    const outerR = r * 2.15;

    // Baked radiant outer glow
    const glowGrad = g.createRadialGradient(0, 0, r * 0.2, 0, 0, outerR);
    glowGrad.addColorStop(0, isHex ? `${orbCol}cc` : 'rgba(255,220,90,0.8)');
    glowGrad.addColorStop(0.5, isHex ? `${orbCol}55` : 'rgba(255,212,71,0.35)');
    glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glowGrad;
    g.beginPath();
    g.arc(0, 0, outerR, 0, Math.PI * 2);
    g.fill();

    // Baked glossy 3D sphere body
    const bodyGrad = g.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    bodyGrad.addColorStop(0, '#ffffff');
    bodyGrad.addColorStop(0.42, orbCol);
    bodyGrad.addColorStop(1, shadeColor(orbCol, -45));
    g.fillStyle = bodyGrad;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();

    // Bright glossy rim & specular highlight
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 1.8;
    g.stroke();

    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.beginPath();
    g.ellipse(-r * 0.32, -r * 0.34, r * 0.34, r * 0.2, -0.5, 0, Math.PI * 2);
    g.fill();
  });
}

export function getSegmentSprite(sprites: SpriteMap, color: string): HTMLCanvasElement {
  const key = 'seg_' + color;
  let sp = sprites[key];
  if (!sp) {
    sp = buildWormSegmentSprite(color, false);
    sprites[key] = sp;
  }
  return sp;
}

export function getLootOrbSprite(sprites: SpriteMap, color: string): HTMLCanvasElement {
  const key = 'orb_' + color;
  let sp = sprites[key];
  if (!sp) {
    sp = buildLootOrbSprite(color);
    sprites[key] = sp;
  }
  return sp;
}

export function createHexPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const r = 44;
  const w = r * 3;
  const h = Math.sqrt(3) * r;
  const tile = document.createElement('canvas');
  tile.width = Math.ceil(w);
  tile.height = Math.ceil(h);
  const g = tile.getContext('2d');
  if (!g) return null;

  // Vibrant Royal Blue base canvas (#0f4278 to #16599c)
  g.fillStyle = '#0f4278';
  g.fillRect(0, 0, tile.width, tile.height);

  const drawHex = (cx: number, cy: number) => {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (Math.PI / 3) * i;
      const px = cx + (r - 2.2) * Math.cos(ang);
      const py = cy + (r - 2.2) * Math.sin(ang);
      if (i === 0) g.moveTo(px, py);
      else g.lineTo(px, py);
    }
    g.closePath();

    const hg = g.createRadialGradient(cx - 6, cy - 6, 4, cx, cy, r);
    hg.addColorStop(0, '#1b69b8');
    hg.addColorStop(0.65, '#16599c');
    hg.addColorStop(1, '#114a84');
    g.fillStyle = hg;
    g.fill();

    g.strokeStyle = 'rgba(122, 206, 255, 0.24)';
    g.lineWidth = 1.6;
    g.stroke();
  };

  drawHex(0, 0);
  drawHex(w, 0);
  drawHex(0, h);
  drawHex(w, h);
  drawHex(w / 2, h / 2);

  return ctx.createPattern(tile, 'repeat');
}
