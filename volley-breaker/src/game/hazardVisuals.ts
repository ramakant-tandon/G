/**
 * Procedural HTML5 Canvas renderer for the Upright Standing Spiral Vortex Portal
 * used by the Black Hole Singularity power-up (10-point curved tapered polygon streaks
 * in violet-silver abyss + pure pitch-black event horizon throat).
 */

function makeRng(seedInit: number): () => number {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function lerpColor(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    (a[0] + (b[0] - a[0]) * t) | 0,
    (a[1] + (b[1] - a[1]) * t) | 0,
    (a[2] + (b[2] - a[2]) * t) | 0,
  ];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

interface VortexParticle {
  r: number;
  theta: number;
  inwardSpeed: number;
  spinFactor: number;
  tailScale: number;
  width: number;
  bright: number;
  twinklePhase: number;
}

const BH_HORIZON = 0.23;
const BH_COUNT = 340;
const TRAIL_PTS = 10;
const tBufX = new Float32Array(TRAIL_PTS);
const tBufY = new Float32Array(TRAIL_PTS);

let vortexParticles: VortexParticle[] | null = null;
let vortexLastTime = 0;
const vortexRand = makeRng(73918245 + 13 * 99173);

function ensureVortex(): VortexParticle[] {
  if (vortexParticles) return vortexParticles;
  const list: VortexParticle[] = [];
  for (let i = 0; i < BH_COUNT; i++) {
    const bias = Math.pow(vortexRand(), 0.74);
    const r = BH_HORIZON + bias * (1.0 - BH_HORIZON);
    const armOffset = (i % 7) * ((Math.PI * 2) / 7);
    const theta =
      vortexRand() < 0.6
        ? armOffset - r * 3.2 + (vortexRand() - 0.5) * 0.75
        : vortexRand() * Math.PI * 2;
    list.push({
      r,
      theta,
      inwardSpeed: 0.14 + vortexRand() * 0.125,
      spinFactor: 0.88 + vortexRand() * 0.28,
      tailScale: 0.75 + vortexRand() * 0.85,
      width: 0.72 + vortexRand() * 1.42,
      bright: 0.45 + vortexRand() * 0.55,
      twinklePhase: vortexRand() * Math.PI * 2,
    });
  }
  vortexParticles = list;
  return list;
}

function bhAngSpeed(r: number): number {
  return 0.62 / Math.pow(Math.max(0.11, r), 1.24);
}

function bhRadPull(r: number, base: number): number {
  return base * (0.42 + 0.58 * Math.pow(BH_HORIZON / Math.max(BH_HORIZON, r), 0.75));
}

export function drawVortexBlackHole(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  timeSec: number
): void {
  const particles = ensureVortex();
  const dt = Math.max(0, Math.min(0.05, timeSec - vortexLastTime));
  vortexLastTime = timeSec;

  const maxR = Math.max(54, radius * 1.04);
  const scalePx = maxR / 170;

  // Violet-silver abyss theme (matches 13_black_hole_vortex_portal)
  const colInner: [number, number, number] = [250, 244, 255];
  const colMid: [number, number, number] = [182, 110, 255];
  const colOuter: [number, number, number] = [76, 28, 184];

  ctx.save();

  // 1. Subtle soft violet abyss rim haze right outside the upright event horizon (NO stroked circles)
  const rimGrad = ctx.createRadialGradient(
    cx,
    cy,
    maxR * (BH_HORIZON * 0.82),
    cx,
    cy,
    maxR * (BH_HORIZON * 3.1)
  );
  rimGrad.addColorStop(0.0, 'rgba(0,0,0,0)');
  rimGrad.addColorStop(0.22, 'rgba(168,85,247,0.38)');
  rimGrad.addColorStop(0.55, 'rgba(109,40,217,0.14)');
  rimGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * (BH_HORIZON * 3.1), 0, Math.PI * 2);
  ctx.fill();

  // 2. Long silky 10-point curved tapered polygon spiral streaks (100% upright scaleY = 1.0)
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (dt > 0) {
      p.theta -= bhAngSpeed(p.r) * p.spinFactor * dt;
      p.r -= bhRadPull(p.r, p.inwardSpeed) * dt;
      if (p.r <= BH_HORIZON * 0.94) {
        p.r = 0.96 + vortexRand() * 0.06;
        p.theta = vortexRand() * Math.PI * 2;
      }
    }

    const u = clamp01((p.r - BH_HORIZON) / (1.0 - BH_HORIZON));
    const fadeOuter = Math.pow(Math.max(0, 1 - u), 0.58) * Math.min(1, (1.02 - p.r) / 0.14);
    const fadeInner = clamp01((p.r - BH_HORIZON * 0.94) / 0.045);
    const alpha = Math.min(
      1,
      p.bright *
        fadeOuter *
        fadeInner *
        (0.85 + 0.15 * Math.sin(timeSec * 5.0 + p.twinklePhase)) *
        (0.76 + 0.34 * (1 - u))
    );
    if (alpha < 0.025) continue;

    // Long sweeping curved arc span
    const trailSpan = (0.19 + (1 - u) * 0.14) * p.tailScale;
    let rCur = p.r;
    let thCur = p.theta;
    const stepDt = trailSpan / (TRAIL_PTS - 1);
    for (let k = 0; k < TRAIL_PTS; k++) {
      tBufX[k] = cx + Math.cos(thCur) * rCur * maxR;
      tBufY[k] = cy + Math.sin(thCur) * rCur * maxR;
      thCur += bhAngSpeed(rCur) * p.spinFactor * stepDt;
      rCur += bhRadPull(rCur, p.inwardSpeed) * stepDt;
    }

    const col =
      u < 0.42
        ? lerpColor(colInner, colMid, u / 0.42)
        : lerpColor(colMid, colOuter, (u - 0.42) / 0.58);
    const headHalfW = Math.max(0.55, p.width * scalePx * (0.55 + 0.55 * (1 - u)));

    ctx.beginPath();
    for (let k = 0; k < TRAIL_PTS; k++) {
      const hw = headHalfW * Math.pow(1 - k / (TRAIL_PTS - 1), 1.35);
      const dx = tBufX[Math.min(TRAIL_PTS - 1, k + 1)] - tBufX[Math.max(0, k - 1)];
      const dy = tBufY[Math.min(TRAIL_PTS - 1, k + 1)] - tBufY[Math.max(0, k - 1)];
      const len = Math.hypot(dx, dy) || 1;
      const vx = tBufX[k] + (-dy / len) * hw;
      const vy = tBufY[k] + (dx / len) * hw;
      if (k === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    for (let k = TRAIL_PTS - 2; k >= 0; k--) {
      const hw = headHalfW * Math.pow(1 - k / (TRAIL_PTS - 1), 1.35);
      const dx = tBufX[Math.min(TRAIL_PTS - 1, k + 1)] - tBufX[Math.max(0, k - 1)];
      const dy = tBufY[Math.min(TRAIL_PTS - 1, k + 1)] - tBufY[Math.max(0, k - 1)];
      const len = Math.hypot(dx, dy) || 1;
      ctx.lineTo(tBufX[k] - (-dy / len) * hw, tBufY[k] - (dx / len) * hw);
    }
    ctx.closePath();
    ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${alpha.toFixed(3)})`;
    ctx.fill();
  }

  // 3. Pure Pitch-Black Upright Event Horizon Throat
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const holeR = maxR * BH_HORIZON;
  const holeGrad = ctx.createRadialGradient(cx, cy, holeR * 0.76, cx, cy, holeR * 1.1);
  holeGrad.addColorStop(0.0, 'rgba(0,0,0,1)');
  holeGrad.addColorStop(0.76, 'rgba(0,0,0,0.99)');
  holeGrad.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = holeGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, holeR * 1.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
