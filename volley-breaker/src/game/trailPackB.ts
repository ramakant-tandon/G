// @ts-nocheck
import type { TrailPackRunner, TrailSimState } from './trailTypes';

let cachedPackB: TrailPackRunner | null = null;

function createPackBRunner(): TrailPackRunner {
  let rng = 246813579;
  function rand() { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; }
  function hash2(x, y) {
    const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }
  function vnoise2(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
    return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
  }
  function fbm2(x, y) {
    return vnoise2(x, y) * 0.52 + vnoise2(x * 2.05 + 13.7, y * 2.05 + 7.1) * 0.28 +
           vnoise2(x * 4.13 + 31.2, y * 4.13 + 19.4) * 0.14 + vnoise2(x * 8.21 + 5.9, y * 8.21 + 43.3) * 0.06;
  }
  function curlVel(x, y, t) {
    const s = 0.0085, e = 0.08;
    const n1 = fbm2(x * s, y * s + e + t * 0.35), n2 = fbm2(x * s, y * s - e + t * 0.35);
    const n3 = fbm2(x * s + e, y * s + t * 0.35), n4 = fbm2(x * s - e, y * s + t * 0.35);
    return [(n1 - n2) / (2 * e), -(n3 - n4) / (2 * e)];
  }

  // --- REAL PIXEL-LEVEL PROCEDURAL TEXTURE SPRITE GENERATOR (NOT SMOOTH AI GRADIENTS!) ---
  const texCache = {};

  // 1. Real turbulent FBM fire/smoke/wisp texture stamp (pixel-by-pixel noisy organic edges & internal dark curls!)
  function getNoiseStamp(key, paletteFn, seedOff = 0, sharp = false) {
    if (texCache[key]) return texCache[key];
    const sz = 72, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'), img = ctx.createImageData(sz, sz), data = img.data;
    const half = sz * 0.5;
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const dx = (x - half) / half, dy = (y - half) / half;
        const r = Math.hypot(dx, dy);
        if (r >= 1.0) continue;
        // Domain-warped 2D FBM for authentic fluid turbulence!
        const wx = fbm2(dx * 2.8 + seedOff, dy * 2.8 + seedOff * 1.7) - 0.5;
        const wy = fbm2(dx * 2.8 + seedOff + 5.2, dy * 2.8 + seedOff * 1.3 + 2.9) - 0.5;
        const n = fbm2((dx + wx * 0.85) * 3.4 + seedOff, (dy + wy * 0.85) * 3.4 + seedOff);
        const falloff = Math.pow(Math.max(0, 1 - r), sharp ? 0.55 : 1.35);
        let density = falloff * (n * 1.45 - 0.16);
        if (sharp) density = density > 0.30 ? Math.min(1, (density - 0.28) * 3.8) : 0;
        else density = Math.max(0, Math.min(1, density * 1.45));
        if (density <= 0.01) continue;
        const [R, G, B, A] = paletteFn(density, n, r, dx, dy);
        const idx = (y * sz + x) * 4;
        data[idx] = R; data[idx + 1] = G; data[idx + 2] = B; data[idx + 3] = Math.min(255, (A * 255) | 0);
      }
    }
    ctx.putImageData(img, 0, 0);
    texCache[key] = c; return c;
  }

  // Real photographic turbulent fire stamps (3 variants so no repetition!)
  function getFireTex(variant) {
    return getNoiseStamp('fire_' + variant, (d, n) => {
      const heat = Math.min(1, d * 0.85 + n * 0.55);
      if (heat > 0.82) return [255, 248, 205, d * 0.96];
      if (heat > 0.56) return [255, 178 + (heat - 0.56) * 260, 28 + (heat - 0.56) * 280, d * 0.92];
      if (heat > 0.30) return [245, 72 + (heat - 0.30) * 380, 6, d * 0.86];
      return [155, 22, 4, d * 0.72];
    }, 3.1 + variant * 11.7, false);
  }

  // Real deep crimson flame-smoke stamps (for #21 Helix Fire-Vortex rear plume)
  function getCrimsonFireTex(variant) {
    return getNoiseStamp('cfire_' + variant, (d, n) => {
      const h = Math.min(1, d * 0.75 + n * 0.55);
      if (h > 0.78) return [255, 168, 72, d * 0.92];
      if (h > 0.48) return [248, 54, 34, d * 0.85];
      return [165, 18, 26, d * 0.65];
    }, 19.4 + variant * 8.3, false);
  }

  // Matte sculpted anime/painterly dark smoke clouds for #06 (crisp silhouette + warm inner rim!)
  function getMatteSmokeTex(variant) {
    return getNoiseStamp('msmk_' + variant, (d, n, r, dx, dy) => {
      const lit = Math.max(0, Math.min(1, 0.45 + dx * 0.45 - dy * 0.25 + (n - 0.45) * 0.7));
      const R = 48 + lit * 56, G = 34 + lit * 38, B = 40 + lit * 42;
      return [R, G, B, Math.min(1, d * 1.15)];
    }, 7.7 + variant * 14.3, true);
  }

  // Deep electric indigo smoky mist for #17 Cyber Pink-Indigo Burst
  function getIndigoSmokeTex(variant) {
    return getNoiseStamp('ismk_' + variant, (d, n) => {
      const h = Math.min(1, d * 0.6 + n * 0.6);
      return [28 + h * 72, 22 + h * 58, 138 + h * 115, d * 0.78];
    }, 29.2 + variant * 9.1, false);
  }

  // Cosmic blue nebula wisp for #01
  function getBlueWispTex(variant) {
    return getNoiseStamp('bwsp_' + variant, (d, n) => {
      const h = Math.min(1, d * 0.75 + n * 0.5);
      return [24 + h * 145, 78 + h * 155, 220 + h * 35, d * 0.75];
    }, 41.3 + variant * 7.9, false);
  }

  // Matte smoky charcoal ash puff for #29 Obsidian Ash & Ember Dust
  function getAshDustTex(variant) {
    return getNoiseStamp('ashd_' + variant, (d, n) => {
      const v = 54 + n * 76;
      return [v, v * 0.96, v * 0.92, d * 0.78];
    }, 53.1 + variant * 10.7, false);
  }

  // Deep violet cosmic dust nebula tuft for #30
  function getVioletDustTex(variant) {
    return getNoiseStamp('vdst_' + variant, (d, n) => {
      const h = Math.min(1, d * 0.65 + n * 0.55);
      return [76 + h * 118, 28 + h * 72, 168 + h * 84, d * 0.68];
    }, 61.9 + variant * 9.3, false);
  }

  // Dry matte ochre sandstorm dust eddy for #31
  function getSandDustTex(variant) {
    return getNoiseStamp('sdst_' + variant, (d, n) => {
      const h = Math.min(1, d * 0.55 + n * 0.65);
      return [154 + h * 72, 114 + h * 58, 62 + h * 38, d * 0.72];
    }, 73.4 + variant * 11.2, false);
  }

  // Pixel-FBM emerald dragonfire licks for #44
  function getEmeraldFireTex(variant) {
    return getNoiseStamp('efire_' + variant, (d, n) => {
      const h = Math.min(1, d * 0.85 + n * 0.55);
      if (h > 0.82) return [236, 255, 210, d * 0.95];
      if (h > 0.52) return [82, 248, 108, d * 0.90];
      if (h > 0.28) return [18, 178, 72, d * 0.82];
      return [8, 92, 42, d * 0.68];
    }, 84.2 + variant * 12.1, false);
  }

  // Pixel-FBM cobalt blue furnace fire licks for #45
  function getBlueFireTex(variant) {
    return getNoiseStamp('bfire_' + variant, (d, n) => {
      const h = Math.min(1, d * 0.85 + n * 0.55);
      if (h > 0.82) return [238, 252, 255, d * 0.96];
      if (h > 0.54) return [42, 198, 255, d * 0.92];
      if (h > 0.28) return [18, 92, 245, d * 0.84];
      return [14, 34, 156, d * 0.70];
    }, 97.6 + variant * 13.7, false);
  }

  // Razor-crisp faceted 8-point crystal diamond glint for #46 & #48
  function getDiamondGlint(key, r, g, b) {
    if (texCache[key]) return texCache[key];
    const sz = 64, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'), cx = 32, cy = 32;
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 11);
    bg.addColorStop(0, 'rgba(255,255,255,1)');
    bg.addColorStop(0.45, `rgba(${r},${g},${b},0.65)`);
    bg.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, sz, sz);
    const drawRay = (rot, len, hw, col) => {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(0, -hw); ctx.lineTo(len, 0); ctx.lineTo(0, hw); ctx.closePath(); ctx.fill();
      ctx.restore();
    };
    drawRay(0, 30, 1.9, `rgba(${r},${g},${b},0.92)`);
    drawRay(Math.PI * 0.5, 30, 1.9, `rgba(${r},${g},${b},0.92)`);
    drawRay(Math.PI * 0.25, 14, 1.3, `rgba(${r},${g},${b},0.72)`);
    drawRay(-Math.PI * 0.25, 14, 1.3, `rgba(${r},${g},${b},0.72)`);
    drawRay(0, 22, 0.9, 'rgba(255,255,255,1)');
    drawRay(Math.PI * 0.5, 22, 0.9, 'rgba(255,255,255,1)');
    texCache[key] = c; return c;
  }

  // Crisp optical pinpoint star & 4-point cross flare sprites (sharp, NOT mushy!)
  function getPinGlow(key, r, g, b) {
    if (texCache[key]) return texCache[key];
    const sz = 28, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    const gr = ctx.createRadialGradient(14, 14, 0, 14, 14, 14);
    gr.addColorStop(0.0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.16, `rgba(${Math.min(255, r + 90)},${Math.min(255, g + 90)},${Math.min(255, b + 90)},0.85)`);
    gr.addColorStop(0.42, `rgba(${r},${g},${b},0.28)`);
    gr.addColorStop(1.0, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, sz, sz);
    texCache[key] = c; return c;
  }

  function getStar4(key, r, g, b, crisp = true) {
    if (texCache[key]) return texCache[key];
    const sz = 64, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'), cx = 32, cy = 32;
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, crisp ? 15 : 22);
    bg.addColorStop(0, 'rgba(255,255,255,1)');
    bg.addColorStop(0.28, `rgba(${r},${g},${b},0.72)`);
    bg.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, sz, sz);
    for (let k = 0; k < 2; k++) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(k * Math.PI * 0.5);
      const lg = ctx.createLinearGradient(-30, 0, 30, 0);
      lg.addColorStop(0, `rgba(${r},${g},${b},0)`);
      lg.addColorStop(0.36, `rgba(${r},${g},${b},0.78)`);
      lg.addColorStop(0.5, 'rgba(255,255,255,1)');
      lg.addColorStop(0.64, `rgba(${r},${g},${b},0.78)`);
      lg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.quadraticCurveTo(0, crisp ? -2.0 : -3.2, 30, 0); ctx.quadraticCurveTo(0, crisp ? 2.0 : 3.2, -30, 0); ctx.fill();
      ctx.restore();
    }
    texCache[key] = c; return c;
  }

  function getStar5(key, r, g, b, hollow = false) {
    if (texCache[key]) return texCache[key];
    const sz = 44, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'), cx = 22, cy = 22, ro = 15, ri = 6.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2, rad = i % 2 === 0 ? ro : ri;
      const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    if (hollow) {
      ctx.strokeStyle = `rgb(${r},${g},${b})`; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 0.9; ctx.stroke();
    } else {
      const g5 = ctx.createRadialGradient(cx, cy, 0, cx, cy, ro);
      g5.addColorStop(0, '#ffffff'); g5.addColorStop(0.55, `rgb(${r},${g},${b})`); g5.addColorStop(1, `rgb(${Math.max(0, r - 30)},${Math.max(0, g - 30)},${Math.max(0, b - 20)})`);
      ctx.fillStyle = g5; ctx.fill();
    }
    texCache[key] = c; return c;
  }

  function getPetal(key, cBase, cTip, cEdge, notched) {
    if (texCache[key]) return texCache[key];
    const sz = 48, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'); ctx.translate(24, 24);
    const gr = ctx.createLinearGradient(-15, 0, 16, 0);
    gr.addColorStop(0, cBase); gr.addColorStop(0.65, cTip); gr.addColorStop(1, cEdge);
    ctx.fillStyle = gr;
    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.bezierCurveTo(-9, -13, 7, -14, 15, -4);
    if (notched) { ctx.lineTo(10.5, 0); ctx.lineTo(15, 4); } else { ctx.quadraticCurveTo(18, 0, 15, 4); }
    ctx.bezierCurveTo(7, 14, -9, 13, -16, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.quadraticCurveTo(0, -1, 10, 0); ctx.stroke();
    texCache[key] = c; return c;
  }

  // --- Fractal Jagged Anime Lightning Polygon Helper (for #14 & #06 & #24) ---
  function makeFractalBolt(x0, y0, x1, y1, disp, depth, seedVal) {
    let pts = [[x0, y0], [x1, y1]];
    let d = disp, s = seedVal;
    for (let iter = 0; iter < depth; iter++) {
      const next = [pts[0]];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
        const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        s = (s * 1664525 + 1013904223) >>> 0;
        const rnd = (s / 4294967296 - 0.5) * 2;
        next.push([mx + nx * rnd * d, my + ny * rnd * d]);
        next.push(b);
      }
      pts = next;
      d *= 0.54;
    }
    return pts;
  }

  // Draw sharp faceted variable-thickness anime electric arc (pointed ends + triangular bend flares — EXACT #14 style!)
  function drawFacetedArc(ctx, pts, baseW, outerCol, midCol, coreCol, alpha = 1) {
    if (pts.length < 2 || alpha <= 0.02) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    // Soft outer ambient electric glow
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    ctx.strokeStyle = outerCol; ctx.lineWidth = baseW * 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'miter'; ctx.stroke();

    // Build faceted variable-width polygon (thick angular peaks at sharp kinks, razor-pointed ends!)
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const u = i / (pts.length - 1);
      const p = pts[i], p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
      let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl;
      // Measure corner sharpness to flare white/thick right at jagged bends!
      let kink = 0;
      if (i > 0 && i < pts.length - 1) {
        const ax = p[0] - p0[0], ay = p[1] - p0[1], al = Math.hypot(ax, ay) || 1;
        const bx = p1[0] - p[0], by = p1[1] - p[1], bl = Math.hypot(bx, by) || 1;
        kink = Math.max(0, 1 - (ax * bx + ay * by) / (al * bl));
      }
      const taper = Math.sin(u * Math.PI);
      const hw = baseW * (0.28 + 0.85 * taper) * (1 + kink * 2.4);
      left.push([p[0] + nx * hw, p[1] + ny * hw]);
      right.push([p[0] - nx * hw, p[1] - ny * hw]);
    }
    ctx.beginPath();
    left.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath();
    ctx.fillStyle = midCol; ctx.fill();

    // Inner razor white-hot core
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    ctx.strokeStyle = coreCol; ctx.lineWidth = Math.max(0.9, baseW * 0.62); ctx.stroke();
    ctx.restore();
  }

  // --- PHYSICS & WORLD-SPACE PARTICLE SIMULATION ---
  let state: any = {
    x: 0, y: 0, vx: 380, vy: 0, visAngle: 0, orbR: 25,
    time: 0, distAccum: 0, emitAccum: 0,
    path: [],       // Only used by continuous ribbon trails (#04, #11, #22, #28, #24 core)
    parts: [],      // TRUE WORLD-SPACE PARTICLES (smoke, fire, petals, dust, shards, stars, bolts, cel-blobs, droplets)
    flashes: [],    // Wall-bounce impact flashes
    mode: 'ltr',    // 'ltr' | 'bounce' | 'pointer'
    speedMult: 1.0, // 0.45 | 1.0 | 2.0 | 3.6
    pointer: { active: false, x: 0, y: 0 },
    lastW: 0, lastH: 0, activeId: '14'
  };

  const THEME_RGB = {
    '01': [48,128,255], '02': [48,224,194], '03': [255,182,210], '04': [120,220,255],
    '05': [224,232,244], '06': [255,112,48], '07': [255,136,24], '08': [255,212,78],
    '09': [255,222,126], '10': [245,38,92], '11': [168,118,255], '12': [255,118,20],
    '13': [255,168,86], '14': [30,128,255], '15': [255,176,214], '16': [255,148,204],
    '17': [255,46,162], '18': [232,128,255], '19': [225,240,255], '20': [255,118,182],
    '21': [255,142,26], '22': [238,244,255], '23': [24,188,255], '24': [255,204,68],
    '25': [255,202,64], '26': [36,168,255], '27': [255,96,16], '28': [96,236,192],
    '29': [198,108,52], '30': [168,96,255], '31': [212,162,92], '32': [125,211,252],
    '33': [56,212,255], '34': [252,208,76], '35': [248,92,126], '36': [252,216,104],
    '37': [34,218,248], '38': [72,212,255], '39': [245,58,72], '40': [58,236,168],
    '41': [238,242,248], '42': [252,214,48], '43': [125,236,255], '44': [48,238,108],
    '45': [38,182,255], '46': [228,246,255], '47': [244,114,182], '48': [196,148,255]
  };

  // Emit authentic world-space VFX at position (ex, ey) along direction (tx, ty), normal (nx, ny)
  function emitAt(id, ex, ey, tx, ty, nx, ny, spd, sm) {
    const R = state.orbR;
    const bx = -tx, by = -ty; // backward vector
    const lifeScale = 1 / Math.pow(sm, 0.35);

    if (id === '14') {
      // #14 VOLT BLUE ELECTRIC CAPTURE — leaves behind detached jagged angular lightning shards in world space!
      if (rand() < 0.42) {
        const sOff = (rand() - 0.5) * R * 1.45;
        const len = R * (0.9 + rand() * 1.5);
        const a = Math.atan2(by, bx) + (rand() - 0.5) * 1.15;
        const sx = ex + bx * R * 0.85 + nx * sOff, sy = ey + by * R * 0.85 + ny * sOff;
        const ex2 = sx + Math.cos(a) * len, ey2 = sy + Math.sin(a) * len;
        const pts = makeFractalBolt(sx, sy, ex2, ey2, R * (0.38 + rand() * 0.45), 3, (rand() * 1e6) | 0);
        state.parts.push({
          kind: 'boltShard', pts, vx: bx * (20 + rand() * 45) + nx * (rand() - 0.5) * 40,
          vy: by * (20 + rand() * 45) + ny * (rand() - 0.5) * 40,
          age: 0, maxAge: (0.28 + rand() * 0.32) * lifeScale,
          w: R * (0.10 + rand() * 0.14), seed: (rand() * 1e6) | 0,
          outer: 'rgba(12,72,255,0.48)', mid: 'rgba(38,158,255,0.96)', core: 'rgba(242,252,255,1)'
        });
      }
      if (rand() < 0.55) {
        const s = (rand() - 0.5) * R * 1.8;
        state.parts.push({ kind: 'grain', x: ex + bx * R * 0.6 + nx * s, y: ey + by * R * 0.6 + ny * s, vx: bx * 35 + nx * (rand() - 0.5) * 60, vy: by * 35 + ny * (rand() - 0.5) * 60, age: 0, maxAge: 0.35 * lifeScale, sz: 1.5 + rand() * 2.2, col: [90,195,255], h: rand() });
      }
    } else if (id === '01') {
      // #01 COSMIC BLUE COMET — textured blue cosmic nebula wisps + fine pinpoint starfield specks left behind!
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 0.85;
        state.parts.push({ kind: 'blueWisp', x: ex + bx * R * 0.4 + nx * s, y: ey + by * R * 0.4 + ny * s, vx: bx * (25 + rand() * 55) + nx * s * 1.4, vy: by * (25 + rand() * 55) + ny * s * 1.4, age: 0, maxAge: (0.48 + rand() * 0.35) * lifeScale, sz: R * (1.2 + rand() * 1.2), grow: 1.9, rot: rand() * 6.28, vrot: (rand() - 0.5) * 1.5, v: (rand() * 3) | 0, drag: 0.965 });
      }
      for (let k = 0; k < 2; k++) {
        const s = (rand() - 0.5) * R * 2.2;
        state.parts.push({ kind: 'grain', x: ex + nx * s, y: ey + ny * s, vx: bx * (15 + rand() * 45) + nx * s * 0.8, vy: by * (15 + rand() * 45) + ny * s * 0.8, age: 0, maxAge: (0.55 + rand() * 0.55) * lifeScale, sz: 0.9 + rand() * 1.8, col: k === 0 ? [210,235,255] : [70,145,255], h: rand() });
      }
    } else if (id === '02') {
      // #02 AURORA TEAL-GOLD WISP — silky ethereal teal & warm gold drifting dust particles left behind
      for (let k = 0; k < 3; k++) {
        const s = (rand() + rand() - 1) * R * 1.1;
        const isGold = rand() < 0.38;
        state.parts.push({ kind: 'softDot', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (15 + rand() * 40) + nx * (rand() - 0.5) * 32, vy: by * (15 + rand() * 40) + ny * (rand() - 0.5) * 32, age: 0, maxAge: (0.52 + rand() * 0.52) * lifeScale, sz: (isGold ? 2.5 : 5.5) + rand() * 6.5, col: isGold ? [255,212,110] : [42,232,202], curl: 55, drag: 0.97, h: rand() });
      }
    } else if (id === '03' || id === '10') {
      // #03 SAKURA BLOSSOM STORM / #10 CRIMSON ROSE PETALS — PURE natural 3D tumbling petals drifting in air wake!
      if (rand() < 0.88) {
        const side = (rand() - 0.5) * 2.1;
        const pSpd = (25 + rand() * 85) * Math.sqrt(sm);
        state.parts.push({
          kind: id === '03' ? 'sakura' : 'rose',
          x: ex + bx * R * (0.1 + rand() * 0.6) + nx * side * R * 0.95,
          y: ey + by * R * (0.1 + rand() * 0.6) + ny * side * R * 0.95,
          vx: bx * pSpd + nx * side * (22 + rand() * 58),
          vy: by * pSpd + ny * side * (22 + rand() * 58),
          age: 0, maxAge: (0.78 + rand() * 0.85) * lifeScale,
          sz: (7.5 + rand() * 13.5) * (R / 25),
          rot: rand() * 6.28, vrot: (rand() - 0.5) * 6.5,
          spinP: rand() * 6.28, spinS: 3.5 + rand() * 6.5,
          curl: 68, drag: 0.974, h: rand()
        });
      }
    } else if (id === '05' || id === '26') {
      // #05 SILVER STARDUST MIST / #26 SAPPHIRE PIXEL-COMET — hundreds of razor-crisp 1px-2.5px raw dust grains!
      const cnt = id === '05' ? 6 : 7;
      for (let k = 0; k < cnt; k++) {
        const g = (rand() + rand() + rand() - 1.5) * R * 1.15;
        const sp = (18 + rand() * 75) * Math.sqrt(sm);
        const col = id === '05'
          ? (rand() < 0.35 ? [255,255,255] : [188,198,214])
          : (rand() < 0.25 ? [220,248,255] : (rand() < 0.65 ? [48,182,255] : [22,92,235]));
        state.parts.push({
          kind: 'grain',
          x: ex + bx * R * (rand() * 0.5) + nx * g,
          y: ey + by * R * (rand() * 0.5) + ny * g,
          vx: bx * sp + nx * g * 2.4 + nx * (rand() - 0.5) * 40,
          vy: by * sp + ny * g * 2.4 + ny * (rand() - 0.5) * 40,
          age: 0, maxAge: (0.48 + rand() * 0.68) * lifeScale,
          sz: (id === '05' ? 0.9 : 1.1) + rand() * 1.85,
          col, curl: 38, drag: 0.972, h: rand()
        });
      }
    } else if (id === '06') {
      // #06 PLASMA SMOKE & LIGHTNING — matte sculpted billowing dark smoke clouds + sharp anime violet/crimson bolts!
      if (rand() < 0.68) {
        const s = (rand() - 0.5) * R * 0.65;
        state.parts.push({
          kind: 'matteSmoke',
          x: ex + bx * R * 0.55 + nx * s, y: ey + by * R * 0.55 + ny * s,
          vx: bx * (22 + rand() * 48) + nx * (rand() - 0.5) * 28,
          vy: by * (22 + rand() * 48) + ny * (rand() - 0.5) * 28,
          age: 0, maxAge: (0.58 + rand() * 0.42) * lifeScale,
          sz: R * (1.35 + rand() * 0.75), grow: 1.55,
          rot: rand() * 6.28, vrot: (rand() - 0.5) * 2.0, v: (rand() * 3) | 0, curl: 36, drag: 0.968
        });
      }
      if (rand() < 0.55) {
        const s = (rand() - 0.5) * R * 0.7;
        state.parts.push({
          kind: 'fireTex',
          x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s,
          vx: bx * (35 + rand() * 55), vy: by * (35 + rand() * 55),
          age: 0, maxAge: (0.20 + rand() * 0.16) * lifeScale,
          sz: R * (1.1 + rand() * 0.6), grow: 0.85, rot: rand() * 6.28, vrot: (rand() - 0.5) * 4, v: (rand() * 3) | 0, drag: 0.94
        });
      }
      // Sharp branching anime lightning bolts snapping off the smoke trail!
      if (rand() < 0.24) {
        const isViolet = rand() < 0.55;
        const a = Math.atan2(by, bx) + (rand() - 0.5) * 1.4;
        const len = R * (1.6 + rand() * 2.2);
        const sx = ex + bx * R * (0.4 + rand() * 1.8) + nx * (rand() - 0.5) * R * 1.2;
        const sy = ey + by * R * (0.4 + rand() * 1.8) + ny * (rand() - 0.5) * R * 1.2;
        const pts = makeFractalBolt(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len, R * 0.65, 3, (rand() * 1e6) | 0);
        state.parts.push({
          kind: 'boltShard', pts, vx: bx * 18, vy: by * 18,
          age: 0, maxAge: 0.14 + rand() * 0.12, w: R * 0.10,
          outer: isViolet ? 'rgba(170,45,255,0.5)' : 'rgba(255,30,45,0.5)',
          mid: isViolet ? 'rgba(218,125,255,0.95)' : 'rgba(255,78,78,0.95)',
          core: 'rgba(255,250,255,1)'
        });
      }
    } else if (id === '07' || id === '12' || id === '27') {
      // #07 MOLTEN SOLAR FIREBALL / #12 INFERNO SHOCKWAVE / #27 SOLAR BLAZE EMBERS — real pixel-FBM fluid fire + detached embers!
      if (rand() < 0.85) {
        const s = (rand() - 0.5) * R * (id === '12' ? 0.95 : 0.65);
        state.parts.push({
          kind: 'fireTex',
          x: ex + bx * R * (0.15 + rand() * 0.4) + nx * s,
          y: ey + by * R * (0.15 + rand() * 0.4) + ny * s,
          vx: bx * (30 + rand() * 85) + nx * (rand() - 0.5) * (id === '12' ? 58 : 30),
          vy: by * (30 + rand() * 85) + ny * (rand() - 0.5) * (id === '12' ? 58 : 30),
          age: 0, maxAge: (id === '27' ? (0.35 + rand() * 0.35) : (0.34 + rand() * 0.34)) * lifeScale,
          sz: R * (id === '27' ? (0.65 + rand() * 0.9) : (1.15 + rand() * 0.95)),
          grow: id === '12' ? 1.45 : 0.55,
          rot: Math.atan2(by, bx) + (rand() - 0.5) * 0.7, vrot: (rand() - 0.5) * 3.2,
          stretch: id === '07' ? 1.85 : (id === '27' ? 2.1 : 1.15),
          v: (rand() * 3) | 0, curl: id === '12' ? 80 : 38, drag: 0.96
        });
      }
      // Crisp hot detached sparks flying off the fire!
      if (rand() < 0.65) {
        const s = (rand() - 0.5) * R * 1.3;
        state.parts.push({ kind: 'ember', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (60 + rand() * 130) + nx * (rand() - 0.5) * 75, vy: by * (60 + rand() * 130) + ny * (rand() - 0.5) * 75, age: 0, maxAge: (0.35 + rand() * 0.45) * lifeScale, sz: 1.4 + rand() * 2.4, col: [255, 195, 72], curl: 55, drag: 0.955, h: rand() });
      }
      // #12 expanding fire shockwave rings left behind in world space!
      if (id === '12' && rand() < 0.08) {
        state.parts.push({ kind: 'shockRing', x: ex + bx * R * 0.3, y: ey + by * R * 0.3, ang: Math.atan2(ty, tx), age: 0, maxAge: 0.42 * lifeScale, rx: R * 0.3, ry: R * 0.95, col: [255, 175, 52] });
      }
    } else if (id === '08' || id === '09') {
      // #08 GILDED GOLD SPARKLE DUST / #09 CHAMPAGNE FAIRY DUST — pure delicate shimmering gold specks left behind!
      const cnt = id === '09' ? 5 : 4;
      for (let k = 0; k < cnt; k++) {
        const s = (rand() + rand() - 1) * R * (id === '09' ? 1.55 : 0.95);
        state.parts.push({
          kind: rand() < (id === '08' ? 0.32 : 0.18) ? 'bokeh' : 'grain',
          x: ex + bx * R * (rand() * 0.4) + nx * s, y: ey + by * R * (rand() * 0.4) + ny * s,
          vx: bx * (12 + rand() * 42) + nx * (rand() - 0.5) * 38,
          vy: by * (12 + rand() * 42) + ny * (rand() - 0.5) * 38,
          age: 0, maxAge: (0.65 + rand() * 0.78) * lifeScale,
          sz: (id === '08' ? 1.4 : 1.0) + rand() * (id === '08' ? 3.2 : 2.2),
          col: rand() < 0.4 ? [255,244,195] : [245,198,86],
          curl: 42, drag: 0.976, h: rand()
        });
      }
    } else if (id === '11') {
      // #11 SPECTRAL NEON BEADS — leaves crisp glowing colored rings at regular distance intervals in world space!
      if ((Math.floor(state.distAccum / (R * 1.15)) !== Math.floor((state.distAccum - 5) / (R * 1.15)))) {
        const palette = [[255,48,68],[255,138,24],[250,224,42],[48,232,102],[34,218,248],[78,122,255],[198,64,255]];
        const idx = Math.floor(state.distAccum / (R * 1.15)) % palette.length;
        state.parts.push({ kind: 'neonBead', x: ex + bx * R * 0.3, y: ey + by * R * 0.3, vx: bx * 12, vy: by * 12, age: 0, maxAge: 0.75 * lifeScale, sz: R * 0.52, col: palette[idx], drag: 0.98 });
      }
    } else if (id === '13') {
      // #13 STYLIZED CEL-SHADED FLAME — 100% CRISP FLAT 2D ANIME CLOUDS LEFT BEHIND WITH NEGATIVE-SPACE CUTOUTS!
      if (rand() < 0.75) {
        const s = (rand() - 0.5) * R * 0.72;
        state.parts.push({
          kind: 'celBlob',
          x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s,
          vx: bx * (20 + rand() * 52) + nx * (rand() - 0.5) * 34,
          vy: by * (20 + rand() * 52) + ny * (rand() - 0.5) * 34,
          age: 0, maxAge: (0.46 + rand() * 0.38) * lifeScale,
          sz: R * (0.55 + rand() * 0.62),
          cutOff: rand() * 6.28, curl: 48, drag: 0.968, h: rand()
        });
      }
    } else if (id === '15' || id === '25') {
      // #15 ROSE-QUARTZ STARFLASH / #25 GOLDEN STARLIGHT — dazzling crisp 4-point cross flares & twinkling dust left behind!
      const isPink = id === '15';
      if (rand() < 0.72) {
        const s = (rand() + rand() - 1) * R * 1.45;
        state.parts.push({
          kind: 'star4',
          x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s,
          vx: bx * (14 + rand() * 38) + nx * (rand() - 0.5) * 28,
          vy: by * (14 + rand() * 38) + ny * (rand() - 0.5) * 28,
          age: 0, maxAge: (0.62 + rand() * 0.68) * lifeScale,
          sz: (isPink ? (18 + rand() * 34) : (14 + rand() * 24)) * (R / 25),
          col: isPink ? [255,176,222] : [255,208,78], curl: 30, drag: 0.975, h: rand()
        });
      }
      for (let k = 0; k < 2; k++) {
        const s = (rand() - 0.5) * R * 1.5;
        state.parts.push({ kind: 'grain', x: ex + nx * s, y: ey + ny * s, vx: bx * 22 + nx * (rand() - 0.5) * 35, vy: by * 22 + ny * (rand() - 0.5) * 35, age: 0, maxAge: 0.58 * lifeScale, sz: 1.2 + rand() * 2.0, col: isPink ? [255,212,238] : [255,228,128], drag: 0.97, h: rand() });
      }
    } else if (id === '16' || id === '20') {
      // #16 BUBBLEGUM STAR CONFETTI / #20 KAWAII STAR-CLOUD
      if (id === '20' && rand() < 0.72) {
        const s = (rand() - 0.5) * R * 0.75;
        state.parts.push({
          kind: 'kawaiiPuff',
          x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s,
          vx: bx * (18 + rand() * 40) + nx * (rand() - 0.5) * 24,
          vy: by * (18 + rand() * 40) + ny * (rand() - 0.5) * 24,
          age: 0, maxAge: (0.42 + rand() * 0.32) * lifeScale,
          sz: R * (0.45 + rand() * 0.52), curl: 34, drag: 0.968, h: rand()
        });
      }
      if (rand() < (id === '16' ? 0.65 : 0.45)) {
        const s = (rand() - 0.5) * R * 1.75;
        state.parts.push({
          kind: (id === '20' && rand() < 0.48) ? 'star5Hollow' : 'star5',
          x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s,
          vx: bx * (16 + rand() * 52) + nx * (rand() - 0.5) * 42,
          vy: by * (16 + rand() * 52) + ny * (rand() - 0.5) * 42,
          age: 0, maxAge: (0.62 + rand() * 0.68) * lifeScale,
          sz: (6.5 + rand() * 11) * (R / 25),
          rot: rand() * 6.28, vrot: (rand() - 0.5) * 4.5,
          col: id === '16' ? [255,152,208] : [255,112,178], curl: 42, drag: 0.974, h: rand()
        });
      }
    } else if (id === '17') {
      // #17 CYBER PINK-INDIGO BURST — sharp hot-pink burst streaks leaving behind swirling dark indigo FBM smoke!
      if (rand() < 0.58) {
        const s = (rand() - 0.5) * R * 0.8;
        state.parts.push({ kind: 'indigoTex', x: ex + bx * R * 0.65 + nx * s, y: ey + by * R * 0.65 + ny * s, vx: bx * (16 + rand() * 42) + nx * (rand() - 0.5) * 36, vy: by * (16 + rand() * 42) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.62 + rand() * 0.52) * lifeScale, sz: R * (1.2 + rand() * 1.1), grow: 1.65, rot: rand() * 6.28, vrot: (rand() - 0.5) * 2.2, v: (rand() * 3) | 0, curl: 55, drag: 0.97 });
      }
      if (rand() < 0.65) {
        const a = Math.atan2(by, bx) + (rand() - 0.5) * 0.95;
        const sp = (85 + rand() * 165) * Math.sqrt(sm);
        state.parts.push({ kind: 'slashNeedle', x: ex + bx * R * 0.25, y: ey + by * R * 0.25, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, maxAge: (0.18 + rand() * 0.20) * lifeScale, len: R * (0.6 + rand() * 1.1), col: [255,58,168], drag: 0.93 });
      }
    } else if (id === '18') {
      // #18 ORCHID PULSE MATRIX — floating glowing pearl dots with delicate vertical pulse lines left in harmonic wake!
      if (rand() < 0.55) {
        const s = Math.sin(state.distAccum * 0.045) * R * 0.95 + (rand() - 0.5) * R * 0.65;
        state.parts.push({ kind: 'pulseDot', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * 14, vy: by * 14, nx, ny, age: 0, maxAge: (0.65 + rand() * 0.45) * lifeScale, sz: 3.5 + rand() * 3.5, hLen: R * (0.55 + rand() * 0.65), drag: 0.985 });
      }
    } else if (id === '19') {
      // #19 WHITE-HOT SPARKLER SHOWER — authentic explosive physical sparkler needles left crackling in world space!
      for (let k = 0; k < 5; k++) {
        const a = Math.atan2(by, bx) + (rand() - 0.5) * 2.55;
        const sp = (90 + rand() * 270) * Math.sqrt(sm);
        state.parts.push({ kind: 'sparkler', x: ex + Math.cos(a) * R * 0.55, y: ey + Math.sin(a) * R * 0.55, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, maxAge: (0.20 + rand() * 0.34) * lifeScale, len: 7 + rand() * 16, drag: 0.935, h: rand() });
      }
    } else if (id === '21') {
      // #21 HELIX FIRE-VORTEX METEOR — swirling golden coils near orb shedding rough crimson FBM fire wisps & sparks!
      if (rand() < 0.85) {
        const s = (rand() - 0.5) * R * 0.85;
        state.parts.push({ kind: 'crimsonFire', x: ex + bx * R * 0.45 + nx * s, y: ey + by * R * 0.45 + ny * s, vx: bx * (35 + rand() * 75) + nx * (rand() - 0.5) * 48, vy: by * (35 + rand() * 75) + ny * (rand() - 0.5) * 48, age: 0, maxAge: (0.48 + rand() * 0.42) * lifeScale, sz: R * (1.2 + rand() * 1.1), grow: 1.35, rot: rand() * 6.28, vrot: (rand() - 0.5) * 3.5, v: (rand() * 3) | 0, curl: 68, drag: 0.965 });
      }
      if (rand() < 0.65) {
        const s = (rand() - 0.5) * R * 1.25;
        state.parts.push({ kind: 'ember', x: ex + bx * R * 0.4 + nx * s, y: ey + by * R * 0.4 + ny * s, vx: bx * (55 + rand() * 120) + nx * (rand() - 0.5) * 65, vy: by * (55 + rand() * 120) + ny * (rand() - 0.5) * 65, age: 0, maxAge: 0.48 * lifeScale, sz: 1.3 + rand() * 2.1, col: [255,140,42], curl: 60, drag: 0.96, h: rand() });
      }
    } else if (id === '22') {
      // #22 CELESTIAL SILK FILAMENTS — subtle pinpoint star dust floating off crisp white gossamer curves
      if (rand() < 0.45) {
        const s = (rand() - 0.5) * R * 1.9;
        state.parts.push({ kind: 'grain', x: ex + nx * s, y: ey + ny * s, vx: bx * 14 + nx * (rand() - 0.5) * 20, vy: by * 14 + ny * (rand() - 0.5) * 20, age: 0, maxAge: 0.72 * lifeScale, sz: 0.9 + rand() * 1.4, col: [235,242,255], drag: 0.98, h: rand() });
      }
    } else if (id === '23') {
      // #23 AZURE LIQUID-ARC SLASH — crisp anime cel-shaded cyan liquid ribbons & flying splash droplets!
      if (rand() < 0.55) {
        const side = rand() < 0.5 ? 1 : -1;
        const ang = Math.atan2(by, bx) + side * (0.25 + rand() * 0.65);
        state.parts.push({
          kind: 'liquidDrop',
          x: ex + bx * R * 0.35 + nx * side * R * 0.7, y: ey + by * R * 0.35 + ny * side * R * 0.7,
          vx: Math.cos(ang) * (55 + rand() * 115) * Math.sqrt(sm),
          vy: Math.sin(ang) * (55 + rand() * 115) * Math.sqrt(sm),
          age: 0, maxAge: (0.30 + rand() * 0.30) * lifeScale,
          len: R * (0.45 + rand() * 0.85), w: R * (0.14 + rand() * 0.16), drag: 0.95
        });
      }
    } else if (id === '24') {
      // #24 HYPER-GOLD PLASMA BLADE — sharp golden wispy flame curls & streaking sparks peeling off the narrow white blade!
      if (rand() < 0.65) {
        const side = rand() < 0.5 ? 1 : -1;
        state.parts.push({
          kind: 'slashNeedle',
          x: ex + bx * R * (0.2 + rand() * 0.6) + nx * side * R * 0.45,
          y: ey + by * R * (0.2 + rand() * 0.6) + ny * side * R * 0.45,
          vx: bx * (75 + rand() * 155) + nx * side * (22 + rand() * 55),
          vy: by * (75 + rand() * 155) + ny * side * (22 + rand() * 55),
          age: 0, maxAge: (0.24 + rand() * 0.26) * lifeScale,
          len: R * (0.65 + rand() * 1.15), col: [255, 198, 52], drag: 0.945
        });
      }
      if (rand() < 0.25) {
        const s = (rand() - 0.5) * R * 0.7;
        const a = Math.atan2(by, bx) + (rand() - 0.5) * 0.9;
        const len = R * (1.0 + rand() * 1.4);
        const sx = ex + bx * R * 0.5 + nx * s, sy = ey + by * R * 0.5 + ny * s;
        const pts = makeFractalBolt(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len, R * 0.36, 2, (rand() * 1e6) | 0);
        state.parts.push({ kind: 'boltShard', pts, vx: bx * 30, vy: by * 30, age: 0, maxAge: 0.16, w: R * 0.08, outer: 'rgba(255,148,12,0.45)', mid: 'rgba(255,204,58,0.95)', core: 'rgba(255,254,230,1)' });
      }
    } else if (id === '28' || id === '04') {
      // #28 CANDY-WAVE RAINBOW / #04 PRISMATIC SPECTRUM — occasional crisp white diamond cartoon sparkles popping in world space!
      if (rand() < 0.18) {
        const s = (rand() - 0.5) * R * 1.6;
        state.parts.push({ kind: 'star4', x: ex + bx * R * 0.4 + nx * s, y: ey + by * R * 0.4 + ny * s, vx: bx * 16, vy: by * 16, age: 0, maxAge: (0.42 + rand() * 0.35) * lifeScale, sz: (10 + rand() * 12) * (R / 25), col: [255,255,255], drag: 0.98, h: rand() });
      }
    } else if (id === '29') {
      // #29 OBSIDIAN ASH & EMBER DUST — matte charcoal ash flakes + smoky dust tufts + floating burnt-orange cinders!
      if (rand() < 0.42) {
        const s = (rand() - 0.5) * R * 1.1;
        state.parts.push({ kind: 'ashSmoke', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (14 + rand() * 34) + nx * (rand() - 0.5) * 32, vy: by * (14 + rand() * 34) + ny * (rand() - 0.5) * 32, age: 0, maxAge: (0.68 + rand() * 0.62) * lifeScale, sz: R * (0.85 + rand() * 0.95), grow: 1.15, rot: rand() * 6.28, vrot: (rand() - 0.5) * 1.8, v: (rand() * 3) | 0, curl: 52, grav: -18, drag: 0.97 });
      }
      for (let k = 0; k < 2; k++) {
        const s = (rand() - 0.5) * R * 1.45;
        state.parts.push({ kind: 'ashFlake', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (16 + rand() * 44) + nx * (rand() - 0.5) * 48, vy: by * (16 + rand() * 44) + ny * (rand() - 0.5) * 48, age: 0, maxAge: (0.72 + rand() * 0.72) * lifeScale, sz: (2.6 + rand() * 4.2) * (R / 25), rot: rand() * 6.28, vrot: (rand() - 0.5) * 5.2, flipS: 4 + rand() * 6, flipP: rand() * 6.28, shade: 75 + ((rand() * 75) | 0), curl: 68, grav: -14, drag: 0.972 });
      }
      if (rand() < 0.52) {
        const s = (rand() - 0.5) * R * 1.3;
        state.parts.push({ kind: 'ember', x: ex + bx * R * 0.2 + nx * s, y: ey + by * R * 0.2 + ny * s, vx: bx * (38 + rand() * 75) + nx * (rand() - 0.5) * 46, vy: by * (38 + rand() * 75) + ny * (rand() - 0.5) * 46, age: 0, maxAge: (0.52 + rand() * 0.55) * lifeScale, sz: 1.5 + rand() * 2.2, col: rand() < 0.45 ? [255,148,48] : [255,78,24], curl: 70, grav: -32, drag: 0.968, h: rand() });
      }
    } else if (id === '30') {
      // #30 NEBULA VIOLET COSMIC DUST — deep violet FBM nebula dust tufts + dense lavender & silver cosmic micro-grains!
      if (rand() < 0.46) {
        const s = (rand() - 0.5) * R * 1.15;
        state.parts.push({ kind: 'violetDust', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (10 + rand() * 28) + nx * (rand() - 0.5) * 28, vy: by * (10 + rand() * 28) + ny * (rand() - 0.5) * 28, age: 0, maxAge: (0.76 + rand() * 0.65) * lifeScale, sz: R * (0.95 + rand() * 1.1), grow: 1.25, rot: rand() * 6.28, vrot: (rand() - 0.5) * 1.4, v: (rand() * 3) | 0, curl: 48, drag: 0.975 });
      }
      for (let k = 0; k < 5; k++) {
        const s = (rand() + rand() - 1) * R * 1.75;
        const cPick = rand();
        const col = cPick < 0.35 ? [178,108,255] : (cPick < 0.7 ? [116,86,255] : [242,226,255]);
        state.parts.push({ kind: rand() < 0.14 ? 'bokeh' : 'grain', x: ex + bx * R * (rand() * 0.45) + nx * s, y: ey + by * R * (rand() * 0.45) + ny * s, vx: bx * (10 + rand() * 36) + nx * (rand() - 0.5) * 42, vy: by * (10 + rand() * 36) + ny * (rand() - 0.5) * 42, age: 0, maxAge: (0.75 + rand() * 0.85) * lifeScale, sz: 0.9 + rand() * 2.3, col, curl: 44, drag: 0.978, h: rand() });
      }
    } else if (id === '31') {
      // #31 DESERT GOLD SANDSTORM DUST — natural matte windblown sand grit + dry ochre dust eddies (non-glowing natural look!)
      if (rand() < 0.52) {
        const s = (rand() - 0.5) * R * 1.0;
        state.parts.push({ kind: 'sandDust', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (22 + rand() * 52) + nx * (rand() - 0.5) * 38, vy: by * (22 + rand() * 52) + ny * (rand() - 0.5) * 38, age: 0, maxAge: (0.58 + rand() * 0.52) * lifeScale, sz: R * (0.9 + rand() * 0.95), grow: 1.35, rot: rand() * 6.28, vrot: (rand() - 0.5) * 2.4, v: (rand() * 3) | 0, curl: 76, drag: 0.968 });
      }
      for (let k = 0; k < 5; k++) {
        const s = (rand() + rand() - 1) * R * 1.65;
        const sandPal = [[236,198,132],[214,162,88],[182,126,64],[248,224,174]];
        state.parts.push({ kind: 'sandGrit', x: ex + bx * R * (rand() * 0.4) + nx * s, y: ey + by * R * (rand() * 0.4) + ny * s, vx: bx * (28 + rand() * 78) + nx * (rand() - 0.5) * 52, vy: by * (28 + rand() * 78) + ny * (rand() - 0.5) * 52, age: 0, maxAge: (0.55 + rand() * 0.65) * lifeScale, sz: 1.1 + rand() * 2.4, col: sandPal[(rand() * sandPal.length) | 0], curl: 82, grav: 16, drag: 0.968 });
      }
    } else if (id === '32') {
      // #32 MIDNIGHT SHOOTING STARS — crisp tilted icy-blue & silver stars drifting & twinkling out with tiny streaks!
      if (rand() < 0.58) {
        const s = (rand() - 0.5) * R * 1.65;
        const is4 = rand() < 0.52;
        state.parts.push({ kind: is4 ? 'star4' : 'star5', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (22 + rand() * 58) + nx * (rand() - 0.5) * 34, vy: by * (22 + rand() * 58) + ny * (rand() - 0.5) * 34, age: 0, maxAge: (0.65 + rand() * 0.65) * lifeScale, sz: (is4 ? (14 + rand() * 22) : (7 + rand() * 10)) * (R / 25), rot: rand() * 6.28, vrot: (rand() - 0.5) * 4.2, col: rand() < 0.55 ? [125,211,252] : [226,242,255], curl: 26, drag: 0.974, h: rand() });
      }
      if (rand() < 0.62) {
        const s = (rand() - 0.5) * R * 1.5;
        state.parts.push({ kind: 'ember', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (55 + rand() * 110) + nx * (rand() - 0.5) * 28, vy: by * (55 + rand() * 110) + ny * (rand() - 0.5) * 28, age: 0, maxAge: (0.32 + rand() * 0.34) * lifeScale, sz: 1.2 + rand() * 1.8, col: [186,232,255], drag: 0.955, h: rand() });
      }
    } else if (id === '33') {
      // #33 PRISM PIXEL STARS — crisp unblurred retro 8-bit/16-bit pixel stars, crosses & 3x3 diamonds!
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 1.75;
        const pal = [[56,226,255],[255,222,64],[255,92,196],[255,255,255],[138,255,112]];
        state.parts.push({ kind: 'pixelStar', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (14 + rand() * 44) + nx * (rand() - 0.5) * 38, vy: by * (14 + rand() * 44) + ny * (rand() - 0.5) * 38, age: 0, maxAge: (0.58 + rand() * 0.64) * lifeScale, px: (2.2 + rand() * 2.2) * (R / 25), style: (rand() * 3) | 0, col: pal[(rand() * pal.length) | 0], drag: 0.975, h: rand() });
      }
    } else if (id === '34') {
      // #34 GOLDEN CONSTELLATION STARS — brass, gold & ivory solid + hollow 5-point stars + crisp pinpoint stardust!
      if (rand() < 0.58) {
        const s = (rand() - 0.5) * R * 1.7;
        const pal = [[255,216,74],[255,238,162],[232,174,52],[255,250,224]];
        state.parts.push({ kind: rand() < 0.38 ? 'star5Hollow' : 'star5', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (12 + rand() * 38) + nx * (rand() - 0.5) * 36, vy: by * (12 + rand() * 38) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.72 + rand() * 0.72) * lifeScale, sz: (7 + rand() * 11.5) * (R / 25), rot: rand() * 6.28, vrot: (rand() - 0.5) * 3.2, col: pal[(rand() * pal.length) | 0], curl: 30, drag: 0.978, h: rand() });
      }
      for (let k = 0; k < 3; k++) {
        const s = (rand() + rand() - 1) * R * 1.8;
        state.parts.push({ kind: 'grain', x: ex + nx * s, y: ey + ny * s, vx: bx * (8 + rand() * 26) + nx * (rand() - 0.5) * 28, vy: by * (8 + rand() * 26) + ny * (rand() - 0.5) * 28, age: 0, maxAge: (0.68 + rand() * 0.65) * lifeScale, sz: 1.0 + rand() * 1.8, col: [255,232,148], drag: 0.98, h: rand() });
      }
    } else if (id === '35') {
      // #35 FIESTA PAPER CONFETTI — opaque 3D-tumbling matte paper rectangles, triangles & ribbons fluttering down!
      const pal = [[255,59,86],[255,214,38],[46,196,255],[62,226,104],[255,98,208],[255,142,36]];
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.78) {
          const s = (rand() - 0.5) * R * 1.55;
          state.parts.push({ kind: 'confettiPiece', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (20 + rand() * 68) + nx * (rand() - 0.5) * 76, vy: by * (20 + rand() * 68) + ny * (rand() - 0.5) * 76, age: 0, maxAge: (0.82 + rand() * 0.85) * lifeScale, w: (4.8 + rand() * 5.2) * (R / 25), h: (2.8 + rand() * 3.8) * (R / 25), shape: (rand() * 3) | 0, rot: rand() * 6.28, vrot: (rand() - 0.5) * 8.5, flipS: 6 + rand() * 9, flipP: rand() * 6.28, col: pal[(rand() * pal.length) | 0], curl: 72, grav: 44, drag: 0.968 });
        }
      }
    } else if (id === '36') {
      // #36 METALLIC FOIL CONFETTI — glossy gold, rose-gold, champagne & silver foil squares/diamonds catching bright flashes!
      const pal = [[255,214,82],[248,168,162],[252,238,188],[216,226,242],[232,178,64]];
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.76) {
          const s = (rand() - 0.5) * R * 1.5;
          state.parts.push({ kind: 'foilPiece', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (18 + rand() * 58) + nx * (rand() - 0.5) * 64, vy: by * (18 + rand() * 58) + ny * (rand() - 0.5) * 64, age: 0, maxAge: (0.80 + rand() * 0.82) * lifeScale, sz: (4.2 + rand() * 4.8) * (R / 25), diamond: rand() < 0.5, rot: rand() * 6.28, vrot: (rand() - 0.5) * 7.5, flipS: 7 + rand() * 10, flipP: rand() * 6.28, col: pal[(rand() * pal.length) | 0], curl: 58, grav: 34, drag: 0.972 });
        }
      }
    } else if (id === '37') {
      // #37 NEON ARCADE CONFETTI — crisp geometric rings, triangles, bars & zigzag squiggles in vivid arcade hues!
      const pal = [[24,236,255],[255,54,186],[164,255,46],[255,226,38],[168,108,255]];
      if (rand() < 0.88) {
        const s = (rand() - 0.5) * R * 1.6;
        state.parts.push({ kind: 'arcadeBit', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (26 + rand() * 72) + nx * (rand() - 0.5) * 82, vy: by * (26 + rand() * 72) + ny * (rand() - 0.5) * 82, age: 0, maxAge: (0.68 + rand() * 0.65) * lifeScale, sz: (4.8 + rand() * 5.6) * (R / 25), shape: (rand() * 4) | 0, rot: rand() * 6.28, vrot: (rand() - 0.5) * 9.0, col: pal[(rand() * pal.length) | 0], curl: 42, grav: 18, drag: 0.962 });
      }
    } else if (id === '38') {
      // #38 ANIME SAKUGA SPEED-SPARKS — crisp 14fps hand-drawn anime tapered energy wedges, 4-pt impact crosses & sharp chips!
      if (rand() < 0.82) {
        const side = rand() < 0.5 ? 1 : -1;
        const ang = Math.atan2(by, bx) + (rand() - 0.5) * 1.25;
        const sp = (75 + rand() * 175) * Math.sqrt(sm);
        const pal = [[255,255,255],[72,218,255],[255,224,84],[148,242,255]];
        state.parts.push({ kind: 'animeWedge', x: ex + bx * R * 0.25 + nx * side * (rand() * R * 0.65), y: ey + by * R * 0.25 + ny * side * (rand() * R * 0.65), vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0, maxAge: (0.24 + rand() * 0.28) * lifeScale, len: (14 + rand() * 24) * (R / 25), w: (2.2 + rand() * 3.2) * (R / 25), col: pal[(rand() * pal.length) | 0], drag: 0.925 });
      }
      if (rand() < 0.28) {
        const s = (rand() - 0.5) * R * 1.65;
        state.parts.push({ kind: 'animeCross', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * 18, vy: by * 18, age: 0, maxAge: (0.30 + rand() * 0.26) * lifeScale, sz: (8 + rand() * 11) * (R / 25), rot: (rand() - 0.5) * 0.5, col: rand() < 0.5 ? [255,255,255] : [118,232,255], drag: 0.97 });
      }
    } else if (id === '39') {
      // #39 MANGA IMPACT SPARKS — high-contrast white & electric-crimson angular shatter shards, impact wedges & snappy pop-rings!
      if (rand() < 0.78) {
        const ang = Math.atan2(by, bx) + (rand() - 0.5) * 1.55;
        const sp = (65 + rand() * 160) * Math.sqrt(sm);
        state.parts.push({ kind: 'mangaShard', x: ex + bx * R * 0.2 + nx * (rand() - 0.5) * R, y: ey + by * R * 0.2 + ny * (rand() - 0.5) * R, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0, maxAge: (0.34 + rand() * 0.34) * lifeScale, sz: (5.5 + rand() * 9.5) * (R / 25), rot: rand() * 6.28, vrot: (rand() - 0.5) * 10, col: rand() < 0.42 ? [255,48,68] : [255,255,255], drag: 0.93 });
      }
      if (rand() < 0.14) {
        const s = (rand() - 0.5) * R * 1.2;
        state.parts.push({ kind: 'popRing', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * 12, vy: by * 12, age: 0, maxAge: 0.30 * lifeScale, sz: R * (0.45 + rand() * 0.55), col: rand() < 0.5 ? [255,52,72] : [255,255,255], drag: 0.96 });
      }
    } else if (id === '40') {
      // #40 ANIME SPIRIT-WISP PETALS — cel-shaded jade-mint & white spirit flame droplets rising gently + hollow diamond runes!
      if (rand() < 0.64) {
        const s = (rand() - 0.5) * R * 1.45;
        state.parts.push({ kind: 'spiritDrop', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (14 + rand() * 36) + nx * (rand() - 0.5) * 34, vy: by * (14 + rand() * 36) + ny * (rand() - 0.5) * 34, age: 0, maxAge: (0.68 + rand() * 0.62) * lifeScale, sz: (6.5 + rand() * 7.5) * (R / 25), curl: 54, grav: -46, drag: 0.972, h: rand() });
      }
      if (rand() < 0.28) {
        const s = (rand() - 0.5) * R * 1.7;
        state.parts.push({ kind: 'runeDiamond', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * 10 + nx * (rand() - 0.5) * 24, vy: by * 10 + ny * (rand() - 0.5) * 24, age: 0, maxAge: (0.72 + rand() * 0.55) * lifeScale, sz: (5.5 + rand() * 6.5) * (R / 25), col: [110,255,204], grav: -24, drag: 0.98 });
      }
    } else if (id === '41') {
      // #41 CARTOON COMIC PUFF CLOUDS — chunky bold-outlined cel-shaded cream cartoon puffs + tiny zip-beads!
      if (rand() < 0.52) {
        const s = (rand() - 0.5) * R * 0.95;
        state.parts.push({ kind: 'comicPuff', x: ex + bx * R * 0.45 + nx * s, y: ey + by * R * 0.45 + ny * s, vx: bx * (14 + rand() * 38) + nx * (rand() - 0.5) * 36, vy: by * (14 + rand() * 38) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.58 + rand() * 0.46) * lifeScale, sz: R * (0.42 + rand() * 0.44), rot: rand() * 6.28, vrot: (rand() - 0.5) * 2.2, curl: 34, grav: -16, drag: 0.962 });
      }
      if (rand() < 0.35) {
        const s = (rand() - 0.5) * R * 1.5;
        state.parts.push({ kind: 'comicDot', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (26 + rand() * 52) + nx * (rand() - 0.5) * 48, vy: by * (26 + rand() * 52) + ny * (rand() - 0.5) * 48, age: 0, maxAge: (0.44 + rand() * 0.36) * lifeScale, sz: (2.8 + rand() * 3.4) * (R / 25), col: '#fffdf2', drag: 0.96 });
      }
    } else if (id === '42') {
      // #42 POP-ART CARTOON STARS & BOLTS — thick-inked yellow stars, cyan mini-bolts, hot-pink circles & comic sparkles!
      if (rand() < 0.68) {
        const s = (rand() - 0.5) * R * 1.6;
        const shapes = ['star', 'bolt', 'dot', 'spark'];
        const shape = shapes[(rand() * shapes.length) | 0];
        const col = shape === 'star' ? '#ffe02e' : (shape === 'bolt' ? '#2ee6ff' : (shape === 'dot' ? '#ff4da6' : '#ffffff'));
        state.parts.push({ kind: 'popIcon', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (22 + rand() * 58) + nx * (rand() - 0.5) * 68, vy: by * (22 + rand() * 58) + ny * (rand() - 0.5) * 68, age: 0, maxAge: (0.62 + rand() * 0.52) * lifeScale, sz: (7.5 + rand() * 7.5) * (R / 25), shape, col, rot: rand() * 6.28, vrot: (rand() - 0.5) * 5.2, drag: 0.964 });
      }
    } else if (id === '43') {
      // #43 CARTOON BUBBLE POP TRAIL — glossy cel-shaded pastel soap bubbles floating upward and bursting into pop-lines!
      if (rand() < 0.50) {
        const s = (rand() - 0.5) * R * 1.35;
        const pal = [[116,238,255],[255,152,222],[134,255,204],[196,172,255],[255,232,148]];
        state.parts.push({ kind: 'bubblePop', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (14 + rand() * 40) + nx * (rand() - 0.5) * 44, vy: by * (14 + rand() * 40) + ny * (rand() - 0.5) * 44, age: 0, maxAge: (0.72 + rand() * 0.68) * lifeScale, sz: (5.2 + rand() * 9.5) * (R / 25), col: pal[(rand() * pal.length) | 0], curl: 46, grav: -38, drag: 0.972, h: rand() });
      }
    } else if (id === '44') {
      // #44 EMERALD DRAGONFIRE SPARKS — pure detached pixel-FBM jade/lime flame licks + rising bright green fire embers!
      if (rand() < 0.78) {
        const s = (rand() - 0.5) * R * 0.85;
        state.parts.push({ kind: 'emeraldFire', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (26 + rand() * 64) + nx * (rand() - 0.5) * 44, vy: by * (26 + rand() * 64) + ny * (rand() - 0.5) * 44, age: 0, maxAge: (0.38 + rand() * 0.38) * lifeScale, sz: R * (0.95 + rand() * 0.85), grow: 0.85, rot: rand() * 6.28, vrot: (rand() - 0.5) * 3.8, v: (rand() * 3) | 0, curl: 62, grav: -36, drag: 0.962 });
      }
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 1.4;
        state.parts.push({ kind: 'ember', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (48 + rand() * 105) + nx * (rand() - 0.5) * 62, vy: by * (48 + rand() * 105) + ny * (rand() - 0.5) * 62, age: 0, maxAge: (0.45 + rand() * 0.48) * lifeScale, sz: 1.5 + rand() * 2.4, col: rand() < 0.45 ? [210,255,112] : [48,242,118], curl: 68, grav: -48, drag: 0.958, h: rand() });
      }
    } else if (id === '45') {
      // #45 BLUE-FLAME FURNACE EMBERS — pure detached pixel-FBM cobalt/cyan flame tufts + fast-cooling blue & orange sparks!
      if (rand() < 0.78) {
        const s = (rand() - 0.5) * R * 0.85;
        state.parts.push({ kind: 'blueFire', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (28 + rand() * 68) + nx * (rand() - 0.5) * 44, vy: by * (28 + rand() * 68) + ny * (rand() - 0.5) * 44, age: 0, maxAge: (0.36 + rand() * 0.36) * lifeScale, sz: R * (0.95 + rand() * 0.85), grow: 0.78, rot: rand() * 6.28, vrot: (rand() - 0.5) * 3.8, v: (rand() * 3) | 0, curl: 58, grav: -30, drag: 0.962 });
      }
      if (rand() < 0.76) {
        const s = (rand() - 0.5) * R * 1.45;
        const hotCol = rand() < 0.65 ? [110,224,255] : [255,172,72];
        state.parts.push({ kind: 'ember', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (54 + rand() * 118) + nx * (rand() - 0.5) * 68, vy: by * (54 + rand() * 118) + ny * (rand() - 0.5) * 68, age: 0, maxAge: (0.42 + rand() * 0.45) * lifeScale, sz: 1.4 + rand() * 2.2, col: hotCol, curl: 64, grav: -34, drag: 0.955, h: rand() });
      }
    } else if (id === '46') {
      // #46 DIAMOND CRYSTAL SPARKLES — razor-crisp pure white & ice-blue 8-point diamond glints + tiny faceted crystal shards!
      if (rand() < 0.68) {
        const s = (rand() + rand() - 1) * R * 1.65;
        state.parts.push({ kind: 'diamondGlint', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (10 + rand() * 34) + nx * (rand() - 0.5) * 32, vy: by * (10 + rand() * 34) + ny * (rand() - 0.5) * 32, age: 0, maxAge: (0.64 + rand() * 0.72) * lifeScale, sz: (14 + rand() * 26) * (R / 25), rot: rand() * 0.5, col: rand() < 0.55 ? [210,242,255] : [255,255,255], curl: 22, drag: 0.978, h: rand() });
      }
      for (let k = 0; k < 2; k++) {
        const s = (rand() - 0.5) * R * 1.75;
        state.parts.push({ kind: 'crystalShard', x: ex + bx * R * 0.2 + nx * s, y: ey + by * R * 0.2 + ny * s, vx: bx * (18 + rand() * 48) + nx * (rand() - 0.5) * 44, vy: by * (18 + rand() * 48) + ny * (rand() - 0.5) * 44, age: 0, maxAge: (0.56 + rand() * 0.58) * lifeScale, sz: (2.8 + rand() * 3.8) * (R / 25), rot: rand() * 6.28, vrot: (rand() - 0.5) * 6, col: [228,248,255], drag: 0.974, h: rand() });
      }
    } else if (id === '47') {
      // #47 RAINBOW MULTI-COLOR SPARKLES — vibrant full-spectrum multi-hue 4-point flares, colored bokeh rings & fine glitter dust!
      const pal = [[255,68,108],[255,154,48],[255,226,56],[62,238,128],[48,220,255],[118,136,255],[214,88,255],[255,112,208]];
      if (rand() < 0.78) {
        const s = (rand() + rand() - 1) * R * 1.65;
        state.parts.push({ kind: 'star4', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (14 + rand() * 44) + nx * (rand() - 0.5) * 42, vy: by * (14 + rand() * 44) + ny * (rand() - 0.5) * 42, age: 0, maxAge: (0.64 + rand() * 0.72) * lifeScale, sz: (14 + rand() * 24) * (R / 25), col: pal[(rand() * pal.length) | 0], curl: 34, drag: 0.976, h: rand() });
      }
      if (rand() < 0.34) {
        const s = (rand() - 0.5) * R * 1.7;
        state.parts.push({ kind: 'bokehRing', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (12 + rand() * 34) + nx * (rand() - 0.5) * 36, vy: by * (12 + rand() * 34) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.66 + rand() * 0.62) * lifeScale, sz: (3.2 + rand() * 5.2) * (R / 25), col: pal[(rand() * pal.length) | 0], curl: 38, drag: 0.978, h: rand() });
      }
      for (let k = 0; k < 3; k++) {
        const s = (rand() - 0.5) * R * 1.85;
        state.parts.push({ kind: 'grain', x: ex + nx * s, y: ey + ny * s, vx: bx * (14 + rand() * 36) + nx * (rand() - 0.5) * 40, vy: by * (14 + rand() * 36) + ny * (rand() - 0.5) * 40, age: 0, maxAge: (0.58 + rand() * 0.62) * lifeScale, sz: 1.1 + rand() * 2.1, col: pal[(rand() * pal.length) | 0], curl: 36, drag: 0.976, h: rand() });
      }
    } else if (id === '48') {
      // #48 HOLOGRAPHIC OPAL GLITTER — iridescent pastel-prism diamond glints, hollow mini-stars & fine shifting pearl dust!
      const pal = [[124,244,255],[212,158,255],[255,158,218],[255,236,148],[146,255,212]];
      if (rand() < 0.72) {
        const s = (rand() + rand() - 1) * R * 1.6;
        state.parts.push({ kind: 'diamondGlint', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (12 + rand() * 38) + nx * (rand() - 0.5) * 38, vy: by * (12 + rand() * 38) + ny * (rand() - 0.5) * 38, age: 0, maxAge: (0.68 + rand() * 0.72) * lifeScale, sz: (13 + rand() * 22) * (R / 25), rot: rand() * 0.8, col: pal[(rand() * pal.length) | 0], curl: 32, drag: 0.978, h: rand() });
      }
      if (rand() < 0.36) {
        const s = (rand() - 0.5) * R * 1.75;
        state.parts.push({ kind: 'star5Hollow', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (14 + rand() * 38) + nx * (rand() - 0.5) * 36, vy: by * (14 + rand() * 38) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.68 + rand() * 0.65) * lifeScale, sz: (6.5 + rand() * 8.5) * (R / 25), rot: rand() * 6.28, vrot: (rand() - 0.5) * 3.8, col: pal[(rand() * pal.length) | 0], curl: 34, drag: 0.978, h: rand() });
      }
      for (let k = 0; k < 4; k++) {
        const s = (rand() + rand() - 1) * R * 1.85;
        state.parts.push({ kind: 'grain', x: ex + nx * s, y: ey + ny * s, vx: bx * (10 + rand() * 32) + nx * (rand() - 0.5) * 36, vy: by * (10 + rand() * 32) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.65 + rand() * 0.70) * lifeScale, sz: 1.0 + rand() * 2.0, col: pal[(rand() * pal.length) | 0], curl: 38, drag: 0.98, h: rand() });
      }
    }
  }

  function resetPhysics(w, h, id) {
    state.lastW = w; state.lastH = h;
    if (id) state.activeId = id;
    state.orbR = Math.max(18, Math.min(28, Math.min(w, h) * 0.052));
    state.path.length = 0; state.parts.length = 0; state.flashes.length = 0;
    state.distAccum = 0; state.emitAccum = 0;

    if (state.mode === 'ltr') {
      state.x = w * 0.18; state.y = h * 0.5; state.vx = 380; state.vy = 0; state.visAngle = 0;
      // Pre-simulate 0.55s of real left->right motion so frame 1 already has real world-space particles & wake!
      const preSteps = 34, dtStep = 0.016;
      state.x = Math.max(state.orbR * 2, w * 0.18);
      for (let i = 0; i < preSteps; i++) {
        stepPhysics(dtStep, w, h, state.activeId, true);
      }
    } else if (state.mode === 'bounce') {
      state.x = w * 0.24; state.y = h * 0.46;
      const a = 0.52, sp = 420;
      state.vx = Math.cos(a) * sp; state.vy = Math.sin(a) * sp; state.visAngle = a;
    } else {
      state.x = w * 0.5; state.y = h * 0.5; state.vx = 280; state.vy = 0; state.visAngle = 0;
    }
  }

  function setMode(mode, w, h) { state.mode = mode; resetPhysics(w || state.lastW || 800, h || state.lastH || 500, state.activeId); }
  function setSpeed(mult) { state.speedMult = mult; }
  function setPointer(x, y, active) { state.pointer.x = x; state.pointer.y = y; state.pointer.active = active; }

  function spawnBounceImpact(ix, iy, wallNx, wallNy, themeColor) {
    state.flashes.push({ x: ix, y: iy, age: 0, maxAge: 0.22, col: themeColor });
    for (let k = 0; k < 12; k++) {
      const a = Math.atan2(wallNy, wallNx) + (rand() - 0.5) * 2.0;
      const sp = 110 + rand() * 260 * Math.min(1.6, Math.sqrt(state.speedMult));
      state.parts.push({ kind: 'ember', x: ix, y: iy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, maxAge: 0.20 + rand() * 0.22, sz: 1.5 + rand() * 2.5, col: themeColor, drag: 0.94, h: rand() });
    }
  }

  function stepPhysics(dt, w, h, id, internalPre = false) {
    if (!internalPre && (w !== state.lastW || h !== state.lastH || id !== state.activeId)) {
      resetPhysics(w, h, id);
      return;
    }
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    state.time += clampedDt;
    const sm = state.speedMult, theme = THEME_RGB[id] || [80,160,255];
    const subSteps = Math.max(2, Math.ceil(sm * 4)), subDt = clampedDt / subSteps, pad = state.orbR + 8;
    const emitStride = 6.0; // Emit every 6px traveled -> identical lush density at Slow, Normal, Fast & Fastest!

    for (let s = 0; s < subSteps; s++) {
      const prevX = state.x, prevY = state.y;
      let bounced = false;
      if (state.mode === 'ltr') {
        state.vx = 385 * sm; state.vy = 0;
        state.x += state.vx * subDt;
        state.y = h * 0.5;
        const clearMargin = Math.max(280, Math.min(w * 0.55, 440)) * (0.75 + 0.25 * Math.min(2.2, sm));
        if (!internalPre && state.x > w + clearMargin) {
          state.x = -state.orbR - 14; state.y = h * 0.5;
          state.path.length = 0; state.parts.length = 0;
        }
      } else if (state.mode === 'bounce') {
        const baseSpd = 430 * sm, curSpd = Math.hypot(state.vx, state.vy) || baseSpd;
        state.vx = (state.vx / curSpd) * baseSpd; state.vy = (state.vy / curSpd) * baseSpd;
        state.x += state.vx * subDt; state.y += state.vy * subDt;
        if (state.x < pad) { state.x = pad; state.vx = Math.abs(state.vx); bounced = true; spawnBounceImpact(pad - state.orbR * 0.7, state.y, 1, 0, theme); }
        else if (state.x > w - pad) { state.x = w - pad; state.vx = -Math.abs(state.vx); bounced = true; spawnBounceImpact(w - pad + state.orbR * 0.7, state.y, -1, 0, theme); }
        if (state.y < pad) { state.y = pad; state.vy = Math.abs(state.vy); bounced = true; spawnBounceImpact(state.x, pad - state.orbR * 0.7, 0, 1, theme); }
        else if (state.y > h - pad) { state.y = h - pad; state.vy = -Math.abs(state.vy); bounced = true; spawnBounceImpact(state.x, h - pad + state.orbR * 0.7, 0, -1, theme); }
        if (bounced) { const ang = Math.atan2(state.vy, state.vx) + (rand() - 0.5) * 0.14; state.vx = Math.cos(ang) * baseSpd; state.vy = Math.sin(ang) * baseSpd; }
      } else {
        const tx = state.pointer.active ? state.pointer.x : (w * 0.5 + Math.cos(state.time * 1.4 * sm) * w * 0.30);
        const ty = state.pointer.active ? state.pointer.y : (h * 0.5 + Math.sin(state.time * 2.1 * sm) * h * 0.24);
        const stiffness = 14 * Math.min(2.4, Math.max(0.7, sm));
        state.vx += ((tx - state.x) * stiffness - state.vx * 5.8) * subDt;
        state.vy += ((ty - state.y) * stiffness - state.vy * 5.8) * subDt;
        state.x += state.vx * subDt; state.y += state.vy * subDt;
      }

      const moveDx = state.x - prevX, moveDy = state.y - prevY;
      const moveDist = Math.hypot(moveDx, moveDy);
      const spd = Math.hypot(state.vx, state.vy);
      const tx = spd > 1 ? state.vx / spd : Math.cos(state.visAngle);
      const ty = spd > 1 ? state.vy / spd : Math.sin(state.visAngle);
      const nx = -ty, ny = tx;

      let dAng = Math.atan2(ty, tx) - state.visAngle;
      while (dAng > Math.PI) dAng -= Math.PI * 2; while (dAng < -Math.PI) dAng += Math.PI * 2;
      state.visAngle += dAng * Math.min(1, subDt * (bounced ? 36 : 26));

      // Sub-stepped distance emitter (leaves particles smoothly behind along exact travel line!)
      if (moveDist > 0.01 && moveDist < w * 0.6) {
        state.distAccum += moveDist;
        state.emitAccum += moveDist;
        while (state.emitAccum >= emitStride) {
          state.emitAccum -= emitStride;
          const backFrac = state.emitAccum / Math.max(0.001, moveDist);
          const ex = state.x - moveDx * backFrac, ey = state.y - moveDy * backFrac;
          emitAt(id, ex, ey, tx, ty, nx, ny, spd, sm);
        }
      }

      // Record spline history node for ribbon-based trails (#04, #21 coils, #22 silk, #24 blade, #28 rainbow)
      const prev = state.path.length ? state.path[state.path.length - 1] : null;
      const stepD = prev ? Math.hypot(state.x - prev.x, state.y - prev.y) : 999;
      if (bounced || stepD >= 4.5) {
        state.path.push({ x: state.x, y: state.y, tx, ty, nx, ny, age: 0, dist: state.distAccum });
      }
    }

    // Prune spline history
    const maxAge = 0.56 / Math.pow(sm, 0.45);
    const maxLen = Math.min(Math.max(w, h) * 0.62, 480) * (0.72 + 0.28 * Math.min(2.4, sm));
    for (let i = state.path.length - 1; i >= 0; i--) state.path[i].age += clampedDt;
    while (state.path.length > 2 && (state.path[0].age > maxAge || (state.distAccum - state.path[0].dist) > maxLen)) state.path.shift();
    if (state.path.length) {
      const last = state.path[state.path.length - 1];
      last.x = state.x; last.y = state.y;
    }

    // Simulate world-space detached particles (drift, curl-noise swirl, drag, fade!)
    for (let i = state.parts.length - 1; i >= 0; i--) {
      const p = state.parts[i];
      p.age += clampedDt;
      if (p.age >= p.maxAge) { state.parts.splice(i, 1); continue; }
      if (p.kind === 'boltShard') {
        for (let j = 0; j < p.pts.length; j++) {
          p.pts[j][0] += p.vx * clampedDt + (rand() - 0.5) * 2.2;
          p.pts[j][1] += p.vy * clampedDt + (rand() - 0.5) * 2.2;
        }
        p.vx *= 0.94; p.vy *= 0.94;
        continue;
      }
      if (p.kind === 'shockRing') continue;
      if (p.curl) {
        const [cx, cy] = curlVel(p.x, p.y, state.time);
        p.vx += cx * p.curl * clampedDt;
        p.vy += cy * p.curl * clampedDt;
      }
      if (p.grav) p.vy += p.grav * clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      const df = Math.pow(p.drag !== undefined ? p.drag : 0.96, clampedDt * 60);
      p.vx *= df; p.vy *= df;
      if (p.vrot) p.rot += p.vrot * clampedDt;
    }
    if (state.parts.length > 1050) state.parts.splice(0, state.parts.length - 1050);

    for (let i = state.flashes.length - 1; i >= 0; i--) {
      state.flashes[i].age += clampedDt;
      if (state.flashes[i].age >= state.flashes[i].maxAge) state.flashes.splice(i, 1);
    }
  }

  function samplePath(u) {
    const tr = state.path, n = tr.length;
    if (!n) return { x: state.x, y: state.y, tx: Math.cos(state.visAngle), ty: Math.sin(state.visAngle), nx: -Math.sin(state.visAngle), ny: Math.cos(state.visAngle) };
    if (n === 1) return tr[0];
    const idx = Math.max(0, Math.min(n - 1, u * (n - 1))), i0 = Math.floor(idx), i1 = Math.min(n - 1, i0 + 1), f = idx - i0, a = tr[i0], b = tr[i1];
    const pPrev = tr[Math.max(0, i0 - 1)], pNext = tr[Math.min(n - 1, i1 + 1)];
    let tx = pNext.x - pPrev.x, ty = pNext.y - pPrev.y; const tl = Math.hypot(tx, ty);
    if (tl > 0.001) { tx /= tl; ty /= tl; } else { tx = a.tx + (b.tx - a.tx) * f; ty = a.ty + (b.ty - a.ty) * f; }
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx, ty, nx: -ty, ny: tx };
  }

  function drawArcRibbon(ctx, left, right, colorFn, sealSeams = false) {
    const n = left.length - 1; if (n < 1) return;
    for (let i = 0; i < n; i++) {
      const col = colorFn((i + 0.5) / n); if (!col) continue;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(left[i][0], left[i][1]); ctx.lineTo(left[i + 1][0], left[i + 1][1]); ctx.lineTo(right[i + 1][0], right[i + 1][1]); ctx.lineTo(right[i][0], right[i][1]); ctx.closePath(); ctx.fill();
      if (sealSeams) { ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.stroke(); }
    }
  }

  function buildRibbon(steps, widthFn, offsetFn) {
    const left = [], right = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, pt = samplePath(u), off = offsetFn ? offsetFn(u, pt) : 0, hw = Math.max(0.2, widthFn(u, pt));
      const cx = pt.x + pt.nx * off, cy = pt.y + pt.ny * off;
      left.push([cx + pt.nx * hw, cy + pt.ny * hw]); right.push([cx - pt.nx * hw, cy - pt.ny * hw]);
    }
    return { left, right };
  }

  // --- DRAW CONTINUOUS ELEMENTAL ELEMENTS (ONLY FOR STYLES THAT GENUINELY HAVE RIBBONS/COILS/SILK!) ---
  function drawStyleRibbon(ctx, id, R, t) {
    if (state.path.length < 2) return;

    if (id === '04') {
      // #04 PRISMATIC LASER SPECTRUM — crisp parallel rainbow prism light rays
      ctx.globalCompositeOperation = 'lighter';
      const hues = [0, 38, 60, 128, 192, 232, 286], totalH = R * 1.42;
      for (let k = 0; k < hues.length; k++) {
        const lane = ((k / (hues.length - 1)) - 0.5) * 2, hDeg = (hues[k] + t * 32) % 360;
        const rib = buildRibbon(36, u => (totalH / hues.length) * (0.55 + 0.45 * u), u => lane * totalH * 0.44 * (0.58 + 0.42 * Math.pow(1 - u, 0.35)));
        drawArcRibbon(ctx, rib.left, rib.right, u => {
          const a = Math.pow(u, 0.95) * 0.84;
          return a < 0.01 ? null : `hsla(${hDeg | 0},100%,${(56 + 24 * Math.pow(u, 3)) | 0}%,${a.toFixed(3)})`;
        });
      }
    } else if (id === '21') {
      // #21 HELIX FIRE-VORTEX METEOR — blazing incandescent golden-yellow spiral energy rings coiling tightly behind the orb!
      ctx.globalCompositeOperation = 'lighter';
      for (let h = 0; h < 3; h++) {
        ctx.beginPath();
        const segs = 50;
        for (let i = 0; i <= segs; i++) {
          const u = 0.25 + (i / segs) * 0.75, pt = samplePath(u);
          const phase = u * 30 - t * 20 + (h * Math.PI * 2) / 3;
          const rad = R * (0.28 + 0.86 * Math.pow((u - 0.25) / 0.75, 0.65));
          const off = Math.sin(phase) * rad;
          const px = pt.x + pt.nx * off, py = pt.y + pt.ny * off;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = 'rgba(255, 165, 22, 0.58)'; ctx.lineWidth = R * 0.22; ctx.lineCap = 'round'; ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 246, 172, 0.92)'; ctx.lineWidth = R * 0.075; ctx.stroke();
      }
    } else if (id === '22') {
      // #22 CELESTIAL SILK FILAMENTS — 4 ultra-thin (1.2px) razor-crisp ivory gossamer silk curves!
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const u = i / 48, pt = samplePath(u);
          const env = Math.sin(u * Math.PI);
          const off = (k < 2 ? 1 : -1) * Math.sin(u * (6.2 + k * 1.3) - t * 6.8 + k * 1.2) * R * (0.48 + (k % 2) * 0.52) * env;
          const px = pt.x + pt.nx * off, py = pt.y + pt.ny * off;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = 'rgba(235, 242, 255, 0.86)'; ctx.lineWidth = 1.25; ctx.stroke();
      }
    } else if (id === '23') {
      // #23 AZURE LIQUID-ARC SLASH — crisp stylized cel-shaded anime cyan tearing energy ribbons (seamless single-pass polygon)!
      ctx.globalCompositeOperation = 'source-over';
      const headPt = samplePath(1), tailPt = samplePath(0.08);
      for (let s = 0; s < 2; s++) {
        const rib = buildRibbon(44, u => {
          const slash = Math.sin(u * Math.PI) * (0.52 + 0.52 * Math.sin(u * 12 - t * 14 + s * 3.1));
          return R * (0.02 + (s === 0 ? 0.56 : 0.26) * Math.pow(u, 0.65) * slash);
        }, u => (s === 0 ? 1 : -1) * Math.sin(u * 8 - t * 12 + s * 1.8) * R * 0.42 * (1 - u));
        const g = ctx.createLinearGradient(tailPt.x, tailPt.y, headPt.x, headPt.y);
        if (s === 0) {
          g.addColorStop(0.0, 'rgba(18,162,255,0)');
          g.addColorStop(0.28, 'rgba(22,168,255,0.85)');
          g.addColorStop(1.0, 'rgba(34,186,255,0.98)');
        } else {
          g.addColorStop(0.0, 'rgba(148,238,255,0)');
          g.addColorStop(0.32, 'rgba(148,238,255,0.82)');
          g.addColorStop(1.0, 'rgba(218,250,255,0.98)');
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        for (let i = 0; i < rib.left.length; i++) {
          if (i === 0) ctx.moveTo(rib.left[i][0], rib.left[i][1]);
          else ctx.lineTo(rib.left[i][0], rib.left[i][1]);
        }
        for (let i = rib.right.length - 1; i >= 0; i--) ctx.lineTo(rib.right[i][0], rib.right[i][1]);
        ctx.closePath();
        ctx.fill();
      }
    } else if (id === '24') {
      // #24 HYPER-GOLD PLASMA BLADE — ultra-narrow razor-sharp blinding white-gold spear streak!
      ctx.globalCompositeOperation = 'lighter';
      const glow = buildRibbon(34, u => R * (0.04 + 0.36 * Math.pow(u, 1.35)), null);
      drawArcRibbon(ctx, glow.left, glow.right, u => `rgba(255,178,36,${(Math.pow(u, 1.3) * 0.62).toFixed(3)})`);
      const core = buildRibbon(34, u => R * (0.015 + 0.14 * Math.pow(u, 1.5)), null);
      drawArcRibbon(ctx, core.left, core.right, u => `rgba(255,252,225,${(Math.pow(u, 1.1) * 0.96).toFixed(3)})`);
    } else if (id === '28') {
      // #28 CANDY-WAVE RAINBOW RIBBON — clean flat-art 6-stripe undulating candy rainbow ribbon (no fake neon glow!)
      ctx.globalCompositeOperation = 'source-over';
      const stripes = [[255,59,59],[255,152,26],[255,230,41],[56,232,88],[36,200,255],[217,70,239]];
      const totalH = R * 1.58, laneH = totalH / stripes.length;
      for (let k = 0; k < stripes.length; k++) {
        const laneCenter = ((k + 0.5) / stripes.length - 0.5) * totalH, [sr, sg, sb] = stripes[k];
        const rib = buildRibbon(40, u => laneH * 0.56 * (0.42 + 0.58 * Math.min(1, u * 3.0)), u => laneCenter * (0.55 + 0.45 * Math.min(1, u * 2.5)) + Math.sin(u * 14 - t * 10) * R * 0.22 * Math.sin(u * Math.PI));
        drawArcRibbon(ctx, rib.left, rib.right, u => {
          const a = Math.min(1, u * 4.5);
          return a < 0.01 ? null : `rgba(${sr},${sg},${sb},${a.toFixed(3)})`;
        }, true);
      }
    }
  }

  // --- DRAW ALL WORLD-SPACE DETACHED PARTICLES (REAL FADING WAKES!) ---
  function drawWorldParticles(ctx, id, t) {
    // Pass 1: Opaque / Cel / Matte / Nature particles (source-over so dark smoke, cel-flames & petals look real!)
    ctx.globalCompositeOperation = 'source-over';

    // #13 Stylized Cel-Shaded Flame (3 crisp flat-color layers + black negative-space cutouts!)
    if (id === '13') {
      const celLayers = [
        { scale: 1.00, col: '#e25a55' }, // Outer coral-salmon
        { scale: 0.74, col: '#ff9d56' }, // Mid warm peach
        { scale: 0.44, col: '#fff27a' }  // Inner butter yellow
      ];
      for (const layer of celLayers) {
        ctx.fillStyle = layer.col;
        ctx.beginPath();
        for (let i = 0; i < state.parts.length; i++) {
          const p = state.parts[i]; if (p.kind !== 'celBlob') continue;
          const life = p.age / p.maxAge;
          const env = life < 0.15 ? (life / 0.15) : Math.pow(1 - (life - 0.15) / 0.85, 0.85);
          const rad = p.sz * env * layer.scale;
          if (rad < 1.2) continue;
          ctx.moveTo(p.x + rad, p.y);
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      // Crisp dark negative-space crescent cutouts inside older blobs (signature hand-drawn 2D anime look of #13!)
      ctx.fillStyle = '#000000';
      ctx.beginPath();
      for (let i = 0; i < state.parts.length; i++) {
        const p = state.parts[i]; if (p.kind !== 'celBlob') continue;
        const life = p.age / p.maxAge;
        if (life < 0.42) continue;
        const hole = p.sz * ((life - 0.42) / 0.58) * 0.65;
        const hx = p.x + Math.cos(p.cutOff) * p.sz * 0.28, hy = p.y + Math.sin(p.cutOff) * p.sz * 0.28;
        ctx.moveTo(hx + hole, hy);
        ctx.arc(hx, hy, hole, 0, Math.PI * 2);
      }
      ctx.fill();
    }

    for (let i = 0; i < state.parts.length; i++) {
      const p = state.parts[i];
      const life = p.age / p.maxAge;
      const fade = life < 0.12 ? (life / 0.12) : Math.pow(1 - (life - 0.12) / 0.88, 1.15);

      if (p.kind === 'matteSmoke') {
        const spr = getMatteSmokeTex(p.v);
        const sz = p.sz * (0.68 + life * p.grow);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = fade * 0.92;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else if (p.kind === 'sakura' || p.kind === 'rose') {
        const spr = p.kind === 'sakura'
          ? getPetal('sak2', '#ffffff', '#ffbcd6', '#ff8cb8', true)
          : getPetal('ros2', '#ff3b74', '#d60f4b', '#8c002c', false);
        const flip = 0.28 + 0.72 * Math.abs(Math.cos(t * p.spinS + p.spinP));
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, flip);
        ctx.globalAlpha = Math.min(1, fade * 1.2);
        ctx.drawImage(spr, -p.sz * 0.5, -p.sz * 0.5, p.sz, p.sz);
        ctx.restore();
      } else if (p.kind === 'liquidDrop') {
        const ang = Math.atan2(p.vy, p.vx);
        const l = p.len * fade, w = p.w * fade;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#24b8ff';
        ctx.beginPath(); ctx.moveTo(l, 0); ctx.quadraticCurveTo(0, -w, -l * 0.6, 0); ctx.quadraticCurveTo(0, w, l, 0); ctx.fill();
        ctx.fillStyle = '#b8f4ff';
        ctx.beginPath(); ctx.moveTo(l * 0.7, 0); ctx.quadraticCurveTo(0, -w * 0.45, -l * 0.2, 0); ctx.quadraticCurveTo(0, w * 0.45, l * 0.7, 0); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'kawaiiPuff') {
        const sz = p.sz * (0.7 + 0.4 * Math.sin(life * Math.PI)) * (1 - life * 0.35);
        ctx.globalAlpha = fade * 0.92;
        ctx.fillStyle = '#ff7eb8'; ctx.beginPath(); ctx.arc(p.x, p.y, sz, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffd4ea'; ctx.beginPath(); ctx.arc(p.x - sz * 0.12, p.y - sz * 0.12, sz * 0.68, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'ashSmoke' || p.kind === 'sandDust') {
        const spr = p.kind === 'ashSmoke' ? getAshDustTex(p.v) : getSandDustTex(p.v);
        const sz = p.sz * (0.68 + life * p.grow);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = fade * (p.kind === 'ashSmoke' ? 0.72 : 0.64);
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else if (p.kind === 'ashFlake') {
        const flip = 0.25 + 0.75 * Math.abs(Math.cos(t * p.flipS + p.flipP));
        const s = p.sz * (0.7 + 0.3 * fade), v = p.shade;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, flip);
        ctx.globalAlpha = fade * 0.92;
        ctx.fillStyle = `rgb(${v},${v - 4},${v - 6})`;
        ctx.beginPath(); ctx.moveTo(-s, -s * 0.4); ctx.lineTo(s * 0.6, -s * 0.8); ctx.lineTo(s, s * 0.3); ctx.lineTo(-s * 0.3, s * 0.75); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'sandGrit') {
        const [r, g, b] = p.col;
        ctx.globalAlpha = fade * 0.9;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * (0.6 + 0.4 * fade), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'confettiPiece') {
        const [r, g, b] = p.col;
        const flip = Math.cos(t * p.flipS + p.flipP);
        const sy = Math.max(0.18, Math.abs(flip));
        const lit = flip >= 0 ? 1.0 : 0.72;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, sy);
        ctx.globalAlpha = Math.min(1, fade * 1.15);
        ctx.fillStyle = `rgb(${(r * lit) | 0},${(g * lit) | 0},${(b * lit) | 0})`;
        if (p.shape === 0) {
          ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
        } else if (p.shape === 1) {
          ctx.beginPath(); ctx.moveTo(0, -p.w * 0.65); ctx.lineTo(p.w * 0.6, p.w * 0.5); ctx.lineTo(-p.w * 0.6, p.w * 0.5); ctx.closePath(); ctx.fill();
        } else {
          ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1.8, p.h * 0.65); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-p.w * 0.65, -p.h * 0.2); ctx.quadraticCurveTo(0, p.h * 0.75, p.w * 0.65, -p.h * 0.2); ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'foilPiece') {
        const [r, g, b] = p.col;
        const c = Math.cos(t * p.flipS + p.flipP);
        const sy = Math.max(0.14, Math.abs(c));
        const glint = Math.pow(Math.abs(c), 6);
        const fr = Math.min(255, (r + (255 - r) * glint) | 0);
        const fg = Math.min(255, (g + (255 - g) * glint) | 0);
        const fb = Math.min(255, (b + (255 - b) * glint) | 0);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot + (p.diamond ? Math.PI * 0.25 : 0)); ctx.scale(1, sy);
        ctx.globalAlpha = Math.min(1, fade * 1.15);
        ctx.fillStyle = `rgb(${fr},${fg},${fb})`;
        ctx.fillRect(-p.sz * 0.5, -p.sz * 0.5, p.sz, p.sz);
        if (glint > 0.65) {
          ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.0;
          ctx.strokeRect(-p.sz * 0.5, -p.sz * 0.5, p.sz, p.sz);
        }
        ctx.restore();
      } else if (p.kind === 'arcadeBit') {
        const [r, g, b] = p.col;
        const s = p.sz * (life < 0.14 ? (life / 0.14) * 1.15 : (1 - (life - 0.14) * 0.55));
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = fade;
        ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.strokeStyle = `rgb(${r},${g},${b})`; ctx.lineWidth = 2.0; ctx.lineCap = 'round';
        if (p.shape === 0) {
          ctx.beginPath(); ctx.arc(0, 0, s * 0.52, 0, Math.PI * 2); ctx.stroke();
        } else if (p.shape === 1) {
          ctx.beginPath(); ctx.moveTo(0, -s * 0.65); ctx.lineTo(s * 0.6, s * 0.45); ctx.lineTo(-s * 0.6, s * 0.45); ctx.closePath(); ctx.fill();
        } else if (p.shape === 2) {
          ctx.fillRect(-s * 0.65, -s * 0.2, s * 1.3, s * 0.4);
        } else {
          ctx.beginPath(); ctx.moveTo(-s * 0.7, -s * 0.25); ctx.lineTo(-s * 0.2, s * 0.25); ctx.lineTo(s * 0.25, -s * 0.25); ctx.lineTo(s * 0.7, s * 0.25); ctx.stroke();
        }
        ctx.restore();
      } else if (p.kind === 'mangaShard') {
        const [r, g, b] = p.col;
        const s = p.sz * (1 - life * 0.65);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, fade * 1.2);
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath(); ctx.moveTo(s * 1.1, 0); ctx.lineTo(-s * 0.65, -s * 0.45); ctx.lineTo(-s * 0.35, s * 0.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'spiritDrop') {
        const s = p.sz * (life < 0.16 ? (life / 0.16) : Math.pow(1 - (life - 0.16) / 0.84, 0.75));
        const wob = Math.sin(t * 14 + p.h * 20) * s * 0.16;
        ctx.save(); ctx.translate(p.x, p.y);
        ctx.globalAlpha = fade * 0.96;
        ctx.fillStyle = '#18d99c';
        ctx.beginPath(); ctx.moveTo(wob, -s * 1.65); ctx.quadraticCurveTo(s * 0.95, -s * 0.2, 0, s * 0.85); ctx.quadraticCurveTo(-s * 0.95, -s * 0.2, wob, -s * 1.65); ctx.fill();
        ctx.fillStyle = '#b4ffe2';
        ctx.beginPath(); ctx.moveTo(wob * 0.6, -s * 0.95); ctx.quadraticCurveTo(s * 0.52, -s * 0.05, 0, s * 0.55); ctx.quadraticCurveTo(-s * 0.52, -s * 0.05, wob * 0.6, -s * 0.95); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(0, s * 0.12, s * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'comicPuff') {
        const pop = life < 0.16 ? (life / 0.16) * 1.18 : (1.18 - (life - 0.16) * 1.15);
        const s = Math.max(0.5, p.sz * pop);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, fade * 1.35);
        // Thick ink outer silhouette + chunky multi-lobe cloud + cel shadow crescent!
        const lobes = [[0, 0, s], [-s * 0.58, s * 0.12, s * 0.64], [s * 0.56, s * 0.16, s * 0.62], [0, -s * 0.45, s * 0.68]];
        ctx.fillStyle = '#181c24';
        ctx.beginPath();
        for (const [lx, ly, lr] of lobes) { ctx.moveTo(lx + lr + 2.4, ly); ctx.arc(lx, ly, lr + 2.4, 0, Math.PI * 2); }
        ctx.fill();
        ctx.fillStyle = '#cbd5e1';
        ctx.beginPath();
        for (const [lx, ly, lr] of lobes) { ctx.moveTo(lx + lr, ly); ctx.arc(lx, ly, lr, 0, Math.PI * 2); }
        ctx.fill();
        ctx.fillStyle = '#fffdf7';
        ctx.beginPath();
        for (const [lx, ly, lr] of lobes) { ctx.moveTo(lx - s * 0.08 + lr * 0.86, ly - s * 0.1); ctx.arc(lx - s * 0.08, ly - s * 0.1, lr * 0.86, 0, Math.PI * 2); }
        ctx.fill();
        ctx.restore();
      } else if (p.kind === 'comicDot') {
        const s = p.sz * (1 - life * 0.65);
        ctx.globalAlpha = fade;
        ctx.fillStyle = '#14171f'; ctx.beginPath(); ctx.arc(p.x, p.y, s + 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, s, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'popIcon') {
        const pop = life < 0.18 ? (life / 0.18) * 1.22 : (1.22 - (life - 0.18) * 1.15);
        const s = Math.max(0.5, p.sz * pop);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = Math.min(1, fade * 1.25);
        ctx.fillStyle = p.col; ctx.strokeStyle = '#12151c'; ctx.lineWidth = 2.0; ctx.lineJoin = 'round';
        ctx.beginPath();
        if (p.shape === 'star') {
          for (let k = 0; k < 10; k++) {
            const a = (k * Math.PI) / 5 - Math.PI * 0.5, rad = k % 2 === 0 ? s : s * 0.46;
            if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          ctx.closePath();
        } else if (p.shape === 'bolt') {
          ctx.moveTo(s * 0.25, -s); ctx.lineTo(-s * 0.55, s * 0.08); ctx.lineTo(0, s * 0.08); ctx.lineTo(-s * 0.25, s); ctx.lineTo(s * 0.55, -s * 0.08); ctx.lineTo(0, -s * 0.08); ctx.closePath();
        } else if (p.shape === 'dot') {
          ctx.arc(0, 0, s * 0.62, 0, Math.PI * 2);
        } else {
          ctx.moveTo(0, -s); ctx.quadraticCurveTo(0, 0, s, 0); ctx.quadraticCurveTo(0, 0, 0, s); ctx.quadraticCurveTo(0, 0, -s, 0); ctx.quadraticCurveTo(0, 0, 0, -s); ctx.closePath();
        }
        ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'bubblePop') {
        const [r, g, b] = p.col;
        ctx.save(); ctx.translate(p.x, p.y);
        if (life < 0.84) {
          const swell = (life < 0.14 ? life / 0.14 : 1) * (0.82 + life * 0.36);
          const rad = p.sz * swell;
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = `rgba(${r},${g},${b},0.16)`;
          ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(${r},${g},${b},0.92)`; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
          // Crisp cartoon specular crescent
          ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = Math.max(1.2, rad * 0.16); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.arc(0, 0, rad * 0.68, -2.45, -1.55); ctx.stroke();
        } else {
          // Crisp 6-spoke cartoon pop burst!
          const u = (life - 0.84) / 0.16;
          const r0 = p.sz * (0.95 + u * 0.45), r1 = p.sz * (1.25 + u * 0.75);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = `rgba(${r},${g},${b},${(1 - u).toFixed(3)})`; ctx.lineWidth = 1.8 * (1 - u * 0.5); ctx.lineCap = 'round';
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + p.h * 6.28;
            ctx.beginPath(); ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.stroke();
          }
        }
        ctx.restore();
      }
    }

    // Pass 2: Real Textured Fire/Smoke Wisps, Sparks, Grains, Stars & Faceted Electric Bolts
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < state.parts.length; i++) {
      ctx.globalAlpha = 1;
      const p = state.parts[i];
      const life = p.age / p.maxAge;
      const fade = life < 0.12 ? (life / 0.12) : Math.pow(1 - (life - 0.12) / 0.88, 1.25);

      if (p.kind === 'fireTex' || p.kind === 'crimsonFire' || p.kind === 'indigoTex' || p.kind === 'blueWisp' || p.kind === 'violetDust' || p.kind === 'emeraldFire' || p.kind === 'blueFire') {
        const spr = p.kind === 'fireTex' ? getFireTex(p.v)
                  : p.kind === 'crimsonFire' ? getCrimsonFireTex(p.v)
                  : p.kind === 'indigoTex' ? getIndigoSmokeTex(p.v)
                  : p.kind === 'violetDust' ? getVioletDustTex(p.v)
                  : p.kind === 'emeraldFire' ? getEmeraldFireTex(p.v)
                  : p.kind === 'blueFire' ? getBlueFireTex(p.v)
                  : getBlueWispTex(p.v);
        const sz = p.sz * (0.72 + life * p.grow);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        if (p.stretch) ctx.scale(p.stretch, 1 / Math.sqrt(p.stretch));
        ctx.globalAlpha = fade * (p.kind === 'blueWisp' || p.kind === 'violetDust' ? 0.62 : 0.88);
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else if (p.kind === 'boltShard') {
        const flicker = Math.sin(t * 55 + (p.seed || i)) > -0.35 ? 1 : 0.35;
        drawFacetedArc(ctx, p.pts, p.w * (1 - life * 0.55), p.outer, p.mid, p.core, fade * flicker);
      } else if (p.kind === 'grain') {
        // RAZOR-CRISP RAW TINY SPECK (non-blurry, real stardust look!)
        const tw = 0.45 + 0.55 * Math.sin(t * 16 + p.h * 30);
        const [r, g, b] = p.col;
        ctx.fillStyle = `rgba(${r},${g},${b},${(fade * tw).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * (0.55 + 0.45 * fade), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'bokeh' || p.kind === 'softDot') {
        const [r, g, b] = p.col;
        const spr = getPinGlow('pg_' + r + '_' + g + '_' + b, r, g, b);
        const tw = 0.5 + 0.5 * Math.sin(t * 14 + p.h * 24);
        const sz = p.sz * 2.8 * (0.65 + 0.45 * fade);
        ctx.globalAlpha = fade * tw * (p.kind === 'softDot' ? 0.65 : 0.9);
        ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      } else if (p.kind === 'ember') {
        const [r, g, b] = p.col;
        const spd = Math.hypot(p.vx, p.vy) || 1;
        const len = Math.min(12, spd * 0.032 + p.sz);
        ctx.strokeStyle = `rgba(${r},${g},${b},${fade.toFixed(3)})`;
        ctx.lineWidth = p.sz * 0.85; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - (p.vx / spd) * len, p.y - (p.vy / spd) * len); ctx.stroke();
      } else if (p.kind === 'sparkler' || p.kind === 'slashNeedle') {
        const spd = Math.hypot(p.vx, p.vy) || 1;
        const len = p.len * (0.4 + 0.6 * fade);
        const dx = (p.vx / spd) * len, dy = (p.vy / spd) * len;
        if (p.kind === 'sparkler') {
          ctx.strokeStyle = `rgba(185,222,255,${(fade * 0.85).toFixed(3)})`; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - dx, p.y - dy); ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${fade.toFixed(3)})`; ctx.lineWidth = 0.75; ctx.stroke();
        } else {
          const [r, g, b] = p.col;
          ctx.strokeStyle = `rgba(${r},${g},${b},${(fade * 0.92).toFixed(3)})`; ctx.lineWidth = 2.6 * fade;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - dx, p.y - dy); ctx.stroke();
          ctx.strokeStyle = `rgba(255,255,255,${(fade * 0.95).toFixed(3)})`; ctx.lineWidth = 0.9 * fade; ctx.stroke();
        }
      } else if (p.kind === 'star4') {
        const [r, g, b] = p.col;
        const spr = getStar4('s4_' + r + '_' + g + '_' + b, r, g, b, true);
        const tw = 0.55 + 0.45 * Math.sin(t * 14 + p.h * 20);
        const sz = p.sz * (0.35 + 0.85 * Math.sin(life * Math.PI)) * tw;
        ctx.globalAlpha = fade;
        ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      } else if (p.kind === 'diamondGlint') {
        const [r, g, b] = p.col;
        const spr = getDiamondGlint('dg_' + r + '_' + g + '_' + b, r, g, b);
        const tw = 0.48 + 0.52 * Math.sin(t * 18 + p.h * 28);
        const sz = p.sz * (0.3 + 0.9 * Math.sin(life * Math.PI)) * tw;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot || 0);
        ctx.globalAlpha = fade;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      } else if (p.kind === 'crystalShard') {
        const [r, g, b] = p.col;
        const tw = 0.55 + 0.45 * Math.sin(t * 22 + p.h * 18);
        const s = p.sz * (0.65 + 0.45 * fade);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = fade * tw;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath(); ctx.moveTo(0, -s * 1.4); ctx.lineTo(s * 0.65, 0); ctx.lineTo(0, s * 1.4); ctx.lineTo(-s * 0.65, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'pixelStar') {
        // Ultra-crisp retro stepped pixel stars (zero blur!)
        const [r, g, b] = p.col;
        const step = Math.floor(life * 4);
        const u = Math.max(1.5, Math.round(p.px * (step === 0 ? 1.1 : (step === 1 ? 1.0 : (step === 2 ? 0.8 : 0.55)))));
        const px = Math.round(p.x), py = Math.round(p.y);
        ctx.globalAlpha = step === 3 ? 0.55 : 0.96;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        if (p.style === 0) {
          ctx.fillRect(px - u * 0.5, py - u * 2.5, u, u * 5);
          ctx.fillRect(px - u * 2.5, py - u * 0.5, u * 5, u);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(px - u * 0.5, py - u * 0.5, u, u);
        } else if (p.style === 1) {
          ctx.fillRect(px - u * 0.5, py - u * 1.5, u, u * 3);
          ctx.fillRect(px - u * 1.5, py - u * 0.5, u * 3, u);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(px - u * 0.5, py - u * 0.5, u, u);
        } else {
          ctx.fillRect(px - u, py - u, u * 2, u * 2);
          ctx.fillRect(px - u * 2, py - u * 0.5, u, u); ctx.fillRect(px + u, py - u * 0.5, u, u);
          ctx.fillRect(px - u * 0.5, py - u * 2, u, u); ctx.fillRect(px - u * 0.5, py + u, u, u);
        }
      } else if (p.kind === 'animeWedge') {
        const [r, g, b] = p.col;
        const ang = Math.atan2(p.vy, p.vx);
        const l = p.len * (0.45 + 0.65 * fade), w = p.w * (1 - life * 0.65);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang);
        ctx.globalAlpha = fade;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath(); ctx.moveTo(l * 0.55, 0); ctx.lineTo(-l * 0.2, -w); ctx.lineTo(-l * 0.75, 0); ctx.lineTo(-l * 0.2, w); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'animeCross') {
        const [r, g, b] = p.col;
        const s = p.sz * Math.sin(life * Math.PI);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.globalAlpha = fade;
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.16, -s * 0.16); ctx.lineTo(s, 0); ctx.lineTo(s * 0.16, s * 0.16); ctx.lineTo(0, s); ctx.lineTo(-s * 0.16, s * 0.16); ctx.lineTo(-s, 0); ctx.lineTo(-s * 0.16, -s * 0.16); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'popRing') {
        const [r, g, b] = p.col;
        const rad = p.sz * (0.35 + life * 1.15);
        ctx.strokeStyle = `rgba(${r},${g},${b},${(fade * 0.92).toFixed(3)})`;
        ctx.lineWidth = Math.max(1.0, (1 - life) * 3.4);
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'runeDiamond') {
        const [r, g, b] = p.col;
        const s = p.sz * (0.7 + 0.4 * Math.sin(life * Math.PI));
        ctx.save(); ctx.translate(p.x, p.y);
        ctx.strokeStyle = `rgba(${r},${g},${b},${(fade * 0.9).toFixed(3)})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.72, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.72, 0); ctx.closePath(); ctx.stroke();
        ctx.fillStyle = `rgba(255,255,255,${(fade * 0.85).toFixed(3)})`;
        ctx.beginPath(); ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'bokehRing') {
        const [r, g, b] = p.col;
        const tw = 0.55 + 0.45 * Math.sin(t * 12 + p.h * 22);
        const rad = p.sz * (0.75 + 0.45 * fade);
        ctx.strokeStyle = `rgba(${r},${g},${b},${(fade * tw * 0.88).toFixed(3)})`; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(${r},${g},${b},${(fade * tw * 0.18).toFixed(3)})`; ctx.fill();
      } else if (p.kind === 'star5' || p.kind === 'star5Hollow') {
        const [r, g, b] = p.col;
        const spr = getStar5((p.kind === 'star5Hollow' ? 's5h_' : 's5_') + r + '_' + g, r, g, b, p.kind === 'star5Hollow');
        const sz = p.sz * (0.65 + 0.45 * fade);
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.globalAlpha = fade;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz); ctx.restore();
      } else if (p.kind === 'neonBead') {
        const [r, g, b] = p.col;
        const spr = getPinGlow('nb_' + r + '_' + g, r, g, b);
        const sz = p.sz * (1.8 + 0.4 * fade);
        ctx.globalAlpha = fade;
        ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
        ctx.strokeStyle = `rgba(255,255,255,${(fade * 0.85).toFixed(3)})`; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * 0.34, 0, Math.PI * 2); ctx.stroke();
      } else if (p.kind === 'pulseDot') {
        const h = p.hLen * fade;
        ctx.strokeStyle = `rgba(218,108,255,${(fade * 0.42).toFixed(3)})`; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(p.x - p.nx * h, p.y - p.ny * h); ctx.lineTo(p.x + p.nx * h, p.y + p.ny * h); ctx.stroke();
        const spr = getPinGlow('pd18', 238, 128, 255);
        const sz = p.sz * 2.8 * (0.6 + 0.5 * fade);
        ctx.globalAlpha = fade;
        ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      } else if (p.kind === 'shockRing') {
        const u = p.age / p.maxAge;
        const [r, g, b] = p.col;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
        ctx.strokeStyle = `rgba(${r},${g},${b},${((1 - u) * 0.78).toFixed(3)})`;
        ctx.lineWidth = (1 - u) * 3.0;
        ctx.beginPath(); ctx.ellipse(0, 0, p.rx * (1 + u * 1.4), p.ry * (1 + u * 1.2), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // Wall-bounce impact bursts
    for (let i = 0; i < state.flashes.length; i++) {
      const fl = state.flashes[i], u = fl.age / fl.maxAge, [r, g, b] = fl.col, rad = state.orbR * (0.4 + u * 1.8), a = (1 - u) * (1 - u);
      ctx.strokeStyle = `rgba(${r},${g},${b},${(a * 0.72).toFixed(3)})`; ctx.lineWidth = (1 - u) * 3.2;
      ctx.beginPath(); ctx.arc(fl.x, fl.y, rad, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // --- SLEEK NORMAL BLACK ORB + STYLE-AUTHENTIC ASYMMETRIC CAPTURE WRAP (ZERO GENERIC NEON HULA-HOOP!) ---
  function drawBlackOrbWithStyleWrap(ctx, id, R, t, showBody = true) {
    const cx = state.x, cy = state.y, ang = state.visAngle;
    const [r, g, b] = THEME_RGB[id] || [80, 160, 255];

    // 1. Subtle back glow ONLY for luminous styles (never for flat/matte/dust/confetti/cartoon/pixel styles!)
    const isFlatOrNature = id === '03' || id === '10' || id === '13' || id === '28' || id === '29' || id === '31' || id === '33' || id === '35' || id === '36' || id === '37' || id === '39' || id === '41' || id === '42' || id === '43';
    if (!isFlatOrNature) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.globalCompositeOperation = 'lighter';
      const backGlow = ctx.createRadialGradient(-R * 0.35, 0, R * 0.4, -R * 0.25, 0, R * 1.75);
      backGlow.addColorStop(0.0, `rgba(${r},${g},${b},0.32)`);
      backGlow.addColorStop(0.55, `rgba(${r},${g},${b},0.12)`);
      backGlow.addColorStop(1.0, `rgba(${r},${g},${b},0.0)`);
      ctx.fillStyle = backGlow;
      ctx.beginPath(); ctx.arc(-R * 0.25, 0, R * 1.75, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // 2. Clean glossy normal black orb
    if (showBody) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'source-over';
    const body = ctx.createRadialGradient(-R * 0.30, -R * 0.32, R * 0.04, 0, 0, R);
    body.addColorStop(0.0, '#2a2e3a');
    body.addColorStop(0.24, '#111319');
    body.addColorStop(0.72, '#040407');
    body.addColorStop(1.0, '#010102');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();

    // Subtle colored rim bounce ONLY on the back edge facing the trail (physically grounded lighting!)
    ctx.rotate(ang);
    const rimBounce = ctx.createRadialGradient(R * 0.28, 0, R * 0.65, 0, 0, R);
    rimBounce.addColorStop(0.0, 'rgba(0,0,0,0)');
    rimBounce.addColorStop(0.78, `rgba(${r},${g},${b},0.04)`);
    rimBounce.addColorStop(0.95, `rgba(${r},${g},${b},${isFlatOrNature ? '0.26' : '0.45'})`);
    rimBounce.addColorStop(1.0, `rgba(${Math.min(255, r + 60)},${Math.min(255, g + 60)},${Math.min(255, b + 60)},${isFlatOrNature ? '0.35' : '0.68'})`);
    ctx.fillStyle = rimBounce;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();

    // Clean glossy glass specular highlight (keeps orb crisp and legible on #000000!)
    ctx.rotate(-ang);
    const spec = ctx.createRadialGradient(-R * 0.34, -R * 0.36, 0, -R * 0.34, -R * 0.36, R * 0.38);
    spec.addColorStop(0.0, 'rgba(255,255,255,0.36)');
    spec.addColorStop(0.45, 'rgba(255,255,255,0.07)');
    spec.addColorStop(1.0, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = spec;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    }

    // 3. STYLE-AUTHENTIC ASYMMETRIC ORB-CAPTURE OVERLAYS (ONLY on styles that physically wrap the orb!)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    if (id === '14') {
      // #14 EXACT REFERENCE HERO: Snappy 16fps stepped erratic electric arcs gripping top/bottom/front of dark orb + blazing rear confluence flare!
      ctx.globalCompositeOperation = 'lighter';
      const stepSeed = Math.floor(t * 16); // Classic snappy anime FX frame cadence!
      // Blazing asymmetric rear pinch-off knot
      const knot = getPinGlow('k14', 42, 162, 255);
      ctx.globalAlpha = 0.92;
      ctx.drawImage(knot, -R * 1.15 - R * 0.85, -R * 0.15 - R * 0.85, R * 1.7, R * 1.7);
      ctx.globalAlpha = 1;

      // 3 broken, asymmetric faceted electric arcs leaping across the dark orb's curvature (some parts of rim stay dark!)
      for (let k = 0; k < 3; k++) {
        const s0 = stepSeed * 37 + k * 91;
        const aStart = (k === 0 ? -2.9 : k === 1 ? 2.8 : -0.95) + (hash2(s0, 1) - 0.5) * 0.65;
        const aEnd = aStart + (k === 2 ? 1.85 : (k === 0 ? 1.7 : -1.65));
        const pts = [];
        for (let i = 0; i <= 7; i++) {
          const f = i / 7, a = aStart + (aEnd - aStart) * f;
          const rad = R * (k === 2 ? (0.72 + 0.30 * Math.abs(f - 0.5) * 2) : (1.02 + (hash2(s0 + i, 3) - 0.5) * 0.28));
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
        }
        drawFacetedArc(ctx, pts, R * (k === 2 ? 0.08 : 0.12), 'rgba(12,72,255,0.48)', 'rgba(38,158,255,0.95)', 'rgba(242,252,255,1)', 0.96);
      }
      // Connect rear confluence knot cleanly into the first recent trail point!
      if (state.path.length > 4) {
        const backPt = samplePath(0.68);
        const dx = backPt.x - cx, dy = backPt.y - cy;
        const ca = Math.cos(-ang), sa = Math.sin(-ang);
        const lx = dx * ca - dy * sa, ly = dx * sa + dy * ca;
        const tailPts = makeFractalBolt(-R * 1.02, 0, lx, ly, R * 0.55, 3, stepSeed * 19 + 7);
        drawFacetedArc(ctx, tailPts, R * 0.14, 'rgba(12,72,255,0.45)', 'rgba(38,158,255,0.96)', 'rgba(245,252,255,1)', 1);
      }
    } else if (id === '06' || id === '07' || id === '12' || id === '21' || id === '27') {
      // REAL FLUID FIRE SHELL hugging the front nose & top/bottom shoulders asymmetrically (pixel-FBM fire stamps!)
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const a = (k - 1) * 1.15 + Math.sin(t * 14 + k * 2.1) * 0.25;
        const spr = getFireTex(k);
        const px = Math.cos(a) * R * 0.72 - R * 0.28, py = Math.sin(a) * R * 0.78;
        const sz = R * (1.25 + 0.25 * Math.sin(t * 18 + k));
        ctx.save(); ctx.translate(px, py); ctx.rotate(a + Math.PI * 0.5); ctx.scale(1.4, 0.75);
        ctx.globalAlpha = 0.72;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
    } else if (id === '13') {
      // #13 STYLIZED CEL-SHADED FLAME — crisp flat-art coral/peach/yellow flame crescent gripping the orb's rear hemisphere!
      ctx.globalCompositeOperation = 'source-over';
      const w1 = Math.sin(t * 14) * R * 0.08, w2 = Math.cos(t * 17) * R * 0.07;
      // Outer warm coral flame collar sweeping back from top & bottom shoulders
      ctx.fillStyle = '#ff7d4d';
      ctx.beginPath();
      ctx.moveTo(R * 0.12, -R * 1.02);
      ctx.quadraticCurveTo(-R * 0.85, -R * 1.18 + w1, -R * 1.48, -R * 0.56 + w1);
      ctx.quadraticCurveTo(-R * 1.15, 0, -R * 1.45, R * 0.58 + w2);
      ctx.quadraticCurveTo(-R * 0.85, R * 1.16 + w2, R * 0.10, R * 1.02);
      ctx.arc(0, 0, R * 0.96, 1.46, -1.46, true);
      ctx.closePath();
      ctx.fill();
      // Mid golden-peach cel tongue
      ctx.fillStyle = '#ffb35c';
      ctx.beginPath();
      ctx.moveTo(-R * 0.25, -R * 0.94);
      ctx.quadraticCurveTo(-R * 0.96, -R * 0.88 - w2, -R * 1.32, -R * 0.28 + w1);
      ctx.quadraticCurveTo(-R * 1.08, 0.05, -R * 1.28, R * 0.34 + w2);
      ctx.quadraticCurveTo(-R * 0.94, R * 0.86 + w1, -R * 0.25, R * 0.94);
      ctx.arc(0, 0, R * 0.94, 1.82, -1.82, true);
      ctx.closePath();
      ctx.fill();
      // Inner butter-yellow crisp highlight crescent tucked right against rear rim
      ctx.fillStyle = '#fff27a';
      ctx.beginPath();
      ctx.moveTo(-R * 0.52, -R * 0.78);
      ctx.quadraticCurveTo(-R * 1.14, -R * 0.38 + w1, -R * 1.18, 0);
      ctx.quadraticCurveTo(-R * 1.12, R * 0.40 + w2, -R * 0.52, R * 0.78);
      ctx.arc(0, 0, R * 0.93, 2.15, -2.15, true);
      ctx.closePath();
      ctx.fill();
    } else if (id === '23') {
      // #23 AZURE LIQUID-ARC SLASH — crisp cel-shaded cyan splash arc hugging top shoulder!
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = '#1eb8ff'; ctx.lineWidth = R * 0.18; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, R * 1.04, -2.55, -0.35); ctx.stroke();
      ctx.strokeStyle = '#b4f4ff'; ctx.lineWidth = R * 0.06;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.04, -2.25, -0.65); ctx.stroke();
    } else if (id === '24') {
      // #24 HYPER-GOLD PLASMA BLADE — sharp blinding white-gold leading spear point!
      ctx.globalCompositeOperation = 'lighter';
      const fl = getStar4('g24f', 255, 212, 72, true);
      ctx.globalAlpha = 0.85;
      ctx.drawImage(fl, R * 0.85 - R * 0.9, -R * 0.9, R * 1.8, R * 1.8);
    } else if (id === '19') {
      // #19 WHITE-HOT SPARKLER — intense blinding white-blue pinpoint flare on the orb's surface
      ctx.globalCompositeOperation = 'lighter';
      const fl = getStar4('g19f', 190, 225, 255, true);
      const sz = R * (1.5 + 0.35 * Math.sin(t * 28));
      ctx.globalAlpha = 0.85;
      ctx.drawImage(fl, -R * 0.65 - sz * 0.5, -sz * 0.5, sz, sz);
    }
    ctx.restore();
  }

  function render(id, ctx, dt, w, h) {
    stepPhysics(dt, w, h, id);
    const R = state.orbR, t = state.time;

    // 100% pure #000000 black background · ZERO drop shadows
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    // 1. Continuous ribbon/coil/silk layer (ONLY for trails that genuinely use them)
    drawStyleRibbon(ctx, id, R, t);

    // 2. World-space detached particles, FBM fire/smoke clouds, petals, stars, grains, bolts
    drawWorldParticles(ctx, id, t);

    // 3. Normal glossy black orb + style-specific asymmetric elemental wrap
    drawBlackOrbWithStyleWrap(ctx, id, R, t);
  }


  function emit(
    s: TrailSimState,
    id: string,
    ex: number,
    ey: number,
    tx: number,
    ty: number,
    nx: number,
    ny: number,
    spd: number,
    sm: number
  ): void {
    state = s;
    emitAt(id, ex, ey, tx, ty, nx, ny, spd, sm);
  }

  function stepParticles(s: TrailSimState, clampedDt: number, maxParticles: number): void {
    state = s;
    for (let i = state.parts.length - 1; i >= 0; i--) {
      const p = state.parts[i];
      p.age += clampedDt;
      if (p.age >= p.maxAge) {
        state.parts.splice(i, 1);
        continue;
      }
      if (p.kind === 'boltShard') {
        for (let j = 0; j < p.pts.length; j++) {
          p.pts[j][0] += p.vx * clampedDt + (rand() - 0.5) * 2.2;
          p.pts[j][1] += p.vy * clampedDt + (rand() - 0.5) * 2.2;
        }
        p.vx *= 0.94;
        p.vy *= 0.94;
        continue;
      }
      if (p.kind === 'shockRing') continue;
      if (p.curl) {
        const [cx, cy] = curlVel(p.x, p.y, state.time);
        p.vx += cx * p.curl * clampedDt;
        p.vy += cy * p.curl * clampedDt;
      }
      if (p.grav) p.vy += p.grav * clampedDt;
      p.x += p.vx * clampedDt;
      p.y += p.vy * clampedDt;
      const df = Math.pow(p.drag !== undefined ? p.drag : 0.96, clampedDt * 60);
      p.vx *= df;
      p.vy *= df;
      if (p.vrot) p.rot += p.vrot * clampedDt;
    }
    const cap = Math.max(24, maxParticles);
    if (state.parts.length > cap) {
      state.parts.splice(0, state.parts.length - cap);
    }
    for (let i = state.flashes.length - 1; i >= 0; i--) {
      state.flashes[i].age += clampedDt;
      if (state.flashes[i].age >= state.flashes[i].maxAge) state.flashes.splice(i, 1);
    }
  }

  function recordBounce(s: TrailSimState, id: string, px: number, py: number): void {
    state = s;
    const theme = THEME_RGB[id] || [80, 160, 255];
    state.flashes.push({ x: px, y: py, age: 0, maxAge: 0.22, col: theme });
  }

  function draw(
    s: TrailSimState,
    id: string,
    ctx: CanvasRenderingContext2D,
    showHead: boolean,
    detached: boolean,
    R: number
  ): void {
    state = s;
    const t = state.time;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    // 1. Continuous ribbon/coil/silk layer
    drawStyleRibbon(ctx, id, R, t);

    // 2. World-space detached particles
    drawWorldParticles(ctx, id, t);

    // 3. Optional orb head + style-specific asymmetric elemental wrap
    if (!detached) {
      drawBlackOrbWithStyleWrap(ctx, id, R, t, showHead);
    }

    ctx.restore();
  }

  return { emit, stepParticles, draw, recordBounce };
}

export function getPackBRunner(): TrailPackRunner {
  if (!cachedPackB) {
    cachedPackB = createPackBRunner();
  }
  return cachedPackB;
}
