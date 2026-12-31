import { DEFAULT_TRAIL_ID, TRAIL_STYLES_META } from './config';
import { getPackARunner } from './trailPackA';
import { getPackBRunner } from './trailPackB';
import type { TrailPackRunner, TrailPathNode, TrailSimState } from './trailTypes';
import type { TrailStyleId } from './types';

function createInitialState(packId: string, orbR: number): TrailSimState {
  return {
    x: 0,
    y: 0,
    vx: 380,
    vy: 0,
    visAngle: 0,
    orbR,
    time: 0,
    distAccum: 0,
    emitAccum: 0,
    path: [],
    parts: [],
    anchors: [],
    clones: [],
    flashes: [],
    activeId: packId,
  };
}

export class BallTrail {
  public styleId: TrailStyleId;
  public detached = false;

  private pack: 'A' | 'B';
  private packId: string;
  private runner: TrailPackRunner;
  private sim: TrailSimState;
  private initialized = false;
  private customOrbR: number | null = null;

  constructor(styleId: TrailStyleId) {
    const meta = TRAIL_STYLES_META[styleId] ?? TRAIL_STYLES_META[DEFAULT_TRAIL_ID];
    this.styleId = meta.id;
    this.pack = meta.pack;
    this.packId = meta.packId;
    this.runner = meta.pack === 'A' ? getPackARunner() : getPackBRunner();
    this.sim = createInitialState(this.packId, 16.5);
  }

  public get path(): TrailPathNode[] {
    return this.sim.path;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  public get parts(): any[] {
    return this.sim.parts;
  }

  public setOrbRadius(r: number | null): void {
    this.customOrbR = r;
    if (r !== null) {
      this.sim.orbR = r;
    }
  }

  public setStyle(styleId: TrailStyleId): void {
    const meta = TRAIL_STYLES_META[styleId] ?? TRAIL_STYLES_META[DEFAULT_TRAIL_ID];
    if (this.styleId === meta.id) return;
    this.styleId = meta.id;
    this.pack = meta.pack;
    this.packId = meta.packId;
    this.runner = meta.pack === 'A' ? getPackARunner() : getPackBRunner();
    this.sim.activeId = this.packId;
    this.sim.parts.length = 0;
    this.sim.anchors.length = 0;
    this.sim.clones.length = 0;
    this.sim.flashes.length = 0;
  }

  public reset(): void {
    const orbR = this.customOrbR ?? 16.5;
    this.sim = createInitialState(this.packId, orbR);
    this.initialized = false;
    this.detached = false;
  }

  public recordCorner(px: number, py: number): void {
    if (!this.initialized) {
      this.sim.x = px;
      this.sim.y = py;
      this.initialized = true;
      return;
    }
    const dx = px - this.sim.x;
    const dy = py - this.sim.y;
    const d = Math.hypot(dx, dy);
    const tx = d > 0.01 ? dx / d : Math.cos(this.sim.visAngle);
    const ty = d > 0.01 ? dy / d : Math.sin(this.sim.visAngle);
    this.sim.distAccum += Math.min(d, 120);
    this.sim.path.push({
      x: px,
      y: py,
      tx,
      ty,
      nx: -ty,
      ny: tx,
      age: 0,
      dist: this.sim.distAccum,
      spd: Math.hypot(this.sim.vx, this.sim.vy),
    });
    this.runner.recordBounce(this.sim, this.packId, px, py);
    this.sim.x = px;
    this.sim.y = py;
  }

  public update(
    px: number,
    py: number,
    dt: number,
    densityScale = 1,
    maxParticles = 140
  ): void {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    this.sim.time += clampedDt;

    if (!this.detached) {
      if (!this.initialized) {
        this.sim.x = px;
        this.sim.y = py;
        this.sim.vx = 0;
        this.sim.vy = -380;
        this.sim.visAngle = -Math.PI * 0.5;
        this.sim.path.push({
          x: px,
          y: py,
          tx: 0,
          ty: -1,
          nx: 1,
          ny: 0,
          age: 0,
          dist: 0,
          spd: 380,
        });
        this.initialized = true;
      } else {
        const moveDx = px - this.sim.x;
        const moveDy = py - this.sim.y;
        const moveDist = Math.hypot(moveDx, moveDy);

        // Ignore large teleport jumps (e.g., Warp Tunnel wall wrap)
        if (moveDist > 260) {
          this.sim.path.length = 0;
          this.sim.x = px;
          this.sim.y = py;
        } else if (moveDist > 0.05) {
          this.sim.vx = moveDx / clampedDt;
          this.sim.vy = moveDy / clampedDt;
          const spd = Math.hypot(this.sim.vx, this.sim.vy);
          const tx = moveDx / moveDist;
          const ty = moveDy / moveDist;
          const nx = -ty;
          const ny = tx;

          let dAng = Math.atan2(ty, tx) - this.sim.visAngle;
          while (dAng > Math.PI) dAng -= Math.PI * 2;
          while (dAng < -Math.PI) dAng += Math.PI * 2;
          this.sim.visAngle += dAng * Math.min(1, clampedDt * 28);

          const sm = Math.max(0.55, Math.min(2.4, spd / 385));
          const emitStride = Math.max(4.5, 6.2 / Math.max(0.22, densityScale));
          this.sim.distAccum += moveDist;
          this.sim.emitAccum += moveDist;

          let emitted = 0;
          while (this.sim.emitAccum >= emitStride && emitted < 8) {
            this.sim.emitAccum -= emitStride;
            const backFrac = this.sim.emitAccum / Math.max(0.001, moveDist);
            const ex = px - moveDx * backFrac;
            const ey = py - moveDy * backFrac;
            this.runner.emit(this.sim, this.packId, ex, ey, tx, ty, nx, ny, spd, sm);
            emitted++;
          }
          if (this.sim.emitAccum > emitStride * 2) {
            this.sim.emitAccum = 0;
          }

          const prev = this.sim.path.length > 0 ? this.sim.path[this.sim.path.length - 1] : null;
          const stepD = prev ? Math.hypot(px - prev.x, py - prev.y) : 999;
          if (stepD >= 4.2) {
            this.sim.path.push({
              x: px,
              y: py,
              tx,
              ty,
              nx,
              ny,
              age: 0,
              dist: this.sim.distAccum,
              spd,
            });
          } else if (prev) {
            prev.x = px;
            prev.y = py;
            prev.tx = tx;
            prev.ty = ty;
            prev.nx = nx;
            prev.ny = ny;
          }

          this.sim.x = px;
          this.sim.y = py;
        }
      }
    }

    // Age & prune spline path history
    const ageMult = this.detached ? 1.85 : 1.0;
    const maxAge = this.detached ? 0.34 : 0.46;
    const maxLen = Math.min(340, 145 + this.sim.orbR * 8.5);
    for (let i = this.sim.path.length - 1; i >= 0; i--) {
      this.sim.path[i].age += clampedDt * ageMult;
    }
    const minKeep = this.detached ? 0 : 2;
    while (
      this.sim.path.length > minKeep &&
      (this.sim.path[0].age > maxAge || this.sim.distAccum - this.sim.path[0].dist > maxLen)
    ) {
      this.sim.path.shift();
    }
    if (!this.detached && this.sim.path.length > 0) {
      const last = this.sim.path[this.sim.path.length - 1];
      last.x = this.sim.x;
      last.y = this.sim.y;
    }

    // Step world-space particles & anchors
    this.runner.stepParticles(this.sim, clampedDt, maxParticles);
  }

  public draw(ctx: CanvasRenderingContext2D, showHead = false, scale = 1): void {
    const drawR = this.customOrbR ?? Math.max(7, Math.min(30, 12.2 * scale));
    this.sim.orbR = drawR;
    if (
      this.sim.path.length < 2 &&
      this.sim.parts.length === 0 &&
      this.sim.anchors.length === 0 &&
      this.sim.clones.length === 0 &&
      this.sim.flashes.length === 0 &&
      (!showHead || this.detached)
    ) {
      return;
    }
    this.runner.draw(this.sim, this.packId, ctx, showHead, this.detached, drawR);
  }

  public isDone(): boolean {
    return (
      this.sim.path.length <= 1 &&
      this.sim.parts.length === 0 &&
      this.sim.anchors.length === 0 &&
      this.sim.clones.length === 0 &&
      this.sim.flashes.length === 0
    );
  }
}

// Cached static thumbnail snapshots so 98-trail grids scroll at a locked 60 FPS
const trailThumbCache = new Map<string, HTMLCanvasElement>();

export function getTrailThumbnailSnapshot(
  styleId: TrailStyleId,
  width: number,
  height: number
): HTMLCanvasElement | null {
  const key = `${styleId}_${width}x${height}`;
  const cached = trailThumbCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#07090F';
  ctx.fillRect(0, 0, width, height);

  const trail = new BallTrail(styleId);
  const previewR = Math.max(6.5, Math.min(11, height * 0.19));
  trail.setOrbRadius(previewR);

  // Smooth horizontal sweep from left to right with slight wave for lush showcase
  const steps = 36;
  const dt = 0.016;
  const xStart = width * 0.08;
  const xEnd = width * 0.80;
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const px = xStart + (xEnd - xStart) * f;
    const py = height * 0.5 + Math.sin(f * Math.PI * 1.45) * (height * 0.12);
    trail.update(px, py, dt, 1.25, 110);
  }
  trail.draw(ctx, true, previewR / 12.2);

  trailThumbCache.set(key, canvas);
  return canvas;
}
