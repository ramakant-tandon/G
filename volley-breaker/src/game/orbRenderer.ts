import { BALL_SKINS } from './config';
import { CANVAS_VFX_ORB_MAP, orbCanvasVfx } from './orbCanvasVfx';
import {
  CUSTOM_GL_BODIES,
  CUSTOM_GL_HEADER,
  ORB_VERTEX_SHADER,
  PLANET_FRAGMENT_SHADER,
  PLANET_ORB_PARAMS,
} from './orbShaders';
import type { BallSkinId } from './types';

interface PlanetProgramState {
  program: WebGLProgram;
  aPos: number;
  uRes: WebGLUniformLocation | null;
  uPlanet: WebGLUniformLocation | null;
  uRadius: WebGLUniformLocation | null;
  uRotY: WebGLUniformLocation | null;
  uFlow: WebGLUniformLocation | null;
  uTiltZ: WebGLUniformLocation | null;
  uTiltX: WebGLUniformLocation | null;
}

interface CustomProgramState {
  program: WebGLProgram;
  aPos: number;
  uRes: WebGLUniformLocation | null;
  uTime: WebGLUniformLocation | null;
}

class SharedOrbWebGLRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private quadBuf: WebGLBuffer | null = null;
  private vertShader: WebGLShader | null = null;
  private planetProg: PlanetProgramState | null = null;
  private customProgs = new Map<BallSkinId, CustomProgramState | null>();
  private failed = false;

  private ensureContext(sizePx: number): WebGLRenderingContext | null {
    if (this.failed) return null;
    if (!this.canvas) {
      if (typeof document === 'undefined') {
        this.failed = true;
        return null;
      }
      this.canvas = document.createElement('canvas');
      this.canvas.width = sizePx;
      this.canvas.height = sizePx;
      const gl = this.canvas.getContext('webgl', {
        alpha: true,
        antialias: true,
        premultipliedAlpha: true,
        preserveDrawingBuffer: true,
      });
      if (!gl) {
        this.failed = true;
        return null;
      }
      this.gl = gl;

      const vs = gl.createShader(gl.VERTEX_SHADER);
      if (!vs) {
        this.failed = true;
        return null;
      }
      gl.shaderSource(vs, ORB_VERTEX_SHADER);
      gl.compileShader(vs);
      if (!gl.getShaderParameter(vs, gl.COMPILE_STATUS)) {
        this.failed = true;
        return null;
      }
      this.vertShader = vs;

      const buf = gl.createBuffer();
      if (!buf) {
        this.failed = true;
        return null;
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );
      this.quadBuf = buf;
    }

    const gl = this.gl;
    if (!gl || !this.canvas) return null;
    if (this.canvas.width !== sizePx || this.canvas.height !== sizePx) {
      this.canvas.width = sizePx;
      this.canvas.height = sizePx;
    }
    gl.viewport(0, 0, sizePx, sizePx);
    return gl;
  }

  private compileFragProgram(gl: WebGLRenderingContext, fragSrc: string): WebGLProgram | null {
    if (!this.vertShader) return null;
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    if (!fs) return null;
    gl.shaderSource(fs, fragSrc);
    gl.compileShader(fs);
    if (!gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
      gl.deleteShader(fs);
      return null;
    }
    const prog = gl.createProgram();
    if (!prog) {
      gl.deleteShader(fs);
      return null;
    }
    gl.attachShader(prog, this.vertShader);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  private getPlanetProgram(gl: WebGLRenderingContext): PlanetProgramState | null {
    if (this.planetProg) return this.planetProg;
    const program = this.compileFragProgram(gl, PLANET_FRAGMENT_SHADER);
    if (!program) return null;
    this.planetProg = {
      program,
      aPos: gl.getAttribLocation(program, 'a_pos'),
      uRes: gl.getUniformLocation(program, 'u_res'),
      uPlanet: gl.getUniformLocation(program, 'u_planet'),
      uRadius: gl.getUniformLocation(program, 'u_radius'),
      uRotY: gl.getUniformLocation(program, 'u_rotY'),
      uFlow: gl.getUniformLocation(program, 'u_flow'),
      uTiltZ: gl.getUniformLocation(program, 'u_tiltZ'),
      uTiltX: gl.getUniformLocation(program, 'u_tiltX'),
    };
    return this.planetProg;
  }

  private getCustomProgram(gl: WebGLRenderingContext, skinId: BallSkinId): CustomProgramState | null {
    if (this.customProgs.has(skinId)) {
      return this.customProgs.get(skinId) ?? null;
    }
    const body = CUSTOM_GL_BODIES[skinId];
    if (!body) {
      this.customProgs.set(skinId, null);
      return null;
    }
    const program = this.compileFragProgram(gl, `${CUSTOM_GL_HEADER}\n${body}`);
    if (!program) {
      this.customProgs.set(skinId, null);
      return null;
    }
    const state: CustomProgramState = {
      program,
      aPos: gl.getAttribLocation(program, 'a_pos'),
      uRes: gl.getUniformLocation(program, 'u_res'),
      uTime: gl.getUniformLocation(program, 'u_time'),
    };
    this.customProgs.set(skinId, state);
    return state;
  }

  public renderToCanvas(
    skinId: BallSkinId,
    timeSec: number,
    spinAngle: number,
    sizePx: number
  ): HTMLCanvasElement | null {
    const gl = this.ensureContext(sizePx);
    if (!gl || !this.canvas || !this.quadBuf) return null;

    const planet = PLANET_ORB_PARAMS[skinId];
    if (planet) {
      const prog = this.getPlanetProgram(gl);
      if (!prog) return null;
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog.program);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.enableVertexAttribArray(prog.aPos);
      gl.vertexAttribPointer(prog.aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(prog.uRes, sizePx, sizePx);
      gl.uniform1f(prog.uPlanet, planet.planetIndex);
      gl.uniform1f(prog.uRadius, planet.radius);
      gl.uniform1f(prog.uRotY, 0.7 + timeSec * planet.spinRate * 1.45 + spinAngle * 0.25);
      gl.uniform1f(prog.uFlow, timeSec * 1.15);
      gl.uniform1f(prog.uTiltZ, planet.tiltZ);
      gl.uniform1f(prog.uTiltX, planet.tiltX);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return this.canvas;
    }

    const custom = this.getCustomProgram(gl, skinId);
    if (!custom) return null;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(custom.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(custom.aPos);
    gl.vertexAttribPointer(custom.aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(custom.uRes, sizePx, sizePx);
    gl.uniform1f(custom.uTime, timeSec + spinAngle * 0.08);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    return this.canvas;
  }
}

const sharedWebGL = new SharedOrbWebGLRenderer();
let sharedVfxCanvas: HTMLCanvasElement | null = null;
let sharedVfxCtx: CanvasRenderingContext2D | null = null;

function renderCanvasVfxToOffscreen(
  skinId: BallSkinId,
  timeSec: number,
  sizePx: number
): HTMLCanvasElement | null {
  const code = CANVAS_VFX_ORB_MAP[skinId];
  if (!code || typeof document === 'undefined') return null;
  if (!sharedVfxCanvas) {
    sharedVfxCanvas = document.createElement('canvas');
    sharedVfxCtx = sharedVfxCanvas.getContext('2d');
  }
  if (!sharedVfxCanvas || !sharedVfxCtx) return null;
  if (sharedVfxCanvas.width !== sizePx || sharedVfxCanvas.height !== sizePx) {
    sharedVfxCanvas.width = sizePx;
    sharedVfxCanvas.height = sizePx;
  }
  orbCanvasVfx.render(code, sharedVfxCtx, timeSec, sizePx, sizePx);
  return sharedVfxCanvas;
}

function drawFallbackOrb(
  ctx: CanvasRenderingContext2D,
  skinId: BallSkinId,
  visualRadius: number
): void {
  const cfg = BALL_SKINS[skinId];
  const g = ctx.createRadialGradient(
    -visualRadius * 0.3,
    -visualRadius * 0.3,
    visualRadius * 0.1,
    0,
    0,
    visualRadius
  );
  g.addColorStop(0, cfg.accentColor);
  g.addColorStop(0.5, cfg.primaryColor);
  g.addColorStop(1, cfg.secondaryColor);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, visualRadius, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Draw any of the 48 animated orbs centered at (0, 0) on the target 2D context.
 */
export function drawOrbAtOrigin(
  ctx: CanvasRenderingContext2D,
  skinId: BallSkinId,
  visualRadius: number,
  timeSec: number,
  spinAngle: number,
  resolutionPx = 128
): void {
  const clampedRes = Math.max(48, Math.min(256, Math.round(resolutionPx)));
  // Saturn & Uranus have wide planetary rings so give them slightly larger draw span
  const spanFactor =
    skinId === 'saturn'
      ? 3.7
      : skinId === 'uranus' || skinId === 'eclipse_ring' || skinId === 'golden_flame'
      ? 3.25
      : skinId === 'solar_flare' || skinId === 'white_ring'
      ? 3.15
      : 2.9;

  const drawSpan = visualRadius * spanFactor;

  if (CANVAS_VFX_ORB_MAP[skinId]) {
    const off = renderCanvasVfxToOffscreen(skinId, timeSec, clampedRes);
    if (off) {
      ctx.drawImage(off, -drawSpan * 0.5, -drawSpan * 0.5, drawSpan, drawSpan);
      return;
    }
  } else {
    const off = sharedWebGL.renderToCanvas(skinId, timeSec, spinAngle, clampedRes);
    if (off) {
      ctx.drawImage(off, -drawSpan * 0.5, -drawSpan * 0.5, drawSpan, drawSpan);
      return;
    }
  }

  drawFallbackOrb(ctx, skinId, visualRadius);
}

// Cached static thumbnails for crisp instant 48-orb grid browsing in Armory & Drawer
const thumbnailCache = new Map<string, HTMLCanvasElement>();

export function getOrbThumbnailSnapshot(skinId: BallSkinId, sizePx = 96): HTMLCanvasElement | null {
  const key = `${skinId}_${sizePx}`;
  const existing = thumbnailCache.get(key);
  if (existing) return existing;
  if (typeof document === 'undefined') return null;

  const c = document.createElement('canvas');
  c.width = sizePx;
  c.height = sizePx;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  ctx.save();
  ctx.translate(sizePx / 2, sizePx / 2);
  drawOrbAtOrigin(ctx, skinId, sizePx * 0.3, 2.4, 0.9, sizePx);
  ctx.restore();

  thumbnailCache.set(key, c);
  return c;
}

/**
 * Single-frame offscreen orb stamper: renders the active equipped/trial orb ONCE per
 * animation frame and blits it onto every in-flight ball for locked 60/120 FPS gameplay.
 */
export class LiveOrbBuffer {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D | null;
  private readonly size = 180;
  private currentSkin: BallSkinId = 'sun';

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    this.ctx = this.canvas.getContext('2d');
  }

  public prepareFrame(skinId: BallSkinId, timeSec: number, spinAngle: number): void {
    this.currentSkin = skinId;
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.clearRect(0, 0, this.size, this.size);
    ctx.save();
    ctx.translate(this.size / 2, this.size / 2);
    // Render orb at normalized radius 50 inside the 180x180 canvas
    drawOrbAtOrigin(ctx, skinId, 50, timeSec, spinAngle, this.size);
    ctx.restore();
  }

  public drawStamped(ctx: CanvasRenderingContext2D, visualRadius: number): void {
    const drawSpan = (this.size / 50) * visualRadius;
    ctx.drawImage(this.canvas, -drawSpan / 2, -drawSpan / 2, drawSpan, drawSpan);
  }

  public getSkin(): BallSkinId {
    return this.currentSkin;
  }
}

export const sharedOrbBuffer = new LiveOrbBuffer();
