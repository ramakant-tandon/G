import { BALL_SKIN_ORDER, BALL_SKINS } from './config';
import { preloadGlassBrickSprites } from './glassBricks';
import type { BallSkinId } from './types';

export interface AssetBank {
  ready: boolean;
  launcherRings: Record<BallSkinId, HTMLCanvasElement>;
}

let cachedBank: AssetBank | null = null;

function createOffscreen(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

/**
 * Pre-rendered top-down Launcher Core Ring (concentric segmented arcs, transparent center)
 * uniquely styled for each of the 48 animated orbs by category and color palette.
 */
function buildLauncherRing(skinId: BallSkinId): HTMLCanvasElement {
  const size = 180;
  const c = createOffscreen(size, size);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cfg = BALL_SKINS[skinId];
  const cx = size / 2;
  const cy = size / 2;

  ctx.save();
  ctx.translate(cx, cy);

  // Outer soft energy halo
  ctx.strokeStyle = cfg.primaryColor;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, 68, 0, Math.PI * 2);
  ctx.stroke();

  const segments =
    cfg.category === 'solar'
      ? 8
      : cfg.category === 'planetary'
      ? 6
      : cfg.category === 'plasma'
      ? 10
      : cfg.category === 'cosmic'
      ? 12
      : 4;

  ctx.globalAlpha = 0.92;
  for (let i = 0; i < segments; i++) {
    const start = (i * Math.PI * 2) / segments + 0.08;
    const end = ((i + 1) * Math.PI * 2) / segments - 0.16;

    ctx.strokeStyle = i % 2 === 0 ? cfg.primaryColor : cfg.secondaryColor;
    ctx.lineWidth = 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 68, start, end);
    ctx.stroke();

    // Inner counter-arc
    ctx.strokeStyle = cfg.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 51, start + 0.22, end + 0.08);
    ctx.stroke();
  }

  if (cfg.category === 'arcane' || cfg.category === 'cosmic') {
    const spectrum = ['#F43F5E', '#FACC15', '#34D399', '#38BDF8', '#A855F7'];
    spectrum.forEach((col, i) => {
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        60,
        (i * Math.PI * 2) / spectrum.length + 0.08,
        ((i + 1) * Math.PI * 2) / spectrum.length - 0.12
      );
      ctx.stroke();
    });
  } else if (cfg.category === 'cryo') {
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (cfg.category === 'solar') {
    ctx.fillStyle = cfg.accentColor;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(72, -2.8);
      ctx.lineTo(81, 0);
      ctx.lineTo(72, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (cfg.category === 'planetary') {
    ctx.fillStyle = cfg.accentColor;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 60, Math.sin(a) * 60, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
  return c;
}

export function getCachedAssetBank(): AssetBank {
  if (cachedBank) return cachedBank;
  const launcherRings = {} as Record<BallSkinId, HTMLCanvasElement>;
  for (const skinId of BALL_SKIN_ORDER) {
    launcherRings[skinId] = buildLauncherRing(skinId);
  }
  cachedBank = {
    ready: true,
    launcherRings,
  };
  return cachedBank;
}

export async function preloadAssets(): Promise<AssetBank> {
  const bank = getCachedAssetBank();
  await preloadGlassBrickSprites();
  return bank;
}
