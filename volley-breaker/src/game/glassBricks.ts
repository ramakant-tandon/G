import type { BrickMaterial } from './types';

interface SheetCellRef {
  sheet: string;
  col: 0 | 1 | 2;
  row: 0 | 1 | 2;
}

const SHEETS = {
  s1: '/assets/aistudio/generated-image-1__281__0e7985ad.png',
  s2: '/assets/aistudio/generated-image-3__1__f7cefcb7.png',
  s3: '/assets/aistudio/generated-image-2__3__a9c6d300.png',
  s4: '/assets/aistudio/generated-image-2__1__ffabf791.png',
  s5: '/assets/aistudio/generated-image-4__2__2cf9558b.png',
  s6: '/assets/aistudio/generated-image-1__282__492a8397.png',
  s7: '/assets/aistudio/generated-image-4__1__21268d81.png',
  s8: '/assets/aistudio/generated-image-2__2__8bcfda8e.png',
  s9: '/assets/aistudio/generated-image-3__2__f991dcb6.png',
} as const;

/**
 * Curated 3D crystal-glass cube sprites mapped from the 9 high-resolution
 * 3x3 photorealistic gemstone glass sheets to every brick material.
 * Each material gets 3 visual variants selected deterministically by brick.seed.
 */
const MATERIAL_SPRITE_MAP: Record<BrickMaterial, SheetCellRef[]> = {
  ruby: [
    { sheet: SHEETS.s4, col: 0, row: 1 },
    { sheet: SHEETS.s5, col: 1, row: 2 },
    { sheet: SHEETS.s7, col: 1, row: 2 },
  ],
  gold: [
    { sheet: SHEETS.s1, col: 1, row: 0 },
    { sheet: SHEETS.s4, col: 2, row: 1 },
    { sheet: SHEETS.s9, col: 2, row: 1 },
  ],
  cyan: [
    { sheet: SHEETS.s4, col: 2, row: 0 },
    { sheet: SHEETS.s2, col: 1, row: 0 },
    { sheet: SHEETS.s7, col: 0, row: 2 },
  ],
  emerald: [
    { sheet: SHEETS.s3, col: 0, row: 0 },
    { sheet: SHEETS.s4, col: 0, row: 0 },
    { sheet: SHEETS.s1, col: 0, row: 0 },
  ],
  volcanic_magma: [
    { sheet: SHEETS.s9, col: 1, row: 0 },
    { sheet: SHEETS.s9, col: 2, row: 2 },
    { sheet: SHEETS.s7, col: 1, row: 1 },
  ],
  obsidian_armor: [
    { sheet: SHEETS.s4, col: 1, row: 2 },
    { sheet: SHEETS.s4, col: 0, row: 2 },
    { sheet: SHEETS.s2, col: 1, row: 1 },
  ],
  frost: [
    { sheet: SHEETS.s5, col: 2, row: 1 },
    { sheet: SHEETS.s3, col: 1, row: 0 },
    { sheet: SHEETS.s7, col: 1, row: 0 },
  ],
  sapphire_crystal: [
    { sheet: SHEETS.s9, col: 0, row: 2 },
    { sheet: SHEETS.s9, col: 1, row: 2 },
    { sheet: SHEETS.s1, col: 1, row: 2 },
  ],
  lapis: [
    { sheet: SHEETS.s6, col: 2, row: 2 },
    { sheet: SHEETS.s5, col: 2, row: 2 },
    { sheet: SHEETS.s1, col: 1, row: 1 },
  ],
  jade: [
    { sheet: SHEETS.s5, col: 0, row: 0 },
    { sheet: SHEETS.s6, col: 0, row: 0 },
    { sheet: SHEETS.s8, col: 0, row: 1 },
  ],
  gold_scarab: [
    { sheet: SHEETS.s2, col: 2, row: 0 },
    { sheet: SHEETS.s6, col: 1, row: 0 },
    { sheet: SHEETS.s1, col: 0, row: 2 },
  ],
  sandstone: [
    { sheet: SHEETS.s6, col: 1, row: 1 },
    { sheet: SHEETS.s4, col: 1, row: 0 },
    { sheet: SHEETS.s5, col: 1, row: 0 },
  ],
  bomb: [
    { sheet: SHEETS.s2, col: 0, row: 2 },
    { sheet: SHEETS.s1, col: 2, row: 0 },
    { sheet: SHEETS.s6, col: 2, row: 1 },
  ],
  boss: [
    { sheet: SHEETS.s4, col: 2, row: 2 },
    { sheet: SHEETS.s5, col: 0, row: 2 },
    { sheet: SHEETS.s6, col: 1, row: 2 },
  ],
};

// Measured cube centers & tight crop dimensions on the 1024x1024 3x3 sheets
const CELL_CENTERS_X = [220, 512, 804] as const;
const CELL_CENTERS_Y = [216, 508, 800] as const;
const CROP_SIZE = 264;
const SPRITE_OUT_SIZE = 144;

const CRACK_OVERLAY_URLS = [
  '/assets/crack_1.png',
  '/assets/crack_2.png',
  '/assets/crack_3.png',
] as const;

const spriteCache: Partial<Record<BrickMaterial, HTMLCanvasElement[]>> = {};
const crackOverlayCache: [
  HTMLCanvasElement | null,
  HTMLCanvasElement | null,
  HTMLCanvasElement | null
] = [null, null, null];
let loadPromise: Promise<void> | null = null;
let loaded = false;

function drawSquirclePath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  n = 4.4
): void {
  const rx = w / 2;
  const ry = h / 2;
  const cx = x + rx;
  const cy = y + ry;
  const steps = 64;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const cosT = Math.cos(t);
    const sinT = Math.sin(t);
    const px = cx + Math.sign(cosT) * Math.pow(Math.abs(cosT), 2 / n) * rx;
    const py = cy + Math.sign(sinT) * Math.pow(Math.abs(sinT), 2 / n) * ry;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Slices a single 3D crystal glass cube from a 3x3 sheet onto a cached
 * transparent squircle-masked offscreen canvas, removing the dark slate gutter.
 */
function sliceCubeSprite(
  img: HTMLImageElement,
  col: 0 | 1 | 2,
  row: 0 | 1 | 2
): HTMLCanvasElement {
  const scaleX = img.naturalWidth / 1024;
  const scaleY = img.naturalHeight / 1024;
  const sx = Math.round((CELL_CENTERS_X[col] - CROP_SIZE / 2) * scaleX);
  const sy = Math.round((CELL_CENTERS_Y[row] - CROP_SIZE / 2) * scaleY);
  const sw = Math.round(CROP_SIZE * scaleX);
  const sh = Math.round(CROP_SIZE * scaleY);

  const c = document.createElement('canvas');
  c.width = SPRITE_OUT_SIZE;
  c.height = SPRITE_OUT_SIZE;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Clip cleanly to the organic pillowed squircle silhouette of the glass cube
  ctx.save();
  drawSquirclePath(ctx, 2, 2, SPRITE_OUT_SIZE - 4, SPRITE_OUT_SIZE - 4, 4.3);
  ctx.clip();
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, SPRITE_OUT_SIZE, SPRITE_OUT_SIZE);

  // Subtle internal glass edge refraction rim so the sliced block gleams cleanly
  const rimGrad = ctx.createLinearGradient(0, 0, 0, SPRITE_OUT_SIZE);
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.32)');
  rimGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.04)');
  rimGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.03)');
  rimGrad.addColorStop(1, 'rgba(255, 255, 255, 0.22)');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = 3;
  drawSquirclePath(ctx, 3, 3, SPRITE_OUT_SIZE - 6, SPRITE_OUT_SIZE - 6, 4.3);
  ctx.stroke();
  ctx.restore();

  return c;
}

/**
 * Prepares a crystal-glass crack overlay PNG onto a cached offscreen canvas
 * with a pure #000000 floor and a softly feathered pure-black center zone so
 * white HP numbers stay crisp and readable under 'screen' compositing.
 */
function prepareCrackOverlayCanvas(
  img: HTMLImageElement,
  stage: 1 | 2 | 3
): HTMLCanvasElement {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, size, size);

  // Feather a clean pure-black radial center mask so the white HP numeral never collides with cracks
  const half = size / 2;
  const innerR = stage === 3 ? size * 0.26 : size * 0.2;
  const outerR = stage === 3 ? size * 0.43 : size * 0.33;
  const centerClear = ctx.createRadialGradient(half, half, innerR, half, half, outerR);
  centerClear.addColorStop(0, 'rgba(0, 0, 0, 1)');
  centerClear.addColorStop(0.55, 'rgba(0, 0, 0, 0.72)');
  centerClear.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = centerClear;
  ctx.fillRect(0, 0, size, size);

  return c;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function preloadGlassBrickSprites(): Promise<void> {
  if (loaded) return Promise.resolve();
  if (loadPromise) return loadPromise;

  const uniqueUrls = Array.from(new Set(Object.values(SHEETS)));

  loadPromise = Promise.all([
    Promise.all(
      uniqueUrls.map(async (url) => {
        const img = await loadImage(url);
        return [url, img] as const;
      })
    ),
    Promise.all(CRACK_OVERLAY_URLS.map((url) => loadImage(url))),
  ]).then(([sheetEntries, crackImgs]) => {
    const imgMap = new Map<string, HTMLImageElement>();
    for (const [url, img] of sheetEntries) {
      if (img) imgMap.set(url, img);
    }

    for (const [material, refs] of Object.entries(MATERIAL_SPRITE_MAP) as Array<
      [BrickMaterial, SheetCellRef[]]
    >) {
      const canvases: HTMLCanvasElement[] = [];
      for (const ref of refs) {
        const img = imgMap.get(ref.sheet);
        if (img) {
          canvases.push(sliceCubeSprite(img, ref.col, ref.row));
        }
      }
      if (canvases.length > 0) {
        spriteCache[material] = canvases;
      }
    }

    for (let i = 0; i < 3; i++) {
      const crackImg = crackImgs[i];
      if (crackImg) {
        crackOverlayCache[i] = prepareCrackOverlayCanvas(crackImg, (i + 1) as 1 | 2 | 3);
      }
    }

    loaded = true;
  });

  return loadPromise;
}

export function getGlassBrickSprite(
  material: BrickMaterial,
  seed: number
): HTMLCanvasElement | null {
  const list = spriteCache[material];
  if (!list || list.length === 0) return null;
  const idx = Math.abs(seed) % list.length;
  return list[idx];
}

export function getGlassCrackOverlay(stage: 1 | 2 | 3): HTMLCanvasElement | null {
  return crackOverlayCache[stage - 1] ?? null;
}

export function isGlassBrickAtlasReady(): boolean {
  return loaded;
}
