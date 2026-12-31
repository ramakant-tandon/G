import {
  BALL_SKINS,
  BOARD_BOTTOM,
  BOARD_LEFT,
  BOARD_RIGHT,
  BOARD_TOP,
  BOARD_WIDTH,
  DANGER_ROW,
  ROW_STEP,
} from './config';
import { BRICK_PALETTES } from './brickArt';
import {
  clamp01,
  curlVel,
  getBlastSmoke,
  getCrackedChunk,
  getFibrousBurstCore,
  getFibrousCoreRGB,
  getGlassShard,
  getHexArmorPlate,
  getOpticalFlare,
  getPlasmaCoreRGB,
  getRidgedPlume,
  getSakugaBlast,
  getSakugaSplashRGB,
  getSnowflake,
  getVaporPlumeRGB,
  hexToRgb,
  lerpRGB,
  out3,
  out4,
  parseRgbString,
  type HeatPalette,
  type RGB,
} from './vfxTextures';
import type { BallSkinId, BrickMaterial } from './types';

export type ExplosionKind =
  | 'bomb_3x3'
  | 'nova_bomb'
  | 'cluster_5th'
  | 'cluster_mega'
  | 'cryo_nova'
  | 'vacuum_pull'
  | 'fireball_ignite'
  | 'mega_launch'
  | 'boss_shield_break'
  | 'boss_phase2'
  | 'boss_defeat'
  | 'trial_crate';

export type BeamStyle = 'crosshair' | 'dragon' | 'cryo';

type ParticleKind =
  | 'smoke'
  | 'sakuga_pal'
  | 'sakuga_rgb'
  | 'chunk'
  | 'glassShard'
  | 'hexPlate'
  | 'plume_pal'
  | 'vacPlume'
  | 'vapor_rgb'
  | 'snowflake'
  | 'starGlint'
  | 'sparkSlash';

interface OrganicParticle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  sz: number;
  grow: number;
  rot: number;
  vrot: number;
  drag: number;
  grav: number;
  curl: number;
  v: number;
  // Optional visual payload
  pal?: HeatPalette;
  accRGB?: RGB;
  corRGB?: RGB;
  hexCol?: string;
  flipP?: number;
  flipS?: number;
  // Spark slash specific
  len?: number;
  w?: number;
  glint?: boolean;
  // Vacuum plume specific
  cx?: number;
  cy?: number;
  ang?: number;
  dist0?: number;
  swirl?: number;
}

interface CurvedStreak {
  mode: 'outward' | 'inward';
  cx: number;
  cy: number;
  age: number;
  maxAge: number;
  delay: number;
  // Outward streak props
  r0: number;
  rMax: number;
  ang0: number;
  twist: number;
  tail: number;
  w: number;
  colIn: RGB;
  colMid?: RGB;
  colOut: RGB;
  // Inward vacuum streak props
  r: number;
  theta: number;
  inwardSpeed: number;
  spinFactor: number;
  tailScale: number;
  bright: number;
  scaleR: number;
}

interface RadialBurstBolt {
  ang: number;
  len: number;
  forkAng: number;
  seed: number;
  outer: string;
  mid: string;
  core: string;
  hasFork: boolean;
}

interface ChainSubBurst {
  delay: number;
  ox: number;
  oy: number;
  pal: HeatPalette;
  fired: boolean;
}

interface FibrousBurst {
  x: number;
  y: number;
  age: number;
  duration: number;
  radius: number;
  scaleMult: number;
  rotSpeed: number;
  pal?: HeatPalette;
  pal2?: HeatPalette;
  accRGB?: RGB;
  corRGB?: RGB;
  plasmaRGB?: RGB;
  plasmaDur?: number;
  dualLayer?: boolean;
  bolts?: RadialBurstBolt[];
  chainBursts?: ChainSubBurst[];
}

interface VolumetricBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  duration: number;
  width: number;
  accentHex: string;
  coreHex: string;
  style: BeamStyle;
  seed: number;
  spires?: Array<{
    tPos: number;
    dir: number;
    delay: number;
    h: number;
    w: number;
    lean: number;
  }>;
}

interface FractalLightning {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  duration: number;
  accentHex: string;
  coreHex: string;
  style: number; // 0 Forked, 1 Arc Storm, 2 Whip, 3 Twin Zig
  seed: number;
  widthScale: number;
}

interface FloatingPopup {
  active: boolean;
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
  duration: number;
  bold: boolean;
}

const MAX_PARTS = 360;
const MAX_STREAKS = 260;
const MAX_BURSTS = 42;
const MAX_BEAMS = 14;
const MAX_BOLTS = 28;
const STREAK_PTS = 7;
const sBufX = new Float32Array(STREAK_PTS);
const sBufY = new Float32Array(STREAK_PTS);

function makeDetRng(seedInit: number): () => number {
  let a = Math.imul((seedInit | 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let q = Math.imul(a ^ (a >>> 15), 1 | a);
    q ^= q + Math.imul(q ^ (q >>> 7), 61 | q);
    return ((q ^ (q >>> 14)) >>> 0) / 4294967296;
  };
}

function rnd(a: number, b: number): number {
  return a + Math.random() * (b - a);
}

function fractalPath(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  r: () => number,
  disp: number,
  depth: number
): Array<[number, number]> {
  let p: Array<[number, number]> = [
    [ax, ay],
    [bx, by],
  ];
  let d = disp;
  for (let it = 0; it < depth; it++) {
    const q: Array<[number, number]> = [p[0]];
    for (let i = 1; i < p.length; i++) {
      const u = p[i - 1];
      const v = p[i];
      const dx = v[0] - u[0];
      const dy = v[1] - u[1];
      const L = Math.hypot(dx, dy) || 1;
      const f = 0.28 + r() * 0.44;
      const o = (r() - 0.5) * 2 * Math.min(d, L * 0.46);
      q.push([u[0] + dx * f - (dy / L) * o, u[1] + dy * f + (dx / L) * o], v);
    }
    p = q;
    d *= 0.54;
  }
  return p;
}

function drawFacetedBolt(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  w0: number,
  w1: number,
  accentHex: string,
  coreHex: string,
  reveal = 1,
  alpha = 1,
  gap = 0,
  r: (() => number) | null = null
): void {
  const n = pts.length - 1;
  if (n < 1 || alpha <= 0.02) return;
  const m = Math.max(1, Math.min(n, Math.ceil(n * reveal)));
  const acc = hexToRgb(accentHex);

  ctx.save();
  // 1. Soft wide ionization sheath (zero shadowBlur)
  ctx.globalAlpha = alpha * 0.26;
  ctx.strokeStyle = `rgb(${acc[0]},${acc[1]},${acc[2]})`;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3.2, (w0 + w1) * 2.0);
  ctx.beginPath();
  for (let i = 0; i <= m; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.stroke();

  // 2. Mid saturated glow sheath
  ctx.globalAlpha = alpha * 0.55;
  ctx.lineWidth = Math.max(1.8, (w0 + w1) * 1.1);
  ctx.stroke();

  // 3. Crisp tapered faceted plasma polygon body
  ctx.globalAlpha = alpha;
  const up: Array<[number, number]> = [];
  const dn: Array<[number, number]> = [];
  for (let i = 0; i <= m; i++) {
    const u = i / n;
    const p = pts[i];
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[Math.min(m, i + 1)];
    const tx = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl;
    const ny = tx / tl;
    const hw = Math.max(0.35, (w0 + (w1 - w0) * u) * (0.65 + 0.35 * Math.sin(u * Math.PI)));
    up.push([p[0] + nx * hw, p[1] + ny * hw]);
    dn.push([p[0] - nx * hw, p[1] - ny * hw]);
  }
  ctx.beginPath();
  for (let i = 0; i < up.length; i++) {
    if (i === 0) ctx.moveTo(up[i][0], up[i][1]);
    else ctx.lineTo(up[i][0], up[i][1]);
  }
  for (let i = dn.length - 1; i >= 0; i--) {
    ctx.lineTo(dn[i][0], dn[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = accentHex;
  ctx.fill();

  // 4. Blazing white-hot inner filament
  ctx.strokeStyle = coreHex;
  ctx.lineCap = 'round';
  for (let i = 0; i < m; i++) {
    if (gap && r && r() < gap) continue;
    const u = i / n;
    ctx.lineWidth = Math.max(0.45, (w0 + (w1 - w0) * u) * 0.56);
    ctx.beginPath();
    ctx.moveTo(pts[i][0], pts[i][1]);
    ctx.lineTo(pts[i + 1][0], pts[i + 1][1]);
    ctx.stroke();
  }
  ctx.restore();
}

function drawForks(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  r: () => number,
  w: number,
  accentHex: string,
  coreHex: string,
  reveal: number,
  alpha: number,
  count: number,
  len: number,
  depth: number
): void {
  for (let k = 0; k < count; k++) {
    const i = 1 + Math.floor(r() * Math.max(1, pts.length - 3));
    const s = pts[i];
    const end = pts[pts.length - 1];
    if (!s || !end) continue;
    const a =
      Math.atan2(end[1] - s[1], end[0] - s[0]) + (r() < 0.5 ? -1 : 1) * (0.42 + r() * 0.82);
    const l = len * (0.32 + r() * 0.82);
    const q = fractalPath(s[0], s[1], s[0] + Math.cos(a) * l, s[1] + Math.sin(a) * l, r, l * 0.22, 3);
    if (i / Math.max(1, pts.length - 1) < reveal) {
      drawFacetedBolt(ctx, q, w, 0.35, accentHex, coreHex, 1, alpha);
      if (depth > 0) {
        drawForks(
          ctx,
          q,
          r,
          w * 0.58,
          accentHex,
          coreHex,
          1,
          alpha * 0.8,
          1 + Math.floor(r() * 2),
          l * 0.54,
          depth - 1
        );
      }
    }
  }
}

function drawRadialBolt(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  baseW: number,
  outerCol: string,
  midCol: string,
  coreCol: string,
  alpha: number
): void {
  if (pts.length < 2 || alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.strokeStyle = outerCol;
  ctx.lineWidth = baseW * 3.2;
  ctx.lineCap = 'round';
  ctx.stroke();

  const left: Array<[number, number]> = [];
  const right: Array<[number, number]> = [];
  for (let i = 0; i < pts.length; i++) {
    const u = i / (pts.length - 1);
    const p = pts[i];
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[Math.min(pts.length - 1, i + 1)];
    const tx = p1[0] - p0[0];
    const ty = p1[1] - p0[1];
    const tl = Math.hypot(tx, ty) || 1;
    const nx = -ty / tl;
    const ny = tx / tl;
    const hw = baseW * (0.25 + 0.9 * Math.sin(u * Math.PI));
    left.push([p[0] + nx * hw, p[1] + ny * hw]);
    right.push([p[0] - nx * hw, p[1] - ny * hw]);
  }
  ctx.beginPath();
  for (let i = 0; i < left.length; i++) {
    if (i === 0) ctx.moveTo(left[i][0], left[i][1]);
    else ctx.lineTo(left[i][0], left[i][1]);
  }
  for (let i = right.length - 1; i >= 0; i--) {
    ctx.lineTo(right[i][0], right[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = midCol;
  ctx.fill();

  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]);
    else ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.strokeStyle = coreCol;
  ctx.lineWidth = Math.max(0.85, baseW * 0.58);
  ctx.stroke();
  ctx.restore();
}

function drawSparkSlash(ctx: CanvasRenderingContext2D, p: OrganicParticle, pf: number): void {
  const sp = Math.hypot(p.vx, p.vy) || 1;
  const ux = p.vx / sp;
  const uy = p.vy / sp;
  const nx = -uy;
  const ny = ux;
  const len = (p.len ?? 24) * (0.36 + 0.84 * pf);
  const hw = (p.w ?? 2.0) * (0.42 + 0.68 * pf);
  const hx = p.x + ux * (len * 0.24);
  const hy = p.y + uy * (len * 0.24);
  const tx = p.x - ux * (len * 0.76);
  const ty = p.y - uy * (len * 0.76);
  const mx = p.x + ux * (len * 0.04);
  const my = p.y + uy * (len * 0.04);
  const [r, g, b] = p.accRGB ?? [255, 250, 210];

  // Outer colored razor needle
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(mx + nx * hw, my + ny * hw);
  ctx.lineTo(tx, ty);
  ctx.lineTo(mx - nx * hw, my - ny * hw);
  ctx.closePath();
  ctx.fillStyle = `rgba(${r},${g},${b},${(pf * 0.96).toFixed(3)})`;
  ctx.fill();

  // Blazing white-hot inner spine
  const chw = hw * 0.42;
  ctx.beginPath();
  ctx.moveTo(p.x + ux * (len * 0.18), p.y + uy * (len * 0.18));
  ctx.lineTo(mx + nx * chw, my + ny * chw);
  ctx.lineTo(p.x - ux * (len * 0.46), p.y - uy * (len * 0.46));
  ctx.lineTo(mx - nx * chw, my - ny * chw);
  ctx.closePath();
  ctx.fillStyle = `rgba(255,255,255,${(pf * 0.96).toFixed(3)})`;
  ctx.fill();

  // Crisp 4-point cross-glint on tip
  if (p.glint && pf > 0.22) {
    const gs = hw * 2.8 * pf;
    ctx.fillStyle = `rgba(255,255,255,${(pf * 0.88).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(p.x - gs, p.y);
    ctx.lineTo(p.x, p.y - gs * 0.2);
    ctx.lineTo(p.x + gs, p.y);
    ctx.lineTo(p.x, p.y + gs * 0.2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - gs);
    ctx.lineTo(p.x + gs * 0.2, p.y);
    ctx.lineTo(p.x, p.y + gs);
    ctx.lineTo(p.x - gs * 0.2, p.y);
    ctx.closePath();
    ctx.fill();
  }
}

function draw3DIceSpire(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  nx: number,
  ny: number,
  tx: number,
  ty: number,
  dir: number,
  age: number,
  h: number,
  w: number,
  lean: number,
  accentHex: string,
  coreHex: string
): void {
  if (age < 0 || age > 0.72) return;
  const g = out4(age / 0.08);
  const s = clamp01((age - 0.38) / 0.34);
  const baseOff = dir * (4 + s * 10);
  const H = h * g * (1 - s * 0.72);
  const W = w * (0.75 + 0.25 * g) * (1 - s * 0.3);
  const x0 = bx + nx * baseOff;
  const y0 = by + ny * baseOff;
  const tipX = x0 + nx * (dir * H) + tx * (lean * H * 0.22);
  const tipY = y0 + ny * (dir * H) + ty * (lean * H * 0.22);
  const midX = x0 + nx * (dir * H * 0.44) + tx * (lean * H * 0.08);
  const midY = y0 + ny * (dir * H * 0.44) + ty * (lean * H * 0.08);
  const [r, gr, b] = hexToRgb(accentHex);

  const lx = x0 - tx * W;
  const ly = y0 - ty * W;
  const rx = x0 + tx * W;
  const ry = y0 + ty * W;
  const cx1 = x0 - tx * (W * 0.18);
  const cy1 = y0 - ty * (W * 0.18);

  ctx.save();
  ctx.globalAlpha = 1 - s;
  // Left sunlit crystal facet
  ctx.fillStyle = `rgba(${Math.min(255, r + 65)},${Math.min(255, gr + 65)},${Math.min(255, b + 65)},0.92)`;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(midX, midY);
  ctx.lineTo(cx1, cy1);
  ctx.closePath();
  ctx.fill();

  // Right deep refractive crystal facet
  ctx.fillStyle = `rgba(${(r * 0.52) | 0},${(gr * 0.58) | 0},${Math.min(255, (b * 0.82) | 0)},0.90)`;
  ctx.beginPath();
  ctx.moveTo(rx, ry);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(midX, midY);
  ctx.lineTo(cx1, cy1);
  ctx.closePath();
  ctx.fill();

  // Inner glowing specular ice core facet
  ctx.fillStyle = coreHex;
  ctx.globalAlpha = (1 - s) * 0.82;
  ctx.beginPath();
  ctx.moveTo(x0 - tx * (W * 0.36), y0 - ty * (W * 0.36));
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(x0 + tx * (W * 0.22), y0 + ty * (W * 0.22));
  ctx.closePath();
  ctx.fill();

  // Razor-sharp crystalline ridge edge highlights
  ctx.globalAlpha = (1 - s) * 0.95;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(rx, ry);
  ctx.moveTo(midX, midY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.restore();
}

function getCoreHexForAccent(accentHex: string): string {
  const [r, g, b] = hexToRgb(accentHex);
  const mr = Math.min(255, Math.round(r * 0.18 + 255 * 0.82));
  const mg = Math.min(255, Math.round(g * 0.18 + 255 * 0.82));
  const mb = Math.min(255, Math.round(b * 0.18 + 255 * 0.82));
  return `#${mr.toString(16).padStart(2, '0')}${mg.toString(16).padStart(2, '0')}${mb
    .toString(16)
    .padStart(2, '0')}`;
}

/**
 * AAA High-Detail Organic Non-Geometric Canvas VFX Engine.
 * Zero shadowBlur, zero geometric circles/rings, transparently composited over
 * the obsidian-navy LED grid playfield at 60/120 FPS.
 */
export class VfxEngine {
  private parts: OrganicParticle[] = [];
  private streaks: CurvedStreak[] = [];
  private bursts: FibrousBurst[] = [];
  private beams: VolumetricBeam[] = [];
  private bolts: FractalLightning[] = [];
  private popups: FloatingPopup[] = [];

  private elapsed = 0;
  private boltCounter = 0;
  private shakeTimer = 0;
  private shakeDuration = 0.14;
  private shakeIntensity = 4;
  private dangerPulsePhase = 0;
  private reducedMotion = false;

  constructor() {
    for (let i = 0; i < 48; i++) {
      this.popups.push({
        active: false,
        x: 0,
        y: 0,
        text: '',
        color: '#FFFFFF',
        age: 0,
        duration: 0.6,
        bold: false,
      });
    }
  }

  public setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
  }

  public clear(): void {
    this.parts.length = 0;
    this.streaks.length = 0;
    this.bursts.length = 0;
    this.beams.length = 0;
    this.bolts.length = 0;
    for (const p of this.popups) p.active = false;
    this.shakeTimer = 0;
  }

  private pushPart(p: OrganicParticle): void {
    if (this.parts.length >= MAX_PARTS) {
      this.parts.shift();
    }
    this.parts.push(p);
  }

  private pushStreak(s: CurvedStreak): void {
    if (this.streaks.length >= MAX_STREAKS) {
      this.streaks.shift();
    }
    this.streaks.push(s);
  }

  private pushBurst(b: FibrousBurst): void {
    if (this.bursts.length >= MAX_BURSTS) {
      this.bursts.shift();
    }
    this.bursts.push(b);
  }

  // =========================================================================
  // 1. ORB BOUNCE IMPACT (ZERO GEOMETRIC CIRCLES — SAKUGA SPLASH + WISPS + SPARK SLASHES)
  // =========================================================================
  public emitOrbImpact(
    x: number,
    y: number,
    nx: number,
    ny: number,
    skinId: BallSkinId,
    sparkCount = 6
  ): void {
    const cfg = BALL_SKINS[skinId];
    const accRGB = parseRgbString(cfg.sparkRgbs[0]);
    const secRGB = parseRgbString(cfg.sparkRgbs[1] || cfg.rippleRgb);
    const corRGB: RGB = [
      Math.min(255, (accRGB[0] * 0.25 + 255 * 0.75) | 0),
      Math.min(255, (accRGB[1] * 0.25 + 255 * 0.75) | 0),
      Math.min(255, (accRGB[2] * 0.25 + 255 * 0.75) | 0),
    ];
    const baseAng = Math.atan2(ny, nx);

    // Compact polar-fibrous impact core
    this.pushBurst({
      x,
      y,
      age: 0,
      duration: 0.24,
      radius: 26,
      scaleMult: 0.85,
      rotSpeed: Math.random() < 0.5 ? 1.4 : -1.4,
      accRGB,
      corRGB,
      plasmaRGB: accRGB,
      plasmaDur: 0.16,
    });

    if (this.reducedMotion) return;

    // 2-3 directional Sakuga energy splash billows
    const sakCount = sparkCount >= 8 ? 3 : 2;
    for (let i = 0; i < sakCount; i++) {
      const a = baseAng + (Math.random() - 0.5) * 1.9;
      const sp = rnd(35, 92);
      this.pushPart({
        kind: 'sakuga_rgb',
        accRGB,
        corRGB,
        v: i % 3,
        x: x + Math.cos(a) * rnd(2, 6),
        y: y + Math.sin(a) * rnd(2, 6),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        sz: rnd(16, 26),
        grow: 0.78,
        rot: Math.random() * Math.PI * 2,
        vrot: rnd(-3.6, 3.6),
        drag: 0.9,
        grav: 0,
        curl: 0,
        age: 0,
        maxAge: rnd(0.22, 0.34),
      });
    }

    // 6-9 curved organic splash wisps arcing cleanly out from bounce point
    const wispCount = Math.min(9, Math.max(5, sparkCount + 1));
    for (let i = 0; i < wispCount; i++) {
      const a = baseAng + (Math.random() - 0.5) * 2.5;
      this.pushStreak({
        mode: 'outward',
        cx: x,
        cy: y,
        age: 0,
        maxAge: rnd(0.22, 0.34),
        delay: 0,
        r0: rnd(3, 8),
        rMax: rnd(24, 46),
        ang0: a,
        twist: rnd(-1.15, 1.15),
        tail: rnd(0.18, 0.3),
        w: rnd(1.0, 1.7),
        colIn: corRGB,
        colOut: accRGB,
        r: 0,
        theta: 0,
        inwardSpeed: 0,
        spinFactor: 0,
        tailScale: 1,
        bright: 1,
        scaleR: 1,
      });
    }

    // Crisp directional tapered needle spark slashes + 4-pt cross glints
    const nSparks = Math.min(10, Math.max(4, sparkCount));
    for (let i = 0; i < nSparks; i++) {
      const a = baseAng + (Math.random() - 0.5) * 1.85;
      const sp = rnd(95, 225);
      this.pushPart({
        kind: 'sparkSlash',
        x: x + Math.cos(a) * rnd(2, 5),
        y: y + Math.sin(a) * rnd(2, 5),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        len: rnd(11, 26),
        w: rnd(1.1, 1.9),
        accRGB: i % 3 === 0 ? corRGB : i % 2 === 0 ? accRGB : secRGB,
        grav: 24,
        drag: 0.91,
        curl: 0,
        sz: 0,
        grow: 0,
        rot: 0,
        vrot: 0,
        v: 0,
        age: 0,
        maxAge: rnd(0.2, 0.34),
        glint: Math.random() < 0.28,
      });
    }
  }

  // =========================================================================
  // 2. LAUNCH SURGE & TURN-READY PULSE (ZERO GEOMETRIC RINGS!)
  // =========================================================================
  public emitLaunchShockwave(x: number, y: number, skinId: BallSkinId): void {
    const cfg = BALL_SKINS[skinId];
    const accRGB = hexToRgb(cfg.primaryColor);
    const corRGB: RGB = [235, 253, 255];

    this.pushBurst({
      x,
      y,
      age: 0,
      duration: 0.44,
      radius: 46,
      scaleMult: 1.05,
      rotSpeed: 1.65,
      accRGB,
      corRGB,
      plasmaRGB: accRGB,
      plasmaDur: 0.22,
    });

    if (this.reducedMotion) return;

    // 48 swirling aerodynamic curved launch vortex streaks
    const streakCount = 48;
    for (let i = 0; i < streakCount; i++) {
      const arm = (i % 6) * ((Math.PI * 2) / 6);
      const a = Math.random() < 0.65 ? arm + rnd(-0.5, 0.5) : Math.random() * Math.PI * 2;
      this.pushStreak({
        mode: 'outward',
        cx: x,
        cy: y,
        age: 0,
        maxAge: rnd(0.36, 0.54),
        delay: 0,
        r0: rnd(6, 13),
        rMax: rnd(42, 74),
        ang0: a,
        twist: rnd(0.85, 1.65),
        tail: rnd(0.18, 0.34),
        w: rnd(1.0, 1.9),
        colIn: corRGB,
        colOut: accRGB,
        r: 0,
        theta: 0,
        inwardSpeed: 0,
        spinFactor: 0,
        tailScale: 1,
        bright: 1,
        scaleR: 1,
      });
    }

    // Kinetic vapor wisps + tapered needle spark slashes
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + rnd(-0.35, 0.35);
      const sp = rnd(48, 96);
      this.pushPart({
        kind: 'vapor_rgb',
        accRGB,
        corRGB,
        v: i % 2,
        x: x + Math.cos(a) * 8,
        y: y + Math.sin(a) * 8,
        vx: Math.cos(a + 0.45) * sp,
        vy: Math.sin(a + 0.45) * sp,
        sz: rnd(26, 42),
        grow: 0.88,
        rot: Math.random() * Math.PI * 2,
        vrot: 2.6,
        drag: 0.92,
        grav: 0,
        curl: 0,
        age: 0,
        maxAge: rnd(0.36, 0.52),
      });
    }

    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(110, 235);
      this.pushPart({
        kind: 'sparkSlash',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        len: rnd(14, 32),
        w: rnd(1.1, 1.9),
        accRGB: i % 2 === 0 ? corRGB : accRGB,
        grav: 0,
        drag: 0.925,
        curl: 0,
        sz: 0,
        grow: 0,
        rot: 0,
        vrot: 0,
        v: 0,
        age: 0,
        maxAge: rnd(0.24, 0.42),
        glint: Math.random() < 0.35,
      });
    }
  }

  public emitTurnReadyShockwave(x: number, y: number, _skinId: BallSkinId): void {
    const gold: RGB = [212, 175, 55];
    const goldCore: RGB = [255, 252, 224];

    this.pushBurst({
      x,
      y,
      age: 0,
      duration: 0.36,
      radius: 36,
      scaleMult: 0.95,
      rotSpeed: -1.25,
      accRGB: gold,
      corRGB: goldCore,
      plasmaRGB: gold,
      plasmaDur: 0.18,
    });

    if (this.reducedMotion) return;

    // 36 luminous royal-gold stardust flourish wisps
    for (let i = 0; i < 36; i++) {
      const arm = (i % 5) * ((Math.PI * 2) / 5);
      const a = Math.random() < 0.6 ? arm + rnd(-0.58, 0.58) : Math.random() * Math.PI * 2;
      this.pushStreak({
        mode: 'outward',
        cx: x,
        cy: y,
        age: 0,
        maxAge: rnd(0.3, 0.46),
        delay: 0,
        r0: rnd(5, 10),
        rMax: rnd(30, 56),
        ang0: a,
        twist: -rnd(0.55, 1.15),
        tail: rnd(0.16, 0.3),
        w: rnd(0.95, 1.7),
        colIn: goldCore,
        colOut: gold,
        r: 0,
        theta: 0,
        inwardSpeed: 0,
        spinFactor: 0,
        tailScale: 1,
        bright: 1,
        scaleR: 1,
      });
    }

    // Twinkling golden 4-pt optical diffraction star glints
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + rnd(-0.25, 0.25);
      const sp = rnd(55, 120);
      this.pushPart({
        kind: 'starGlint',
        x: x + Math.cos(a) * 6,
        y: y + Math.sin(a) * 6,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        sz: rnd(16, 28),
        grow: 0,
        rot: 0,
        vrot: 0,
        accRGB: gold,
        drag: 0.92,
        grav: 0,
        curl: 0,
        v: 0,
        age: 0,
        maxAge: rnd(0.32, 0.5),
      });
    }

    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(85, 175);
      this.pushPart({
        kind: 'sparkSlash',
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        len: rnd(12, 24),
        w: rnd(1.0, 1.7),
        accRGB: i % 2 === 0 ? goldCore : gold,
        grav: 0,
        drag: 0.915,
        curl: 0,
        sz: 0,
        grow: 0,
        rot: 0,
        vrot: 0,
        v: 0,
        age: 0,
        maxAge: rnd(0.22, 0.38),
        glint: Math.random() < 0.45,
      });
    }
  }

  // =========================================================================
  // 3. CRYSTAL GLASS SHATTER SHARDS (3D MULTI-FACETED REFRACTIVE SHARDS + CORE)
  // =========================================================================
  public emitBrickShatter(x: number, y: number, material: BrickMaterial, count = 10): void {
    const pal = BRICK_PALETTES[material];
    const primaryHex = pal.shardColors[0] || '#22D3EE';
    const altHex = pal.shardColors[1] || primaryHex;
    const accRGB = hexToRgb(primaryHex);
    const corRGB = hexToRgb(getCoreHexForAccent(primaryHex));
    const isBoss = count >= 20;

    // Polar-fibrous shatter core
    this.pushBurst({
      x,
      y,
      age: 0,
      duration: isBoss ? 0.48 : 0.3,
      radius: isBoss ? 68 : 34,
      scaleMult: isBoss ? 1.1 : 0.85,
      rotSpeed: 0.9,
      accRGB,
      corRGB,
      plasmaRGB: accRGB,
      plasmaDur: isBoss ? 0.24 : 0.14,
    });

    const shardCount = this.reducedMotion ? Math.min(4, count) : Math.min(isBoss ? 22 : 12, count);
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2 + rnd(-0.35, 0.35);
      const sp = rnd(85, isBoss ? 280 : 215);
      this.pushPart({
        kind: 'glassShard',
        hexCol: i % 3 === 0 ? altHex : primaryHex,
        v: i % 3,
        x: x + Math.cos(a) * rnd(3, 14),
        y: y + Math.sin(a) * rnd(3, 12),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rnd(36, 98),
        sz: rnd(isBoss ? 13 : 10, isBoss ? 24 : 18),
        grow: 0,
        rot: Math.random() * Math.PI * 2,
        vrot: rnd(-13, 13),
        flipP: Math.random() * Math.PI * 2,
        flipS: rnd(6, 12),
        grav: 660,
        drag: 0.975,
        curl: 0,
        age: 0,
        maxAge: rnd(0.46, 0.78),
      });
    }

    if (this.reducedMotion) return;

    // Billowing crystalline mist plumes
    const mistCount = isBoss ? 7 : 3;
    for (let i = 0; i < mistCount; i++) {
      const a = (i / mistCount) * Math.PI * 2 + rnd(-0.4, 0.4);
      const sp = rnd(35, 95);
      this.pushPart({
        kind: 'vapor_rgb',
        accRGB,
        corRGB,
        v: i % 2,
        x: x + Math.cos(a) * rnd(4, 10),
        y: y + Math.sin(a) * rnd(4, 10),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        sz: rnd(26, isBoss ? 52 : 38),
        grow: 0.9,
        rot: Math.random() * Math.PI * 2,
        vrot: rnd(-2.4, 2.4),
        drag: 0.92,
        grav: 0,
        curl: 0,
        age: 0,
        maxAge: rnd(0.32, 0.54),
      });
    }

    // Tapered needle crystal splinters & cross-glints
    const sparkN = isBoss ? 22 : 9;
    for (let i = 0; i < sparkN; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = rnd(125, isBoss ? 340 : 265);
      this.pushPart({
        kind: 'sparkSlash',
        x: x + Math.cos(a) * rnd(3, 10),
        y: y + Math.sin(a) * rnd(3, 10),
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rnd(12, 48),
        len: rnd(11, 28),
        w: rnd(1.0, 1.9),
        accRGB: i % 2 === 0 ? corRGB : accRGB,
        grav: 190,
        drag: 0.93,
        curl: 0,
        sz: 0,
        grow: 0,
        rot: 0,
        vrot: 0,
        v: 0,
        age: 0,
        maxAge: rnd(0.24, 0.44),
        glint: Math.random() < 0.34,
      });
    }
  }

  // =========================================================================
  // 4. 12 NAMED AAA ORGANIC EXPLOSION PRESETS
  // =========================================================================
  private addSparkSlashesAt(
    ox: number,
    oy: number,
    count: number,
    sc: number,
    cols: RGB[],
    spMin: number,
    spMax: number,
    lenMin: number,
    lenMax: number,
    grav = 55
  ): void {
    const n = this.reducedMotion ? Math.max(4, (count * 0.3) | 0) : count;
    const clusters = 5 + ((Math.random() * 3) | 0);
    const cAngles: number[] = [];
    for (let c = 0; c < clusters; c++) {
      cAngles.push((c / clusters) * Math.PI * 2 + rnd(-0.34, 0.34));
    }
    for (let i = 0; i < n; i++) {
      const a =
        Math.random() < 0.7 ? cAngles[i % clusters] + rnd(-0.24, 0.24) : Math.random() * Math.PI * 2;
      const sp = rnd(spMin, spMax) * sc;
      const col = cols[(Math.random() * cols.length) | 0];
      this.pushPart({
        kind: 'sparkSlash',
        x: ox + Math.cos(a) * rnd(5, 16) * sc,
        y: oy + Math.sin(a) * rnd(5, 16) * sc,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        len: rnd(lenMin, lenMax) * sc,
        w: rnd(1.4, 2.9) * Math.max(0.75, sc),
        accRGB: col,
        grav,
        drag: rnd(0.915, 0.952),
        curl: 0,
        sz: 0,
        grow: 0,
        rot: 0,
        vrot: 0,
        v: 0,
        age: 0,
        maxAge: rnd(0.32, 0.68),
        glint: Math.random() < 0.3,
      });
    }
  }

  private addSakugaBillowsAt(
    ox: number,
    oy: number,
    count: number,
    pal: HeatPalette,
    sc: number,
    spMin: number,
    spMax: number,
    szMin: number,
    szMax: number,
    drag = 0.925,
    curl = 78,
    lifeMin = 0.48,
    lifeMax = 0.92,
    swirlOffset = 0,
    liftY = 0
  ): void {
    const n = this.reducedMotion ? Math.max(3, (count * 0.4) | 0) : count;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.32, 0.32);
      const sp = rnd(spMin, spMax) * sc;
      this.pushPart({
        kind: 'sakuga_pal',
        pal,
        v: i % 3,
        x: ox + Math.cos(a) * rnd(6, 18) * sc,
        y: oy + Math.sin(a) * rnd(6, 18) * sc,
        vx: Math.cos(a + swirlOffset) * sp,
        vy: Math.sin(a + swirlOffset) * sp - liftY * sc,
        sz: rnd(szMin, szMax) * sc,
        grow: rnd(0.78, 1.32),
        rot: Math.random() * Math.PI * 2,
        vrot: swirlOffset ? rnd(2.6, 5.2) : rnd(-2.2, 2.2),
        drag,
        grav: 0,
        curl,
        age: 0,
        maxAge: rnd(lifeMin, lifeMax),
      });
    }
  }

  private addRidgedPlumesAt(
    ox: number,
    oy: number,
    count: number,
    pal: HeatPalette,
    sc: number,
    spMin: number,
    spMax: number,
    szMin: number,
    szMax: number,
    drag = 0.93,
    curl = 65,
    lifeMin = 0.5,
    lifeMax = 0.95
  ): void {
    const n = this.reducedMotion ? Math.max(3, (count * 0.4) | 0) : count;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.35, 0.35);
      const sp = rnd(spMin, spMax) * sc;
      this.pushPart({
        kind: 'plume_pal',
        pal,
        v: i % 3,
        x: ox + Math.cos(a) * rnd(6, 16) * sc,
        y: oy + Math.sin(a) * rnd(6, 16) * sc,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        sz: rnd(szMin, szMax) * sc,
        grow: rnd(0.88, 1.4),
        rot: Math.random() * Math.PI * 2,
        vrot: rnd(-1.6, 1.6),
        drag,
        grav: 0,
        curl,
        age: 0,
        maxAge: rnd(lifeMin, lifeMax),
      });
    }
  }

  private addSmokeCloudsAt(
    ox: number,
    oy: number,
    count: number,
    tint: RGB,
    sc: number,
    spMin: number,
    spMax: number,
    szMin: number,
    szMax: number
  ): void {
    if (this.reducedMotion) return;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rnd(-0.36, 0.36);
      const sp = rnd(spMin, spMax) * sc;
      this.pushPart({
        kind: 'smoke',
        accRGB: tint,
        v: i % 3,
        x: ox + Math.cos(a) * rnd(8, 22) * sc,
        y: oy + Math.sin(a) * rnd(8, 22) * sc,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rnd(8, 24) * sc,
        sz: rnd(szMin, szMax) * sc,
        grow: rnd(0.85, 1.38),
        rot: Math.random() * Math.PI * 2,
        vrot: rnd(-1.2, 1.2),
        drag: 0.935,
        grav: 0,
        curl: 50,
        age: 0,
        maxAge: rnd(0.68, 1.15),
      });
    }
  }

  private addCrackedChunksAt(
    ox: number,
    oy: number,
    count: number,
    glowRGB: RGB,
    sc: number,
    spMin: number,
    spMax: number,
    szMin: number,
    szMax: number
  ): void {
    const n = this.reducedMotion ? Math.max(2, (count * 0.4) | 0) : count;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.26, 0.26);
      const sp = rnd(spMin, spMax) * sc;
      this.pushPart({
        kind: 'chunk',
        accRGB: glowRGB,
        v: i % 3,
        x: ox + Math.cos(a) * rnd(8, 18) * sc,
        y: oy + Math.sin(a) * rnd(8, 18) * sc,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rnd(18, 48) * sc,
        sz: rnd(szMin, szMax) * sc,
        grow: 0,
        rot: Math.random() * Math.PI * 2,
        vrot: rnd(-8.5, 8.5),
        grav: 210,
        drag: 0.972,
        curl: 0,
        age: 0,
        maxAge: rnd(0.68, 1.12),
      });
    }
  }

  private addCrystalShardsAt(
    ox: number,
    oy: number,
    count: number,
    cols: string[],
    sc: number,
    spMin: number,
    spMax: number,
    szMin: number,
    szMax: number,
    grav = 155
  ): void {
    const n = this.reducedMotion ? Math.max(3, (count * 0.4) | 0) : count;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd(-0.26, 0.26);
      const sp = rnd(spMin, spMax) * sc;
      this.pushPart({
        kind: 'glassShard',
        hexCol: cols[i % cols.length],
        v: i % 3,
        x: ox + Math.cos(a) * rnd(8, 18) * sc,
        y: oy + Math.sin(a) * rnd(8, 18) * sc,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - rnd(12, 38) * sc,
        sz: rnd(szMin, szMax) * sc,
        grow: 0,
        rot: a + Math.PI * 0.5,
        vrot: rnd(-10, 10),
        flipP: Math.random() * Math.PI * 2,
        flipS: rnd(5, 11),
        grav,
        drag: 0.968,
        curl: 0,
        age: 0,
        maxAge: rnd(0.58, 1.02),
      });
    }
  }

  public emitNamedExplosion(kind: ExplosionKind, x: number, y: number, radiusPx = 88): void {
    const sc = clamp01(radiusPx / 128, 0.48, 1.05);
    const R = radiusPx;

    if (kind === 'bomb_3x3' || kind === 'cluster_mega') {
      const heavy = kind === 'cluster_mega';
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: heavy ? 0.85 : 0.75,
        radius: R * 0.78,
        scaleMult: heavy ? 1.12 : 1.02,
        rotSpeed: 0.44,
        pal: 'roseBlast',
        dualLayer: true,
      });
      this.addSmokeCloudsAt(x, y, heavy ? 8 : 6, [251, 113, 133], sc, 95, 240, 46, 78);
      this.addSakugaBillowsAt(x, y, heavy ? 11 : 9, 'roseBlast', sc, 115, 290, 52, 92, 0.92, 90, 0.48, 0.92);
      this.addSakugaBillowsAt(x, y, heavy ? 5 : 4, 'solar', sc, 65, 185, 42, 74, 0.91, 80, 0.38, 0.68);
      this.addCrackedChunksAt(x, y, heavy ? 7 : 5, [255, 110, 88], sc, 155, 345, 20, 34);
      this.addCrystalShardsAt(
        x,
        y,
        heavy ? 12 : 10,
        ['#fb7185', '#f97316', '#fde047', '#fff7ed'],
        sc,
        185,
        395,
        18,
        32,
        165
      );
      this.addSparkSlashesAt(
        x,
        y,
        heavy ? 28 : 22,
        sc,
        [
          [255, 250, 210],
          [255, 198, 72],
          [251, 113, 133],
        ],
        270,
        590,
        24,
        56,
        65
      );
      return;
    }

    if (kind === 'nova_bomb') {
      const bolts: RadialBurstBolt[] = [];
      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2 + rnd(-0.24, 0.24);
        bolts.push({
          ang,
          len: R * rnd(1.18, 1.48),
          forkAng: ang + (Math.random() < 0.5 ? 0.42 : -0.42),
          seed: (Math.random() * 99999) | 0,
          outer: 'rgba(234,88,12,0.58)',
          mid: 'rgba(255,196,64,0.98)',
          core: '#fffef2',
          hasFork: true,
        });
      }
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 0.88,
        radius: R * 0.82,
        scaleMult: 1.12,
        rotSpeed: 0.55,
        pal: 'solar',
        dualLayer: true,
        bolts,
      });
      this.addSmokeCloudsAt(x, y, 6, [249, 115, 22], sc, 100, 240, 48, 82);
      this.addSakugaBillowsAt(x, y, 10, 'solar', sc, 115, 290, 54, 96, 0.92, 95, 0.48, 0.92);
      this.addCrystalShardsAt(x, y, 10, ['#f97316', '#fbbf24', '#ef4444', '#fffbeb'], sc, 185, 390, 18, 32, 130);
      this.addSparkSlashesAt(
        x,
        y,
        28,
        sc,
        [
          [255, 252, 220],
          [255, 185, 56],
          [249, 115, 22],
        ],
        280,
        620,
        26,
        60,
        55
      );
      return;
    }

    if (kind === 'cluster_5th') {
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 0.58,
        radius: R * 0.72,
        scaleMult: 0.9,
        rotSpeed: 0.65,
        pal: 'solar',
        dualLayer: true,
      });
      this.addSmokeCloudsAt(x, y, 4, [249, 115, 22], sc, 80, 185, 36, 62);
      this.addSakugaBillowsAt(x, y, 7, 'solar', sc, 100, 240, 44, 78, 0.915, 85, 0.38, 0.72);
      this.addCrystalShardsAt(x, y, 7, ['#facc15', '#fb923c', '#ffffff'], sc, 180, 355, 15, 26, 115);
      this.addSparkSlashesAt(
        x,
        y,
        32,
        sc,
        [
          [255, 254, 226],
          [253, 214, 72],
          [251, 146, 60],
        ],
        290,
        640,
        28,
        66,
        45
      );
      return;
    }

    if (kind === 'cryo_nova') {
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 0.85,
        radius: R * 0.78,
        scaleMult: 1.08,
        rotSpeed: 0.35,
        pal: 'cryo',
        dualLayer: true,
      });
      this.addSakugaBillowsAt(x, y, 8, 'cryo', sc, 95, 240, 50, 88, 0.925, 60, 0.5, 0.96);
      this.addRidgedPlumesAt(x, y, 7, 'cryo', sc, 80, 215, 56, 96, 0.935, 55, 0.56, 1.04);
      const sfCount = this.reducedMotion ? 5 : 12;
      for (let i = 0; i < sfCount; i++) {
        const a = (i / sfCount) * Math.PI * 2 + rnd(-0.22, 0.22);
        const sp = rnd(125, 310) * sc;
        this.pushPart({
          kind: 'snowflake',
          hexCol: '#38BDF8',
          x: x + Math.cos(a) * rnd(10, 24) * sc,
          y: y + Math.sin(a) * rnd(10, 24) * sc,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          sz: rnd(24, 42) * sc,
          grow: 0,
          rot: Math.random() * Math.PI * 2,
          vrot: rnd(-4.2, 4.2),
          drag: 0.952,
          grav: 0,
          curl: 28,
          v: i % 3,
          age: 0,
          maxAge: rnd(0.75, 1.24),
        });
      }
      this.addCrystalShardsAt(x, y, 12, ['#7dd3fc', '#bae6fd', '#e0f2fe', '#ffffff'], sc, 185, 365, 18, 32, 70);
      this.addSparkSlashesAt(
        x,
        y,
        24,
        sc,
        [
          [242, 253, 255],
          [148, 224, 255],
          [56, 189, 248],
        ],
        260,
        540,
        24,
        54,
        18
      );
      return;
    }

    if (kind === 'vacuum_pull') {
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 0.92,
        radius: R * 0.72,
        scaleMult: 0.95,
        rotSpeed: -1.8,
        pal: 'ion',
        plasmaRGB: [44, 138, 255],
        plasmaDur: 0.88,
      });

      const streakCount = this.reducedMotion ? 32 : 95;
      for (let i = 0; i < streakCount; i++) {
        const r0 = 0.34 + Math.pow(Math.random(), 0.65) * 1.15;
        const arm = (i % 6) * ((Math.PI * 2) / 6);
        const theta =
          Math.random() < 0.58 ? arm - r0 * 2.2 + rnd(-0.42, 0.42) : Math.random() * Math.PI * 2;
        this.pushStreak({
          mode: 'inward',
          cx: x,
          cy: y,
          age: 0,
          maxAge: 0.98,
          delay: Math.random() * 0.14,
          r0,
          rMax: r0,
          ang0: theta,
          twist: 0,
          tail: 0,
          w: rnd(0.85, 1.5),
          colIn: [245, 253, 255],
          colMid: [96, 188, 255],
          colOut: [30, 74, 212],
          r: r0,
          theta,
          inwardSpeed: 1.05 + Math.random() * 0.8,
          spinFactor: 1.25 + Math.random() * 0.75,
          tailScale: 0.75 + Math.random() * 0.72,
          bright: 0.55 + Math.random() * 0.45,
          scaleR: R * 1.18,
        });
      }

      const plumeN = this.reducedMotion ? 4 : 8;
      for (let i = 0; i < plumeN; i++) {
        const a = (i / plumeN) * Math.PI * 2 + rnd(-0.25, 0.25);
        this.pushPart({
          kind: 'vacPlume',
          pal: 'ion',
          v: i % 3,
          cx: x,
          cy: y,
          x,
          y,
          vx: 0,
          vy: 0,
          ang: a,
          dist0: rnd(R * 0.85, R * 1.32),
          swirl: rnd(1.5, 2.6),
          sz: rnd(38, 66) * sc,
          grow: 0,
          rot: Math.random() * Math.PI * 2,
          vrot: rnd(2.2, 4.5),
          drag: 1,
          grav: 0,
          curl: 0,
          age: 0,
          maxAge: rnd(0.62, 0.96),
        });
      }
      return;
    }

    if (kind === 'fireball_ignite') {
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 0.68,
        radius: R * 0.82,
        scaleMult: 0.98,
        rotSpeed: 1.45,
        pal: 'solar',
        dualLayer: true,
      });
      this.addSakugaBillowsAt(x, y, 10, 'solar', sc, 125, 260, 48, 84, 0.925, 105, 0.48, 0.88, 0.58, 35);
      this.addRidgedPlumesAt(x, y, 6, 'solar', sc, 95, 210, 48, 82, 0.93, 95, 0.46, 0.86);
      this.addSparkSlashesAt(
        x,
        y,
        28,
        sc,
        [
          [255, 252, 214],
          [255, 186, 52],
          [251, 113, 36],
        ],
        215,
        490,
        24,
        56,
        -95
      );
      return;
    }

    if (kind === 'mega_launch') {
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 0.7,
        radius: R * 0.86,
        scaleMult: 1.15,
        rotSpeed: 0.85,
        pal: 'ion',
        dualLayer: true,
        plasmaRGB: [56, 189, 248],
        plasmaDur: 0.28,
      });
      this.addRidgedPlumesAt(x, y, 7, 'ion', sc, 105, 265, 50, 88, 0.925, 78, 0.46, 0.86);
      this.addSakugaBillowsAt(x, y, 5, 'ion', sc, 115, 275, 42, 74, 0.915, 68, 0.36, 0.66);
      this.addSparkSlashesAt(
        x,
        y,
        42,
        sc,
        [
          [244, 253, 255],
          [125, 211, 252],
          [56, 189, 248],
          [254, 240, 138],
        ],
        340,
        740,
        34,
        82,
        0
      );
      return;
    }

    if (kind === 'boss_shield_break') {
      const bolts: RadialBurstBolt[] = [];
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + rnd(-0.22, 0.22);
        bolts.push({
          ang,
          len: R * rnd(1.25, 1.58),
          forkAng: ang + (Math.random() < 0.5 ? 0.36 : -0.36),
          seed: (Math.random() * 99999) | 0,
          outer: 'rgba(14,165,233,0.58)',
          mid: 'rgba(125,211,252,0.98)',
          core: '#ffffff',
          hasFork: false,
        });
      }
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 0.84,
        radius: R * 0.85,
        scaleMult: 1.04,
        rotSpeed: 0.5,
        pal: 'ion',
        dualLayer: true,
        plasmaRGB: [56, 189, 248],
        plasmaDur: 0.34,
        bolts,
      });
      this.addRidgedPlumesAt(x, y, 7, 'ion', sc, 95, 235, 48, 84, 0.93, 62, 0.48, 0.88);
      const plateN = this.reducedMotion ? 6 : 16;
      for (let i = 0; i < plateN; i++) {
        const a = (i / plateN) * Math.PI * 2 + rnd(-0.18, 0.18);
        const sp = rnd(175, 385) * sc;
        this.pushPart({
          kind: 'hexPlate',
          hexCol: i % 3 === 0 ? '#bae6fd' : '#38bdf8',
          x: x + Math.cos(a) * rnd(16, 40) * sc,
          y: y + Math.sin(a) * rnd(16, 40) * sc,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - rnd(12, 36) * sc,
          sz: rnd(20, 34) * sc,
          grow: 0,
          rot: a,
          vrot: rnd(-10, 10),
          flipP: Math.random() * Math.PI * 2,
          flipS: rnd(7, 13),
          grav: 125,
          drag: 0.964,
          curl: 0,
          v: 0,
          age: 0,
          maxAge: rnd(0.65, 1.1),
        });
      }
      this.addSparkSlashesAt(
        x,
        y,
        28,
        sc,
        [
          [244, 253, 255],
          [125, 211, 252],
          [56, 189, 248],
        ],
        290,
        620,
        26,
        58,
        36
      );
      return;
    }

    if (kind === 'boss_phase2') {
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 0.95,
        radius: R * 0.88,
        scaleMult: 1.14,
        rotSpeed: 0.42,
        pal: 'royalGold',
        pal2: 'violet',
        dualLayer: true,
      });
      this.addSmokeCloudsAt(x, y, 6, [168, 85, 247], sc, 95, 235, 48, 84);
      this.addSakugaBillowsAt(x, y, 9, 'royalGold', sc, 120, 295, 56, 100, 0.925, 85, 0.5, 0.96);
      this.addSakugaBillowsAt(x, y, 7, 'violet', sc, 105, 260, 48, 88, 0.93, 90, 0.52, 0.98);
      this.addCrystalShardsAt(x, y, 14, ['#d4af37', '#fb7185', '#c084fc', '#fef08a'], sc, 195, 420, 19, 34, 118);
      this.addSparkSlashesAt(
        x,
        y,
        32,
        sc,
        [
          [255, 252, 216],
          [244, 196, 68],
          [216, 148, 255],
        ],
        290,
        630,
        28,
        62,
        42
      );
      return;
    }

    if (kind === 'boss_defeat') {
      const pals: HeatPalette[] = ['royalGold', 'roseBlast', 'solar', 'violet'];
      const chainBursts: ChainSubBurst[] = [];
      for (let k = 0; k < 4; k++) {
        const ang = (k / 4) * Math.PI * 2 + 0.45 + rnd(-0.22, 0.22);
        const dist = R * rnd(0.55, 0.85);
        chainBursts.push({
          delay: 0.12 + k * 0.12,
          ox: Math.cos(ang) * dist,
          oy: Math.sin(ang) * dist,
          pal: pals[k],
          fired: false,
        });
      }
      this.pushBurst({
        x,
        y,
        age: 0,
        duration: 1.35,
        radius: R * 0.92,
        scaleMult: 1.2,
        rotSpeed: 0.38,
        pal: 'royalGold',
        dualLayer: true,
        chainBursts,
      });
      this.addSmokeCloudsAt(x, y, 9, [232, 168, 32], sc, 110, 275, 56, 98);
      this.addSakugaBillowsAt(x, y, 10, 'royalGold', sc, 130, 320, 62, 112, 0.925, 95, 0.6, 1.15);
      this.addSakugaBillowsAt(x, y, 7, 'roseBlast', sc, 110, 285, 56, 100, 0.92, 90, 0.56, 1.05);
      this.addSakugaBillowsAt(x, y, 6, 'violet', sc, 95, 255, 50, 90, 0.925, 85, 0.58, 1.08);
      this.addCrackedChunksAt(x, y, 7, [255, 178, 56], sc, 165, 375, 22, 38);
      this.addCrystalShardsAt(
        x,
        y,
        20,
        ['#d4af37', '#fef08a', '#fb7185', '#c084fc', '#ffffff'],
        sc,
        205,
        460,
        20,
        36,
        128
      );
      this.addSparkSlashesAt(
        x,
        y,
        40,
        sc,
        [
          [255, 254, 228],
          [250, 204, 21],
          [251, 113, 133],
          [216, 180, 254],
        ],
        310,
        690,
        30,
        70,
        72
      );
      return;
    }

    // trial_crate
    this.pushBurst({
      x,
      y,
      age: 0,
      duration: 0.78,
      radius: R * 0.82,
      scaleMult: 1.1,
      rotSpeed: 0.55,
      pal: 'violet',
      dualLayer: true,
      plasmaRGB: [168, 85, 247],
      plasmaDur: 0.28,
    });
    this.addSakugaBillowsAt(x, y, 8, 'violet', sc, 100, 245, 48, 88, 0.925, 80, 0.48, 0.92);
    this.addRidgedPlumesAt(x, y, 6, 'violet', sc, 85, 220, 52, 92, 0.935, 75, 0.52, 0.98);
    this.addCrystalShardsAt(x, y, 10, ['#a855f7', '#e9d5ff', '#fde047', '#ffffff'], sc, 175, 375, 17, 30, 100);
    this.addSparkSlashesAt(
      x,
      y,
      26,
      sc,
      [
        [255, 250, 212],
        [250, 204, 21],
        [216, 160, 255],
      ],
      265,
      580,
      24,
      56,
      28
    );
    const glintN = this.reducedMotion ? 4 : 10;
    for (let i = 0; i < glintN; i++) {
      const a = (i / glintN) * Math.PI * 2 + rnd(-0.2, 0.2);
      const sp = rnd(115, 260) * sc;
      this.pushPart({
        kind: 'starGlint',
        x: x + Math.cos(a) * rnd(10, 24) * sc,
        y: y + Math.sin(a) * rnd(10, 24) * sc,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        sz: rnd(24, 44) * sc,
        grow: 0,
        rot: 0,
        vrot: 0,
        accRGB: i % 2 === 0 ? [253, 224, 71] : [216, 180, 254],
        drag: 0.95,
        grav: 0,
        curl: 0,
        v: 0,
        age: 0,
        maxAge: rnd(0.5, 0.92),
      });
    }
  }

  // Fallback compatible signature mapping color -> organic explosion
  public emitExplosionShockwave(x: number, y: number, color = '#FB923C', radius = 64): void {
    const c = color.toUpperCase();
    if (c.includes('7DD3FC') || c.includes('38BDF8') || c.includes('BAE6FD')) {
      this.emitNamedExplosion('cryo_nova', x, y, radius * 1.25);
    } else if (c.includes('60A5FA')) {
      this.emitNamedExplosion('vacuum_pull', x, y, radius * 1.35);
    } else if (c.includes('A855F7') || c.includes('C084FC')) {
      this.emitNamedExplosion('trial_crate', x, y, radius * 1.25);
    } else if (c.includes('D4AF37') || c.includes('FACC15')) {
      this.emitNamedExplosion('boss_phase2', x, y, radius * 1.15);
    } else if (c.includes('FB7185')) {
      this.emitNamedExplosion('bomb_3x3', x, y, radius * 1.25);
    } else {
      this.emitNamedExplosion('cluster_5th', x, y, radius * 1.2);
    }
  }

  // =========================================================================
  // 5. FRACTAL FACETED PLASMA LIGHTNING (4 STYLES + FIBROUS IMPACT NODES + SPARKS)
  // =========================================================================
  public emitLightningArc(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color = '#FACC15',
    widthScale = 1.0
  ): void {
    const coreHex = getCoreHexForAccent(color);
    const accRGB = hexToRgb(color);
    const corRGB = hexToRgb(coreHex);
    const style = this.boltCounter % 4;
    this.boltCounter++;

    if (this.bolts.length >= MAX_BOLTS) this.bolts.shift();
    this.bolts.push({
      x1,
      y1,
      x2,
      y2,
      age: 0,
      duration: 0.36,
      accentHex: color,
      coreHex,
      style,
      seed: ((Math.random() * 999999) | 0) + this.boltCounter * 7919,
      widthScale,
    });

    // Fibrous impact nodes at source & destination
    this.pushBurst({
      x: x1,
      y: y1,
      age: 0,
      duration: 0.24,
      radius: 20 * widthScale,
      scaleMult: 0.9,
      rotSpeed: 2.2,
      accRGB,
      corRGB,
      plasmaRGB: accRGB,
      plasmaDur: 0.16,
    });
    this.pushBurst({
      x: x2,
      y: y2,
      age: 0,
      duration: 0.3,
      radius: 30 * widthScale,
      scaleMult: 1.0,
      rotSpeed: -2.4,
      accRGB,
      corRGB,
      plasmaRGB: accRGB,
      plasmaDur: 0.2,
    });

    if (this.reducedMotion) return;

    // Tapered impact sparks & ionized vapor burst at destination
    this.addSparkSlashesAt(x2, y2, 10, 0.58 * widthScale, [corRGB, accRGB], 130, 340, 14, 34, 42);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + rnd(-0.4, 0.4);
      const sp = rnd(35, 95);
      this.pushPart({
        kind: 'vapor_rgb',
        accRGB,
        corRGB,
        v: i % 2,
        x: x2 + Math.cos(a) * 5,
        y: y2 + Math.sin(a) * 5,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        sz: rnd(24, 38) * widthScale,
        grow: 0.85,
        rot: Math.random() * Math.PI * 2,
        vrot: rnd(-2.8, 2.8),
        drag: 0.915,
        grav: 0,
        curl: 0,
        age: 0,
        maxAge: rnd(0.28, 0.48),
      });
    }
  }

  // =========================================================================
  // 6. VOLUMETRIC SURGING PLASMA BEAMS (CROSSHAIR / DRAGON / CRYO + 3D ICE SPIRES)
  // =========================================================================
  public emitLaserBeam(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color = '#22D3EE',
    style: BeamStyle = 'crosshair'
  ): void {
    const coreHex = getCoreHexForAccent(color);
    const accRGB = hexToRgb(color);
    const corRGB = hexToRgb(coreHex);
    const seed = (Math.random() * 999999) | 0;

    let spires: VolumetricBeam['spires'];
    if (style === 'cryo') {
      spires = [];
      const count = 10;
      for (let i = 0; i < count; i++) {
        const tPos = 0.06 + (i / (count - 1)) * 0.88 + rnd(-0.02, 0.02);
        const delay = 0.05 + 0.075 * (i / (count - 1));
        spires.push({
          tPos,
          dir: -1,
          delay,
          h: rnd(18, 36),
          w: rnd(6, 11),
          lean: rnd(-0.9, 0.9),
        });
        spires.push({
          tPos: clamp01(tPos + 0.02, 0.04, 0.96),
          dir: 1,
          delay: delay + 0.015,
          h: rnd(14, 28),
          w: rnd(5, 9),
          lean: rnd(-0.9, 0.9),
        });
      }
    }

    if (this.beams.length >= MAX_BEAMS) this.beams.shift();
    this.beams.push({
      x1,
      y1,
      x2,
      y2,
      age: 0,
      duration: style === 'crosshair' ? 0.44 : 0.5,
      width: style === 'dragon' ? 15 : style === 'cryo' ? 13 : 12,
      accentHex: color,
      coreHex,
      style,
      seed,
      spires,
    });

    // Endpoint fibrous impact nodes
    const endSize = style === 'dragon' ? 42 : 34;
    this.pushBurst({
      x: x1,
      y: y1,
      age: 0,
      duration: 0.34,
      radius: endSize,
      scaleMult: 0.95,
      rotSpeed: 2.0,
      accRGB,
      corRGB,
      plasmaRGB: accRGB,
      plasmaDur: 0.2,
    });
    this.pushBurst({
      x: x2,
      y: y2,
      age: 0,
      duration: 0.34,
      radius: endSize * 0.92,
      scaleMult: 0.95,
      rotSpeed: -2.0,
      accRGB,
      corRGB,
      plasmaRGB: accRGB,
      plasmaDur: 0.2,
    });

    if (this.reducedMotion) return;

    // Endpoint directional tapered sparks
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const spawnDirSparks = (cx: number, cy: number, dirA: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = dirA + rnd(-0.95, 0.95);
        const sp = rnd(115, 290);
        this.pushPart({
          kind: 'sparkSlash',
          x: cx + Math.cos(a) * 4,
          y: cy + Math.sin(a) * 4,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          len: rnd(14, 34),
          w: rnd(1.2, 2.1),
          accRGB: i % 2 === 0 ? corRGB : accRGB,
          grav: 36,
          drag: 0.91,
          curl: 0,
          sz: 0,
          grow: 0,
          rot: 0,
          vrot: 0,
          v: 0,
          age: 0,
          maxAge: rnd(0.24, 0.44),
          glint: Math.random() < 0.3,
        });
      }
    };
    spawnDirSparks(x1, y1, ang, style === 'dragon' ? 12 : 8);
    spawnDirSparks(x2, y2, ang + Math.PI, style === 'dragon' ? 12 : 8);

    // Extra Cryo Row Freeze snowflakes + 3D ice shards + frost mist along the beam
    if (style === 'cryo') {
      const dx = x2 - x1;
      const dy = y2 - y1;
      for (let i = 0; i < 10; i++) {
        const u = 0.08 + (i / 9) * 0.84;
        const px = x1 + dx * u;
        const py = y1 + dy * u;
        const dir = i % 2 === 0 ? -1 : 1;
        this.pushPart({
          kind: 'snowflake',
          hexCol: color,
          x: px,
          y: py + dir * rnd(6, 14),
          vx: rnd(18, 55),
          vy: dir * rnd(20, 52),
          sz: rnd(14, 22),
          grow: 0,
          rot: Math.random() * Math.PI * 2,
          vrot: rnd(-4.2, 4.2),
          drag: 0.945,
          grav: 0,
          curl: 0,
          v: i % 3,
          age: 0,
          maxAge: rnd(0.45, 0.82),
        });
        this.pushPart({
          kind: 'glassShard',
          hexCol: color,
          v: i % 3,
          x: px,
          y: py + dir * rnd(4, 10),
          vx: rnd(20, 85),
          vy: dir * rnd(42, 110),
          sz: rnd(11, 17),
          grow: 0,
          rot: Math.random() * Math.PI * 2,
          vrot: rnd(-9.5, 9.5),
          flipP: Math.random() * Math.PI * 2,
          flipS: rnd(6, 10),
          grav: 95,
          drag: 0.955,
          curl: 0,
          age: 0,
          maxAge: rnd(0.42, 0.72),
        });
      }
    }
  }

  // =========================================================================
  // 7. FLOATING POPUPS & SCREEN SHAKE
  // =========================================================================
  public emitPopup(x: number, y: number, text: string, color = '#F8FAFC', bold = false): void {
    let activeCount = 0;
    for (let i = 0; i < this.popups.length; i++) {
      const p = this.popups[i];
      if (!p.active) continue;
      activeCount++;
      if (p.text === text && p.age < 0.35) {
        return;
      }
    }
    if (activeCount >= 3) return;
    const slot = this.popups.find((p) => !p.active);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.text = text;
    slot.color = color;
    slot.age = 0;
    slot.duration = 0.56;
    slot.bold = bold;
  }

  public triggerScreenShake(intensity = 4): void {
    if (this.reducedMotion) return;
    this.shakeDuration = 0.14;
    this.shakeTimer = this.shakeDuration;
    this.shakeIntensity = Math.min(4.5, Math.max(1.5, intensity));
  }

  public getShakeOffset(): { x: number; y: number } {
    if (this.shakeTimer <= 0 || this.reducedMotion) return { x: 0, y: 0 };
    const ratio = this.shakeTimer / this.shakeDuration;
    const mag = this.shakeIntensity * ratio;
    return {
      x: (Math.random() * 2 - 1) * mag,
      y: (Math.random() * 2 - 1) * mag,
    };
  }

  // =========================================================================
  // 8. UPDATE STEP
  // =========================================================================
  public update(dt: number, dangerActive: boolean): void {
    this.elapsed += dt;

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
    if (dangerActive) {
      this.dangerPulsePhase = (this.dangerPulsePhase + dt / 1.2) % 1;
    } else {
      this.dangerPulsePhase = 0;
    }

    // Update fibrous bursts & trigger Boss Defeat delayed perimeter chain bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.chainBursts) {
        for (const cb of b.chainBursts) {
          if (!cb.fired && b.age >= cb.delay) {
            cb.fired = true;
            const cx = b.x + cb.ox;
            const cy = b.y + cb.oy;
            this.addSmokeCloudsAt(cx, cy, 3, [232, 168, 32], 0.55, 50, 140, 34, 56);
            this.addSakugaBillowsAt(cx, cy, 5, cb.pal, 0.58, 65, 185, 38, 66, 0.92, 75, 0.38, 0.72);
            this.addSparkSlashesAt(
              cx,
              cy,
              12,
              0.55,
              [
                [255, 252, 218],
                [250, 198, 56],
              ],
              160,
              360,
              18,
              42,
              55
            );
          }
        }
      }
      if (b.age >= b.duration) {
        this.bursts.splice(i, 1);
      }
    }

    // Update organic particles
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        this.parts.splice(i, 1);
        continue;
      }
      if (p.kind === 'vacPlume') continue;
      if (p.curl) {
        const [cx, cy] = curlVel(p.x + 280, p.y + 280, this.elapsed);
        p.vx += cx * p.curl * dt;
        p.vy += cy * p.curl * dt;
      }
      if (p.grav) p.vy += p.grav * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const df = Math.pow(p.drag, dt * 60);
      p.vx *= df;
      p.vy *= df;
      if (p.vrot) p.rot += p.vrot * dt;
    }

    // Update curved streaks (both outward splash/launch & inward vacuum pull)
    for (let i = this.streaks.length - 1; i >= 0; i--) {
      const s = this.streaks[i];
      s.age += dt;
      if (s.mode === 'inward') {
        if (s.age >= s.delay && s.r > 0.04) {
          const angSp = 1.45 / Math.pow(Math.max(0.14, s.r), 1.18);
          s.theta -= angSp * s.spinFactor * dt;
          s.r -= s.inwardSpeed * (0.55 + 0.75 * (1 - Math.min(1, s.r))) * dt;
        }
        if (s.age >= s.maxAge || s.r <= 0.045) {
          this.streaks.splice(i, 1);
        }
      } else if (s.age >= s.maxAge) {
        this.streaks.splice(i, 1);
      }
    }

    // Update volumetric beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].age += dt;
      if (this.beams[i].age >= this.beams[i].duration) {
        this.beams.splice(i, 1);
      }
    }

    // Update fractal lightning bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].age += dt;
      if (this.bolts[i].age >= this.bolts[i].duration) {
        this.bolts.splice(i, 1);
      }
    }

    // Update floating popups
    for (const p of this.popups) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.duration) p.active = false;
    }
  }

  // =========================================================================
  // 9. TWO-PASS RENDER (SOURCE-OVER OPAQUE DEPTH + LIGHTER LUMINOUS ENERGY)
  // =========================================================================
  public render(
    ctx: CanvasRenderingContext2D,
    _launcherRings: Record<BallSkinId, HTMLCanvasElement> | null,
    dangerActive: boolean
  ): void {
    ctx.save();

    // --- PASS 1: OPAQUE CHARRED SMOKE, JAGGED SAKUGA BILLOWS, VORONOI CHUNKS, 3D GLASS SHARDS, 3D HEX PLATES, 3D ICE SPIRES ---
    ctx.globalCompositeOperation = 'source-over';

    // 1a. Charred matte blast smoke underneath
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (p.kind !== 'smoke') continue;
      const pl = p.age / p.maxAge;
      const pf = pl < 0.09 ? pl / 0.09 : Math.pow(1 - (pl - 0.09) / 0.91, 1.15);
      const spr = getBlastSmoke(p.accRGB ?? [251, 113, 133], p.v);
      const sz = p.sz * (0.62 + pl * p.grow);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = pf * 0.88;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }

    // 1b. Jagged Sakuga flame / splash billows (drawn in source-over so heat bands & soot cutouts never white-wash)
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (p.kind !== 'sakuga_pal' && p.kind !== 'sakuga_rgb') continue;
      const pl = p.age / p.maxAge;
      const pf = pl < 0.07 ? pl / 0.07 : Math.pow(1 - (pl - 0.07) / 0.93, 1.25);
      const spr =
        p.kind === 'sakuga_pal'
          ? getSakugaBlast(p.pal ?? 'solar', p.v)
          : getSakugaSplashRGB(p.accRGB ?? [80, 215, 255], p.corRGB ?? [232, 252, 255], p.v);
      const sz = p.sz * (0.5 + out3(pl) * p.grow);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, pf * 1.02);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
    }

    // 1c. 3D Multi-Faceted Translucent Ice Spires along Cryo Row Freeze beams
    for (let i = 0; i < this.beams.length; i++) {
      const b = this.beams[i];
      if (b.style !== 'cryo' || !b.spires) continue;
      const dx = b.x2 - b.x1;
      const dy = b.y2 - b.y1;
      const len = Math.hypot(dx, dy) || 1;
      const tx = dx / len;
      const ty = dy / len;
      const nx = -ty;
      const ny = tx;
      for (const sp of b.spires) {
        const bx = b.x1 + dx * sp.tPos;
        const by = b.y1 + dy * sp.tPos;
        draw3DIceSpire(
          ctx,
          bx,
          by,
          nx,
          ny,
          tx,
          ty,
          sp.dir,
          b.age - sp.delay,
          sp.h,
          sp.w,
          sp.lean,
          b.accentHex,
          b.coreHex
        );
      }
    }

    // 1d. Voronoi cracked chunks, 3D multi-faceted refractive glass shards & 3D beveled hex armor plates
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (p.kind !== 'chunk' && p.kind !== 'glassShard' && p.kind !== 'hexPlate') continue;
      const pl = p.age / p.maxAge;
      const pf = pl < 0.08 ? pl / 0.08 : Math.pow(1 - (pl - 0.08) / 0.92, 1.15);
      if (p.kind === 'chunk') {
        const spr = getCrackedChunk(p.accRGB ?? [255, 110, 88], p.v);
        const sz = p.sz * (0.76 + 0.32 * pf);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, pf * 1.15);
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else {
        const spr =
          p.kind === 'glassShard'
            ? getGlassShard(p.hexCol ?? '#22D3EE', p.v)
            : getHexArmorPlate(p.hexCol ?? '#38BDF8');
        const flip = 0.28 + 0.72 * Math.abs(Math.cos(this.elapsed * (p.flipS ?? 8) + (p.flipP ?? 0)));
        const sz = p.sz * (0.74 + 0.34 * pf);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, flip);
        ctx.globalAlpha = Math.min(1, pf * 1.22);
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
    }

    // --- PASS 2: ADDITIVE LUMINOUS FIBROUS CORES, VOLUMETRIC BEAMS, FRACTAL BOLTS, STREAKS, PLUMES, SNOWFLAKES & SPARK SLASHES ---
    ctx.globalCompositeOperation = 'lighter';

    // 2a. Fibrous burst cores, plasma cores, explosion radial bolts & Boss Defeat chain sub-cores
    for (let i = 0; i < this.bursts.length; i++) {
      const b = this.bursts[i];
      const u = clamp01(b.age / b.duration);
      const e = out4(u);
      const f = 1 - u;

      // Primary fibrous core (fades cleanly across first 62% of duration)
      const cu = clamp01(u / 0.68);
      if (cu < 1) {
        const alpha = (cu < 0.08 ? cu / 0.08 : Math.pow(1 - (cu - 0.08) / 0.92, 1.45)) * 0.88;
        if (alpha > 0.02) {
          const grow = out4(cu);
          const sz1 = b.radius * (1.1 + 2.15 * grow) * b.scaleMult;
          const spr1 = b.pal
            ? getFibrousBurstCore(b.pal, 0)
            : getFibrousCoreRGB(b.accRGB ?? [80, 215, 255], b.corRGB ?? [235, 253, 255], 0);
          ctx.save();
          ctx.translate(b.x, b.y);
          ctx.save();
          ctx.rotate(cu * b.rotSpeed);
          ctx.globalAlpha = alpha;
          ctx.drawImage(spr1, -sz1 * 0.5, -sz1 * 0.5, sz1, sz1);
          ctx.restore();

          if (b.dualLayer) {
            const sz2 = b.radius * (0.85 + 1.65 * grow) * b.scaleMult;
            const spr2 = b.pal2
              ? getFibrousBurstCore(b.pal2, 1)
              : b.pal
                ? getFibrousBurstCore(b.pal, 1)
                : getFibrousCoreRGB(b.accRGB ?? [80, 215, 255], b.corRGB ?? [235, 253, 255], 1);
            ctx.save();
            ctx.rotate(-cu * b.rotSpeed * 1.4 + 0.85);
            ctx.globalAlpha = alpha * 0.62;
            ctx.drawImage(spr2, -sz2 * 0.5, -sz2 * 0.5, sz2, sz2);
            ctx.restore();
          }
          ctx.restore();
        }
      }

      // Tight white-hot electric plasma core
      if (b.plasmaRGB && b.plasmaDur && b.age < b.plasmaDur) {
        const k = 1 - b.age / b.plasmaDur;
        const pc = getPlasmaCoreRGB(b.plasmaRGB);
        const sz = b.radius * (0.95 + 0.72 * (1 - k));
        ctx.globalAlpha = Math.min(1, k * 1.05);
        ctx.drawImage(pc, b.x - sz * 0.5, b.y - sz * 0.5, sz, sz);
      }

      // Branching radial bolts (#02 Nova Bomb & #09 Boss Shield Break)
      if (b.bolts && f > 0.05) {
        const step = Math.floor(this.elapsed * 18);
        for (const rb of b.bolts) {
          const len = rb.len * e;
          const r = makeDetRng(rb.seed + step * 31);
          const pts = fractalPath(
            b.x + Math.cos(rb.ang) * 10,
            b.y + Math.sin(rb.ang) * 10,
            b.x + Math.cos(rb.ang) * len,
            b.y + Math.sin(rb.ang) * len,
            r,
            24 * f,
            3
          );
          drawRadialBolt(ctx, pts, 3.6 * f, rb.outer, rb.mid, rb.core, Math.min(1, f * 1.3));
          if (rb.hasFork && pts.length > 4) {
            const mid = pts[(pts.length * 0.5) | 0];
            const rf = makeDetRng(rb.seed + 77 + step * 19);
            const fPts = fractalPath(
              mid[0],
              mid[1],
              mid[0] + Math.cos(rb.forkAng) * len * 0.5,
              mid[1] + Math.sin(rb.forkAng) * len * 0.5,
              rf,
              14 * f,
              2
            );
            drawRadialBolt(ctx, fPts, 2.0 * f, rb.outer, rb.mid, rb.core, Math.min(1, f * 1.15));
          }
        }
      }

      // Delayed Boss Defeat perimeter mini fibrous cores
      if (b.chainBursts) {
        for (const cb of b.chainBursts) {
          if (b.age > cb.delay) {
            const ccu = clamp01((b.age - cb.delay) / 0.52);
            if (ccu < 1) {
              const alpha = (ccu < 0.08 ? ccu / 0.08 : Math.pow(1 - (ccu - 0.08) / 0.92, 1.45)) * 0.82;
              const spr = getFibrousBurstCore(cb.pal, 0);
              const sz = b.radius * 0.55 * (1.0 + 1.85 * out4(ccu));
              ctx.save();
              ctx.translate(b.x + cb.ox, b.y + cb.oy);
              ctx.rotate(ccu * 0.72);
              ctx.globalAlpha = alpha;
              ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
              ctx.restore();
            }
          }
        }
      }
    }
    ctx.globalAlpha = 1;

    // 2b. Volumetric surging plasma beams (Crosshair, Dragon Wall Laser, Cryo Row Freeze)
    for (let i = 0; i < this.beams.length; i++) {
      this.renderVolumetricBeam(ctx, this.beams[i]);
    }

    // 2c. High-voltage 4-style fractal faceted plasma lightning
    for (let i = 0; i < this.bolts.length; i++) {
      this.renderFractalBolt(ctx, this.bolts[i]);
    }

    // 2d. Curved tapered vortex & splash streaks (bounce wisps, launch surge, turn ready, vacuum pull)
    for (let i = 0; i < this.streaks.length; i++) {
      this.renderCurvedStreak(ctx, this.streaks[i]);
    }

    // 2e. Additive ridged plumes, vapor, snowflakes, optical star glints & tapered spark slashes
    for (let i = 0; i < this.parts.length; i++) {
      const p = this.parts[i];
      if (
        p.kind !== 'plume_pal' &&
        p.kind !== 'vacPlume' &&
        p.kind !== 'vapor_rgb' &&
        p.kind !== 'snowflake' &&
        p.kind !== 'starGlint' &&
        p.kind !== 'sparkSlash'
      ) {
        continue;
      }
      const pl = p.age / p.maxAge;
      const pf = pl < 0.08 ? pl / 0.08 : Math.pow(1 - (pl - 0.08) / 0.92, 1.22);

      if (p.kind === 'plume_pal') {
        const spr = getRidgedPlume(p.pal ?? 'ion', p.v);
        const sz = p.sz * (0.55 + pl * p.grow);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = pf * 0.7;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else if (p.kind === 'vacPlume') {
        const rad = (p.dist0 ?? 60) * Math.pow(1 - pl, 1.45);
        const ang = (p.ang ?? 0) - (p.swirl ?? 2) * pl;
        const spr = getRidgedPlume(p.pal ?? 'ion', p.v);
        const sz = p.sz * (0.35 + 0.75 * (1 - pl));
        ctx.save();
        ctx.translate((p.cx ?? 0) + Math.cos(ang) * rad, (p.cy ?? 0) + Math.sin(ang) * rad);
        ctx.rotate(p.rot + pl * p.vrot);
        ctx.globalAlpha = Math.sin(pl * Math.PI) * 0.66;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else if (p.kind === 'vapor_rgb') {
        const spr = getVaporPlumeRGB(p.accRGB ?? [80, 215, 255], p.corRGB ?? [235, 253, 255], p.v);
        const sz = p.sz * (0.52 + pl * p.grow);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = pf * 0.62;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else if (p.kind === 'snowflake') {
        const spr = getSnowflake(p.hexCol ?? '#38BDF8', '#EAFBFF');
        const sz = p.sz * (0.68 + 0.4 * pf);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, pf * 1.15);
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else if (p.kind === 'starGlint') {
        const spr = getOpticalFlare(p.accRGB ?? [212, 175, 55]);
        const tw = 0.65 + 0.35 * Math.sin(this.elapsed * 22 + i);
        const sz = p.sz * pf * tw;
        ctx.globalAlpha = pf;
        ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      } else if (p.kind === 'sparkSlash') {
        ctx.globalAlpha = 1;
        drawSparkSlash(ctx, p, pf);
      }
    }

    ctx.restore();

    // --- PASS 3: FLOATING POPUPS ---
    for (const p of this.popups) {
      if (!p.active) continue;
      const t = Math.min(1, p.age / p.duration);
      const yOffset = -28 * (1 - (1 - t) * (1 - t));
      const alpha = t < 0.7 ? 1 : (1 - t) / 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = p.bold
        ? '700 13px "JetBrains Mono", monospace'
        : '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
      ctx.fillText(p.text, p.x, p.y + yOffset + 1);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y + yOffset);
      ctx.restore();
    }

    // --- PASS 4: DANGER ZONE CRIMSON BORDER PULSE ---
    if (dangerActive) {
      const pulse = 0.25 + 0.55 * (0.5 - 0.5 * Math.cos(this.dangerPulsePhase * Math.PI * 2));
      ctx.save();
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.rect(BOARD_LEFT + 1, BOARD_TOP - 3, BOARD_WIDTH - 2, BOARD_BOTTOM - BOARD_TOP + 6);
      ctx.stroke();

      const dangerY = BOARD_TOP + DANGER_ROW * ROW_STEP;
      ctx.strokeStyle = `rgba(239, 68, 68, ${pulse * 0.7})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(BOARD_LEFT + 2, dangerY);
      ctx.lineTo(BOARD_RIGHT - 2, dangerY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  private renderCurvedStreak(ctx: CanvasRenderingContext2D, s: CurvedStreak): void {
    if (s.mode === 'inward') {
      if (s.age < s.delay || s.r <= 0.045) return;
      const u = clamp01(s.age / s.maxAge);
      const vn = clamp01(s.r / 1.45);
      const fadeIn = clamp01((s.age - s.delay) / 0.1);
      const fadeInner = clamp01((s.r - 0.045) / 0.12);
      const alpha = Math.min(
        1,
        s.bright * fadeIn * fadeInner * (1 - u * 0.52) * (0.72 + 0.35 * (1 - vn))
      );
      if (alpha < 0.025) return;

      const trailSpan = (0.052 + (1 - vn) * 0.045) * s.tailScale;
      let rCur = s.r;
      let thCur = s.theta;
      const stepDt = trailSpan / (STREAK_PTS - 1);
      for (let k = 0; k < STREAK_PTS; k++) {
        sBufX[k] = s.cx + Math.cos(thCur) * rCur * s.scaleR;
        sBufY[k] = s.cy + Math.sin(thCur) * rCur * s.scaleR;
        const angSp = 1.45 / Math.pow(Math.max(0.14, rCur), 1.18);
        thCur += angSp * s.spinFactor * stepDt;
        rCur += s.inwardSpeed * (0.55 + 0.75 * (1 - Math.min(1, rCur))) * stepDt;
      }

      const colMid = s.colMid ?? s.colOut;
      const col =
        vn < 0.45
          ? lerpRGB(s.colIn, colMid, vn / 0.45)
          : lerpRGB(colMid, s.colOut, (vn - 0.45) / 0.55);
      const headHW = s.w * (0.55 + 0.65 * (1 - vn));
      this.fillTaperedRibbon(ctx, headHW, col, alpha);
      return;
    }

    // Outward curved tapered polygon streak
    const u = s.age / s.maxAge;
    if (u <= 0 || u >= 1) return;
    const al = u < 0.12 ? u / 0.12 : Math.pow(1 - (u - 0.12) / 0.88, 1.35);
    if (al < 0.025) return;

    for (let k = 0; k < STREAK_PTS; k++) {
      const uk = Math.max(0, u - (k / (STREAK_PTS - 1)) * s.tail);
      const rk = s.r0 + (s.rMax - s.r0) * out4(uk);
      const ak = s.ang0 + s.twist * out3(uk);
      sBufX[k] = s.cx + Math.cos(ak) * rk;
      sBufY[k] = s.cy + Math.sin(ak) * rk;
    }
    const col = lerpRGB(s.colIn, s.colOut, Math.min(1, u * 1.15));
    const headHW = s.w * (0.45 + 0.65 * al);
    this.fillTaperedRibbon(ctx, headHW, col, al * 0.92);
  }

  private fillTaperedRibbon(
    ctx: CanvasRenderingContext2D,
    headHW: number,
    col: RGB,
    alpha: number
  ): void {
    ctx.beginPath();
    for (let k = 0; k < STREAK_PTS; k++) {
      const hw = headHW * Math.pow(1 - k / (STREAK_PTS - 1), 1.4);
      const dx = sBufX[Math.min(STREAK_PTS - 1, k + 1)] - sBufX[Math.max(0, k - 1)];
      const dy = sBufY[Math.min(STREAK_PTS - 1, k + 1)] - sBufY[Math.max(0, k - 1)];
      const len = Math.hypot(dx, dy) || 1;
      const vx = sBufX[k] + (-dy / len) * hw;
      const vy = sBufY[k] + (dx / len) * hw;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    for (let k = STREAK_PTS - 2; k >= 0; k--) {
      const hw = headHW * Math.pow(1 - k / (STREAK_PTS - 1), 1.4);
      const dx = sBufX[Math.min(STREAK_PTS - 1, k + 1)] - sBufX[Math.max(0, k - 1)];
      const dy = sBufY[Math.min(STREAK_PTS - 1, k + 1)] - sBufY[Math.max(0, k - 1)];
      const len = Math.hypot(dx, dy) || 1;
      ctx.lineTo(sBufX[k] - (-dy / len) * hw, sBufY[k] - (dx / len) * hw);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${alpha.toFixed(3)})`;
    ctx.fill();
  }

  private renderVolumetricBeam(ctx: CanvasRenderingContext2D, b: VolumetricBeam): void {
    const dx = b.x2 - b.x1;
    const dy = b.y2 - b.y1;
    const L = Math.hypot(dx, dy) || 1;
    const ang = Math.atan2(dy, dx);
    const acc = hexToRgb(b.accentHex);
    const warn = 0.045;
    const k = b.age - warn;

    // 1. Hair-thin surging telegraph laser
    if (k < 0) {
      const u = clamp01(b.age / warn);
      ctx.save();
      ctx.translate(b.x1, b.y1);
      ctx.rotate(ang);
      const grad = ctx.createLinearGradient(0, -8, 0, 8);
      grad.addColorStop(0, `rgba(${acc[0]},${acc[1]},${acc[2]},0)`);
      grad.addColorStop(0.5, `rgba(${acc[0]},${acc[1]},${acc[2]},${(0.45 * u).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${acc[0]},${acc[1]},${acc[2]},0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, -8 * u, L, 16 * u);
      ctx.fillStyle = b.coreHex;
      ctx.globalAlpha = 0.65 * u;
      ctx.fillRect(0, -0.8, L, 1.6);
      ctx.restore();
      return;
    }

    const h = out4(k / 0.055);
    const die = clamp01((k - 0.14) / (b.duration - warn - 0.14));
    const al = 1 - die * die;
    const curL = L * h;
    const endX = b.x1 + dx * h;
    const endY = b.y1 + dy * h;
    const baseW = b.width * (1 - die * 0.72) * (0.92 + 0.12 * Math.sin(b.age * 95));

    ctx.save();
    ctx.translate(b.x1, b.y1);
    ctx.rotate(ang);

    // 2. Wide soft volumetric plasma sheath with feathered tapered ends
    const bloomH = baseW * 2.35;
    const bg = ctx.createLinearGradient(0, -bloomH, 0, bloomH);
    bg.addColorStop(0, `rgba(${acc[0]},${acc[1]},${acc[2]},0)`);
    bg.addColorStop(0.32, `rgba(${acc[0]},${acc[1]},${acc[2]},${(0.28 * al).toFixed(3)})`);
    bg.addColorStop(0.5, `rgba(${acc[0]},${acc[1]},${acc[2]},${(0.74 * al).toFixed(3)})`);
    bg.addColorStop(0.68, `rgba(${acc[0]},${acc[1]},${acc[2]},${(0.28 * al).toFixed(3)})`);
    bg.addColorStop(1, `rgba(${acc[0]},${acc[1]},${acc[2]},0)`);
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.moveTo(0, -bloomH * 0.55);
    ctx.lineTo(Math.max(0, curL - bloomH * 0.75), -bloomH);
    ctx.quadraticCurveTo(curL + bloomH * 0.12, 0, Math.max(0, curL - bloomH * 0.75), bloomH);
    ctx.lineTo(0, bloomH * 0.55);
    ctx.closePath();
    ctx.fill();

    // 3. Two turbulent counter-flowing organic plasma ribbons
    const segs = 26;
    for (let layer = 0; layer < 2; layer++) {
      const top: Array<[number, number]> = [];
      const bot: Array<[number, number]> = [];
      const phase = b.age * (layer === 0 ? 46 : -38) + layer * 2.1;
      const amp = baseW * (layer === 0 ? 0.52 : 0.34);
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const x = u * curL;
        const env =
          Math.sin(Math.min(1, u * 5.0) * Math.PI * 0.5) *
          Math.pow(Math.max(0.05, 1 - Math.pow(u, 3.5)), 0.5);
        const wv = Math.sin(u * 14 - phase) * 0.55 + Math.cos(u * 27 + phase * 1.3) * 0.35;
        const hw = Math.max(0.85, amp * (0.68 + 0.38 * Math.abs(wv)) * env);
        const yc = wv * baseW * 0.22 * env;
        top.push([x, yc - hw]);
        bot.push([x, yc + hw]);
      }
      ctx.beginPath();
      for (let i = 0; i < top.length; i++) {
        if (i === 0) ctx.moveTo(top[i][0], top[i][1]);
        else ctx.lineTo(top[i][0], top[i][1]);
      }
      for (let i = bot.length - 1; i >= 0; i--) {
        ctx.lineTo(bot[i][0], bot[i][1]);
      }
      ctx.closePath();
      ctx.fillStyle = layer === 0 ? b.accentHex : b.coreHex;
      ctx.globalAlpha = al * (layer === 0 ? 0.78 : 0.96);
      ctx.fill();
    }

    // 4. Blazing white-hot pulsing energy packets strictly inside beam length
    ctx.globalAlpha = al * 0.92;
    for (let p = 0; p < 3; p++) {
      const pu = (b.age * 4.2 + p * 0.33) % 1.0;
      const pw = Math.min(curL * 0.28, 28 + 18 * (1 - die));
      const ph = baseW * 0.38;
      const px = pw + pu * Math.max(0, curL - pw * 2);
      const pg = ctx.createLinearGradient(px - pw, 0, px + pw, 0);
      pg.addColorStop(0, 'rgba(255,255,255,0)');
      pg.addColorStop(0.5, 'rgba(255,255,255,1)');
      pg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.ellipse(px, 0, pw, Math.max(1.2, ph), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 5. Crackling fractal arc filaments & mini-forks whipping along the beam
    if (!this.reducedMotion) {
      const j = makeDetRng(b.seed + Math.floor(k / 0.04) * 104729);
      for (let i = 0; i < 2; i++) {
        drawFacetedBolt(
          ctx,
          fractalPath(b.x1, b.y1, endX, endY, j, 7 + j() * 9, 4),
          1.7 * (1 - die * 0.6),
          0.6,
          b.accentHex,
          b.coreHex,
          1,
          al * 0.82,
          0.12 + die * 0.45,
          j
        );
      }
      drawForks(
        ctx,
        fractalPath(b.x1, b.y1, endX, endY, j, 3.5, 3),
        j,
        1.25 * (1 - die * 0.5),
        b.accentHex,
        b.coreHex,
        1,
        al * 0.85,
        4,
        28,
        0
      );
    }
  }

  private renderFractalBolt(ctx: CanvasRenderingContext2D, b: FractalLightning): void {
    const age = b.age;
    const life = b.duration;
    if (age < 0 || age > life) return;

    const step = Math.floor(age / 0.042);
    const reveal = out3(age / 0.065);
    const die = clamp01((age - 0.16) / (life - 0.16));
    const al = 1 - die * die;
    const L = Math.hypot(b.x2 - b.x1, b.y2 - b.y1);
    const r = makeDetRng(b.seed);
    const j = makeDetRng(b.seed + step * 104729);
    const shake = (pts: Array<[number, number]>, m: number): Array<[number, number]> =>
      pts.map((q, i) =>
        i && i < pts.length - 1 ? [q[0] + (j() - 0.5) * m, q[1] + (j() - 0.5) * m] : q
      );

    const d = Math.max(8, L * (0.1 + r() * 0.07));
    const w = (3.4 + r() * 1.1) * b.widthScale * (1 - die * 0.55);
    const gap = die * 0.48;

    if (b.style === 0) {
      // Forked
      const p = shake(fractalPath(b.x1, b.y1, b.x2, b.y2, r, d, 5), 2.0);
      drawFacetedBolt(ctx, p, w, w * 0.5, b.accentHex, b.coreHex, reveal, al, gap, j);
      drawForks(
        ctx,
        p,
        r,
        w * 0.48,
        b.accentHex,
        b.coreHex,
        reveal,
        al * (1 - die * 0.8),
        3 + Math.floor(r() * 2),
        L * 0.3,
        1
      );
    } else if (b.style === 1) {
      // Arc Storm
      const p = shake(fractalPath(b.x1, b.y1, b.x2, b.y2, r, d * 0.72, 5), 1.9);
      drawFacetedBolt(ctx, p, w, w * 0.62, b.accentHex, b.coreHex, reveal, al, gap, j);
      for (let k = 0; k < 2; k++) {
        drawFacetedBolt(
          ctx,
          fractalPath(b.x1, b.y1, b.x2, b.y2, j, d * (1.0 + j() * 1.3), 4),
          1.5,
          0.6,
          b.accentHex,
          b.coreHex,
          reveal,
          al * (0.45 + j() * 0.4),
          gap,
          j
        );
      }
      drawForks(ctx, p, j, 1.3, b.accentHex, b.coreHex, reveal, al * 0.88, 4, L * 0.18, 0);
    } else if (b.style === 2) {
      // Whip (Catmull-Rom surging plasma whip + crackling halo strand)
      const c = fractalPath(b.x1, b.y1, b.x2, b.y2, j, d * 1.15, 3);
      const p: Array<[number, number]> = [];
      for (let i = 0; i < c.length - 1; i++) {
        const s = c[Math.max(0, i - 1)];
        const u = c[i];
        const v = c[i + 1];
        const e = c[Math.min(c.length - 1, i + 2)];
        for (let n = 0; n < 4; n++) {
          const tt = n / 4;
          const tt2 = tt * tt;
          const tt3 = tt2 * tt;
          p.push([
            0.5 *
              (2 * u[0] +
                (v[0] - s[0]) * tt +
                (2 * s[0] - 5 * u[0] + 4 * v[0] - e[0]) * tt2 +
                (3 * u[0] - s[0] - 3 * v[0] + e[0]) * tt3),
            0.5 *
              (2 * u[1] +
                (v[1] - s[1]) * tt +
                (2 * s[1] - 5 * u[1] + 4 * v[1] - e[1]) * tt2 +
                (3 * u[1] - s[1] - 3 * v[1] + e[1]) * tt3),
          ]);
        }
      }
      p.push([b.x2, b.y2]);
      drawFacetedBolt(ctx, p, w * 1.3, w * 1.3, b.accentHex, b.coreHex, reveal, al);
      drawFacetedBolt(
        ctx,
        fractalPath(b.x1, b.y1, b.x2, b.y2, j, d * 0.9, 4),
        1.3,
        0.5,
        b.accentHex,
        b.coreHex,
        reveal,
        al * 0.72,
        gap,
        j
      );
    } else {
      // Twin Zig
      const p = fractalPath(b.x1, b.y1, b.x2, b.y2, r, d * 1.4, 4);
      const q: Array<[number, number]> = p.map((v, i) =>
        i && i < p.length - 1 ? [v[0] + (j() - 0.5) * 18, v[1] + (j() - 0.5) * 18] : v
      );
      drawFacetedBolt(ctx, p, w * 0.95, w * 0.62, b.accentHex, b.coreHex, reveal, al, gap, j);
      drawFacetedBolt(ctx, q, w * 0.62, w * 0.38, b.accentHex, b.coreHex, reveal, al * 0.88, gap, j);
      drawForks(ctx, p, r, w * 0.35, b.accentHex, b.coreHex, reveal, al * 0.82, 3, L * 0.22, 0);
    }
  }
}
