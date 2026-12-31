import { drawGlossyBombBrick } from './bombArt';
import { getGlassBrickSprite, getGlassCrackOverlay } from './glassBricks';
import type { Brick, BrickMaterial } from './types';

export interface BrickPalette {
  top: string;
  bottom: string;
  border: string;
  causticRgb: string;
  highlight: string;
  shardColors: [string, string, string];
  textColor: string;
}

export const BRICK_PALETTES: Record<BrickMaterial, BrickPalette> = {
  ruby: {
    top: '#E11D48',
    bottom: '#4C0519',
    border: '#FB7185',
    causticRgb: '244, 63, 94',
    highlight: 'rgba(255, 228, 230, 0.55)',
    shardColors: ['#FB7185', '#F43F5E', '#FFE4E6'],
    textColor: '#FFFFFF',
  },
  gold: {
    top: '#EAB308',
    bottom: '#5C3A06',
    border: '#FDE047',
    causticRgb: '250, 204, 21',
    highlight: 'rgba(254, 249, 195, 0.6)',
    shardColors: ['#FACC15', '#FDE047', '#FEF9C3'],
    textColor: '#FFFFFF',
  },
  cyan: {
    top: '#06B6D4',
    bottom: '#083344',
    border: '#67E8F9',
    causticRgb: '34, 211, 238',
    highlight: 'rgba(207, 250, 254, 0.58)',
    shardColors: ['#22D3EE', '#67E8F9', '#ECFEFF'],
    textColor: '#FFFFFF',
  },
  emerald: {
    top: '#10B981',
    bottom: '#022C22',
    border: '#6EE7B7',
    causticRgb: '16, 185, 129',
    highlight: 'rgba(209, 250, 229, 0.55)',
    shardColors: ['#10B981', '#34D399', '#D1FAE5'],
    textColor: '#FFFFFF',
  },
  volcanic_magma: {
    top: '#EA580C',
    bottom: '#431407',
    border: '#FDBA74',
    causticRgb: '249, 115, 22',
    highlight: 'rgba(255, 237, 213, 0.55)',
    shardColors: ['#F97316', '#FB923C', '#FFEDD5'],
    textColor: '#FFFFFF',
  },
  obsidian_armor: {
    top: '#475569',
    bottom: '#0F172A',
    border: '#CBD5E1',
    causticRgb: '148, 163, 184',
    highlight: 'rgba(241, 245, 249, 0.45)',
    shardColors: ['#94A3B8', '#CBD5E1', '#F1F5F9'],
    textColor: '#F8FAFC',
  },
  frost: {
    top: '#38BDF8',
    bottom: '#0C4A6E',
    border: '#E0F2FE',
    causticRgb: '125, 211, 252',
    highlight: 'rgba(240, 249, 255, 0.65)',
    shardColors: ['#7DD3FC', '#BAE6FD', '#F0F9FF'],
    textColor: '#FFFFFF',
  },
  sapphire_crystal: {
    top: '#2563EB',
    bottom: '#172554',
    border: '#93C5FD',
    causticRgb: '59, 130, 246',
    highlight: 'rgba(219, 234, 254, 0.55)',
    shardColors: ['#3B82F6', '#93C5FD', '#DBEAFE'],
    textColor: '#FFFFFF',
  },
  lapis: {
    top: '#7C3AED',
    bottom: '#2E1065',
    border: '#C4B5FD',
    causticRgb: '139, 92, 246',
    highlight: 'rgba(237, 233, 254, 0.55)',
    shardColors: ['#A78BFA', '#C4B5FD', '#EDE9FE'],
    textColor: '#FFFFFF',
  },
  jade: {
    top: '#14B8A6',
    bottom: '#042F2E',
    border: '#5EEAD4',
    causticRgb: '20, 184, 166',
    highlight: 'rgba(204, 251, 241, 0.55)',
    shardColors: ['#2DD4BF', '#5EEAD4', '#CCFBF1'],
    textColor: '#FFFFFF',
  },
  gold_scarab: {
    top: '#F59E0B',
    bottom: '#451A03',
    border: '#FEF08A',
    causticRgb: '245, 158, 11',
    highlight: 'rgba(254, 249, 195, 0.65)',
    shardColors: ['#FBBF24', '#FDE047', '#FEF9C3'],
    textColor: '#FFFFFF',
  },
  sandstone: {
    top: '#D97706',
    bottom: '#451A03',
    border: '#FDE68A',
    causticRgb: '217, 119, 6',
    highlight: 'rgba(254, 243, 199, 0.52)',
    shardColors: ['#F59E0B', '#FCD34D', '#FEF3C7'],
    textColor: '#FFFFFF',
  },
  bomb: {
    top: '#F43F5E',
    bottom: '#4C0519',
    border: '#FDE047',
    causticRgb: '251, 113, 133',
    highlight: 'rgba(255, 228, 230, 0.6)',
    shardColors: ['#FB7185', '#F97316', '#FEF08A'],
    textColor: '#FFFFFF',
  },
  boss: {
    top: '#9D174D',
    bottom: '#1C0D26',
    border: '#FACC15',
    causticRgb: '212, 175, 55',
    highlight: 'rgba(254, 240, 138, 0.55)',
    shardColors: ['#FACC15', '#FB7185', '#C084FC'],
    textColor: '#FFFFFF',
  },
};


function drawSquircle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/**
 * High-craft procedural 3D crystal-glass cube fallback (used only for the brief
 * milliseconds before the photorealistic glass sheets finish decoding).
 */
function drawProceduralGlassFallback(
  ctx: CanvasRenderingContext2D,
  hw: number,
  hh: number,
  width: number,
  height: number,
  radius: number,
  pal: BrickPalette
): void {
  // Deep translucent interior glass body
  const bodyGrad = ctx.createRadialGradient(0, hh * 0.45, 2, 0, 0, Math.max(hw, hh) * 1.15);
  bodyGrad.addColorStop(0, pal.top);
  bodyGrad.addColorStop(0.55, pal.bottom);
  bodyGrad.addColorStop(1, '#090B10');
  ctx.fillStyle = bodyGrad;
  drawSquircle(ctx, -hw, -hh, width, height, radius);
  ctx.fill();

  // Thick glossy glass perimeter wall refraction
  ctx.strokeStyle = pal.border;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 2.6;
  drawSquircle(ctx, -hw + 2.2, -hh + 2.2, width - 4.4, height - 4.4, Math.max(4, radius - 2));
  ctx.stroke();

  // Bottom caustic luminescence
  ctx.globalAlpha = 0.7;
  const caustic = ctx.createLinearGradient(0, hh * 0.25, 0, hh);
  caustic.addColorStop(0, 'rgba(255,255,255,0)');
  caustic.addColorStop(1, pal.border);
  ctx.fillStyle = caustic;
  drawSquircle(ctx, -hw + 4, hh * 0.3, width - 8, hh * 0.64, Math.max(4, radius - 4));
  ctx.fill();
  ctx.globalAlpha = 1;
}

/**
 * Draws a uniform-width elliptical arc by sampling points directly on the ellipse,
 * avoiding stroke distortion caused by non-uniform ctx.scale().
 */
function traceEllipseArc(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  startAngle: number,
  endAngle: number,
  segments = 48
): void {
  const total = endAngle - startAngle;
  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = startAngle + (total * i) / segments;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
}

/**
 * Renders every brick:
 * - Bomb bricks render as the 3D Glossy Black Lacquered Bomb with crackling sparkler fuse
 * - Boss bricks render as sleek sculpted obsidian-plasma armor with clean visual HP/Shield bars
 *   and (for Shield Boss) a uniform glowing plasma barrier with bright gap chevrons
 * - Standard bricks render as crystal-glass cubes with crisp high-contrast numerals (zero dark backdrop)
 * - Hard Mode (hideNumbers = true) cleanly hides all HP & numeric indicators on bricks
 */
export function drawBrick(
  ctx: CanvasRenderingContext2D,
  brick: Brick,
  timeSec: number,
  hideNumbers = false
): void {
  const pal = BRICK_PALETTES[brick.material];
  const cx = brick.x + brick.width / 2;
  const cy = brick.y + brick.height / 2;

  // Hit tactile compression pulse (1.0 -> 0.90 -> 1.0)
  let scale = 1;
  if (brick.hitScaleTimer > 0) {
    const t = Math.min(1, brick.hitScaleTimer / 0.14);
    scale = 1 - Math.sin(t * Math.PI) * 0.1;
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const hw = brick.width / 2;
  const hh = brick.height / 2;

  // =========================================================================
  // SPECIAL PATH: Glossy Burning Bomb Brick (no square container behind bomb)
  // =========================================================================
  if (brick.material === 'bomb' && !brick.isBoss) {
    drawGlossyBombBrick(ctx, brick.width, brick.height, timeSec, brick.seed);

    // Status rings if frozen / burning / stunned
    const r = Math.min(hw, hh) * 0.86;
    if (brick.frozenTurns > 0) {
      ctx.save();
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, brick.height * 0.06, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (brick.burnTurns > 0) {
      const flicker = 0.65 + 0.35 * Math.sin(timeSec * 14 + brick.id);
      ctx.save();
      ctx.strokeStyle = `rgba(251, 146, 60, ${flicker})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, brick.height * 0.06, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Crisp impact flash on bomb sphere
    if (brick.flashTimer > 0) {
      const alpha = Math.min(0.75, (brick.flashTimer / 0.09) * 0.68);
      ctx.save();
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(0, brick.height * 0.06, r * 0.88, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Clean HP numeral on bomb center (zero dark shadow/backdrop; hidden in Hard Mode)
    if (!hideNumbers) {
      const displayHp = Math.max(1, Math.ceil(brick.hp));
      const isNarrow = brick.width < 44;
      ctx.save();
      ctx.font = isNarrow
        ? '800 12px "JetBrains Mono", monospace'
        : '800 14px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(String(displayHp), 0, brick.height * 0.08);
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  const radius = brick.isBoss ? 18 : Math.min(13, brick.width * 0.23);

  // =========================================================================
  // SPECIAL PATH: Redesigned Sleek Boss Chassis (zero junk text, clean bars)
  // =========================================================================
  if (brick.isBoss) {
    const primary = brick.bossColorPrimary ?? '#38BDF8';
    const secondary = brick.bossColorSecondary ?? '#0284C7';
    const enraged = brick.bossPhase === 2;
    const accent = enraged ? '#F59E0B' : primary;
    const accent2 = enraged ? '#EF4444' : secondary;
    const pulse = 0.6 + 0.4 * Math.sin(timeSec * (enraged ? 8.5 : 4.2));

    // 1. Sleek sculpted obsidian-metallic armored shell
    ctx.save();
    const shellGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    shellGrad.addColorStop(0, '#1B2230');
    shellGrad.addColorStop(0.45, '#0F141F');
    shellGrad.addColorStop(1, '#1A1E2B');
    ctx.fillStyle = shellGrad;
    drawSquircle(ctx, -hw, -hh, brick.width, brick.height, radius);
    ctx.fill();

    // Subtle colored core luminescence from inside the chassis
    ctx.save();
    drawSquircle(ctx, -hw, -hh, brick.width, brick.height, radius);
    ctx.clip();
    const coreGlow = ctx.createRadialGradient(0, 4, 4, 0, 4, Math.max(hw, hh) * 1.15);
    coreGlow.addColorStop(0, `${accent}${enraged ? '55' : '38'}`);
    coreGlow.addColorStop(0.55, `${accent2}1F`);
    coreGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = coreGlow;
    ctx.fillRect(-hw, -hh, brick.width, brick.height);

    // Subtle machined diagonal armor bevels at corners
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1.2;
    const cut = 14;
    ctx.beginPath();
    ctx.moveTo(-hw + cut, -hh);
    ctx.lineTo(-hw, -hh + cut);
    ctx.moveTo(hw - cut, -hh);
    ctx.lineTo(hw, -hh + cut);
    ctx.moveTo(-hw + cut, hh);
    ctx.lineTo(-hw, hh - cut);
    ctx.moveTo(hw - cut, hh);
    ctx.lineTo(hw, hh - cut);
    ctx.stroke();

    // Top specular metallic sheen
    const topSheen = ctx.createLinearGradient(0, -hh, 0, -hh + brick.height * 0.28);
    topSheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    topSheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = topSheen;
    ctx.fillRect(-hw, -hh, brick.width, brick.height * 0.28);

    // Crystal crack overlays when damaged
    const maxHpBoss = Math.max(1, brick.maxHp);
    const bossCrack: 0 | 1 | 2 | 3 =
      brick.hp <= maxHpBoss * 0.25
        ? 3
        : brick.hp <= maxHpBoss * 0.5
        ? 2
        : brick.hp <= maxHpBoss * 0.75
        ? 1
        : 0;
    if (bossCrack !== 0) {
      const crackOverlay = getGlassCrackOverlay(bossCrack);
      if (crackOverlay) {
        ctx.globalCompositeOperation = 'screen';
        ctx.globalAlpha = 0.75;
        ctx.drawImage(crackOverlay, -hw, -hh, brick.width, brick.height);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
      }
    }
    ctx.restore();

    // Outer luminous beveled armor rim
    const rimGrad = ctx.createLinearGradient(-hw, -hh, hw, hh);
    rimGrad.addColorStop(0, accent);
    rimGrad.addColorStop(0.5, '#FFFFFF');
    rimGrad.addColorStop(1, accent2);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = enraged ? 2.6 : 2.1;
    drawSquircle(ctx, -hw + 1, -hh + 1, brick.width - 2, brick.height - 2, radius);
    ctx.stroke();

    // Inner precision circuit trim
    ctx.strokeStyle = `${accent}66`;
    ctx.lineWidth = 1;
    drawSquircle(ctx, -hw + 5, -hh + 5, brick.width - 10, brick.height - 10, Math.max(8, radius - 4));
    ctx.stroke();

    // Sleek integrated top HP bar (+ Shield bar if armorShield > 0) — pure visual, zero text
    const barW = brick.width - 24;
    const barX = -barW / 2;
    const barY = -hh + 10;
    const hpRatio = Math.max(0, Math.min(1, brick.hp / Math.max(1, brick.maxHp)));

    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    drawSquircle(ctx, barX, barY, barW, 4.5, 2.5);
    ctx.fill();

    if (hpRatio > 0) {
      const hpBarGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      hpBarGrad.addColorStop(0, enraged ? '#EF4444' : accent2);
      hpBarGrad.addColorStop(1, enraged ? '#FACC15' : accent);
      ctx.fillStyle = hpBarGrad;
      drawSquircle(ctx, barX, barY, Math.max(4, barW * hpRatio), 4.5, 2.5);
      ctx.fill();
    }

    if (brick.armorShield > 0 && brick.maxArmorShield > 0) {
      const shRatio = Math.max(0, Math.min(1, brick.armorShield / brick.maxArmorShield));
      const shY = barY + 7;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      drawSquircle(ctx, barX, shY, barW, 3.2, 2);
      ctx.fill();
      ctx.fillStyle = '#38BDF8';
      drawSquircle(ctx, barX, shY, Math.max(3, barW * shRatio), 3.2, 2);
      ctx.fill();
    }

    // Role-specific sleek visual markers (zero text)
    if (brick.bossKind === 'splitter') {
      ctx.strokeStyle = `${accent}AA`;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, -hh + 22);
      ctx.lineTo(0, hh - 10);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (brick.bossKind === 'summoner') {
      ctx.fillStyle = accent;
      const pts: Array<[number, number]> = [
        [-hw + 12, hh - 12],
        [hw - 12, hh - 12],
        [-hw + 12, -hh + 22],
        [hw - 12, -hh + 22],
      ];
      for (const [px, py] of pts) {
        ctx.beginPath();
        ctx.arc(px, py, 2.5 + pulse * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (brick.bossKind === 'shield') {
      // Sleek uniform-width glowing plasma shield arc with crystal-clear open strike gap
      const gapAngle = brick.bossShieldGapAngle ?? Math.PI * 0.5;
      const gapHalf = enraged ? 0.62 : 0.78;
      const rx = hw + 9;
      const ry = hh + 9;
      const startA = gapAngle + gapHalf;
      const endA = gapAngle + Math.PI * 2 - gapHalf;
      const shieldMain = enraged ? '#F59E0B' : '#38BDF8';
      const shieldGlow = enraged ? 'rgba(245, 158, 11, 0.34)' : 'rgba(56, 189, 248, 0.34)';

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Faint dotted ring showing the open gap path
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      traceEllipseArc(ctx, rx, ry, gapAngle - gapHalf, gapAngle + gapHalf, 16);
      ctx.stroke();
      ctx.setLineDash([]);

      // Layer 1: Wide outer plasma bloom
      ctx.strokeStyle = shieldGlow;
      ctx.lineWidth = enraged ? 10 : 8.5;
      traceEllipseArc(ctx, rx, ry, startA, endA, 56);
      ctx.stroke();

      // Layer 2: Crisp main plasma barrier
      ctx.strokeStyle = shieldMain;
      ctx.lineWidth = enraged ? 4.4 : 3.8;
      traceEllipseArc(ctx, rx, ry, startA, endA, 56);
      ctx.stroke();

      // Layer 3: Bright white-hot inner filament
      ctx.strokeStyle = '#F0F9FF';
      ctx.lineWidth = 1.4;
      traceEllipseArc(ctx, rx, ry, startA, endA, 56);
      ctx.stroke();

      // Bright luminous diamond end-caps framing the open gap
      for (const edgeA of [startA, endA]) {
        const ex = Math.cos(edgeA) * rx;
        const ey = Math.sin(edgeA) * ry;
        ctx.fillStyle = shieldMain;
        ctx.beginPath();
        ctx.arc(ex, ey, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex, ey, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Frozen / Burn / Impact flash overlays for boss
    if (brick.frozenTurns > 0) {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.2)';
      drawSquircle(ctx, -hw, -hh, brick.width, brick.height, radius);
      ctx.fill();
    }
    if (brick.burnTurns > 0) {
      const flicker = 0.65 + 0.35 * Math.sin(timeSec * 14 + brick.id);
      ctx.strokeStyle = `rgba(251, 146, 60, ${flicker})`;
      ctx.lineWidth = 2.4;
      drawSquircle(ctx, -hw + 2, -hh + 2, brick.width - 4, brick.height - 4, radius);
      ctx.stroke();
    }
    if (brick.flashTimer > 0) {
      const alpha = Math.min(0.7, (brick.flashTimer / 0.09) * 0.6);
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      drawSquircle(ctx, -hw, -hh, brick.width, brick.height, radius);
      ctx.fill();
    }

    // Center HP numeral ONLY when !hideNumbers (zero dark shadow/backdrop, zero junk text)
    if (!hideNumbers) {
      const displayHp = Math.max(1, Math.ceil(brick.hp));
      ctx.font = '800 26px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(String(displayHp), 0, 8);
    }

    ctx.restore();
    ctx.restore();
    return;
  }

  // =========================================================================
  // STANDARD CRYSTAL-GLASS BRICKS
  // =========================================================================
  // 1. Photorealistic 3D Crystal Glass Sprite (or procedural glass fallback)
  const sprite = getGlassBrickSprite(brick.material, brick.seed);
  if (sprite) {
    ctx.save();
    drawSquircle(ctx, -hw, -hh, brick.width, brick.height, radius);
    ctx.clip();
    ctx.drawImage(sprite, -hw - 1, -hh - 1, brick.width + 2, brick.height + 2);
    ctx.restore();
  } else {
    drawProceduralGlassFallback(ctx, hw, hh, brick.width, brick.height, radius, pal);
  }

  // 2. Delicate glass top-shoulder specular highlight & crisp refractive rim
  ctx.save();
  const sheen = ctx.createLinearGradient(0, -hh, 0, -hh + brick.height * 0.34);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  drawSquircle(
    ctx,
    -hw + 4,
    -hh + 2.2,
    brick.width - 8,
    Math.min(14, brick.height * 0.26),
    Math.max(4, radius - 3)
  );
  ctx.fill();

  const rimGrad = ctx.createLinearGradient(0, -hh, 0, hh);
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  rimGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.08)');
  rimGrad.addColorStop(1, pal.border);
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 1.15;
  drawSquircle(ctx, -hw + 0.6, -hh + 0.6, brick.width - 1.2, brick.height - 1.2, radius);
  ctx.stroke();
  ctx.restore();

  // 3. Special material indicators (Core / Mystery / Gold Scarab)
  if (brick.specialType === 'core') {
    const pulse = 0.6 + 0.4 * Math.sin(timeSec * 7.5);
    ctx.save();
    ctx.strokeStyle = `rgba(254, 240, 138, ${0.72 + 0.28 * pulse})`;
    ctx.lineWidth = 2.4;
    drawSquircle(ctx, -hw + 2.2, -hh + 2.2, brick.width - 4.4, brick.height - 4.4, Math.max(4, radius - 2));
    ctx.stroke();

    const d = Math.min(hw, hh) * 0.62;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.42 + 0.35 * pulse})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -d);
    ctx.lineTo(d, 0);
    ctx.lineTo(0, d);
    ctx.lineTo(-d, 0);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.arc(-hw + 7, -hh + 7, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (brick.specialType === 'mystery') {
    const pulse = 0.55 + 0.45 * Math.sin(timeSec * 6.5 + brick.id);
    ctx.save();
    ctx.strokeStyle = `rgba(216, 180, 254, ${0.65 + 0.35 * pulse})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    drawSquircle(ctx, -hw + 2.2, -hh + 2.2, brick.width - 4.4, brick.height - 4.4, Math.max(4, radius - 2));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = '900 9px "Outfit", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('?', -hw + 4.5, -hh + 3);
    ctx.restore();
  } else if (brick.material === 'gold_scarab') {
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.68)';
    ctx.lineWidth = 1.4;
    drawSquircle(ctx, -hw + 3.5, -hh + 3.5, brick.width - 7, brick.height - 7, Math.max(4, radius - 3));
    ctx.stroke();
    ctx.restore();
  }

  // 4. Realistic Crystal-Glass Crack Overlays (crack_1, crack_2, crack_3) via 'screen' blend
  const maxHp = Math.max(1, brick.maxHp);
  const crackStage: 0 | 1 | 2 | 3 =
    brick.hp <= maxHp * 0.25
      ? 3
      : brick.hp <= maxHp * 0.5
      ? 2
      : brick.hp <= maxHp * 0.75
      ? 1
      : 0;

  if (crackStage !== 0) {
    const crackOverlay = getGlassCrackOverlay(crackStage);
    if (crackOverlay) {
      ctx.save();
      drawSquircle(ctx, -hw, -hh, brick.width, brick.height, radius);
      ctx.clip();

      const orient = Math.abs(brick.seed) % 4;
      const flipX = orient === 1 || orient === 3 ? -1 : 1;
      const flipY = orient === 2 || orient === 3 ? -1 : 1;
      ctx.scale(flipX, flipY);

      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = 0.85;
      ctx.drawImage(crackOverlay, -hw, -hh, brick.width, brick.height);
      ctx.restore();
    }
  }

  // 5. Armor shell
  if (brick.armorShield > 0) {
    const shieldRatio = brick.armorShield / Math.max(1, brick.maxArmorShield);
    ctx.save();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2.3;
    ctx.setLineDash(shieldRatio <= 0.5 ? [8, 4] : []);
    drawSquircle(ctx, -hw - 1.4, -hh - 1.4, brick.width + 2.8, brick.height + 2.8, radius + 1.5);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 6. Status Effects: Frozen (Frost sheen), Burning (Molten rim), Stunned (Volt arc)
  if (brick.frozenTurns > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
    drawSquircle(ctx, -hw, -hh, brick.width, brick.height, radius);
    ctx.fill();
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  if (brick.burnTurns > 0) {
    const flicker = 0.65 + 0.35 * Math.sin(timeSec * 14 + brick.id);
    ctx.save();
    ctx.strokeStyle = `rgba(251, 146, 60, ${flicker})`;
    ctx.lineWidth = 2.2;
    drawSquircle(ctx, -hw + 1, -hh + 1, brick.width - 2, brick.height - 2, radius);
    ctx.stroke();
    ctx.restore();
  }

  if (brick.stunnedTurns > 0) {
    ctx.save();
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-hw + 7, -hh + 5);
    ctx.lineTo(-hw + 12, -hh + 11);
    ctx.lineTo(-hw + 9, -hh + 16);
    ctx.stroke();
    ctx.restore();
  }

  // 7. Crisp White Glass Flash on Impact (90ms)
  if (brick.flashTimer > 0) {
    const alpha = Math.min(0.82, (brick.flashTimer / 0.09) * 0.72);
    ctx.save();
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
    drawSquircle(ctx, -hw, -hh, brick.width, brick.height, radius);
    ctx.fill();
    ctx.restore();
  }

  // 8. Crisp Luminous Center HP Numeral (ZERO dark shadow/backdrop; hidden in Hard Mode)
  if (!hideNumbers) {
    const displayHp = Math.max(1, Math.ceil(brick.hp));
    const isNarrow = brick.width < 44;
    ctx.save();
    ctx.font = isNarrow
      ? displayHp >= 100
        ? '800 11px "JetBrains Mono", monospace'
        : '800 13px "JetBrains Mono", monospace'
      : displayHp >= 1000
      ? '800 13px "JetBrains Mono", monospace'
      : '800 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = pal.textColor;
    ctx.fillText(String(displayHp), 0, 1);
    ctx.restore();

    // Small clean corner indicator for armor / status (zero dark stroke behind text)
    if (brick.armorShield > 0) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#F1F5F9';
      ctx.fillText(`+${Math.ceil(brick.armorShield)}`, hw - 5, -hh + 10);
    } else if (brick.frozenTurns > 0) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#BAE6FD';
      ctx.fillText('2x', hw - 5, -hh + 10);
    } else if (brick.burnTurns > 0) {
      ctx.font = '700 9px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FED7AA';
      ctx.fillText(`B${brick.burnTurns}`, hw - 5, -hh + 10);
    }
  }

  ctx.restore();
}
