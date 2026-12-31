/**
 * Procedural Organic AAA VFX Texture Bakery (Lazy-Cached Offscreen Sprites).
 * Zero shadowBlur, zero geometric circles/rings — generates high-detail organic
 * polar-fibrous cores, Sakuga jagged flame/splash billows, ridged plumes,
 * Voronoi glowing debris chunks, 3D refractive glass shards, 3D hex armor plates,
 * 6-fold dendritic snowflakes, and 4-point optical diffraction star glints.
 */

export type RGB = [number, number, number];
export type HeatPalette = 'solar' | 'roseBlast' | 'cryo' | 'violet' | 'royalGold' | 'ion';

export function clamp01(v: number, lo = 0, hi = 1): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function out3(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

export function out4(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 4);
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  return [
    parseInt(clean.slice(0, 2), 16) || 0,
    parseInt(clean.slice(2, 4), 16) || 0,
    parseInt(clean.slice(4, 6), 16) || 0,
  ];
}

export function parseRgbString(str: string): RGB {
  if (str.startsWith('#')) return hexToRgb(str);
  const parts = str.split(',').map((s) => Number(s.trim()));
  if (parts.length >= 3 && !Number.isNaN(parts[0])) {
    return [parts[0] | 0, parts[1] | 0, parts[2] | 0];
  }
  return [80, 215, 255];
}

export function lerpRGB(a: RGB, b: RGB, t: number): RGB {
  return [
    (a[0] + (b[0] - a[0]) * t) | 0,
    (a[1] + (b[1] - a[1]) * t) | 0,
    (a[2] + (b[2] - a[2]) * t) | 0,
  ];
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function vnoise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}

export function fbm2(x: number, y: number): number {
  return (
    vnoise2(x, y) * 0.5 +
    vnoise2(x * 2.04 + 13.1, y * 2.04 + 6.7) * 0.27 +
    vnoise2(x * 4.12 + 29.3, y * 4.12 + 19.2) * 0.15 +
    vnoise2(x * 8.18 + 7.4, y * 8.18 + 41.9) * 0.08
  );
}

function ridged2(x: number, y: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1.0;
  let w = 1.0;
  for (let o = 0; o < 4; o++) {
    let n = 1.0 - Math.abs(vnoise2(x * freq + o * 14.3, y * freq + o * 8.1) * 2.0 - 1.0);
    n = n * n * w;
    w = clamp01(n * 1.85, 0.2, 1.0);
    sum += n * amp;
    freq *= 2.08;
    amp *= 0.5;
  }
  return Math.min(1, sum);
}

function worleyEdge2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  let d1 = 9;
  let d2 = 9;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const cx = ix + dx;
      const cy = iy + dy;
      const px = cx + 0.15 + hash2(cx * 1.3 + 4.1, cy * 1.7 + 9.2) * 0.7;
      const py = cy + 0.15 + hash2(cx * 2.1 + 17.3, cy * 1.1 + 3.8) * 0.7;
      const dist = Math.hypot(x - px, y - py);
      if (dist < d1) {
        d2 = d1;
        d1 = dist;
      } else if (dist < d2) {
        d2 = dist;
      }
    }
  }
  return d2 - d1;
}

export function curlVel(x: number, y: number, t: number): [number, number] {
  const s = 0.009;
  const e = 0.08;
  const n1 = fbm2(x * s, y * s + e + t * 0.4);
  const n2 = fbm2(x * s, y * s - e + t * 0.4);
  const n3 = fbm2(x * s + e, y * s + t * 0.4);
  const n4 = fbm2(x * s - e, y * s + t * 0.4);
  return [(n1 - n2) / (2 * e), -(n3 - n4) / (2 * e)];
}

function evalHeatRamp(h: number, pal: HeatPalette): RGB {
  if (pal === 'solar') {
    if (h > 0.78) return [255, 254, 232];
    if (h > 0.52) return lerpRGB([255, 168, 18], [255, 248, 168], (h - 0.52) / 0.26);
    if (h > 0.24) return lerpRGB([205, 42, 4], [255, 168, 18], (h - 0.24) / 0.28);
    return lerpRGB([78, 12, 2], [205, 42, 4], h / 0.24);
  }
  if (pal === 'roseBlast') {
    if (h > 0.78) return [255, 252, 224];
    if (h > 0.52) return lerpRGB([255, 92, 76], [255, 238, 132], (h - 0.52) / 0.26);
    if (h > 0.24) return lerpRGB([198, 24, 62], [255, 92, 76], (h - 0.24) / 0.28);
    return lerpRGB([78, 8, 28], [198, 24, 62], h / 0.24);
  }
  if (pal === 'cryo') {
    if (h > 0.76) return [248, 254, 255];
    if (h > 0.46) return lerpRGB([68, 198, 255], [228, 250, 255], (h - 0.46) / 0.3);
    return lerpRGB([14, 72, 168], [68, 198, 255], h / 0.46);
  }
  if (pal === 'violet') {
    if (h > 0.78) return [252, 244, 255];
    if (h > 0.48) return lerpRGB([168, 72, 255], [238, 192, 255], (h - 0.48) / 0.3);
    return lerpRGB([56, 16, 132], [168, 72, 255], h / 0.48);
  }
  if (pal === 'royalGold') {
    if (h > 0.78) return [255, 254, 234];
    if (h > 0.48) return lerpRGB([232, 158, 22], [255, 242, 148], (h - 0.48) / 0.3);
    return lerpRGB([108, 46, 6], [232, 158, 22], h / 0.48);
  }
  // ion / electric blue
  if (h > 0.76) return [242, 252, 255];
  if (h > 0.45) return lerpRGB([36, 168, 255], [206, 244, 255], (h - 0.45) / 0.31);
  return lerpRGB([12, 46, 168], [36, 168, 255], h / 0.45);
}

const spriteCache = new Map<string, HTMLCanvasElement>();

function bakePixels(
  key: string,
  sz: number,
  fn: (dx: number, dy: number, r: number) => [number, number, number, number] | null
): HTMLCanvasElement {
  const existing = spriteCache.get(key);
  if (existing) return existing;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const g = c.getContext('2d');
  if (!g) return c;
  const img = g.createImageData(sz, sz);
  const d = img.data;
  const half = sz * 0.5;
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const r = Math.hypot(dx, dy);
      if (r >= 1.0) continue;
      const res = fn(dx, dy, r);
      if (!res || res[3] <= 0.005) continue;
      const idx = (y * sz + x) * 4;
      d[idx] = clamp01(res[0], 0, 255) | 0;
      d[idx + 1] = clamp01(res[1], 0, 255) | 0;
      d[idx + 2] = clamp01(res[2], 0, 255) | 0;
      d[idx + 3] = clamp01(res[3] * 255, 0, 255) | 0;
    }
  }
  g.putImageData(img, 0, 0);
  spriteCache.set(key, c);
  return c;
}

/** 1a. Dense Polar-Fibrous Radiating Burst Core (palette ramp) */
export function getFibrousBurstCore(pal: HeatPalette, variant: number): HTMLCanvasElement {
  const v = variant % 2;
  const seed = 5.1 + v * 11.7;
  return bakePixels(`fcore_pal_${pal}_${v}`, 112, (dx, dy, r) => {
    const ang = Math.atan2(dy, dx);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const lobes = 0.72 + 0.26 * Math.cos(ang * 5 + seed) + 0.16 * Math.sin(ang * 8 - seed * 1.3);
    const f1 = ridged2(ca * 4.4 + seed, sa * 4.4 + seed);
    const f2 = ridged2(ca * 11.0 + r * 1.6 + seed, sa * 11.0 + r * 1.6 + seed);
    const effR = r / Math.max(0.32, lobes * (0.42 + f1 * 0.52 + f2 * 0.34));
    if (effR >= 1.0) return null;
    const inten = Math.pow(Math.max(0, 1 - effR), 1.65) * (0.48 + f1 * 0.55 + f2 * 0.28);
    if (inten <= 0.02) return null;
    const heat = clamp01(Math.pow(inten, 1.15) * 0.96);
    const [R, G, B] = evalHeatRamp(heat, pal);
    return [R, G, B, Math.min(1, inten * 1.25)];
  });
}

/** 1b. Dense Polar-Fibrous Radiating Burst Core (arbitrary accent/core RGB) */
export function getFibrousCoreRGB(acc: RGB, cor: RGB, variant: number): HTMLCanvasElement {
  const v = variant % 2;
  const key = `fcore_rgb_${acc[0]}_${acc[1]}_${acc[2]}_${v}`;
  const deep: RGB = [(acc[0] * 0.28) | 0, (acc[1] * 0.28) | 0, (acc[2] * 0.28) | 0];
  const seed = 4.6 + v * 11.7;
  return bakePixels(key, 104, (dx, dy, r) => {
    const ang = Math.atan2(dy, dx);
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const lobes = 0.72 + 0.26 * Math.cos(ang * 5 + seed) + 0.16 * Math.sin(ang * 8 - seed);
    const f1 = ridged2(ca * 4.5 + seed, sa * 4.5 + seed);
    const f2 = ridged2(ca * 11.0 + r * 1.5 + seed, sa * 11.0 + r * 1.5 + seed);
    const effR = r / Math.max(0.32, lobes * (0.42 + f1 * 0.52 + f2 * 0.32));
    if (effR >= 1.0) return null;
    const inten = Math.pow(Math.max(0, 1 - effR), 1.62) * (0.48 + f1 * 0.55 + f2 * 0.28);
    if (inten <= 0.02) return null;
    const h = clamp01(Math.pow(inten, 1.12) * 0.96);
    const rgb = h > 0.68 ? lerpRGB(acc, cor, (h - 0.68) / 0.32) : lerpRGB(deep, acc, h / 0.68);
    return [rgb[0], rgb[1], rgb[2], Math.min(1, inten * 1.3)];
  });
}

/** 2a. Jagged Sakuga Flame/Frost/Violet Billow with Soot Cutout Notches (palette ramp) */
export function getSakugaBlast(pal: HeatPalette, variant: number): HTMLCanvasElement {
  const v = variant % 3;
  const seed = 8.4 + v * 13.3;
  return bakePixels(`sak_pal_${pal}_${v}`, 96, (dx, dy, r) => {
    const wx = (fbm2(dx * 2.9 + seed, dy * 2.9 + seed * 1.3) - 0.5) * 1.22;
    const wy = (fbm2(dx * 2.9 + seed + 5.7, dy * 2.9 + seed * 0.9 + 3.1) - 0.5) * 1.22;
    const qx = dx + wx * 0.76;
    const qy = dy + wy * 0.76;
    const n1 = fbm2(qx * 3.5 + seed, qy * 3.5 + seed);
    const n2 = ridged2(qx * 5.6 + seed * 1.5, qy * 5.6 + seed * 1.5);
    const raw = Math.pow(Math.max(0, 1 - r), 0.72) * (n1 * 1.38 + n2 * 0.58 - 0.22);
    if (raw < 0.2) return null;
    const soot = fbm2(dx * 9.8 + seed + 2.1, dy * 9.8 + seed + 6.4);
    if (raw < 0.48 && soot < 0.38) return null;
    const alpha = Math.min(1, (raw - 0.2) * 6.0);
    let heat = clamp01((raw - 0.2) * 1.32 + (n2 - 0.42) * 0.34);
    if (heat > 0.78) heat = 0.88;
    else if (heat > 0.52) heat = 0.62;
    else if (heat > 0.28) heat = 0.36;
    else heat = 0.14;
    const [R, G, B] = evalHeatRamp(heat, pal);
    return [R, G, B, alpha];
  });
}

/** 2b. Jagged Sakuga Energy Splash Billow (arbitrary RGB for orb bounces) */
export function getSakugaSplashRGB(acc: RGB, cor: RGB, variant: number): HTMLCanvasElement {
  const v = variant % 3;
  const key = `sak_rgb_${acc[0]}_${acc[1]}_${acc[2]}_${v}`;
  const deep: RGB = [(acc[0] * 0.32) | 0, (acc[1] * 0.32) | 0, (acc[2] * 0.32) | 0];
  const seed = 7.9 + v * 13.7;
  return bakePixels(key, 80, (dx, dy, r) => {
    const wx = (fbm2(dx * 2.9 + seed, dy * 2.9 + seed * 1.3) - 0.5) * 1.18;
    const wy = (fbm2(dx * 2.9 + seed + 5.7, dy * 2.9 + seed * 0.9 + 3.1) - 0.5) * 1.18;
    const qx = dx + wx * 0.74;
    const qy = dy + wy * 0.74;
    const n1 = fbm2(qx * 3.4 + seed, qy * 3.4 + seed);
    const n2 = ridged2(qx * 5.4 + seed * 1.5, qy * 5.4 + seed * 1.5);
    const raw = Math.pow(Math.max(0, 1 - r), 0.76) * (n1 * 1.36 + n2 * 0.56 - 0.22);
    if (raw < 0.22) return null;
    const soot = fbm2(dx * 9.5 + seed + 2.1, dy * 9.5 + seed + 6.4);
    if (raw < 0.46 && soot < 0.38) return null;
    const alpha = Math.min(1, (raw - 0.22) * 5.5);
    let h = clamp01((raw - 0.22) * 1.35 + (n2 - 0.4) * 0.34);
    if (h > 0.74) h = 0.92;
    else if (h > 0.44) h = 0.6;
    else h = 0.26;
    const rgb = h > 0.66 ? lerpRGB(acc, cor, (h - 0.66) / 0.34) : lerpRGB(deep, acc, h / 0.66);
    return [rgb[0], rgb[1], rgb[2], alpha];
  });
}

/** 3a. Soft Volumetric Ridged Plume (palette ramp) */
export function getRidgedPlume(pal: HeatPalette, variant: number): HTMLCanvasElement {
  const v = variant % 3;
  const seed = 3.7 + v * 12.9;
  return bakePixels(`rpl_pal_${pal}_${v}`, 80, (dx, dy, r) => {
    const wx = fbm2(dx * 2.5 + seed, dy * 2.5 + seed * 1.4) - 0.5;
    const wy = fbm2(dx * 2.5 + seed + 6.4, dy * 2.5 + seed * 1.1 + 3.2) - 0.5;
    const rid = ridged2((dx + wx * 0.85) * 2.4 + seed, (dy + wy * 0.85) * 2.4 + seed);
    const fb = fbm2((dx + wx * 0.65) * 3.1 + seed, (dy + wy * 0.65) * 3.1 + seed);
    const d = Math.pow(Math.max(0, 1 - r), 1.3) * Math.max(0, rid * 0.96 + fb * 0.65 - 0.22);
    if (d <= 0.02) return null;
    const [R, G, B] = evalHeatRamp(clamp01(d * 1.15 + rid * 0.32), pal);
    return [R, G, B, Math.min(1, d * 1.32)];
  });
}

/** 3b. Soft Volumetric Crystal/Plasma Vapor Plume (arbitrary RGB) */
export function getVaporPlumeRGB(acc: RGB, cor: RGB, variant: number): HTMLCanvasElement {
  const v = variant % 2;
  const key = `vp_rgb_${acc[0]}_${acc[1]}_${acc[2]}_${v}`;
  const deep: RGB = [(acc[0] * 0.3) | 0, (acc[1] * 0.3) | 0, (acc[2] * 0.3) | 0];
  const seed = 5.4 + v * 12.1;
  return bakePixels(key, 72, (dx, dy, r) => {
    const wx = fbm2(dx * 2.5 + seed, dy * 2.5 + seed * 1.3) - 0.5;
    const wy = fbm2(dx * 2.5 + seed + 5.2, dy * 2.5 + seed + 2.8) - 0.5;
    const rid = ridged2((dx + wx * 0.85) * 2.7 + seed, (dy + wy * 0.85) * 2.7 + seed);
    const fb = fbm2((dx + wx * 0.65) * 3.3 + seed, (dy + wy * 0.65) * 3.3 + seed);
    const d = Math.pow(Math.max(0, 1 - r), 1.28) * Math.max(0, rid * 0.94 + fb * 0.66 - 0.22);
    if (d <= 0.02) return null;
    const h = clamp01(d * 1.15 + rid * 0.28);
    const rgb = h > 0.68 ? lerpRGB(acc, cor, (h - 0.68) / 0.32) : lerpRGB(deep, acc, h / 0.68);
    return [rgb[0], rgb[1], rgb[2], Math.min(1, d * 1.25)];
  });
}

/** 4. Tight White-Hot Electric Plasma Core */
export function getPlasmaCoreRGB(acc: RGB, cor: RGB = [255, 255, 255]): HTMLCanvasElement {
  const key = `pc_${acc[0]}_${acc[1]}_${acc[2]}`;
  return bakePixels(key, 72, (_dx, _dy, r) => {
    const core = Math.exp(-r * r * 17.5);
    const halo = Math.exp(-r * r * 4.0) * 0.84;
    const a = Math.min(1, core + halo);
    if (a < 0.01) return null;
    const w = Math.pow(core, 0.72);
    return [
      acc[0] * (1 - w) + cor[0] * w,
      acc[1] * (1 - w) + cor[1] * w,
      acc[2] * (1 - w) + cor[2] * w,
      a,
    ];
  });
}

/** 5. Matte Sculpted Charred Blast Smoke Cloud with Warm Blast-Facing Rim */
export function getBlastSmoke(tintRGB: RGB, variant: number): HTMLCanvasElement {
  const v = variant % 3;
  const seed = 17.4 + v * 11.3;
  const key = `bsmk_${tintRGB[0]}_${tintRGB[1]}_${v}`;
  return bakePixels(key, 72, (dx, dy, r) => {
    const wx = fbm2(dx * 2.5 + seed, dy * 2.5 + seed) - 0.5;
    const wy = fbm2(dx * 2.5 + seed + 4.3, dy * 2.5 + seed + 7.1) - 0.5;
    const n = fbm2((dx + wx * 0.85) * 3.1 + seed, (dy + wy * 0.85) * 3.1 + seed);
    const d = Math.pow(Math.max(0, 1 - r), 0.72) * (n * 1.52 - 0.2);
    if (d < 0.2) return null;
    const a = Math.min(1, (d - 0.2) * 3.8);
    const rim = Math.max(0, 1 - Math.abs(d - 0.29) / 0.14);
    const shade = 0.2 + 0.34 * Math.max(0, -dx * 0.4 - dy * 0.4 + 0.5);
    return [
      22 + shade * 46 + tintRGB[0] * rim * 0.52,
      20 + shade * 40 + tintRGB[1] * rim * 0.46,
      26 + shade * 44 + tintRGB[2] * rim * 0.48,
      a * 0.9,
    ];
  });
}

/** 6. Voronoi-Cracked Glowing Volcanic / Brick Debris Chunk */
export function getCrackedChunk(glowRGB: RGB, variant: number): HTMLCanvasElement {
  const v = variant % 3;
  const seed = 9.4 + v * 10.7;
  const key = `vchk_${glowRGB[0]}_${glowRGB[1]}_${v}`;
  return bakePixels(key, 64, (dx, dy, r) => {
    const warp = (fbm2(dx * 3.2 + seed, dy * 3.2 + seed) - 0.5) * 0.36;
    const rn = r + warp * 0.46;
    if (rn > 0.9) return null;
    const a = rn > 0.76 ? (0.9 - rn) / 0.14 : 1.0;
    const edge = worleyEdge2((dx + warp) * 3.2 + seed, (dy + warp) * 3.2 + seed * 1.3);
    if (edge < 0.16) {
      const hot = Math.pow(1 - edge / 0.16, 1.3);
      return [
        glowRGB[0] + (255 - glowRGB[0]) * hot * 0.85,
        glowRGB[1] + (255 - glowRGB[1]) * hot * 0.85,
        glowRGB[2] + (255 - glowRGB[2]) * hot * 0.75,
        a,
      ];
    }
    const shade = clamp01(0.32 - dx * 0.28 - dy * 0.3 + fbm2(dx * 10 + seed, dy * 10 + seed) * 0.45);
    const bounce = Math.max(0, 1 - (edge - 0.16) / 0.22) * 0.42;
    return [
      24 + shade * 42 + glowRGB[0] * bounce,
      24 + shade * 38 + glowRGB[1] * bounce,
      30 + shade * 42 + glowRGB[2] * bounce,
      a,
    ];
  });
}

/** 7. High-Detail 3D Multi-Faceted Refractive Crystal Glass Shard (3 sculpted shapes) */
export function getGlassShard(hexCol: string, variant: number): HTMLCanvasElement {
  const v = variant % 3;
  const key = `gsh_${hexCol}_${v}`;
  const existing = spriteCache.get(key);
  if (existing) return existing;

  const [r, g, b] = hexToRgb(hexCol);
  const sz = 64;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.translate(32, 32);
  ctx.scale(0.84, 0.84);

  const shapes = [
    {
      pts: [
        [0, -32],
        [-15, -6],
        [-9, 22],
        [0, 31],
        [11, 18],
        [14, -10],
      ],
      ridge: [
        [0, -32],
        [-2, -2],
        [0, 31],
      ],
    },
    {
      pts: [
        [3, -33],
        [-12, -12],
        [-7, 25],
        [2, 30],
        [10, 8],
        [11, -16],
      ],
      ridge: [
        [3, -33],
        [1, 2],
        [2, 30],
      ],
    },
    {
      pts: [
        [-4, -27],
        [-18, -4],
        [-11, 22],
        [6, 26],
        [17, 6],
        [12, -19],
      ],
      ridge: [
        [-4, -27],
        [1, 0],
        [6, 26],
      ],
    },
  ];
  const sh = shapes[v];
  const p = sh.pts;
  const rg = sh.ridge;

  // Left sunlit translucent refractive facet
  ctx.fillStyle = `rgba(${Math.min(255, r + 80)},${Math.min(255, g + 80)},${Math.min(255, b + 80)},0.90)`;
  ctx.beginPath();
  ctx.moveTo(p[0][0], p[0][1]);
  ctx.lineTo(p[1][0], p[1][1]);
  ctx.lineTo(p[2][0], p[2][1]);
  ctx.lineTo(p[3][0], p[3][1]);
  ctx.lineTo(rg[1][0], rg[1][1]);
  ctx.closePath();
  ctx.fill();

  // Right deep crystal body facet
  ctx.fillStyle = `rgba(${(r * 0.52) | 0},${(g * 0.52) | 0},${(b * 0.6) | 0},0.88)`;
  ctx.beginPath();
  ctx.moveTo(p[0][0], p[0][1]);
  ctx.lineTo(rg[1][0], rg[1][1]);
  ctx.lineTo(p[3][0], p[3][1]);
  ctx.lineTo(p[4][0], p[4][1]);
  ctx.lineTo(p[5][0], p[5][1]);
  ctx.closePath();
  ctx.fill();

  // Upper specular glass catchlight facet
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.beginPath();
  ctx.moveTo(p[0][0], p[0][1]);
  ctx.lineTo(p[1][0] * 0.68, p[1][1]);
  ctx.lineTo(rg[1][0], rg[1][1] + 5);
  ctx.lineTo(p[5][0] * 0.55, p[5][1] * 0.72);
  ctx.closePath();
  ctx.fill();

  // Internal caustic fracture glint
  ctx.fillStyle = `rgba(${Math.min(255, r + 120)},${Math.min(255, g + 120)},${Math.min(255, b + 120)},0.55)`;
  ctx.beginPath();
  ctx.moveTo(rg[1][0], rg[1][1]);
  ctx.lineTo(p[2][0] * 0.75, p[2][1] * 0.75);
  ctx.lineTo(p[3][0], p[3][1]);
  ctx.closePath();
  ctx.fill();

  // Razor-crisp specular bevel edges
  ctx.strokeStyle = 'rgba(255,255,255,0.96)';
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'miter';
  ctx.beginPath();
  for (let i = 0; i < p.length; i++) {
    if (i === 0) ctx.moveTo(p[i][0], p[i][1]);
    else ctx.lineTo(p[i][0], p[i][1]);
  }
  ctx.closePath();
  ctx.moveTo(rg[0][0], rg[0][1]);
  ctx.lineTo(rg[1][0], rg[1][1]);
  ctx.lineTo(rg[2][0], rg[2][1]);
  ctx.stroke();

  spriteCache.set(key, c);
  return c;
}

/** 8. 3D Beveled Shattered Cyan Boss Shield Hex Armor Plate */
export function getHexArmorPlate(hexCol: string): HTMLCanvasElement {
  const key = `hexp_${hexCol}`;
  const existing = spriteCache.get(key);
  if (existing) return existing;

  const [r, g, b] = hexToRgb(hexCol);
  const sz = 56;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.translate(28, 28);
  const rad = 21;
  const gr = ctx.createLinearGradient(-rad, -rad, rad, rad);
  gr.addColorStop(
    0,
    `rgba(${Math.min(255, r + 90)},${Math.min(255, g + 90)},${Math.min(255, b + 90)},0.92)`
  );
  gr.addColorStop(0.5, `rgba(${r},${g},${b},0.68)`);
  gr.addColorStop(1, `rgba(${(r * 0.35) | 0},${(g * 0.35) | 0},${(b * 0.45) | 0},0.88)`);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fillStyle = gr;
  ctx.fill();
  ctx.strokeStyle = 'rgba(230,250,255,0.95)';
  ctx.lineWidth = 1.9;
  ctx.stroke();

  spriteCache.set(key, c);
  return c;
}

/** 9. 6-Fold Dendritic Crystalline Snowflake */
export function getSnowflake(accentHex = '#38BDF8', coreHex = '#EAFBFF'): HTMLCanvasElement {
  const key = `sf_${accentHex}_${coreHex}`;
  const existing = spriteCache.get(key);
  if (existing) return existing;

  const sz = 64;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.translate(32, 32);
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    if (i === 0) ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
    else ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = coreHex;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(24, 0);
    ctx.stroke();
    ctx.lineWidth = 1.35;
    for (const [bx, bl] of [
      [8.5, 6.5],
      [15.5, 8.5],
      [21, 4.5],
    ]) {
      ctx.beginPath();
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + bl * 0.55, -bl * 0.85);
      ctx.moveTo(bx, 0);
      ctx.lineTo(bx + bl * 0.55, bl * 0.85);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(28, 0);
    ctx.lineTo(24, -2.4);
    ctx.lineTo(21, 0);
    ctx.lineTo(24, 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  spriteCache.set(key, c);
  return c;
}

/** 10. Optical 4-Point Diffraction Star Flare */
export function getOpticalFlare(accRGB: RGB): HTMLCanvasElement {
  const key = `fl_${accRGB[0]}_${accRGB[1]}_${accRGB[2]}`;
  const existing = spriteCache.get(key);
  if (existing) return existing;

  const [r, g, b] = accRGB;
  const sz = 72;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = 36;
  const cy = 36;
  const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 14);
  bg.addColorStop(0, 'rgba(255,255,255,1)');
  bg.addColorStop(0.3, `rgba(${r},${g},${b},0.85)`);
  bg.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, sz, sz);

  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(k * Math.PI * 0.5);
    const lg = ctx.createLinearGradient(-34, 0, 34, 0);
    lg.addColorStop(0, `rgba(${r},${g},${b},0)`);
    lg.addColorStop(0.36, `rgba(${r},${g},${b},0.90)`);
    lg.addColorStop(0.5, 'rgba(255,255,255,1)');
    lg.addColorStop(0.64, `rgba(${r},${g},${b},0.90)`);
    lg.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.quadraticCurveTo(0, -1.8, 34, 0);
    ctx.quadraticCurveTo(0, 1.8, -34, 0);
    ctx.fill();
    ctx.restore();
  }

  spriteCache.set(key, c);
  return c;
}
