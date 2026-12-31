import type { BallSkinId } from './types';

export type CanvasVfxOrbCode =
  | '11'
  | '16'
  | '19'
  | '22'
  | '24'
  | '26'
  | '27'
  | '28'
  | '29'
  | '30'
  | '32'
  | '35'
  | '38'
  | '39'
  | '41';

export const CANVAS_VFX_ORB_MAP: Partial<Record<BallSkinId, CanvasVfxOrbCode>> = {
  ruby_sphere: '11',
  electric_core: '16',
  emerald_aurora: '19',
  radial_tendril: '22',
  crimson_ember: '24',
  iridescent_lattice: '26',
  glacial_neural: '27',
  crimson_circuit: '28',
  number_matrix: '29',
  breathing_dot: '30',
  starburst_tunnel: '32',
  emerald_wind: '35',
  dual_polarity: '38',
  halftone_earth: '39',
  white_ring: '41',
};

interface FibPoint {
  x: number;
  y: number;
  z: number;
  h: number;
  p: number;
  s: number;
  dx: number;
  dy: number;
  dz: number;
}

interface VolPoint {
  x: number;
  y: number;
  z: number;
  rad: number;
  h: number;
  p: number;
  s: number;
}

interface RingPoint {
  a: number;
  off: number;
  phi: number;
  spd: number;
  s: number;
  b: number;
}

interface TunnelPoint {
  life: number;
  a: number;
  spd: number;
  s: number;
  h: number;
  p: number;
}

interface DigitPoint extends FibPoint {
  ch: string;
}

interface CircuitPath {
  pts: Array<[number, number, number]>;
  phase: number;
  spd: number;
}

/**
 * Optical-Bloom Canvas 2D Engine for the 15 particle, ring, matrix, circuit & neural orbs.
 * Renders onto a transparent buffer so orbs composite cleanly over the dark obsidian-navy board.
 */
class OrbCanvasVfxEngine {
  private seed = 987654321;
  private spriteCache: Record<string, HTMLCanvasElement> = {};
  private initialized = false;

  private FIB_3200: FibPoint[] = [];
  private FIB_2400: FibPoint[] = [];
  private FIB_1600: FibPoint[] = [];
  private FIB_650: FibPoint[] = [];
  private FIB_320: FibPoint[] = [];
  private FIB_180: FibPoint[] = [];
  private VOL_1500: VolPoint[] = [];
  private RING_3600: RingPoint[] = [];
  private TUNNEL_650: TunnelPoint[] = [];
  private DIGITS_620: DigitPoint[] = [];
  private NEURAL_EDGES: Array<[number, number, number]> = [];
  private CIRCUIT_PATHS: CircuitPath[] = [];

  private rand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private fibSphere(n: number): FibPoint[] {
    const pts: FibPoint[] = [];
    const ga = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const th = ga * i;
      pts.push({
        x: Math.cos(th) * r,
        y,
        z: Math.sin(th) * r,
        h: this.rand(),
        p: this.rand() * Math.PI * 2,
        s: 0.65 + this.rand() * 1.05,
        dx: (this.rand() - 0.5) * 2,
        dy: (this.rand() - 0.5) * 2,
        dz: (this.rand() - 0.5) * 2,
      });
    }
    for (let i = pts.length - 1; i > 0; i--) {
      const j = (this.rand() * (i + 1)) | 0;
      const tmp = pts[i];
      pts[i] = pts[j];
      pts[j] = tmp;
    }
    return pts;
  }

  private ensureInit(): void {
    if (this.initialized) return;
    this.initialized = true;

    this.FIB_3200 = this.fibSphere(3200);
    this.FIB_2400 = this.fibSphere(2400);
    this.FIB_1600 = this.fibSphere(1600);
    this.FIB_650 = this.fibSphere(650);
    this.FIB_320 = this.fibSphere(320);
    this.FIB_180 = this.fibSphere(180);

    this.VOL_1500 = Array.from({ length: 1500 }, () => {
      const u = this.rand() * 2 - 1;
      const a = this.rand() * Math.PI * 2;
      const rr = Math.sqrt(1 - u * u);
      const rad = Math.cbrt(this.rand());
      return {
        x: Math.cos(a) * rr,
        y: u,
        z: Math.sin(a) * rr,
        rad,
        h: this.rand(),
        p: this.rand() * Math.PI * 2,
        s: 0.65 + this.rand() * 1.35,
      };
    });

    this.RING_3600 = Array.from({ length: 3600 }, () => {
      const a = this.rand() * Math.PI * 2;
      const gOff = (this.rand() + this.rand() + this.rand() - 1.5) * 0.16;
      return {
        a,
        off: gOff,
        phi: this.rand() * Math.PI * 2,
        spd: 0.24 + this.rand() * 0.58,
        s: 0.6 + this.rand() * 1.35,
        b: 0.45 + this.rand() * 0.55,
      };
    });

    this.TUNNEL_650 = Array.from({ length: 650 }, (_, i) => ({
      life: i / 650,
      a: this.rand() * Math.PI * 2,
      spd: 0.24 + this.rand() * 0.36,
      s: 1.4 + this.rand() * 3.0,
      h: this.rand(),
      p: this.rand() * Math.PI * 2,
    }));

    this.DIGITS_620 = this.fibSphere(620).map((pt, i) => ({
      ...pt,
      ch: String((i * 7 + 3) % 10),
    }));

    for (let i = 0; i < this.FIB_320.length; i++) {
      const a = this.FIB_320[i];
      for (let j = i + 1; j < this.FIB_320.length; j++) {
        const b = this.FIB_320[j];
        const d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
        if (d < 0.28) this.NEURAL_EDGES.push([i, j, d]);
      }
    }

    for (let b = 0; b < 105; b++) {
      const start = this.FIB_320[(b * 3) % this.FIB_320.length];
      let x = start.x;
      let y = start.y;
      let z = start.z;
      const pts: Array<[number, number, number]> = [[x, y, z]];
      let dirX = this.rand() - 0.5;
      let dirY = this.rand() - 0.5;
      let dirZ = this.rand() - 0.5;
      for (let s = 0; s < 10; s++) {
        dirX += (this.rand() - 0.5) * 0.95;
        dirY += (this.rand() - 0.5) * 0.95;
        dirZ += (this.rand() - 0.5) * 0.95;
        const dl = Math.hypot(dirX, dirY, dirZ) || 1;
        x += (dirX / dl) * 0.15;
        y += (dirY / dl) * 0.15;
        z += (dirZ / dl) * 0.15;
        const nl = Math.hypot(x, y, z) || 1;
        x /= nl;
        y /= nl;
        z /= nl;
        pts.push([x, y, z]);
      }
      this.CIRCUIT_PATHS.push({
        pts,
        phase: this.rand() * Math.PI * 2,
        spd: 2.2 + this.rand() * 4.2,
      });
    }
  }

  private getGlowSprite(key: string, r: number, g: number, b: number, hot = 0.55): HTMLCanvasElement {
    const existing = this.spriteCache[key];
    if (existing) return existing;
    const sz = 32;
    const off = document.createElement('canvas');
    off.width = sz;
    off.height = sz;
    const octx = off.getContext('2d');
    if (octx) {
      const hr = Math.round(r + (255 - r) * hot);
      const hg = Math.round(g + (255 - g) * hot);
      const hb = Math.round(b + (255 - b) * hot);
      const grad = octx.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0.0, `rgba(${hr},${hg},${hb},1.0)`);
      grad.addColorStop(0.22, `rgba(${hr},${hg},${hb},0.88)`);
      grad.addColorStop(0.48, `rgba(${r},${g},${b},0.38)`);
      grad.addColorStop(0.76, `rgba(${r},${g},${b},0.08)`);
      grad.addColorStop(1.0, `rgba(${r},${g},${b},0.0)`);
      octx.fillStyle = grad;
      octx.fillRect(0, 0, sz, sz);
    }
    this.spriteCache[key] = off;
    return off;
  }

  private rot3(x: number, y: number, z: number, ry: number, rx: number): [number, number, number] {
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const x1 = x * cy - z * sy;
    const z1 = x * sy + z * cy;
    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    return [x1, y * cx - z1 * sx, y * sx + z1 * cx];
  }

  private earthLand(x: number, y: number, z: number): number {
    const c1 = Math.exp(-((x - 0.55) ** 2 + (y - 0.28) ** 2 + (z - 0.72) ** 2) * 3.2);
    const c2 = Math.exp(-((x + 0.65) ** 2 + (y - 0.22) ** 2 + (z + 0.48) ** 2) * 2.6);
    const c3 = Math.exp(-((x + 0.25) ** 2 + (y + 0.18) ** 2 + (z + 0.85) ** 2) * 4.4);
    const c4 = Math.exp(-((x - 0.38) ** 2 + (y + 0.42) ** 2 + (z - 0.65) ** 2) * 4.8);
    const c5 = Math.exp(-((x + 0.72) ** 2 + (y + 0.45) ** 2 + (z - 0.38) ** 2) * 5.2);
    const detail =
      Math.sin(x * 7.5 + y * 5.2) * Math.cos(z * 6.8 - y * 4.1) * 0.18 +
      Math.sin(x * 14.0 - z * 11.0) * 0.08;
    return c1 + c2 + c3 + c4 + c5 + detail;
  }

  public render(
    code: CanvasVfxOrbCode,
    ctx: CanvasRenderingContext2D,
    t: number,
    w: number,
    h: number
  ): void {
    this.ensureInit();

    const cx = w * 0.5;
    const cy = h * 0.5;
    const R = Math.min(w, h) * 0.38;
    // Smart LOD step so small Armory thumbnails & gameplay buffers render at silky 60+ FPS
    const step = w <= 96 ? 4 : w <= 160 ? 2 : 1;
    const sizeBoost = step === 4 ? 1.75 : step === 2 ? 1.32 : 1.0;
    const rScale = (R / 170) * sizeBoost;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark translucent core backing for crisp silhouette contrast on the glass-brick board
    if (code !== '41' && code !== '22') {
      const coreBack = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 1.02);
      coreBack.addColorStop(0.0, 'rgba(4, 7, 15, 0.84)');
      coreBack.addColorStop(0.84, 'rgba(4, 7, 15, 0.62)');
      coreBack.addColorStop(1.0, 'rgba(4, 7, 15, 0.0)');
      ctx.fillStyle = coreBack;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.02, 0, Math.PI * 2);
      ctx.fill();
    }

    if (code === '11') {
      ctx.globalCompositeOperation = 'lighter';
      const sp = this.getGlowSprite('11r', 255, 36, 118, 0.58);
      for (let i = 0; i < this.VOL_1500.length; i += step) {
        const p = this.VOL_1500[i];
        const [x, y, z] = this.rot3(p.x * p.rad, p.y * p.rad, p.z * p.rad, t * 0.38, t * 0.16);
        const depth = 0.28 + 0.72 * (z * 0.5 + 0.5);
        const tw = 0.48 + 0.52 * Math.sin(t * 7.5 + p.p * 2);
        const sz = (3.8 + p.s * 4.8) * depth * rScale;
        ctx.globalAlpha = depth * tw * 0.96;
        ctx.drawImage(sp, cx + x * R - sz * 0.5, cy + y * R - sz * 0.5, sz, sz);
      }
    } else if (code === '16') {
      ctx.globalCompositeOperation = 'lighter';
      const spBlue = this.getGlowSprite('16b', 46, 124, 255, 0.45);
      const spIce = this.getGlowSprite('16i', 142, 212, 255, 0.75);

      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.15);
      core.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
      core.addColorStop(0.16, 'rgba(220, 240, 255, 0.92)');
      core.addColorStop(0.38, 'rgba(72, 138, 255, 0.52)');
      core.addColorStop(0.74, 'rgba(24, 66, 224, 0.16)');
      core.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.15, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 1400; i += step) {
        const p = this.VOL_1500[i];
        const rr = 0.22 + 0.76 * p.rad;
        const [x, y, z] = this.rot3(
          p.x * rr,
          p.y * rr,
          p.z * rr,
          t * (0.55 + (1 - rr) * 0.5),
          t * 0.28
        );
        const depth = 0.25 + 0.75 * (z * 0.5 + 0.5);
        const tw = 0.5 + 0.5 * Math.sin(t * 9 + p.p);
        const sz = (3.8 + p.s * 5.2) * depth * rScale;
        ctx.globalAlpha = depth * tw * 0.85;
        ctx.drawImage(
          rr < 0.55 ? spIce : spBlue,
          cx + x * R - sz * 0.5,
          cy + y * R - sz * 0.5,
          sz,
          sz
        );
      }
    } else if (code === '19') {
      ctx.globalCompositeOperation = 'lighter';
      const spEm = this.getGlowSprite('19e', 88, 232, 168, 0.45);
      const pulse = 0.85 + 0.15 * Math.sin(t * 2.4);

      const topG = ctx.createRadialGradient(cx, cy - R * 0.98, 0, cx, cy - R * 0.98, R * 0.58);
      topG.addColorStop(0.0, `rgba(235, 255, 245, ${(0.92 * pulse).toFixed(3)})`);
      topG.addColorStop(0.28, `rgba(110, 245, 185, ${(0.58 * pulse).toFixed(3)})`);
      topG.addColorStop(0.65, 'rgba(32, 160, 110, 0.14)');
      topG.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = topG;
      ctx.beginPath();
      ctx.arc(cx, cy - R * 0.98, R * 0.58, 0, Math.PI * 2);
      ctx.fill();

      const botG = ctx.createRadialGradient(cx, cy + R * 0.98, 0, cx, cy + R * 0.98, R * 0.52);
      botG.addColorStop(0.0, `rgba(210, 255, 235, ${(0.75 * pulse).toFixed(3)})`);
      botG.addColorStop(0.32, `rgba(82, 224, 164, ${(0.45 * pulse).toFixed(3)})`);
      botG.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = botG;
      ctx.beginPath();
      ctx.arc(cx, cy + R * 0.98, R * 0.52, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < this.FIB_2400.length; i += step) {
        const p = this.FIB_2400[i];
        const [x, y, z] = this.rot3(
          p.x,
          p.y,
          p.z,
          t * 0.28 + Math.sin(p.y * 3 + t * 0.8) * 0.35,
          0.1
        );
        const rim = Math.pow(1 - Math.abs(z), 1.35);
        const polarBoost = Math.pow(Math.abs(y), 3.0) * 0.85;
        const tw = 0.55 + 0.45 * Math.sin(t * 5.5 + p.p);
        const a = Math.min(1, (0.14 + 0.78 * rim + polarBoost) * tw);
        const sz = (3.2 + p.s * 3.8 + polarBoost * 4.5) * rScale;
        ctx.globalAlpha = a * 0.84;
        ctx.drawImage(spEm, cx + x * R - sz * 0.5, cy + y * R - sz * 0.5, sz, sz);
      }
    } else if (code === '22') {
      ctx.globalCompositeOperation = 'lighter';
      const spW = this.getGlowSprite('22w', 255, 255, 255, 0.95);
      const twist = Math.sin(t * 1.15) * 1.65;
      const breath = 0.89 + 0.11 * Math.cos(t * 2.3);
      const s22 = w <= 96 ? 2 : 1;

      for (let i = 0; i < this.FIB_180.length; i += s22) {
        const p = this.FIB_180[i];
        const [xTip, yTip, zTip] = this.rot3(p.x, p.y, p.z, t * 0.32 + twist * 0.85, 0.25);
        const [xMid, yMid] = this.rot3(
          p.x * 0.52,
          p.y * 0.52,
          p.z * 0.52,
          t * 0.32 + twist * 0.22,
          0.25
        );
        const depth = 0.28 + 0.72 * (zTip * 0.5 + 0.5);
        const tx = cx + xTip * R * breath;
        const ty = cy + yTip * R * breath;
        const mx = cx + xMid * R * breath;
        const my = cy + yMid * R * breath;

        ctx.strokeStyle = `rgba(242, 248, 255, ${(depth * 0.55).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, 1.15 * depth * (R / 170) * (s22 > 1 ? 1.3 : 1));
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.quadraticCurveTo(mx, my, tx, ty);
        ctx.stroke();

        const sz = (5.4 + 4.8 * depth) * (R / 170) * (s22 > 1 ? 1.35 : 1);
        ctx.globalAlpha = depth;
        ctx.drawImage(spW, tx - sz * 0.5, ty - sz * 0.5, sz, sz);
      }
      ctx.globalAlpha = 1;
    } else if (code === '24') {
      ctx.globalCompositeOperation = 'lighter';
      const spRed = this.getGlowSprite('24r', 250, 32, 22, 0.38);
      for (let i = 0; i < this.FIB_2400.length; i += step) {
        const p = this.FIB_2400[i];
        const [x, y, z] = this.rot3(p.x, p.y, p.z, t * 0.26, 0.16);
        const rim = Math.pow(1 - Math.abs(z), 1.42);
        const tw = 0.65 + 0.35 * Math.sin(t * 5 + p.p);
        const a = (0.14 + 0.9 * rim) * tw;
        const sz = (3.4 + p.s * 3.4) * rScale;
        ctx.globalAlpha = Math.min(1, a * 0.94);
        ctx.drawImage(spRed, cx + x * R - sz * 0.5, cy + y * R - sz * 0.5, sz, sz);
      }
    } else if (code === '26') {
      ctx.globalCompositeOperation = 'lighter';
      const s26 = w <= 96 ? 2 : 1;
      for (let i = 0; i < this.FIB_650.length; i += s26) {
        const p = this.FIB_650[i];
        const [x, y, z] = this.rot3(p.x, p.y, p.z, t * 0.42, 0.32);
        if (z < -0.18) continue;
        const depth = Math.max(0, (z + 0.18) / 1.18);
        const hue = (((t * 42 + p.y * 130 + p.x * 110) % 360) + 360) % 360;
        const rad = Math.max(0.85, (0.9 + 2.3 * Math.pow(depth, 0.8)) * (R / 170) * (s26 > 1 ? 1.4 : 1));
        ctx.fillStyle = `hsla(${hue | 0}, 82%, 74%, ${(0.18 + 0.82 * depth).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(cx + x * R, cy + y * R, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (code === '27') {
      ctx.globalCompositeOperation = 'lighter';
      const spIce = this.getGlowSprite('27i', 148, 218, 255, 0.65);
      const proj: Array<[number, number, number]> = new Array(this.FIB_320.length);
      for (let i = 0; i < this.FIB_320.length; i++) {
        const p = this.FIB_320[i];
        const [x, y, z] = this.rot3(p.x, p.y, p.z, t * 0.32, t * 0.12);
        const wob = 1 + 0.055 * Math.sin(t * 2.4 + p.p);
        proj[i] = [cx + x * R * wob, cy + y * R * wob, z];
      }
      ctx.lineWidth = Math.max(0.6, 0.85 * (R / 120));
      const edgeStep = w <= 96 ? 3 : 1;
      for (let e = 0; e < this.NEURAL_EDGES.length; e += edgeStep) {
        const [i, j] = this.NEURAL_EDGES[e];
        const a = proj[i];
        const b = proj[j];
        const depth = 0.15 + 0.85 * ((a[2] + b[2]) * 0.25 + 0.5);
        const rim = 1 - Math.abs((a[2] + b[2]) * 0.5) * 0.45;
        ctx.strokeStyle = `rgba(136, 206, 245, ${(depth * rim * 0.36).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
      }
      for (let i = 0; i < 1100; i += step) {
        const p = this.FIB_1600[i];
        const [x, y, z] = this.rot3(p.x, p.y, p.z, t * 0.32, t * 0.12);
        const wob = 0.94 + 0.1 * Math.sin(t * 2.8 + p.p);
        const depth = 0.22 + 0.78 * (z * 0.5 + 0.5);
        const sz = (3.4 + p.s * 3.8) * depth * rScale;
        ctx.globalAlpha = depth * (0.55 + 0.45 * Math.sin(t * 7 + p.p)) * 0.88;
        ctx.drawImage(spIce, cx + x * R * wob - sz * 0.5, cy + y * R * wob - sz * 0.5, sz, sz);
      }
    } else if (code === '28') {
      ctx.globalCompositeOperation = 'lighter';
      const spRed = this.getGlowSprite('28r', 255, 34, 42, 0.7);
      ctx.strokeStyle = 'rgba(245, 22, 36, 0.45)';
      ctx.lineWidth = Math.max(1.8, 5 * (R / 170));
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 96, 92, 0.65)';
      ctx.lineWidth = Math.max(0.8, 1.6 * (R / 170));
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();

      ctx.lineJoin = 'miter';
      const pStep = w <= 96 ? 3 : 1;
      for (let i = 0; i < this.CIRCUIT_PATHS.length; i += pStep) {
        const cp = this.CIRCUIT_PATHS[i];
        const flash = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * cp.spd + cp.phase), 1.4);
        const pts2 = cp.pts.map(([x, y, z]) => {
          const [rx, ry, rz] = this.rot3(x, y, z, t * 0.45, 0.26);
          return [cx + rx * R, cy + ry * R, rz] as [number, number, number];
        });
        const avgZ = pts2[4][2];
        const depth = 0.28 + 0.72 * (avgZ * 0.5 + 0.5);
        const a = depth * flash;

        ctx.strokeStyle = `rgba(255, 24, 34, ${(a * 0.62).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.4, 4.6 * depth * (R / 170));
        ctx.beginPath();
        pts2.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 138, 126, ${Math.min(1, a * 1.1).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, 1.55 * depth * (R / 170));
        ctx.stroke();

        const tip = pts2[pts2.length - 1];
        const sz = 9.0 * depth * flash * (R / 170) * (pStep > 1 ? 1.4 : 1);
        ctx.globalAlpha = Math.min(1, a);
        ctx.drawImage(spRed, tip[0] - sz * 0.5, tip[1] - sz * 0.5, sz, sz);
      }
      ctx.globalAlpha = 1;
    } else if (code === '29') {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const baseFont = Math.max(6, R * 0.14);
      const dStep = w <= 96 ? 6 : w <= 160 ? 3 : 2;
      for (let i = 0; i < this.DIGITS_620.length; i += dStep) {
        const p = this.DIGITS_620[i];
        const [x, y, z] = this.rot3(p.x, p.y, p.z, t * 0.42, 0.24 * Math.sin(t * 0.3));
        const depth = 0.16 + 0.84 * Math.pow(z * 0.5 + 0.5, 1.3);
        const fSz = Math.max(5, (baseFont * (0.65 + 0.55 * depth)) | 0);
        ctx.font = `700 ${fSz}px ui-monospace, SFMono-Regular, monospace`;
        ctx.fillStyle = `rgba(245, 248, 255, ${depth.toFixed(3)})`;
        ctx.fillText(p.ch, cx + x * R, cy + y * R);
      }
    } else if (code === '30') {
      const rows = w <= 96 ? 12 : 18;
      const colScale = w <= 96 ? 22 : 34;
      for (let r = 1; r < rows; r++) {
        const lat = (r / rows - 0.5) * Math.PI;
        const cols = Math.max(6, Math.round(Math.cos(lat) * colScale));
        for (let c = 0; c < cols; c++) {
          const lon = (c / cols) * Math.PI * 2 + t * 0.48;
          const x0 = Math.cos(lat) * Math.cos(lon);
          const y0 = Math.sin(lat);
          const z0 = Math.cos(lat) * Math.sin(lon);
          const [x, y, z] = this.rot3(x0, y0, z0, 0, 0.24);
          const depth = 0.18 + 0.82 * Math.pow(z * 0.5 + 0.5, 1.15);
          const wave = 0.66 + 0.34 * Math.sin(lat * 4.4 - t * 3.2);
          const dotR = Math.max(0.7, (1.25 + 2.65 * depth * wave) * (R / 170) * (w <= 96 ? 1.5 : 1.1));
          ctx.fillStyle = `rgba(255, 255, 255, ${depth.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx + x * R, cy + y * R, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (code === '32') {
      ctx.globalCompositeOperation = 'lighter';
      const spW = this.getGlowSprite('32w', 208, 224, 255, 0.85);
      const bg = ctx.createRadialGradient(cx, cy, R * 0.05, cx, cy, R * 1.05);
      bg.addColorStop(0.0, 'rgba(32, 46, 118, 0.65)');
      bg.addColorStop(0.55, 'rgba(78, 102, 198, 0.38)');
      bg.addColorStop(0.88, 'rgba(130, 152, 232, 0.16)');
      bg.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.05, 0, Math.PI * 2);
      ctx.fill();

      const tStep = w <= 96 ? 3 : 1;
      for (let i = 0; i < this.TUNNEL_650.length; i += tStep) {
        const sp = this.TUNNEL_650[i];
        const p = (sp.life + t * sp.spd) % 1;
        const rr = R * (0.08 + Math.pow(p, 0.62) * 0.92);
        const a = sp.a + t * 0.15;
        const alpha = Math.sin(p * Math.PI) * (0.55 + 0.45 * Math.sin(t * 7 + sp.p));
        const sz = (3.5 + sp.s * 3.2) * (0.35 + p * 0.95) * (R / 170) * (tStep > 1 ? 1.4 : 1);
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.drawImage(spW, cx + Math.cos(a) * rr - sz * 0.5, cy + Math.sin(a) * rr - sz * 0.5, sz, sz);
      }
    } else if (code === '35') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      const wStep = w <= 96 ? 2 : 1;
      for (let i = 0; i < 560; i += wStep) {
        const p = this.FIB_650[i];
        const [x0, y0, z0] = this.rot3(p.x, p.y, p.z, t * 0.95, 0.24);
        const [x1, y1] = this.rot3(p.x, p.y, p.z, t * 0.95 - 0.2, 0.24);
        const rim = Math.pow(1 - Math.abs(z0), 1.45);
        if (rim < 0.1) continue;
        const a = rim * (0.5 + 0.5 * (z0 * 0.5 + 0.5));
        ctx.strokeStyle = `rgba(34, 250, 136, ${Math.min(1, a * 0.95).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.8, (1.25 + 1.55 * rim) * (R / 170) * (wStep > 1 ? 1.45 : 1.1));
        ctx.beginPath();
        ctx.moveTo(cx + x0 * R, cy + y0 * R);
        ctx.lineTo(cx + x1 * R, cy + y1 * R);
        ctx.stroke();
      }
    } else if (code === '38') {
      ctx.globalCompositeOperation = 'lighter';
      const spBlue = this.getGlowSprite('38b', 58, 138, 255, 0.45);
      const spPink = this.getGlowSprite('38p', 255, 42, 232, 0.65);

      for (let i = 0; i < this.FIB_2400.length; i += step) {
        const p = this.FIB_2400[i];
        const [x, y, z] = this.rot3(p.x, p.y, p.z, t * 0.36 + p.y * 0.25, 0.16);
        const rim = Math.pow(1 - Math.abs(z), 1.45);
        const crackle = 1 + 0.038 * Math.sin(p.p * 3 + t * 6.5) * rim;
        const px = cx + x * R * crackle;
        const py = cy + y * R * crackle;
        const isEdge = rim > 0.64;
        const sz = (isEdge ? 5.2 + p.s * 5.2 : 3.2 + p.s * 3.0) * rScale;
        ctx.globalAlpha = Math.min(1, (0.12 + rim * 0.92) * (0.65 + 0.35 * Math.sin(t * 7 + p.p)));
        ctx.drawImage(isEdge ? spPink : spBlue, px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
    } else if (code === '39') {
      const bg = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.05, cx, cy, R);
      bg.addColorStop(0.0, 'rgba(24, 62, 138, 0.72)');
      bg.addColorStop(0.75, 'rgba(10, 28, 78, 0.52)');
      bg.addColorStop(1.0, 'rgba(0,0,0,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < this.FIB_3200.length; i += step) {
        const p = this.FIB_3200[i];
        const [x, y, z] = this.rot3(p.x, p.y, p.z, t * 0.42, 0.28);
        if (z < -0.05) continue;
        const depth = Math.pow(Math.max(0, (z + 0.05) / 1.05), 0.68);
        const sun = Math.max(0.32, -x * 0.42 - y * 0.25 + z * 0.87);
        const land = this.earthLand(p.x, p.y, p.z);
        const isIce = Math.abs(p.y) > 0.82;
        const isLand = land > 0.46;
        const isDesert = isLand && Math.abs(p.y) < 0.38 && land > 0.72;

        if (isIce) ctx.fillStyle = `rgba(242, 250, 255, ${Math.min(1, depth * sun * 1.15).toFixed(3)})`;
        else if (isDesert) ctx.fillStyle = `rgba(226, 200, 140, ${Math.min(1, depth * sun * 1.15).toFixed(3)})`;
        else if (isLand) ctx.fillStyle = `rgba(124, 212, 108, ${Math.min(1, depth * sun * 1.15).toFixed(3)})`;
        else ctx.fillStyle = `rgba(58, 128, 245, ${Math.min(1, depth * sun * 0.82).toFixed(3)})`;

        const rad = Math.max(0.75, (isLand || isIce ? 2.05 : 1.25) * (0.55 + 0.55 * depth) * rScale);
        ctx.beginPath();
        ctx.arc(cx + x * R, cy + y * R, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(84, 168, 255, 0.38)';
      ctx.lineWidth = Math.max(1.2, 2.6 * (R / 170));
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
    } else if (code === '41') {
      ctx.globalCompositeOperation = 'lighter';
      const spW = this.getGlowSprite('41w', 255, 255, 255, 0.96);
      const rStep = step === 4 ? 5 : step === 2 ? 2 : 1;
      for (let i = 0; i < this.RING_3600.length; i += rStep) {
        const p = this.RING_3600[i];
        const ang = p.a + t * p.spd;
        const rad = R * (0.74 + p.off * (0.85 + 0.22 * Math.cos(p.phi + t * 2.4)));
        const x = cx + Math.cos(ang) * rad;
        const y = cy + Math.sin(ang) * rad;
        const tw = 0.52 + 0.48 * Math.sin(t * 7.5 + p.phi);
        const sz = (2.3 + p.s * 2.7) * rScale;
        ctx.globalAlpha = Math.min(1, p.b * tw * 1.15);
        ctx.drawImage(spW, x - sz * 0.5, y - sz * 0.5, sz, sz);
      }
    }

    ctx.restore();
  }
}

export const orbCanvasVfx = new OrbCanvasVfxEngine();
