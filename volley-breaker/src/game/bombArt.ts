/**
 * Procedural 3D Glossy Black Lacquered Cast-Iron Bomb with Machined Steel Collar,
 * Braided Hemp Rope Fuse, Flickering Fire Core, and Rhythmic Dim <-> Bright Pulse.
 * Ported directly from glossy-burning-bomb.html and cached once for 60/120 FPS gameplay.
 */

function clamp(v: number, lo = 0, hi = 1): number {
  return v < lo ? lo : v > hi ? hi : v;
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

function fbm2(x: number, y: number): number {
  return (
    vnoise2(x, y) * 0.52 +
    vnoise2(x * 2.05 + 11.3, y * 2.05 + 5.7) * 0.28 +
    vnoise2(x * 4.12 + 23.1, y * 4.12 + 17.4) * 0.14 +
    vnoise2(x * 8.2 + 4.9, y * 8.2 + 31.2) * 0.06
  );
}

let cachedBombSprite: HTMLCanvasElement | null = null;
let cachedEmberCore: HTMLCanvasElement | null = null;

function getBombSphereSprite(): HTMLCanvasElement {
  if (cachedBombSprite) return cachedBombSprite;
  const sz = 160;
  const c = document.createElement('canvas');
  c.width = sz;
  c.height = sz;
  const g = c.getContext('2d');
  if (!g) return c;

  const img = g.createImageData(sz, sz);
  const d = img.data;
  const half = sz * 0.5;
  const rad = sz * 0.48;

  const norm3 = (x: number, y: number, z: number): [number, number, number] => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  const L1 = norm3(-0.56, -0.58, 0.59);
  const L2 = norm3(0.74, 0.18, 0.65);
  const L3 = norm3(-0.18, 0.86, 0.48);

  for (let py = 0; py < sz; py++) {
    for (let px = 0; px < sz; px++) {
      const dx = (px - half) / rad;
      const dy = (py - half) / rad;
      const r2 = dx * dx + dy * dy;
      if (r2 >= 1.0) continue;
      const r = Math.sqrt(r2);
      const nz0 = Math.sqrt(Math.max(0, 1 - r2));

      const n1 = fbm2(dx * 16 + 4.1, dy * 16 + 7.3) - 0.5;
      const n2 = fbm2(dx * 16 + 19.2, dy * 16 + 2.6) - 0.5;
      const [nx, ny, nz] = norm3(dx + n1 * 0.022, dy + n2 * 0.022, nz0);

      const ndotv = clamp(nz);
      const rx = 2 * ndotv * nx;
      const ry = 2 * ndotv * ny;
      const rz = 2 * ndotv * nz - 1;

      const fresnel = 0.065 + 0.935 * Math.pow(1 - ndotv, 4.2);

      const diff1 = Math.max(0, nx * L1[0] + ny * L1[1] + nz * L1[2]);
      let R = 4 + diff1 * 16;
      let G = 5 + diff1 * 18;
      let B = 8 + diff1 * 24;

      const kDot = Math.max(0, rx * L1[0] + ry * L1[1] + rz * L1[2]);
      const softbox = clamp((kDot - 0.8) / 0.11);
      const softboxSmooth = softbox * softbox * (3 - 2 * softbox);
      const broadSheen = Math.pow(kDot, 12) * 0.34;
      const pinSpec = Math.pow(kDot, 140) * 1.15;

      const sDot = Math.max(0, rx * L2[0] + ry * L2[1] + rz * L2[2]);
      const sideStrip = clamp((sDot - 0.88) / 0.08);
      const sideSmooth =
        sideStrip * sideStrip * (3 - 2 * sideStrip) * 0.52 + Math.pow(sDot, 18) * 0.18;

      const horizBand =
        Math.exp(-Math.pow((ry + 0.12) * 6.5, 2)) * clamp(rz * 0.6 + 0.5) * 0.22;

      const fDot = Math.max(0, nx * L3[0] + ny * L3[1] + nz * L3[2]);
      const floorBounce = Math.pow(fDot, 3.0) * 0.14;

      const env =
        (softboxSmooth * 0.92 + broadSheen + sideSmooth + horizBand) *
          (0.28 + 0.72 * fresnel) +
        pinSpec;

      R += env * 238 + fresnel * 42 + floorBounce * 38;
      G += env * 244 + fresnel * 48 + floorBounce * 46;
      B += env * 255 + fresnel * 60 + floorBounce * 60;

      const edgeAA = r > 0.975 ? (1.0 - r) / 0.025 : 1.0;
      const idx = (py * sz + px) * 4;
      d[idx] = clamp(R, 0, 255) | 0;
      d[idx + 1] = clamp(G, 0, 255) | 0;
      d[idx + 2] = clamp(B, 0, 255) | 0;
      d[idx + 3] = clamp(edgeAA * 255, 0, 255) | 0;
    }
  }
  g.putImageData(img, 0, 0);
  cachedBombSprite = c;
  return c;
}

function getEmberCoreSprite(): HTMLCanvasElement {
  if (cachedEmberCore) return cachedEmberCore;
  const sz = 64;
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
      if (r >= 1) continue;
      const core = Math.exp(-r * r * 20.0);
      const mid = Math.exp(-r * r * 5.2) * 0.85;
      const a = clamp(core + mid);
      const w = Math.pow(core, 0.72);
      const idx = (y * sz + x) * 4;
      d[idx] = clamp(255 * (1 - w) + 255 * w, 0, 255) | 0;
      d[idx + 1] = clamp(128 * (1 - w) + 252 * w, 0, 255) | 0;
      d[idx + 2] = clamp(18 * (1 - w) + 225 * w, 0, 255) | 0;
      d[idx + 3] = (a * 255) | 0;
    }
  }
  g.putImageData(img, 0, 0);
  cachedEmberCore = c;
  return c;
}

function evalFusePt(u: number, bx: number, by: number, sc: number): [number, number] {
  const p0: [number, number] = [bx + 30 * sc, by - 118 * sc];
  const p1: [number, number] = [bx + 62 * sc, by - 178 * sc];
  const p2: [number, number] = [bx + 128 * sc, by - 196 * sc];
  const p3: [number, number] = [bx + 154 * sc, by - 152 * sc];
  const m = 1 - u;
  const x =
    m * m * m * p0[0] +
    3 * m * m * u * p1[0] +
    3 * m * u * u * p2[0] +
    u * u * u * p3[0];
  const y =
    m * m * m * p0[1] +
    3 * m * m * u * p1[1] +
    3 * m * u * u * p2[1] +
    u * u * u * p3[1];
  return [x, y];
}

/**
 * Draws the animated glossy black bomb with machined steel collar, braided rope fuse,
 * crackling sparks, and rhythmic dim <-> bright pulse centered at (0, 0) inside a brick cell.
 */
export function drawGlossyBombBrick(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  seed: number
): void {
  const bombSprite = getBombSphereSprite();
  const emberCore = getEmberCoreSprite();

  const minDim = Math.min(width, height);
  const sc = minDim / 315;
  const bx = -minDim * 0.06;
  const by = minDim * 0.13;

  const phase = timeSec + (seed % 97) * 0.17;
  const pulseWave = 0.5 + 0.5 * Math.sin(phase * 3.8);
  const bombBright = 0.56 + 0.44 * Math.pow(pulseWave, 0.85);
  const fireFlicker = 0.86 + 0.14 * Math.sin(phase * 42) * Math.cos(phase * 27);

  ctx.save();

  // Whole bomb assembly with rhythmic Dim <-> Bright modulation
  ctx.save();
  ctx.globalAlpha = bombBright;

  // 1. Glossy 3D black lacquered sphere
  const bSize = 250 * sc;
  ctx.drawImage(bombSprite, bx - bSize * 0.5, by - bSize * 0.5, bSize, bSize);

  // Specular boost & warm firelight reflection inside sphere
  if (pulseWave > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    ctx.arc(bx, by, bSize * 0.478, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalAlpha = pulseWave * 0.46;
    ctx.drawImage(bombSprite, bx - bSize * 0.5, by - bSize * 0.5, bSize, bSize);
    const fg = ctx.createRadialGradient(
      bx + 76 * sc,
      by - 78 * sc,
      4 * sc,
      bx + 68 * sc,
      by - 70 * sc,
      118 * sc
    );
    fg.addColorStop(0.0, `rgba(255,155,42,${(0.58 * fireFlicker * bombBright).toFixed(3)})`);
    fg.addColorStop(0.45, `rgba(255,82,14,${(0.24 * fireFlicker * bombBright).toFixed(3)})`);
    fg.addColorStop(1.0, 'rgba(255,40,0,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = fg;
    ctx.fillRect(bx - bSize * 0.5, by - bSize * 0.5, bSize, bSize);
    ctx.restore();
  }

  // 2. Machined brushed-steel fuse collar
  ctx.save();
  ctx.translate(bx + 26 * sc, by - 110 * sc);
  ctx.rotate(0.24);
  ctx.scale(sc, sc);

  const capGrad = ctx.createLinearGradient(-28, 0, 28, 0);
  capGrad.addColorStop(0.0, '#10141c');
  capGrad.addColorStop(0.2, '#5a6578');
  capGrad.addColorStop(0.36, '#b8c4d6');
  capGrad.addColorStop(0.5, '#2e3645');
  capGrad.addColorStop(0.76, '#141923');
  capGrad.addColorStop(0.92, '#4a5568');
  capGrad.addColorStop(1.0, '#0a0d13');
  ctx.fillStyle = capGrad;
  ctx.beginPath();
  ctx.moveTo(-26, -12);
  ctx.lineTo(-30, 12);
  ctx.quadraticCurveTo(0, 22, 30, 12);
  ctx.lineTo(26, -12);
  ctx.closePath();
  ctx.fill();

  const topGrad = ctx.createLinearGradient(-26, -14, 26, -10);
  topGrad.addColorStop(0, '#384152');
  topGrad.addColorStop(0.35, '#dce4f0');
  topGrad.addColorStop(0.7, '#222834');
  topGrad.addColorStop(1, '#586478');
  ctx.fillStyle = topGrad;
  ctx.beginPath();
  ctx.ellipse(0, -12, 26, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#050608';
  ctx.beginPath();
  ctx.ellipse(0, -12, 13, 4.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3. Braided hemp rope fuse ("surriii")
  const segs = 14;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segs; i++) {
    pts.push(evalFusePt(i / segs, bx, by, sc));
  }
  const ropeW = Math.max(2.1, 11.5 * sc);

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#24170c';
  ctx.lineWidth = ropeW;
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.stroke();

  for (let i = 0; i < segs; i++) {
    const u = i / segs;
    const a = pts[i];
    const b = pts[i + 1];
    const mx = (a[0] + b[0]) * 0.5;
    const my = (a[1] + b[1]) * 0.5;
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const charT = clamp((u - 0.76) / 0.24);
    const rCol = Math.round(176 * (1 - charT) + (charT > 0.65 ? 255 * (charT - 0.65) * 2.8 : 26));
    const gCol = Math.round(138 * (1 - charT) + (charT > 0.72 ? 120 * (charT - 0.72) * 3.0 : 18));
    const bCol = Math.round(88 * (1 - charT) + 12);

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang + 0.52);
    ctx.fillStyle = `rgb(${clamp(rCol, 0, 255) | 0},${clamp(gCol, 0, 255) | 0},${clamp(bCol, 0, 255) | 0})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, ropeW * 0.58, ropeW * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 4. Sizzling fuse-tip ember core + crackling deterministic micro-sparks
  const tip = pts[pts.length - 1];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const coreSz = (56 + 16 * fireFlicker + 10 * pulseWave) * sc;
  ctx.globalAlpha = 0.96;
  ctx.drawImage(emberCore, tip[0] - coreSz * 0.5, tip[1] - coreSz * 0.5, coreSz, coreSz);

  // Flickering 4-point flame star at tip
  const flR = (15 + 5 * fireFlicker) * sc;
  ctx.fillStyle = 'rgba(255,252,224,0.92)';
  ctx.beginPath();
  ctx.moveTo(tip[0] - flR * 1.15, tip[1]);
  ctx.quadraticCurveTo(tip[0], tip[1] - flR * 0.28, tip[0] + flR * 1.15, tip[1]);
  ctx.quadraticCurveTo(tip[0], tip[1] + flR * 0.28, tip[0] - flR * 1.15, tip[1]);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(tip[0], tip[1] - flR * 1.35);
  ctx.quadraticCurveTo(tip[0] + flR * 0.28, tip[1], tip[0], tip[1] + flR * 0.9);
  ctx.quadraticCurveTo(tip[0] - flR * 0.28, tip[1], tip[0], tip[1] - flR * 1.35);
  ctx.fill();

  // 6 animated crackling spark needles radiating cleanly from the burning fuse tip
  for (let k = 0; k < 6; k++) {
    const cycle = (phase * 3.4 + k * 0.167 + (seed % 11) * 0.09) % 1;
    const ang = k * 1.047 + Math.sin(seed + k * 2.1) * 0.55 + Math.floor(phase * 3.4 + k) * 0.7;
    const dist = (4 + cycle * 42) * sc;
    const grav = cycle * cycle * 24 * sc;
    const sx = tip[0] + Math.cos(ang) * dist;
    const sy = tip[1] + Math.sin(ang) * dist + grav;
    const alpha = Math.max(0, 1 - cycle);
    const tail = (10 + alpha * 14) * sc;
    ctx.strokeStyle =
      k % 3 === 0
        ? `rgba(255,253,224,${alpha.toFixed(2)})`
        : k % 3 === 1
        ? `rgba(255,198,58,${alpha.toFixed(2)})`
        : `rgba(255,112,24,${alpha.toFixed(2)})`;
    ctx.lineWidth = Math.max(0.9, 1.8 * sc * alpha);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - Math.cos(ang) * tail, sy - Math.sin(ang) * tail - grav * 0.25);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}
