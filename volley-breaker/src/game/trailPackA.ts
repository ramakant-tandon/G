// @ts-nocheck
import type { TrailPackRunner, TrailSimState } from './trailTypes';

let cachedPackA: TrailPackRunner | null = null;

function createPackARunner(): TrailPackRunner {
  let rng = 918273645;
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
    return vnoise2(x, y) * 0.50 + vnoise2(x * 2.03 + 11.4, y * 2.03 + 5.7) * 0.27 +
           vnoise2(x * 4.11 + 27.1, y * 4.11 + 19.8) * 0.15 + vnoise2(x * 8.17 + 9.2, y * 8.17 + 41.3) * 0.08;
  }
  // Ridged Multifractal Noise -> creates razor-crisp wispy smoke tendrils, plasma filaments & real flames!
  function ridged2(x, y) {
    let sum = 0, amp = 0.55, freq = 1.0, weight = 1.0;
    for (let o = 0; o < 4; o++) {
      let n = 1.0 - Math.abs(vnoise2(x * freq + o * 13.7, y * freq + o * 7.3) * 2.0 - 1.0);
      n = n * n * weight;
      weight = Math.max(0.2, Math.min(1.0, n * 1.8));
      sum += n * amp;
      freq *= 2.08;
      amp *= 0.50;
    }
    return Math.min(1, sum);
  }
  // 2D Worley / Voronoi cellular distance for real cracked volcanic magma fissures!
  function worleyEdge2(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let d1 = 9, d2 = 9;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = ix + dx, cy = iy + dy;
        const px = cx + 0.15 + hash2(cx * 1.3 + 4.1, cy * 1.7 + 9.2) * 0.7;
        const py = cy + 0.15 + hash2(cx * 2.1 + 17.3, cy * 1.1 + 3.8) * 0.7;
        const dist = Math.hypot(x - px, y - py);
        if (dist < d1) { d2 = d1; d1 = dist; }
        else if (dist < d2) { d2 = dist; }
      }
    }
    return d2 - d1; // 0 right on the crack fissure!
  }
  function curlVel(x, y, t) {
    const s = 0.0085, e = 0.08;
    const n1 = fbm2(x * s, y * s + e + t * 0.35), n2 = fbm2(x * s, y * s - e + t * 0.35);
    const n3 = fbm2(x * s + e, y * s + t * 0.35), n4 = fbm2(x * s - e, y * s + t * 0.35);
    return [(n1 - n2) / (2 * e), -(n3 - n4) / (2 * e)];
  }

  // =========================================================================
  // HIGH-RES PROCEDURAL TEXTURE & ART SPRITE BAKERY (NO GENERIC AI BLOBS!)
  // =========================================================================
  const texCache = {};

  function bakePixelSprite(key, sz, fn) {
    if (texCache[key]) return texCache[key];
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'), img = ctx.createImageData(sz, sz), data = img.data;
    const half = sz * 0.5;
    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const dx = (x - half) / half, dy = (y - half) / half;
        const r = Math.hypot(dx, dy);
        if (r >= 1.0) continue;
        const res = fn(dx, dy, r);
        if (!res || res[3] <= 0.005) continue;
        const idx = (y * sz + x) * 4;
        data[idx] = Math.max(0, Math.min(255, res[0] | 0));
        data[idx + 1] = Math.max(0, Math.min(255, res[1] | 0));
        data[idx + 2] = Math.max(0, Math.min(255, res[2] | 0));
        data[idx + 3] = Math.max(0, Math.min(255, (res[3] * 255) | 0));
      }
    }
    ctx.putImageData(img, 0, 0);
    texCache[key] = c; return c;
  }

  // 1. Ridged-Multifractal Turbulent Fire / Dragon Breath / Corona Stamp (96x96 crisp filaments!)
  function getRidgedFire(paletteName, variant) {
    const seed = 4.3 + variant * 13.7;
    return bakePixelSprite('rfire_' + paletteName + '_' + variant, 96, (dx, dy, r) => {
      const wx = fbm2(dx * 2.6 + seed, dy * 2.6 + seed * 1.4) - 0.5;
      const wy = fbm2(dx * 2.6 + seed + 6.1, dy * 2.6 + seed * 1.1 + 3.4) - 0.5;
      const rid = ridged2((dx + wx * 0.8) * 2.4 + seed, (dy + wy * 0.8) * 2.4 + seed);
      const fb = fbm2((dx + wx * 0.6) * 3.1 + seed, (dy + wy * 0.6) * 3.1 + seed);
      const d = Math.pow(Math.max(0, 1 - r), 1.3) * Math.max(0, rid * 0.95 + fb * 0.65 - 0.22);
      if (d <= 0.02) return null;
      const h = Math.min(1, d * 1.1 + rid * 0.35);
      if (paletteName === 'solar') {
        if (h > 0.82) return [255, 252, 212, Math.min(1, d * 1.4)];
        if (h > 0.54) return [255, 174 + (h - 0.54) * 270, 22 + (h - 0.54) * 240, Math.min(1, d * 1.3)];
        if (h > 0.28) return [245, 68 + (h - 0.28) * 380, 8, Math.min(1, d * 1.2)];
        return [165, 18, 4, d * 0.95];
      } else if (paletteName === 'dragon') {
        if (h > 0.80) return [255, 248, 168, Math.min(1, d * 1.4)];
        if (h > 0.52) return [84 + (h - 0.52) * 520, 246, 112 - (h - 0.52) * 140, Math.min(1, d * 1.3)];
        if (h > 0.26) return [14, 186 + (h - 0.26) * 220, 118, Math.min(1, d * 1.2)];
        return [6, 98, 64, d * 0.9];
      } else if (paletteName === 'comet') {
        if (h > 0.78) return [242, 252, 255, Math.min(1, d * 1.3)];
        if (h > 0.45) return [132 + (h - 0.45) * 310, 212 + (h - 0.45) * 120, 255, Math.min(1, d * 1.1)];
        return [52, 138, 228, d * 0.85];
      } else if (paletteName === 'nebulaV') {
        return [128 + h * 118, 44 + h * 68, 212 + h * 43, d * 0.88];
      } else if (paletteName === 'nebulaM') {
        return [212 + h * 43, 46 + h * 88, 164 + h * 82, d * 0.88];
      } else { // nebulaT (deep teal)
        return [22 + h * 78, 156 + h * 92, 188 + h * 66, d * 0.88];
      }
    });
  }

  // 2. Real Voronoi Cracked Basalt Rock with Glowing Molten Magma Fissures (#06 Magma Core)
  function getVoronoiMagma(variant) {
    const seed = 11.2 + variant * 9.7;
    return bakePixelSprite('vmagma_' + variant, 96, (dx, dy, r) => {
      const warp = (fbm2(dx * 3.0 + seed, dy * 3.0 + seed) - 0.5) * 0.35;
      const radNoise = r + warp * 0.45;
      if (radNoise > 0.92) return null;
      const rockAlpha = radNoise > 0.76 ? Math.max(0, (0.92 - radNoise) / 0.16) : 1.0;
      const edge = worleyEdge2((dx + warp) * 3.1 + seed, (dy + warp) * 3.1 + seed * 1.3);
      const grain = fbm2(dx * 12 + seed, dy * 12 + seed);
      // Deep glowing fissure right along Voronoi boundaries!
      if (edge < 0.15) {
        const hot = Math.pow(1 - edge / 0.15, 1.4);
        if (hot > 0.65) return [255, 242, 148, rockAlpha];
        if (hot > 0.30) return [255, 128 + hot * 140, 14, rockAlpha];
        return [215, 42, 6, rockAlpha];
      }
      // Chiseled dark volcanic basalt face with top-left directional bevel shading + subtle orange bounce near cracks
      const shade = Math.max(0, Math.min(1, 0.35 - dx * 0.25 - dy * 0.28 + grain * 0.45));
      const crackBounce = Math.max(0, 1 - (edge - 0.15) / 0.22);
      const R = 26 + shade * 38 + crackBounce * 110;
      const G = 22 + shade * 30 + crackBounce * 32;
      const B = 24 + shade * 32;
      return [R, G, B, rockAlpha];
    });
  }

  // 3. Shadow Smoke: Volumetric Pitch-Black Smoke Cloud with Razor-Crisp Violet Rim Light (#41)
  function getShadowSmoke(variant) {
    const seed = 31.4 + variant * 11.9;
    return bakePixelSprite('ssmk_' + variant, 96, (dx, dy, r) => {
      const wx = fbm2(dx * 2.5 + seed, dy * 2.5 + seed) - 0.5;
      const wy = fbm2(dx * 2.5 + seed + 4.3, dy * 2.5 + seed + 7.1) - 0.5;
      const n = fbm2((dx + wx * 0.9) * 3.2 + seed, (dy + wy * 0.9) * 3.2 + seed);
      const d = Math.pow(Math.max(0, 1 - r), 0.72) * (n * 1.55 - 0.22);
      if (d < 0.20) return null;
      const alpha = Math.min(1, (d - 0.20) * 3.8);
      // Outer crisp rim band glows arcane purple; deep interior stays velvety pitch-black obsidian!
      const rim = Math.max(0, 1 - Math.abs(d - 0.30) / 0.14);
      const core = Math.min(1, Math.max(0, (d - 0.36) * 2.2));
      const R = (158 * rim + 14 * (1 - core));
      const G = (42 * rim + 8 * (1 - core));
      const B = (255 * rim + 24 * (1 - core));
      return [R, G, B, alpha * 0.96];
    });
  }

  // 4. Dry Windblown Sand Cloud Texture (#09 Sandstorm)
  function getSandTex(variant) {
    const seed = 51.2 + variant * 8.9;
    return bakePixelSprite('sand_' + variant, 88, (dx, dy, r) => {
      const wx = fbm2(dx * 2.8 + seed, dy * 2.8 + seed) - 0.5;
      const n = fbm2((dx + wx * 0.8) * 3.8 + seed, dy * 3.8 + seed);
      const grit = hash2((dx * 48) | 0, (dy * 48) | 0);
      const d = Math.pow(Math.max(0, 1 - r), 1.35) * Math.max(0, n * 1.35 - 0.25);
      if (d <= 0.02) return null;
      const g = 0.82 + grit * 0.36;
      return [Math.min(255, (186 + n * 58) * g), Math.min(255, (142 + n * 48) * g), Math.min(255, (76 + n * 34) * g), Math.min(0.82, d * 1.15)];
    });
  }

  // 5. Intricate 6-Fold Dendritic Crystalline Snowflake (#02 Frostbite)
  function getSnowflake(variant) {
    const key = 'sflake_' + variant;
    if (texCache[key]) return texCache[key];
    const sz = 64, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.translate(32, 32);
    // Subtle crisp icy core hexagon
    ctx.fillStyle = 'rgba(208,248,255,0.45)';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const r = 6.5;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8fbff'; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.rotate((i * Math.PI) / 3);
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(25, 0); ctx.stroke();
      // Dendritic crystal side branches at 60 degrees
      const branches = variant === 0 ? [[9, 7], [16, 8.5], [21, 4.5]] : [[8, 6], [14, 9.5], [20, 5.5]];
      ctx.lineWidth = 1.45;
      for (const [bx, bl] of branches) {
        ctx.beginPath();
        ctx.moveTo(bx, 0); ctx.lineTo(bx + bl * 0.55, -bl * 0.85);
        ctx.moveTo(bx, 0); ctx.lineTo(bx + bl * 0.55, bl * 0.85);
        ctx.stroke();
      }
      // Diamond crystal tip
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(28, 0); ctx.lineTo(24, -2.5); ctx.lineTo(21, 0); ctx.lineTo(24, 2.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    texCache[key] = c; return c;
  }

  // 6. Veined Botanical Cherry Blossom Petal (#05) & Serrated Wind Leaf (#08)
  function getBotanicalSprite(kind) {
    const key = 'bot_' + kind;
    if (texCache[key]) return texCache[key];
    const sz = 56, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'); ctx.translate(28, 28);
    if (kind === 'sakura') {
      const gr = ctx.createLinearGradient(-18, 0, 18, 0);
      gr.addColorStop(0, '#ff8cb8'); gr.addColorStop(0.45, '#ffcce2'); gr.addColorStop(0.85, '#fff0f6'); gr.addColorStop(1, '#ffffff');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.bezierCurveTo(-11, -15, 8, -16, 17, -5);
      ctx.lineTo(12, 0); ctx.lineTo(17, 5);
      ctx.bezierCurveTo(8, 16, -11, 15, -18, 0);
      ctx.closePath(); ctx.fill();
      // Delicate botanical veins
      ctx.strokeStyle = 'rgba(235,112,162,0.42)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(-15, 0); ctx.quadraticCurveTo(-2, -1, 10, 0);
      ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, -6, 9, -6);
      ctx.moveTo(-8, 0); ctx.quadraticCurveTo(0, 6, 9, 6);
      ctx.stroke();
    } else { // wind leaf
      const gr = ctx.createLinearGradient(-18, -6, 18, 6);
      gr.addColorStop(0, '#3a7d3c'); gr.addColorStop(0.55, '#68b658'); gr.addColorStop(1, '#a9dc76');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(-18, 0);
      ctx.bezierCurveTo(-8, -12, 8, -11, 19, 0);
      ctx.bezierCurveTo(8, 11, -8, 12, -18, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(230,255,200,0.48)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(16, 0);
      ctx.moveTo(-7, 0); ctx.lineTo(1, -6); ctx.moveTo(-7, 0); ctx.lineTo(1, 6);
      ctx.moveTo(2, 0); ctx.lineTo(9, -5); ctx.moveTo(2, 0); ctx.lineTo(9, 5);
      ctx.stroke();
    }
    texCache[key] = c; return c;
  }

  // 7. Crisp Optical 4-Point Diffraction Star Flare
  function getStarFlare(key, r, g, b) {
    if (texCache[key]) return texCache[key];
    const sz = 64, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'), cx = 32, cy = 32;
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, 13);
    bg.addColorStop(0, 'rgba(255,255,255,1)');
    bg.addColorStop(0.32, `rgba(${r},${g},${b},0.78)`);
    bg.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, sz, sz);
    for (let k = 0; k < 2; k++) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(k * Math.PI * 0.5);
      const lg = ctx.createLinearGradient(-30, 0, 30, 0);
      lg.addColorStop(0, `rgba(${r},${g},${b},0)`);
      lg.addColorStop(0.36, `rgba(${r},${g},${b},0.85)`);
      lg.addColorStop(0.5, 'rgba(255,255,255,1)');
      lg.addColorStop(0.64, `rgba(${r},${g},${b},0.85)`);
      lg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(-30, 0); ctx.quadraticCurveTo(0, -1.9, 30, 0); ctx.quadraticCurveTo(0, 1.9, -30, 0); ctx.fill();
      ctx.restore();
    }
    texCache[key] = c; return c;
  }

  // 8. 8 Intricate Mystical Arcane Rune Sigils (#42 Arcane Runes)
  function getArcaneRune(variant) {
    const key = 'rune_' + variant;
    if (texCache[key]) return texCache[key];
    const sz = 64, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'); ctx.translate(32, 32);
    // Crisp glowing violet outer stroke + white-lavender inner stroke
    const drawSigil = () => {
      ctx.beginPath();
      if (variant === 0) {
        ctx.arc(0, 0, 21, 0, Math.PI * 2);
        ctx.moveTo(0, -21); ctx.lineTo(18, 11); ctx.lineTo(-18, 11); ctx.closePath();
        ctx.moveTo(0, 21); ctx.lineTo(18, -11); ctx.lineTo(-18, -11); ctx.closePath();
      } else if (variant === 1) {
        ctx.moveTo(0, -23); ctx.lineTo(0, 23);
        ctx.moveTo(0, -23); ctx.lineTo(13, -10); ctx.lineTo(-10, 6);
        ctx.moveTo(0, 4); ctx.lineTo(13, 17);
        ctx.moveTo(-12, -12); ctx.lineTo(12, -12);
      } else if (variant === 2) {
        ctx.arc(0, 0, 20, 0, Math.PI * 2);
        ctx.moveTo(13, 0); ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.moveTo(0, -24); ctx.lineTo(0, 24); ctx.moveTo(-24, 0); ctx.lineTo(24, 0);
      } else if (variant === 3) {
        ctx.moveTo(-14, -20); ctx.lineTo(14, -20); ctx.lineTo(-14, 20); ctx.lineTo(14, 20);
        ctx.moveTo(0, -24); ctx.lineTo(0, 24);
      } else if (variant === 4) {
        ctx.arc(0, 0, 18, -Math.PI * 0.8, Math.PI * 0.8);
        ctx.moveTo(-18, 0); ctx.lineTo(20, 0);
        ctx.moveTo(8, -12); ctx.lineTo(20, 0); ctx.lineTo(8, 12);
      } else {
        ctx.moveTo(0, -22); ctx.lineTo(16, 0); ctx.lineTo(0, 22); ctx.lineTo(-16, 0); ctx.closePath();
        ctx.moveTo(0, -11); ctx.lineTo(8, 0); ctx.lineTo(0, 11); ctx.lineTo(-8, 0); ctx.closePath();
      }
    };
    ctx.strokeStyle = 'rgba(168,85,247,0.55)'; ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; drawSigil(); ctx.stroke();
    ctx.strokeStyle = '#d8b4fe'; ctx.lineWidth = 2.0; drawSigil(); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 0.85; drawSigil(); ctx.stroke();
    texCache[key] = c; return c;
  }

  // 9. Multi-Faceted Translucent Quartz/Diamond Crystal Shard (#49)
  function getCrystalPrism(variant) {
    const key = 'crys_' + variant;
    if (texCache[key]) return texCache[key];
    const sz = 56, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'); ctx.translate(28, 28);
    const w = variant === 0 ? 11 : 8, h = variant === 0 ? 24 : 26;
    // Left sunlit facet
    ctx.fillStyle = 'rgba(186,238,255,0.78)';
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(-w, -h * 0.15); ctx.lineTo(-w * 0.6, h * 0.65); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    // Right deep refractive sapphire facet
    ctx.fillStyle = 'rgba(56,162,255,0.68)';
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, -h * 0.15); ctx.lineTo(w * 0.6, h * 0.65); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    // Center bright specular prism plane
    ctx.fillStyle = 'rgba(240,252,255,0.92)';
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w * 0.42, -h * 0.1); ctx.lineTo(0, h * 0.55); ctx.lineTo(-w * 0.35, -h * 0.15); ctx.closePath(); ctx.fill();
    // Razor crystal edge highlights
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(0, -h); ctx.lineTo(-w, -h * 0.15); ctx.lineTo(-w * 0.6, h * 0.65); ctx.lineTo(0, h); ctx.lineTo(w * 0.6, h * 0.65); ctx.lineTo(w, -h * 0.15); ctx.closePath();
    ctx.moveTo(0, -h); ctx.lineTo(0, h);
    ctx.stroke();
    texCache[key] = c; return c;
  }

  // 10. Crater-Shaded Silvery Crescent Moon (#29 Moonlight)
  function getCrescentMoon() {
    if (texCache.cmoon) return texCache.cmoon;
    const sz = 48, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.save();
    ctx.restore();
    // 10. Pixel-shaded 3D Lunar Crescent Moon with real FBM mare craters & silver-pearl terminator (#29 Moonlight)
    texCache.cmoon = bakePixelSprite('cmoon_pbr', 64, (dx, dy, r) => {
      if (r > 0.88) return null;
      const dCut = Math.hypot(dx - 0.34, dy + 0.14);
      if (dCut < 0.74) return null;
      const edgeA = Math.min(1, (0.88 - r) / 0.08) * Math.min(1, (dCut - 0.74) / 0.07);
      const nz = Math.sqrt(Math.max(0.01, 1 - (dx * dx + dy * dy) / (0.88 * 0.88)));
      const nx = dx / 0.88, ny = dy / 0.88;
      const mare = fbm2(dx * 5.2 + 4.1, dy * 5.2 + 8.3);
      const crater = fbm2(dx * 14.0 + 1.7, dy * 14.0 + 3.9);
      const diff = Math.max(0.18, -nx * 0.65 - ny * 0.45 + nz * 0.65);
      const tex = 0.72 + mare * 0.24 + (crater - 0.5) * 0.16;
      const lit = Math.min(1.12, diff * tex + Math.pow(Math.max(0, 1 - nz), 2.5) * 0.32);
      return [218 * lit + 22, 230 * lit + 20, 250 * lit + 12, edgeA];
    });
    return texCache.cmoon;
  }

  // 11. 3D Glossy Enamel Heart & Cheerful Smiley (#38 Emoji / Hearts)
  function getGlossyEmoji(kind) {
    const key = 'emo_' + kind;
    if (texCache[key]) return texCache[key];
    const sz = 60, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'); ctx.translate(30, 30);
    if (kind === 'heart') {
      const gr = ctx.createRadialGradient(-7, -9, 2, 0, 2, 25);
      gr.addColorStop(0, '#ffa4b8'); gr.addColorStop(0.32, '#ff174d'); gr.addColorStop(0.80, '#b0002d'); gr.addColorStop(1, '#5c0018');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.moveTo(0, 19);
      ctx.bezierCurveTo(-26, 5, -26, -19, -10.5, -19);
      ctx.bezierCurveTo(-2.5, -19, 0, -10.5, 0, -10.5);
      ctx.bezierCurveTo(0, -10.5, 2.5, -19, 10.5, -19);
      ctx.bezierCurveTo(26, -19, 26, 5, 0, 19);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,175,198,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.beginPath(); ctx.ellipse(-10, -10, 5.2, 2.6, -0.58, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.48)';
      ctx.beginPath(); ctx.arc(10, -10.5, 2.4, 0, Math.PI * 2); ctx.fill();
    } else {
      const gr = ctx.createRadialGradient(-7, -8, 2, 0, 0, 22);
      gr.addColorStop(0, '#fff9b8'); gr.addColorStop(0.42, '#ffd426'); gr.addColorStop(0.86, '#dc8200'); gr.addColorStop(1, '#8c4900');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(0, 0, 20, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,244,175,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.beginPath(); ctx.ellipse(-7, -10.5, 6.2, 2.8, -0.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#381900';
      ctx.beginPath(); ctx.ellipse(-6.5, -3.5, 2.4, 3.3, 0, 0, Math.PI * 2); ctx.ellipse(6.5, -3.5, 2.4, 3.3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#381900'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 1.5, 9.8, 0.28, Math.PI - 0.28); ctx.stroke();
    }
    texCache[key] = c; return c;
  }

  // 12. REAL 3D ANALYTICAL PBR SMOOTH CORNERLESS THICK 24K GOLD COIN (16 spin angles, ZERO engraving!)
  // Implicit surface: (r/R)^5 + (z/T)^2 = 1 -> exact studio-lit mirror gold from smooth-gold-coin!
  function getSmoothGoldCoin(frameIdx) {
    const f = ((frameIdx % 16) + 16) % 16;
    const key = 'gcoin3d_' + f;
    if (texCache[key]) return texCache[key];
    const sz = 56, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'), img = ctx.createImageData(sz, sz), data = img.data;
    const ang = (f / 16) * Math.PI;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const tilt = 0.22, ct = Math.cos(tilt), st = Math.sin(tilt);
    const Rc = 0.78, Tc = 0.175; // Thick smooth cornerless gold bullion coin!
    const invR2 = 1 / (Rc * Rc), invT2 = 1 / (Tc * Tc);
    const half = sz * 0.5;

    for (let py = 0; py < sz; py++) {
      const sy = (py + 0.5 - half) / half;
      for (let px = 0; px < sz; px++) {
        const sx = (px + 0.5 - half) / half;
        if (sx * sx + sy * sy > 0.92) continue;
        // Safe uniform-clamped raymarch along z (+0.95 -> -0.95) so face-on AND edge-on coins NEVER overshoot!
        let tHit = -9, hit = false;
        let z = 0.92;
        for (let step = 0; step < 44; step++) {
          const y1 = sy * ct - z * st, z1 = sy * st + z * ct;
          const qx = sx * ca + z1 * sa, qz = -sx * sa + z1 * ca, qy = y1;
          const u = (qx * qx + qy * qy) * invR2;
          const fv = Math.pow(Math.max(u, 1e-7), 2.5) + (qz * qz) * invT2 - 1.0;
          if (fv <= 0.002) { tHit = z; hit = true; break; }
          z -= Math.min(0.055, Math.max(0.016, fv * 0.035));
          if (z < -0.92) break;
        }
        if (!hit) continue;
        // Refine exact surface intersection with 5 binary-search steps for glass-smooth normal!
        let zLo = tHit, zHi = tHit + 0.058;
        for (let b = 0; b < 5; b++) {
          const zm = 0.5 * (zLo + zHi);
          const y1 = sy * ct - zm * st, z1 = sy * st + zm * ct;
          const qx = sx * ca + z1 * sa, qz = -sx * sa + z1 * ca, qy = y1;
          const u = (qx * qx + qy * qy) * invR2;
          if (Math.pow(Math.max(u, 1e-7), 2.5) + (qz * qz) * invT2 - 1.0 <= 0) zLo = zm; else zHi = zm;
        }
        const zf = zLo;
        const y1 = sy * ct - zf * st, z1 = sy * st + zf * ct;
        const qx = sx * ca + z1 * sa, qz = -sx * sa + z1 * ca, qy = y1;
        const u = (qx * qx + qy * qy) * invR2;
        const u15 = u * Math.sqrt(Math.max(u, 1e-7));
        // Analytical local gradient -> world normal
        let gx = 5.0 * u15 * qx * invR2, gy = 5.0 * u15 * qy * invR2, gz = 2.0 * qz * invT2;
        const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
        // Back to world space
        const wx = gx * ca - gz * sa, wz1 = gx * sa + gz * ca;
        const wy = gy * ct + wz1 * st, wz = -gy * st + wz1 * ct;
        // View dir V = (0, 0, 1) -> Reflection vector R = 2*(N.V)*N - V
        const ndv = Math.max(0.02, wz);
        const rx = 2 * ndv * wx, ry = 2 * ndv * wy, rz = 2 * ndv * wz - 1;
        // Studio softbox reflection bands (exact 24K mirror gold look!)
        const band1 = Math.pow(Math.max(0, 1 - Math.abs(rx * 0.72 + ry * 0.68 - 0.35) * 2.1), 2.4);
        const band2 = Math.pow(Math.max(0, 1 - Math.abs(rx * 0.55 - ry * 0.82 + 0.52) * 2.8), 3.0) * 0.75;
        const keySpec = Math.pow(Math.max(0, -wx * 0.42 - wy * 0.55 + wz * 0.72), 14.0);
        const fres = Math.pow(1 - ndv, 2.6);
        const env = Math.min(1.25, 0.22 + band1 * 0.88 + band2 * 0.55 + fres * 0.48 + Math.max(0, -wy * 0.35 + wz * 0.35));
        // 24K Gold metallic ramp: deep amber (#4a2d04) -> rich 24K gold (#e5b83b) -> champagne (#fff1a8) -> pure white spec!
        const R = Math.min(255, (48 + env * 208 + keySpec * 120) | 0);
        const G = Math.min(255, (24 + env * 168 + Math.max(0, env - 0.65) * 95 + keySpec * 130) | 0);
        const B = Math.min(255, (4 + Math.max(0, env - 0.45) * 125 + Math.max(0, env - 0.85) * 140 + keySpec * 145) | 0);
        const idx = (py * sz + px) * 4;
        data[idx] = R; data[idx + 1] = G; data[idx + 2] = B; data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    texCache[key] = c; return c;
  }

  // 13. 3D Pixel-Shaded Translucent Glossy Liquid Glob (Toxic Slime #04, Aqua #07, Bubblegum #33, Honey #40)
  function getGlossyLiquidGlob(key, baseRGB, deepRGB, rimRGB) {
    return bakePixelSprite('liq_' + key, 64, (dx, dy, r) => {
      if (r > 0.92) return null;
      const edgeA = r > 0.80 ? (0.92 - r) / 0.12 : 1.0;
      const nx = dx / 0.92, ny = dy / 0.92;
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      const fres = Math.pow(1 - nz, 2.2);
      // Internal subsurface caustic pooling near bottom-right + dual crisp studio window highlights!
      const caust = Math.pow(Math.max(0, nx * 0.45 + ny * 0.65 + 0.15), 2.0) * 0.65;
      const spec1 = Math.pow(Math.max(0, -nx * 0.52 - ny * 0.58 + nz * 0.63), 26.0);
      const spec2 = Math.pow(Math.max(0, nx * 0.35 + ny * 0.48 + nz * 0.80), 18.0) * 0.32;
      const bodyT = Math.min(1, nz * 0.72 + caust);
      const R = deepRGB[0] * (1 - bodyT) + baseRGB[0] * bodyT + rimRGB[0] * fres * 0.68 + (spec1 + spec2) * 255;
      const G = deepRGB[1] * (1 - bodyT) + baseRGB[1] * bodyT + rimRGB[1] * fres * 0.68 + (spec1 + spec2) * 255;
      const B = deepRGB[2] * (1 - bodyT) + baseRGB[2] * bodyT + rimRGB[2] * fres * 0.68 + (spec1 + spec2) * 255;
      return [R, G, B, edgeA * (0.76 + fres * 0.24 + spec1 * 0.24)];
    });
  }

  // 14. Organic 3D Bump-Mapped Wet Acrylic Paint Splat (#36 Paint Splatter)
  function getWetPaintSplat(variant, rCol, gCol, bCol) {
    const seed = 7.3 + variant * 11.1;
    return bakePixelSprite('splat_' + variant + '_' + rCol + '_' + gCol, 72, (dx, dy, r) => {
      const ang = Math.atan2(dy, dx);
      const lobes = 0.62 + 0.22 * Math.sin(ang * 5 + seed) + 0.14 * Math.cos(ang * 8 - seed * 1.4) + 0.08 * Math.sin(ang * 13 + seed);
      const dist = r / lobes;
      if (dist >= 1.0) return null;
      const h = Math.sqrt(Math.max(0.001, 1 - dist * dist));
      const edgeA = dist > 0.86 ? (1.0 - dist) / 0.14 : 1.0;
      const nx = (dx / lobes) * 0.9, ny = (dy / lobes) * 0.9, nz = h;
      const nl = Math.hypot(nx, ny, nz) || 1;
      const spec = Math.pow(Math.max(0, (-nx * 0.45 - ny * 0.55 + nz * 0.70) / nl), 16.0);
      const shade = 0.65 + 0.38 * Math.max(0, (-nx * 0.3 - ny * 0.4 + nz * 0.85) / nl);
      return [rCol * shade + spec * 245, gCol * shade + spec * 245, bCol * shade + spec * 245, edgeA];
    });
  }

  // 15. Real 3D Glazed Spiral Peppermint Candy Disc (#35 Candy Cane)
  function getPeppermintCandy(variant) {
    const seed = variant * 1.5;
    return bakePixelSprite('pmint_' + variant, 64, (dx, dy, r) => {
      if (r > 0.90) return null;
      const edgeA = r > 0.80 ? (0.90 - r) / 0.10 : 1.0;
      const nx = dx / 0.90, ny = dy / 0.90, nz = Math.sqrt(Math.max(0.02, 1 - (nx * nx + ny * ny) * 0.68));
      const ang = Math.atan2(dy, dx) + r * 3.1 + seed;
      const swirl = Math.sin(ang * 4.0);
      const isRed = swirl > 0.0;
      const diff = 0.66 + 0.36 * Math.max(0, -nx * 0.35 - ny * 0.45 + nz * 0.82);
      const spec = Math.pow(Math.max(0, -nx * 0.48 - ny * 0.55 + nz * 0.68), 22.0);
      const baseR = isRed ? 236 : 252, baseG = isRed ? 28 : 252, baseB = isRed ? 48 : 255;
      return [baseR * diff + spec * 255, baseG * diff + spec * 255, baseB * diff + spec * 255, edgeA];
    });
  }

  // 16. Faceted Frosted Ice Crystal Shard (#02 Frostbite)
  function getIceShard(variant) {
    const key = 'icesh_' + variant;
    if (texCache[key]) return texCache[key];
    const sz = 48, c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d'); ctx.translate(24, 24);
    const w = variant === 0 ? 9 : 6, h = variant === 0 ? 20 : 22;
    ctx.fillStyle = 'rgba(186,244,255,0.82)';
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(-w, -h * 0.1); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(92,208,255,0.72)';
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(w, -h * 0.1); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(0, -h); ctx.lineTo(-w, -h * 0.1); ctx.lineTo(0, h); ctx.lineTo(w, -h * 0.1); ctx.closePath(); ctx.moveTo(0, -h); ctx.lineTo(0, h); ctx.stroke();
    texCache[key] = c; return c;
  }

  // Fractal jagged lightning polygon helper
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
      pts = next; d *= 0.54;
    }
    return pts;
  }

  function drawFacetedArc(ctx, pts, baseW, outerCol, midCol, coreCol, alpha = 1) {
    if (pts.length < 2 || alpha <= 0.02) return;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    ctx.strokeStyle = outerCol; ctx.lineWidth = baseW * 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'miter'; ctx.stroke();
    const left = [], right = [];
    for (let i = 0; i < pts.length; i++) {
      const u = i / (pts.length - 1), p = pts[i], p0 = pts[Math.max(0, i - 1)], p1 = pts[Math.min(pts.length - 1, i + 1)];
      let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl, ny = tx / tl;
      let kink = 0;
      if (i > 0 && i < pts.length - 1) {
        const ax = p[0] - p0[0], ay = p[1] - p0[1], al = Math.hypot(ax, ay) || 1;
        const bx = p1[0] - p[0], by = p1[1] - p[1], bl = Math.hypot(bx, by) || 1;
        kink = Math.max(0, 1 - (ax * bx + ay * by) / (al * bl));
      }
      const hw = baseW * (0.28 + 0.85 * Math.sin(u * Math.PI)) * (1 + kink * 2.2);
      left.push([p[0] + nx * hw, p[1] + ny * hw]);
      right.push([p[0] - nx * hw, p[1] - ny * hw]);
    }
    ctx.beginPath();
    left.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
    ctx.closePath(); ctx.fillStyle = midCol; ctx.fill();
    ctx.beginPath();
    pts.forEach((p, i) => i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]));
    ctx.strokeStyle = coreCol; ctx.lineWidth = Math.max(0.9, baseW * 0.62); ctx.stroke();
    ctx.restore();
  }

  // =========================================================================
  // CORE PHYSICS, PATH HISTORY, BOUNCE ANCHORS & WORLD-SPACE PARTICLES
  // =========================================================================
  let state: any = {
    x: 0, y: 0, vx: 380, vy: 0, visAngle: 0, orbR: 24,
    time: 0, distAccum: 0, emitAccum: 0,
    path: [],       // Spline history for ribbons, coils, brush strokes, equalizer, checker, etc.
    parts: [],      // World-space detached particles (real physics, curl, gravity, inward pull, 3D tumble)
    anchors: [],    // Constellation star anchors (especially pinned at bounce vertices!)
    clones: [],     // Ghost / Glitch afterimage snapshots
    flashes: [],    // Wall-bounce impact bursts
    mode: 'ltr',    // 'ltr' | 'bounce' | 'pointer'
    speedMult: 1.0, // 0.45 | 1.0 | 2.0 | 3.6
    pointer: { active: false, x: 0, y: 0 },
    lastW: 0, lastH: 0, activeId: '01'
  };

  const THEME_RGB = {
    '01':[255,138,24],'02':[116,238,255],'03':[255,230,72],'04':[132,255,36],'05':[255,178,214],
    '06':[255,96,22],'07':[46,196,255],'08':[210,224,238],'09':[222,168,88],'10':[255,192,48],
    '11':[255,48,168],'12':[42,245,98],'13':[255,56,92],'14':[186,88,255],'15':[218,244,255],
    '16':[32,232,148],'17':[46,236,255],'18':[255,38,68],'19':[98,128,255],'20':[56,198,255],
    '21':[132,142,255],'22':[168,228,255],'23':[142,56,255],'24':[255,112,216],'25':[192,118,255],
    '26':[255,126,38],'27':[52,242,164],'28':[228,242,255],'29':[232,240,255],'30':[255,208,68],
    '31':[72,218,255],'32':[255,78,128],'33':[255,132,202],'34':[255,208,58],'35':[255,68,78],
    '36':[255,62,154],'37':[42,226,255],'38':[255,72,118],'39':[168,255,52],'40':[255,178,24],
    '41':[168,68,255],'42':[186,98,255],'43':[46,218,255],'44':[192,216,242],'45':[244,248,255],
    '46':[210,222,238],'47':[48,236,212],'48':[42,238,136],'49':[136,226,255],'50':[255,255,255]
  };

  function samplePath(u) {
    const tr = state.path, n = tr.length;
    if (!n) return { x: state.x, y: state.y, tx: Math.cos(state.visAngle), ty: Math.sin(state.visAngle), nx: -Math.sin(state.visAngle), ny: Math.cos(state.visAngle), dist: state.distAccum, spd: Math.hypot(state.vx, state.vy) };
    if (n === 1) return tr[0];
    const idx = Math.max(0, Math.min(n - 1, u * (n - 1))), i0 = Math.floor(idx), i1 = Math.min(n - 1, i0 + 1), f = idx - i0, a = tr[i0], b = tr[i1];
    const pPrev = tr[Math.max(0, i0 - 1)], pNext = tr[Math.min(n - 1, i1 + 1)];
    let tx = pNext.x - pPrev.x, ty = pNext.y - pPrev.y; const tl = Math.hypot(tx, ty);
    if (tl > 0.001) { tx /= tl; ty /= tl; } else { tx = a.tx + (b.tx - a.tx) * f; ty = a.ty + (b.ty - a.ty) * f; }
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx, ty, nx: -ty, ny: tx, dist: a.dist + (b.dist - a.dist) * f, spd: a.spd + (b.spd - a.spd) * f };
  }

  function buildRibbon(steps, widthFn, offsetFn) {
    const left = [], right = [], centers = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, pt = samplePath(u);
      const off = offsetFn ? offsetFn(u, pt) : 0;
      const hw = Math.max(0.4, widthFn(u, pt));
      const cx = pt.x + pt.nx * off, cy = pt.y + pt.ny * off;
      centers.push([cx, cy, pt.nx, pt.ny, u, pt.dist]);
      left.push([cx + pt.nx * hw, cy + pt.ny * hw]);
      right.push([cx - pt.nx * hw, cy - pt.ny * hw]);
    }
    return { left, right, centers };
  }

  function fillClosedRibbon(ctx, rib, fillStyle) {
    if (rib.left.length < 2) return;
    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    for (let i = 0; i < rib.left.length; i++) {
      if (i === 0) ctx.moveTo(rib.left[i][0], rib.left[i][1]);
      else ctx.lineTo(rib.left[i][0], rib.left[i][1]);
    }
    for (let i = rib.right.length - 1; i >= 0; i--) ctx.lineTo(rib.right[i][0], rib.right[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  function fillSegRibbon(ctx, rib, colorFn, seal = true) {
    const n = rib.left.length - 1; if (n < 1) return;
    for (let i = 0; i < n; i++) {
      const col = colorFn((i + 0.5) / n, i, rib.centers[i]);
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(rib.left[i][0], rib.left[i][1]);
      ctx.lineTo(rib.left[i + 1][0], rib.left[i + 1][1]);
      ctx.lineTo(rib.right[i + 1][0], rib.right[i + 1][1]);
      ctx.lineTo(rib.right[i][0], rib.right[i][1]);
      ctx.closePath(); ctx.fill();
      if (seal) { ctx.strokeStyle = col; ctx.lineWidth = 0.8; ctx.stroke(); }
    }
  }

  // Group hooks registered cleanly below by the 5 group modules
  const groupHooks = { emit: [], drawRibbon: [], drawParticlesOpaque: [], drawParticlesAdd: [], drawOrbWrap: [] };

  function resetPhysics(w, h, id) {
    state.lastW = w; state.lastH = h;
    if (id) state.activeId = id;
    state.orbR = Math.max(17, Math.min(27, Math.min(w, h) * 0.052));
    state.path.length = 0; state.parts.length = 0; state.anchors.length = 0; state.clones.length = 0; state.flashes.length = 0;
    state.distAccum = 0; state.emitAccum = 0;

    if (state.mode === 'ltr') {
      state.x = Math.max(state.orbR * 2, w * 0.14); state.y = h * 0.5;
      state.vx = 385; state.vy = 0; state.visAngle = 0;
      const preSteps = 34, dtStep = 0.016;
      for (let i = 0; i < preSteps; i++) stepPhysics(dtStep, w, h, state.activeId, true);
    } else if (state.mode === 'bounce') {
      state.x = w * 0.24; state.y = h * 0.44;
      const a = 0.54, sp = 420;
      state.vx = Math.cos(a) * sp; state.vy = Math.sin(a) * sp; state.visAngle = a;
      if (state.activeId === '28') state.anchors.push({ x: state.x, y: state.y, age: 0, maxAge: 3.4, major: true });
    } else {
      state.x = w * 0.5; state.y = h * 0.5; state.vx = 280; state.vy = 0; state.visAngle = 0;
    }
  }

  function setMode(mode, w, h) { state.mode = mode; resetPhysics(w || state.lastW || 800, h || state.lastH || 500, state.activeId); }
  function setSpeed(mult) { state.speedMult = mult; }
  function setPointer(x, y, active) { state.pointer.x = x; state.pointer.y = y; state.pointer.active = active; }

  function spawnBounceImpact(ix, iy, wallNx, wallNy, themeColor, id) {
    state.flashes.push({ x: ix, y: iy, age: 0, maxAge: 0.22, col: themeColor });
    if (id === '28') state.anchors.push({ x: ix, y: iy, age: 0, maxAge: 4.0, major: true });
    for (let k = 0; k < 10; k++) {
      const a = Math.atan2(wallNy, wallNx) + (rand() - 0.5) * 2.0;
      const sp = 110 + rand() * 240 * Math.min(1.6, Math.sqrt(state.speedMult));
      state.parts.push({ kind: 'spark', x: ix, y: iy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, maxAge: 0.20 + rand() * 0.20, sz: 1.4 + rand() * 2.2, col: themeColor, drag: 0.94, h: rand() });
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
    const emitStride = 6.0;

    for (let s = 0; s < subSteps; s++) {
      const prevX = state.x, prevY = state.y;
      let bounced = false;
      if (state.mode === 'ltr') {
        state.vx = 385 * sm; state.vy = 0;
        state.x += state.vx * subDt; state.y = h * 0.5;
        const clearMargin = Math.max(280, Math.min(w * 0.55, 440)) * (0.75 + 0.25 * Math.min(2.2, sm));
        if (!internalPre && state.x > w + clearMargin) {
          state.x = -state.orbR - 14; state.y = h * 0.5;
          state.path.length = 0; state.parts.length = 0; state.anchors.length = 0; state.clones.length = 0;
        }
      } else if (state.mode === 'bounce') {
        const baseSpd = 430 * sm, curSpd = Math.hypot(state.vx, state.vy) || baseSpd;
        state.vx = (state.vx / curSpd) * baseSpd; state.vy = (state.vy / curSpd) * baseSpd;
        state.x += state.vx * subDt; state.y += state.vy * subDt;
        if (state.x < pad) { state.x = pad; state.vx = Math.abs(state.vx); bounced = true; spawnBounceImpact(pad - state.orbR * 0.5, state.y, 1, 0, theme, id); }
        else if (state.x > w - pad) { state.x = w - pad; state.vx = -Math.abs(state.vx); bounced = true; spawnBounceImpact(w - pad + state.orbR * 0.5, state.y, -1, 0, theme, id); }
        if (state.y < pad) { state.y = pad; state.vy = Math.abs(state.vy); bounced = true; spawnBounceImpact(state.x, pad - state.orbR * 0.5, 0, 1, theme, id); }
        else if (state.y > h - pad) { state.y = h - pad; state.vy = -Math.abs(state.vy); bounced = true; spawnBounceImpact(state.x, h - pad + state.orbR * 0.5, 0, -1, theme, id); }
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

      if (moveDist > 0.01 && moveDist < w * 0.6) {
        state.distAccum += moveDist;
        state.emitAccum += moveDist;
        while (state.emitAccum >= emitStride) {
          state.emitAccum -= emitStride;
          const backFrac = state.emitAccum / Math.max(0.001, moveDist);
          const ex = state.x - moveDx * backFrac, ey = state.y - moveDy * backFrac;
          for (let g = 0; g < groupHooks.emit.length; g++) {
            if (groupHooks.emit[g](id, ex, ey, tx, ty, nx, ny, spd, sm)) break;
          }
        }
      }

      const prev = state.path.length ? state.path[state.path.length - 1] : null;
      const stepD = prev ? Math.hypot(state.x - prev.x, state.y - prev.y) : 999;
      if (bounced || stepD >= 4.2) {
        state.path.push({ x: state.x, y: state.y, tx, ty, nx, ny, age: 0, dist: state.distAccum, spd });
      }
    }

    const maxAge = 0.62 / Math.pow(sm, 0.42);
    const maxLen = Math.min(Math.max(w, h) * 0.64, 520) * (0.74 + 0.26 * Math.min(2.4, sm));
    for (let i = state.path.length - 1; i >= 0; i--) state.path[i].age += clampedDt;
    while (state.path.length > 2 && (state.path[0].age > maxAge || (state.distAccum - state.path[0].dist) > maxLen)) state.path.shift();
    if (state.path.length) { const last = state.path[state.path.length - 1]; last.x = state.x; last.y = state.y; }

    // Simulate world-space detached particles
    for (let i = state.parts.length - 1; i >= 0; i--) {
      const p = state.parts[i];
      p.age += clampedDt;
      if (p.age >= p.maxAge) { state.parts.splice(i, 1); continue; }
      if (p.kind === 'boltShard') {
        for (let j = 0; j < p.pts.length; j++) { p.pts[j][0] += p.vx * clampedDt + (rand() - 0.5) * 1.8; p.pts[j][1] += p.vy * clampedDt + (rand() - 0.5) * 1.8; }
        p.vx *= 0.93; p.vy *= 0.93; continue;
      }
      if (p.kind === 'pcbTrace') continue;
      if (p.pullIn) {
        // Real Black Hole inward gravitational vortex pull toward the live trail spine / orb!
        const dx = (p.tx !== undefined ? p.tx : state.x) - p.x;
        const dy = (p.ty !== undefined ? p.ty : state.y) - p.y;
        const dist = Math.hypot(dx, dy) + 6;
        const f = p.pullIn / Math.max(18, dist);
        p.vx += (dx / dist * f - dy / dist * f * 0.55) * clampedDt * 60;
        p.vy += (dy / dist * f + dx / dist * f * 0.55) * clampedDt * 60;
      }
      if (p.curl) {
        const [cx, cy] = curlVel(p.x, p.y, state.time);
        p.vx += cx * p.curl * clampedDt; p.vy += cy * p.curl * clampedDt;
      }
      if (p.grav) p.vy += p.grav * clampedDt;
      p.x += p.vx * clampedDt; p.y += p.vy * clampedDt;
      const df = Math.pow(p.drag !== undefined ? p.drag : 0.96, clampedDt * 60);
      p.vx *= df; p.vy *= df;
      if (p.vrot) p.rot += p.vrot * clampedDt;
    }
    if (state.parts.length > 1100) state.parts.splice(0, state.parts.length - 1100);

    for (let i = state.anchors.length - 1; i >= 0; i--) {
      state.anchors[i].age += clampedDt;
      if (state.anchors[i].age >= state.anchors[i].maxAge) state.anchors.splice(i, 1);
    }
    for (let i = state.clones.length - 1; i >= 0; i--) {
      state.clones[i].age += clampedDt;
      if (state.clones[i].age >= state.clones[i].maxAge) state.clones.splice(i, 1);
    }
    for (let i = state.flashes.length - 1; i >= 0; i--) {
      state.flashes[i].age += clampedDt;
      if (state.flashes[i].age >= state.flashes[i].maxAge) state.flashes.splice(i, 1);
    }
  }

  // Sleek glossy obsidian black orb (ZERO drop shadow, physically grounded rim bounce!)
  function drawBlackOrb(ctx, id, R, t, showBody = true) {
    const cx = state.x, cy = state.y, ang = state.visAngle;
    const [r, g, b] = THEME_RGB[id] || [80, 160, 255];
    const noBackGlow = id === '02' || id === '04' || id === '05' || id === '08' || id === '09' || id === '20' || id === '29' || id === '32' || id === '33' || id === '34' || id === '35' || id === '36' || id === '38' || id === '39' || id === '40' || id === '45' || id === '46' || id === '49' || id === '50';
    if (!noBackGlow) {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.globalCompositeOperation = 'lighter';
      const bg = ctx.createRadialGradient(-R * 0.35, 0, R * 0.35, -R * 0.25, 0, R * 1.65);
      bg.addColorStop(0, `rgba(${r},${g},${b},0.22)`);
      bg.addColorStop(0.55, `rgba(${r},${g},${b},0.07)`);
      bg.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(-R * 0.25, 0, R * 1.65, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (showBody) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = 'source-over';
    const body = ctx.createRadialGradient(-R * 0.30, -R * 0.32, R * 0.04, 0, 0, R);
    body.addColorStop(0.0, '#2e3340');
    body.addColorStop(0.24, '#12151c');
    body.addColorStop(0.72, '#040407');
    body.addColorStop(1.0, '#010102');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();

    // Subtle trail-facing rim reflection
    ctx.rotate(ang);
    const rim = ctx.createRadialGradient(R * 0.28, 0, R * 0.65, 0, 0, R);
    rim.addColorStop(0.0, 'rgba(0,0,0,0)');
    rim.addColorStop(0.78, `rgba(${r},${g},${b},0.04)`);
    rim.addColorStop(0.95, `rgba(${r},${g},${b},${noBackGlow ? '0.24' : '0.42'})`);
    rim.addColorStop(1.0, `rgba(${Math.min(255, r + 60)},${Math.min(255, g + 60)},${Math.min(255, b + 60)},${noBackGlow ? '0.32' : '0.62'})`);
    ctx.fillStyle = rim; ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(-ang);

    // Glossy specular glass reflection
    const spec = ctx.createRadialGradient(-R * 0.34, -R * 0.36, 0, -R * 0.34, -R * 0.36, R * 0.34);
    spec.addColorStop(0.0, 'rgba(255,255,255,0.44)');
    spec.addColorStop(0.45, 'rgba(235,244,255,0.14)');
    spec.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = spec; ctx.beginPath(); ctx.arc(-R * 0.34, -R * 0.36, R * 0.34, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    }

    // Style-authentic asymmetric orb wrap (only where physically warranted, e.g. Eclipse corona, Voltage arcs!)
    for (let g = 0; g < groupHooks.drawOrbWrap.length; g++) {
      if (groupHooks.drawOrbWrap[g](ctx, id, R, t)) break;
    }
  }

  function render(id, ctx, dt, w, h) {
    stepPhysics(dt, w, h, id);
    const R = state.orbR, t = state.time;
    // Pure #000000 black background · ZERO drop shadows
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    // 1. Style ribbon / spline layer (ONLY for genuine line/curve/helix/sonar/brush trails — ZERO generic cones!)
    for (let g = 0; g < groupHooks.drawRibbon.length; g++) {
      if (groupHooks.drawRibbon[g](ctx, id, R, t)) break;
    }

    // 2. Pass 1: Opaque / Matte / Textured / Glossy / 3D particles
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < state.parts.length; i++) {
      ctx.globalAlpha = 1;
      const p = state.parts[i];
      const life = p.age / p.maxAge;
      const fade = life < 0.12 ? (life / 0.12) : Math.pow(1 - (life - 0.12) / 0.88, 1.15);
      for (let g = 0; g < groupHooks.drawParticlesOpaque.length; g++) {
        if (groupHooks.drawParticlesOpaque[g](ctx, p, life, fade, t, R)) break;
      }
    }

    // 3. Pass 2: Luminous / Fire / Sparks / Energy / Stars / Runes
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < state.parts.length; i++) {
      ctx.globalAlpha = 1;
      const p = state.parts[i];
      const life = p.age / p.maxAge;
      const fade = life < 0.12 ? (life / 0.12) : Math.pow(1 - (life - 0.12) / 0.88, 1.2);
      if (p.kind === 'spark') {
        const [r, g, b] = p.col, sp = Math.hypot(p.vx, p.vy) || 1, len = Math.min(13, sp * 0.032 + p.sz);
        ctx.strokeStyle = `rgba(${r},${g},${b},${fade.toFixed(3)})`; ctx.lineWidth = p.sz * 0.85; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - (p.vx / sp) * len, p.y - (p.vy / sp) * len); ctx.stroke();
        continue;
      }
      for (let g = 0; g < groupHooks.drawParticlesAdd.length; g++) {
        if (groupHooks.drawParticlesAdd[g](ctx, p, life, fade, t, R)) break;
      }
    }

    // Bounce impact rings
    for (let i = 0; i < state.flashes.length; i++) {
      const fl = state.flashes[i], u = fl.age / fl.maxAge, [r, g, b] = fl.col, rad = R * (0.4 + u * 1.7), a = (1 - u) * (1 - u);
      ctx.strokeStyle = `rgba(${r},${g},${b},${(a * 0.72).toFixed(3)})`; ctx.lineWidth = (1 - u) * 3.0;
      ctx.beginPath(); ctx.arc(fl.x, fl.y, rad, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 4. Glossy black orb + authentic style wrap
    drawBlackOrb(ctx, id, R, t);
  }

  // Expose internal toolkit to the 5 group modules cleanly
  const api = {
    rand, hash2, vnoise2, fbm2, ridged2, worleyEdge2, curlVel,
    getRidgedFire, getVoronoiMagma, getShadowSmoke, getSandTex,
    getSnowflake, getBotanicalSprite, getStarFlare, getArcaneRune,
    getCrystalPrism, getCrescentMoon, getGlossyEmoji,
    getSmoothGoldCoin, getGlossyLiquidGlob, getWetPaintSplat, getPeppermintCandy, getIceShard,
    makeFractalBolt, drawFacetedArc,
    samplePath, buildRibbon, fillClosedRibbon, fillSegRibbon,
    groupHooks
  };
  // GROUP 1: ELEMENTAL & NATURE (01–10) — ZERO THICK AI CONES · PURE TEXTURED ASSETS & PARTICLES
(function registerGroup1(api) {
  const { rand, hash2, getRidgedFire, getVoronoiMagma, getSandTex, getSnowflake, getBotanicalSprite, getGlossyLiquidGlob, getIceShard, makeFractalBolt, drawFacetedArc, samplePath, groupHooks } = api;

  groupHooks.emit.push(function emitGroup1(id, ex, ey, tx, ty, nx, ny, spd, sm) {
    const R = state.orbR, bx = -tx, by = -ty, lifeScale = 1 / Math.pow(sm, 0.34);
    if (id === '01') {
      // 01 Solar Flare: pure layered ridged-multifractal solar fire tongues + rising hot orange-yellow embers (NO solid cone!)
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.78) {
          const s = (rand() - 0.5) * R * 0.95;
          state.parts.push({ kind: 'solarFire', x: ex + bx * R * (0.2 + rand() * 0.4) + nx * s, y: ey + by * R * (0.2 + rand() * 0.4) + ny * s, vx: bx * (28 + rand() * 72) + nx * (rand() - 0.5) * 42, vy: by * (28 + rand() * 72) + ny * (rand() - 0.5) * 42, age: 0, maxAge: (0.42 + rand() * 0.38) * lifeScale, sz: R * (1.05 + rand() * 0.95), grow: 0.75, rot: Math.atan2(by, bx) + (rand() - 0.5) * 0.7, vrot: (rand() - 0.5) * 3.2, v: (rand() * 3) | 0, curl: 62, grav: -28, drag: 0.96 });
        }
      }
      if (rand() < 0.85) {
        const s = (rand() - 0.5) * R * 1.45;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (45 + rand() * 105) + nx * (rand() - 0.5) * 62, vy: by * (45 + rand() * 105) + ny * (rand() - 0.5) * 62, age: 0, maxAge: (0.46 + rand() * 0.48) * lifeScale, sz: 1.6 + rand() * 2.5, col: rand() < 0.48 ? [255,236,104] : [255,108,22], curl: 62, grav: -52, drag: 0.96 });
      }
      return true;
    } else if (id === '02') {
      // 02 Frostbite: spinning intricate 6-fold dendritic snowflakes + faceted translucent ice crystal shards (NO thick cone!)
      if (rand() < 0.62) {
        const s = (rand() - 0.5) * R * 1.65;
        state.parts.push({ kind: 'snowflake', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (14 + rand() * 42) + nx * (rand() - 0.5) * 46, vy: by * (14 + rand() * 42) + ny * (rand() - 0.5) * 46, age: 0, maxAge: (0.82 + rand() * 0.72) * lifeScale, sz: (13 + rand() * 15) * (R / 24), rot: rand() * 6.28, vrot: (rand() - 0.5) * 5.2, v: (rand() * 2) | 0, curl: 36, grav: 10, drag: 0.976 });
      }
      if (rand() < 0.68) {
        const s = (rand() - 0.5) * R * 1.4;
        state.parts.push({ kind: 'iceShard', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (26 + rand() * 62) + nx * (rand() - 0.5) * 48, vy: by * (26 + rand() * 62) + ny * (rand() - 0.5) * 48, age: 0, maxAge: (0.58 + rand() * 0.52) * lifeScale, sz: (9 + rand() * 11) * (R / 24), rot: rand() * 6.28, vrot: (rand() - 0.5) * 7.2, v: (rand() * 2) | 0, drag: 0.97 });
      }
      return true;
    } else if (id === '03') {
      // 03 High Voltage: snapping yellow-white fractal lightning bolts & electric sparks
      if (rand() < 0.45) {
        const s = (rand() - 0.5) * R * 1.15;
        const a = Math.atan2(by, bx) + (rand() - 0.5) * 1.35;
        const len = R * (1.2 + rand() * 1.9);
        const sx = ex + bx * R * 0.35 + nx * s, sy = ey + by * R * 0.35 + ny * s;
        const pts = makeFractalBolt(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len, R * 0.46, 3, (rand() * 1e6) | 0);
        state.parts.push({ kind: 'boltShard', pts, vx: bx * 26, vy: by * 26, age: 0, maxAge: (0.14 + rand() * 0.14) * lifeScale, w: R * (0.075 + rand() * 0.065), outer: 'rgba(255,196,12,0.45)', mid: 'rgba(255,232,74,0.96)', core: 'rgba(255,255,244,1)', seed: rand() * 100 });
      }
      if (rand() < 0.52) {
        const a = Math.atan2(by, bx) + (rand() - 0.5) * 2.2;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.3, y: ey + by * R * 0.3, vx: Math.cos(a) * (95 + rand() * 170), vy: Math.sin(a) * (95 + rand() * 170), age: 0, maxAge: 0.22 * lifeScale, sz: 1.3 + rand() * 1.8, col: [255,246,162], drag: 0.93 });
      }
      return true;
    } else if (id === '04') {
      // 04 Toxic Slime: pure 3D pixel-shaded translucent glossy green acid slime globs + dripping droplets downward (NO thick ribbon!)
      if (rand() < 0.78) {
        const s = (rand() - 0.5) * R * 1.15;
        state.parts.push({ kind: 'slimeGlob', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (14 + rand() * 34) + nx * (rand() - 0.5) * 32, vy: by * (14 + rand() * 34) + ny * (rand() - 0.5) * 28, age: 0, maxAge: (0.64 + rand() * 0.54) * lifeScale, sz: (8 + rand() * 12) * (R / 24), grav: 16, drag: 0.972 });
      }
      if (rand() < 0.52) {
        const s = (rand() - 0.5) * R * 1.05;
        state.parts.push({ kind: 'slimeDrip', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s + R * 0.25, vx: bx * (8 + rand() * 20) + (rand() - 0.5) * 18, vy: 34 + rand() * 54, age: 0, maxAge: (0.72 + rand() * 0.65) * lifeScale, sz: (3.8 + rand() * 5.0) * (R / 24), grav: 145, drag: 0.988 });
      }
      return true;
    } else if (id === '05') {
      // 05 Cherry Blossom: pure lush 3D-tumbling veined botanical sakura petals (NO thick pink ribbon!)
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.62) {
          const s = (rand() - 0.5) * R * 1.7;
          state.parts.push({ kind: 'sakuraPetal', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (18 + rand() * 56) + nx * (rand() - 0.5) * 56, vy: by * (18 + rand() * 56) + ny * (rand() - 0.5) * 56, age: 0, maxAge: (0.92 + rand() * 0.85) * lifeScale, sz: (13 + rand() * 12) * (R / 24), rot: rand() * 6.28, vrot: (rand() - 0.5) * 5.0, spinS: 4 + rand() * 5.5, spinP: rand() * 6.28, curl: 66, grav: 18, drag: 0.974 });
        }
      }
      return true;
    } else if (id === '06') {
      // 06 Magma Core: real Voronoi cracked basalt rock chunks glowing molten lava + ash + lava embers!
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 0.95;
        state.parts.push({ kind: 'magmaRock', x: ex + bx * R * 0.4 + nx * s, y: ey + by * R * 0.4 + ny * s, vx: bx * (18 + rand() * 48) + nx * (rand() - 0.5) * 34, vy: by * (18 + rand() * 48) + ny * (rand() - 0.5) * 34, age: 0, maxAge: (0.68 + rand() * 0.58) * lifeScale, sz: R * (0.95 + rand() * 0.92), grow: 0.42, rot: rand() * 6.28, vrot: (rand() - 0.5) * 2.5, v: (rand() * 3) | 0, curl: 36, drag: 0.968 });
      }
      if (rand() < 0.68) {
        const s = (rand() - 0.5) * R * 1.35;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (38 + rand() * 86) + nx * (rand() - 0.5) * 52, vy: by * (38 + rand() * 86) + ny * (rand() - 0.5) * 52, age: 0, maxAge: (0.48 + rand() * 0.50) * lifeScale, sz: 1.5 + rand() * 2.4, col: rand() < 0.5 ? [255,132,24] : [255,222,88], curl: 58, grav: -38, drag: 0.96 });
      }
      if (rand() < 0.45) {
        const s = (rand() - 0.5) * R * 1.45;
        state.parts.push({ kind: 'ashChip', x: ex + bx * R * 0.4 + nx * s, y: ey + by * R * 0.4 + ny * s, vx: bx * (14 + rand() * 38) + nx * (rand() - 0.5) * 42, vy: by * (14 + rand() * 38) + ny * (rand() - 0.5) * 42, age: 0, maxAge: (0.74 + rand() * 0.62) * lifeScale, sz: 2.5 + rand() * 3.8, rot: rand() * 6.28, vrot: (rand() - 0.5) * 5.2, curl: 62, grav: -18, drag: 0.974 });
      }
      return true;
    } else if (id === '07') {
      // 07 Aqua Jet: pure 3D glossy translucent water droplets + shimmering air bubbles + crisp spray (NO solid blue cone!)
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 1.2;
        state.parts.push({ kind: 'aquaGlob', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (22 + rand() * 58) + nx * (rand() - 0.5) * 44, vy: by * (22 + rand() * 58) + ny * (rand() - 0.5) * 44, age: 0, maxAge: (0.56 + rand() * 0.52) * lifeScale, sz: (7 + rand() * 11) * (R / 24), curl: 40, grav: 12, drag: 0.97 });
      }
      if (rand() < 0.68) {
        const s = (rand() - 0.5) * R * 1.45;
        state.parts.push({ kind: 'aquaBubble', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (18 + rand() * 44) + nx * (rand() - 0.5) * 42, vy: by * (18 + rand() * 44) + ny * (rand() - 0.5) * 42, age: 0, maxAge: (0.72 + rand() * 0.66) * lifeScale, sz: (3.2 + rand() * 7.5) * (R / 24), curl: 48, grav: -32, drag: 0.974 });
      }
      return true;
    } else if (id === '08') {
      // 08 Tornado Gust: tumbling veined green wind leaves swirling in crisp airy vortex eddies
      if (rand() < 0.58) {
        const s = (rand() - 0.5) * R * 1.7;
        state.parts.push({ kind: 'windLeaf', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (26 + rand() * 64) + nx * (rand() - 0.5) * 74, vy: by * (26 + rand() * 64) + ny * (rand() - 0.5) * 74, age: 0, maxAge: (0.82 + rand() * 0.76) * lifeScale, sz: (12 + rand() * 11) * (R / 24), rot: rand() * 6.28, vrot: (rand() - 0.5) * 8.8, spinS: 6 + rand() * 6, spinP: rand() * 6.28, curl: 96, drag: 0.972 });
      }
      return true;
    } else if (id === '09') {
      // 09 Sandstorm: pure textured matte windblown golden sand clouds + dense grainy ochre sand particles (NO solid ribbon!)
      if (rand() < 0.68) {
        const s = (rand() - 0.5) * R * 1.15;
        state.parts.push({ kind: 'sandCloud', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (24 + rand() * 58) + nx * (rand() - 0.5) * 44, vy: by * (24 + rand() * 58) + ny * (rand() - 0.5) * 44, age: 0, maxAge: (0.64 + rand() * 0.56) * lifeScale, sz: R * (1.0 + rand() * 1.05), grow: 1.32, rot: rand() * 6.28, vrot: (rand() - 0.5) * 2.5, v: (rand() * 3) | 0, curl: 80, drag: 0.968 });
      }
      for (let k = 0; k < 6; k++) {
        const s = (rand() + rand() - 1) * R * 1.8;
        const pal = [[242,204,132],[218,166,86],[186,132,62],[252,230,178]];
        state.parts.push({ kind: 'sandGrain', x: ex + bx * R * (rand() * 0.4) + nx * s, y: ey + by * R * (rand() * 0.4) + ny * s, vx: bx * (30 + rand() * 86) + nx * (rand() - 0.5) * 58, vy: by * (30 + rand() * 86) + ny * (rand() - 0.5) * 58, age: 0, maxAge: (0.60 + rand() * 0.64) * lifeScale, sz: 1.1 + rand() * 2.4, col: pal[(rand() * pal.length) | 0], curl: 86, grav: 14, drag: 0.968 });
      }
      return true;
    } else if (id === '10') {
      // 10 Solar Eclipse: pure burning ridged golden solar corona flames erupting around dark shadow puffs (NO solid orange cone!)
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.72) {
          const side = k === 0 ? 1 : -1;
          state.parts.push({ kind: 'solarFire', x: ex + bx * R * 0.3 + nx * side * R * (0.48 + rand() * 0.42), y: ey + by * R * 0.3 + ny * side * R * (0.48 + rand() * 0.42), vx: bx * (22 + rand() * 52) + nx * side * (16 + rand() * 34), vy: by * (22 + rand() * 52) + ny * side * (16 + rand() * 34), age: 0, maxAge: (0.44 + rand() * 0.40) * lifeScale, sz: R * (0.95 + rand() * 0.85), grow: 0.82, rot: rand() * 6.28, vrot: (rand() - 0.5) * 2.8, v: (rand() * 3) | 0, curl: 54, drag: 0.964 });
        }
      }
      if (rand() < 0.65) {
        state.parts.push({ kind: 'eclipseVoid', x: ex + bx * R * 0.35, y: ey + by * R * 0.35, vx: bx * (18 + rand() * 32), vy: by * (18 + rand() * 32), age: 0, maxAge: (0.42 + rand() * 0.32) * lifeScale, sz: R * (0.68 + rand() * 0.25), drag: 0.97 });
      }
      return true;
    }
    return false;
  });

  groupHooks.drawRibbon.push(function drawRibbonGroup1(ctx, id, R, t) {
    if (state.path.length < 3) return false;
    const head = samplePath(1), tail = samplePath(0.05);

    if (id === '03') {
      // 03 High Voltage: snapping 18fps yellow-white jagged fractal lightning bolts!
      ctx.globalCompositeOperation = 'lighter';
      const step = Math.floor(t * 18);
      for (let b = 0; b < 2; b++) {
        const pts = [];
        const segs = 16;
        for (let i = 0; i <= segs; i++) {
          const u = 0.12 + (i / segs) * 0.88, pt = samplePath(u);
          const jit = (hash2(step * 17 + i * 3.1 + b * 29, i) - 0.5) * 2 * R * (b === 0 ? 0.82 : 1.15) * Math.sin(u * Math.PI);
          pts.push([pt.x + pt.nx * jit, pt.y + pt.ny * jit]);
        }
        drawFacetedArc(ctx, pts, R * (b === 0 ? 0.13 : 0.075), 'rgba(255,190,10,0.42)', 'rgba(255,236,78,0.96)', 'rgba(255,255,248,1)', b === 0 ? 0.96 : 0.72);
      }
      return true;
    } else if (id === '08') {
      // 08 Tornado Gust: thin delicate gossamer wind-shear spiral filaments (NO thick solid bands!)
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) {
          const u = i / 48, pt = samplePath(u);
          const off = Math.sin(u * 13 - t * 13 + k * 1.57) * R * (0.48 + 0.95 * (1 - u)) * Math.sin(u * Math.PI);
          const px = pt.x + pt.nx * off, py = pt.y + pt.ny * off;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        const col = k % 2 === 0 ? '236,244,252' : '152,166,184';
        g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(0.5, `rgba(${col},0.42)`); g.addColorStop(1, `rgba(${col},0.62)`);
        ctx.strokeStyle = g; ctx.lineWidth = k % 2 === 0 ? 1.8 : 1.25; ctx.stroke();
      }
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesOpaque.push(function drawOpaqueGroup1(ctx, p, life, fade, t) {
    if (p.kind === 'magmaRock') {
      const spr = getVoronoiMagma(p.v);
      const sz = p.sz * (0.72 + life * p.grow);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, fade * 1.18);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'ashChip') {
      const s = p.sz * (0.65 + 0.35 * fade);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.88; ctx.fillStyle = '#524b4a';
      ctx.beginPath(); ctx.moveTo(-s, -s * 0.4); ctx.lineTo(s * 0.7, -s * 0.7); ctx.lineTo(s, s * 0.4); ctx.lineTo(-s * 0.3, s * 0.7); ctx.closePath(); ctx.fill();
      ctx.restore();
      return true;
    } else if (p.kind === 'sakuraPetal' || p.kind === 'windLeaf') {
      const spr = getBotanicalSprite(p.kind === 'sakuraPetal' ? 'sakura' : 'leaf');
      const flip = 0.26 + 0.74 * Math.abs(Math.cos(t * p.spinS + p.spinP));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, flip);
      ctx.globalAlpha = Math.min(1, fade * 1.18);
      ctx.drawImage(spr, -p.sz * 0.5, -p.sz * 0.5, p.sz, p.sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'slimeGlob') {
      const spr = getGlossyLiquidGlob('slime', [132,252,32], [28,118,8], [220,255,148]);
      const sz = p.sz * (0.65 + 0.5 * Math.sin(life * Math.PI));
      ctx.globalAlpha = Math.min(1, fade * 1.15);
      ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      return true;
    } else if (p.kind === 'slimeDrip') {
      const r = p.sz * (0.6 + 0.4 * fade);
      const stretch = Math.min(2.6, 1 + Math.abs(p.vy) * 0.012);
      ctx.save(); ctx.translate(p.x, p.y);
      ctx.globalAlpha = fade * 0.96;
      const gr = ctx.createRadialGradient(-r * 0.25, -r * 0.1, r * 0.1, 0, 0, r * 1.3);
      gr.addColorStop(0, '#d8ff72'); gr.addColorStop(0.45, '#72f218'); gr.addColorStop(1, '#267806');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(0, -r * 1.65 * stretch); ctx.quadraticCurveTo(r * 1.15, 0, 0, r * 1.05); ctx.quadraticCurveTo(-r * 1.15, 0, 0, -r * 1.65 * stretch); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,235,0.88)';
      ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.1, r * 0.24, r * 0.44, -0.25, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return true;
    } else if (p.kind === 'aquaGlob') {
      const spr = getGlossyLiquidGlob('aqua', [56,198,255], [10,82,168], [218,248,255]);
      const sz = p.sz * (0.62 + 0.48 * Math.sin(life * Math.PI));
      ctx.globalAlpha = fade * 0.92;
      ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      return true;
    } else if (p.kind === 'aquaBubble') {
      const rad = p.sz * (0.7 + 0.4 * Math.sin(life * Math.PI));
      ctx.globalAlpha = fade * 0.92;
      ctx.fillStyle = 'rgba(116,222,255,0.16)'; ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(176,242,255,0.92)'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = Math.max(1.0, rad * 0.18); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.65, -2.4, -1.5); ctx.stroke();
      return true;
    } else if (p.kind === 'sandCloud') {
      const spr = getSandTex(p.v);
      const sz = p.sz * (0.68 + life * p.grow);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.72;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'sandGrain') {
      const [r, g, b] = p.col;
      ctx.globalAlpha = fade * 0.94; ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(p.x - p.sz * 0.5, p.y - p.sz * 0.5, p.sz, p.sz);
      return true;
    } else if (p.kind === 'eclipseVoid') {
      const rad = p.sz * (1 - life * 0.75);
      ctx.globalAlpha = fade * 0.95; ctx.fillStyle = '#000000';
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesAdd.push(function drawAddGroup1(ctx, p, life, fade, t) {
    if (p.kind === 'solarFire') {
      const spr = getRidgedFire('solar', p.v);
      const sz = p.sz * (0.72 + life * p.grow);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.88;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'snowflake') {
      const spr = getSnowflake(p.v);
      const sz = p.sz * (0.55 + 0.55 * Math.sin(life * Math.PI));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.96;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'iceShard') {
      const spr = getIceShard(p.v);
      const sz = p.sz * (0.6 + 0.45 * fade);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.92;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'boltShard') {
      const flk = Math.sin(t * 58 + (p.seed || 0)) > -0.35 ? 1 : 0.35;
      drawFacetedArc(ctx, p.pts, p.w * (1 - life * 0.5), p.outer, p.mid, p.core, fade * flk);
      return true;
    }
    return false;
  });

  groupHooks.drawOrbWrap.push(function drawWrapGroup1(ctx, id, R, t) {
    const cx = state.x, cy = state.y, ang = state.visAngle;
    if (id === '03') {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(ang); ctx.globalCompositeOperation = 'lighter';
      const step = Math.floor(t * 18);
      for (let k = 0; k < 2; k++) {
        const s0 = step * 31 + k * 77;
        const a0 = (k === 0 ? -2.7 : 2.7) + (hash2(s0, 2) - 0.5) * 0.6;
        const a1 = a0 + (k === 0 ? 1.7 : -1.7);
        const pts = [];
        for (let i = 0; i <= 6; i++) {
          const f = i / 6, a = a0 + (a1 - a0) * f, rad = R * (1.04 + (hash2(s0 + i, 5) - 0.5) * 0.28);
          pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
        }
        drawFacetedArc(ctx, pts, R * 0.10, 'rgba(255,190,10,0.45)', 'rgba(255,236,78,0.96)', 'rgba(255,255,248,1)', 0.95);
      }
      ctx.restore();
      return true;
    } else if (id === '10') {
      ctx.save(); ctx.translate(cx, cy); ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 4; k++) {
        const a = t * 1.4 + k * 1.57;
        const spr = getRidgedFire('solar', k % 3);
        const sz = R * 2.18;
        ctx.save(); ctx.rotate(a); ctx.globalAlpha = 0.54;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz); ctx.restore();
      }
      ctx.strokeStyle = 'rgba(255,232,126,0.95)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.03, 0, Math.PI * 2); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#010102'; ctx.beginPath(); ctx.arc(0, 0, R * 0.96, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return true;
    }
    return false;
  });
})(api);


// GROUP 2: SCI-FI & CYBER (11–20) — ZERO THICK AI CONES · CRISP TECH & VOLUMETRIC PLASMA
(function registerGroup2(api) {
  const { rand, getRidgedFire, makeFractalBolt, drawFacetedArc, samplePath, buildRibbon, fillClosedRibbon, groupHooks } = api;

  groupHooks.emit.push(function emitGroup2(id, ex, ey, tx, ty, nx, ny, spd, sm) {
    const R = state.orbR, bx = -tx, by = -ty, lifeScale = 1 / Math.pow(sm, 0.34);
    if (id === '11') {
      if (rand() < 0.35) {
        const side = rand() < 0.5 ? 1 : -1;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.3 + nx * side * R * 0.62, y: ey + by * R * 0.3 + ny * side * R * 0.62, vx: bx * (35 + rand() * 75) + nx * side * 22, vy: by * (35 + rand() * 75) + ny * side * 22, age: 0, maxAge: 0.28 * lifeScale, sz: 1.4 + rand() * 1.4, col: side > 0 ? [255,48,168] : [24,236,255], drag: 0.94 });
      }
      return true;
    } else if (id === '12') {
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 1.75;
        state.parts.push({ kind: 'matrixChar', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (4 + rand() * 14), vy: 28 + rand() * 54, age: 0, maxAge: (0.76 + rand() * 0.74) * lifeScale, ch: rand() < 0.5 ? '0' : '1', sz: Math.round((10 + rand() * 6) * (R / 24)), lead: rand() < 0.34, flipT: rand() * 5, grav: 24, drag: 0.99 });
      }
      return true;
    } else if (id === '13') {
      if ((Math.floor(state.distAccum / (R * 1.05)) !== Math.floor((state.distAccum - 6) / (R * 1.05)))) {
        const jx = (rand() - 0.5) * R * 0.75, jy = (rand() - 0.5) * R * 0.55;
        state.parts.push({ kind: 'rgbGlitchBlock', x: ex + bx * R * 0.35 + jx, y: ey + by * R * 0.35 + jy, vx: bx * 12, vy: 0, age: 0, maxAge: 0.44 * lifeScale, w: R * (1.15 + rand() * 0.95), h: R * (0.26 + rand() * 0.65), split: R * (0.24 + rand() * 0.36), seed: rand() * 100, drag: 0.98 });
      }
      if (rand() < 0.36) {
        const s = (rand() - 0.5) * R * 1.65;
        state.parts.push({ kind: 'rgbSlice', x: ex + bx * R * 0.4 + nx * s, y: ey + by * R * 0.4 + ny * s, vx: bx * 18, vy: 0, age: 0, maxAge: 0.26 * lifeScale, w: R * (0.8 + rand() * 1.8), h: 2 + rand() * 4, col: rand() < 0.33 ? [255,36,68] : (rand() < 0.66 ? [36,255,112] : [42,148,255]), drag: 0.98 });
      }
      return true;
    } else if (id === '14') {
      // 14 Plasma Beam: pure turbulent ridged violet-magenta plasma clouds + fractal plasma filaments + white-hot core puffs (NO solid triangle!)
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.75) {
          const s = (rand() - 0.5) * R * 0.95;
          state.parts.push({ kind: 'plasmaCloud', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (22 + rand() * 58) + nx * (rand() - 0.5) * 38, vy: by * (22 + rand() * 58) + ny * (rand() - 0.5) * 38, age: 0, maxAge: (0.42 + rand() * 0.34) * lifeScale, sz: R * (1.1 + rand() * 0.95), grow: 0.8, rot: rand() * 6.28, vrot: (rand() - 0.5) * 3.8, v: (rand() * 3) | 0, curl: 54, drag: 0.96 });
        }
      }
      if (rand() < 0.32) {
        const s = (rand() - 0.5) * R * 0.9;
        const a = Math.atan2(by, bx) + (rand() - 0.5) * 0.9;
        const len = R * (1.1 + rand() * 1.5);
        const sx = ex + bx * R * 0.3 + nx * s, sy = ey + by * R * 0.3 + ny * s;
        const pts = makeFractalBolt(sx, sy, sx + Math.cos(a) * len, sy + Math.sin(a) * len, R * 0.34, 2, (rand() * 1e6) | 0);
        state.parts.push({ kind: 'boltShard', pts, vx: bx * 28, vy: by * 28, age: 0, maxAge: 0.16 * lifeScale, w: R * 0.085, outer: 'rgba(147,51,234,0.48)', mid: 'rgba(216,132,255,0.95)', core: 'rgba(255,250,255,1)', seed: rand() * 100 });
      }
      if (rand() < 0.65) {
        const s = (rand() - 0.5) * R * 1.35;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (55 + rand() * 115) + nx * (rand() - 0.5) * 58, vy: by * (55 + rand() * 115) + ny * (rand() - 0.5) * 58, age: 0, maxAge: 0.32 * lifeScale, sz: 1.5 + rand() * 2.0, col: [232,168,255], drag: 0.95 });
      }
      return true;
    } else if (id === '15') {
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.85) {
          const s = (rand() - 0.5) * R * 2.35;
          state.parts.push({ kind: 'warpStreak', x: ex + bx * R * (0.2 + rand() * 0.6) + nx * s, y: ey + by * R * (0.2 + rand() * 0.6) + ny * s, vx: bx * (spd * 0.42 + rand() * 120), vy: by * (spd * 0.42 + rand() * 120), tx, ty, age: 0, maxAge: (0.24 + rand() * 0.24) * lifeScale, len: Math.max(12, spd * (0.045 + rand() * 0.055)), w: 1.0 + rand() * 1.6, tint: rand() < 0.35 ? [148,224,255] : [255,255,255], drag: 0.95 });
        }
      }
      return true;
    } else if (id === '16') {
      if ((Math.floor(state.distAccum / (R * 1.15)) !== Math.floor((state.distAccum - 6) / (R * 1.15)))) {
        const side = rand() < 0.5 ? 1 : -1;
        const step1 = R * (0.65 + rand() * 0.95), step2 = R * (0.7 + rand() * 1.35), step3 = R * (0.45 + rand() * 0.85);
        const horiz = Math.abs(tx) >= Math.abs(ty);
        const sx = Math.round(ex / 8) * 8, sy = Math.round(ey / 8) * 8;
        const pts = [[sx, sy]];
        if (horiz) {
          const p1x = sx, p1y = sy + side * step1, p2x = p1x - Math.sign(tx || 1) * step2, p2y = p1y;
          pts.push([p1x, p1y], [p2x, p2y]);
          if (rand() < 0.6) pts.push([p2x, p2y + side * step3 * (rand() < 0.5 ? 1 : -0.5)]);
        } else {
          const p1x = sx + side * step1, p1y = sy;
          pts.push([p1x, p1y], [p1x, p1y - Math.sign(ty || 1) * step2]);
        }
        state.parts.push({ kind: 'pcbTrace', pts, age: 0, maxAge: (0.85 + rand() * 0.55) * lifeScale, nodeR: 3.0 + rand() * 2.2 });
      }
      return true;
    } else if (id === '17') {
      const spacing = R * 1.25;
      if ((Math.floor(state.distAccum / spacing) !== Math.floor((state.distAccum - 6) / spacing))) {
        state.parts.push({ kind: 'holoRing', x: ex + bx * R * 0.25, y: ey + by * R * 0.25, vx: 0, vy: 0, ang: Math.atan2(ty, tx), age: 0, maxAge: 0.72 * lifeScale, r: R * 1.05, drag: 1 });
      }
      return true;
    } else if (id === '18') {
      const spacing = R * 1.75;
      if ((Math.floor(state.distAccum / spacing) !== Math.floor((state.distAccum - 6) / spacing))) {
        state.parts.push({ kind: 'laserCross', x: ex + bx * R * 0.3, y: ey + by * R * 0.3, vx: 0, vy: 0, age: 0, maxAge: 0.78 * lifeScale, sz: R * 0.72, drag: 1 });
      }
      return true;
    } else if (id === '19') {
      // 19 Ion Thruster: pure volumetric Mach-diamond plasma bursts + cobalt-violet jet exhaust clouds & streaks (NO solid cone!)
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 0.55;
        state.parts.push({ kind: 'ionPuff', x: ex + bx * R * 0.45 + nx * s, y: ey + by * R * 0.45 + ny * s, vx: bx * (75 + rand() * 140) + nx * (rand() - 0.5) * 24, vy: by * (75 + rand() * 140) + ny * (rand() - 0.5) * 24, age: 0, maxAge: (0.26 + rand() * 0.22) * lifeScale, sz: R * (0.82 + rand() * 0.55), grow: 0.45, rot: Math.atan2(by, bx), v: (rand() * 3) | 0, drag: 0.94 });
      }
      if ((Math.floor(state.distAccum / (R * 1.15)) !== Math.floor((state.distAccum - 6) / (R * 1.15)))) {
        state.parts.push({ kind: 'machDiamond', x: ex + bx * R * 0.5, y: ey + by * R * 0.5, vx: bx * 95, vy: by * 95, ang: Math.atan2(ty, tx), age: 0, maxAge: 0.28 * lifeScale, sz: R * 0.55, drag: 0.95 });
      }
      if (rand() < 0.75) {
        const s = (rand() - 0.5) * R * 0.75;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.45 + nx * s, y: ey + by * R * 0.45 + ny * s, vx: bx * (135 + rand() * 215) + nx * (rand() - 0.5) * 28, vy: by * (135 + rand() * 215) + ny * (rand() - 0.5) * 28, age: 0, maxAge: (0.20 + rand() * 0.20) * lifeScale, sz: 1.4 + rand() * 2.0, col: rand() < 0.5 ? [96,178,255] : [168,112,255], drag: 0.94 });
      }
      return true;
    } else if (id === '20') {
      const grid = Math.max(6, Math.round(R * 0.34));
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.88) {
          const s = (rand() - 0.5) * R * 1.45;
          const pal = [[56,214,255],[28,136,255],[196,244,255],[138,96,255],[255,255,255]];
          state.parts.push({ kind: 'pixelBlock', x: Math.round((ex + bx * R * 0.35 + nx * s) / grid) * grid, y: Math.round((ey + by * R * 0.35 + ny * s) / grid) * grid, vx: bx * (10 + rand() * 38) + (rand() - 0.5) * 26, vy: (rand() - 0.3) * 34, age: 0, maxAge: (0.72 + rand() * 0.65) * lifeScale, sz: grid * (rand() < 0.35 ? 1.35 : 0.95), col: pal[(rand() * pal.length) | 0], grav: 115, drag: 0.985 });
        }
      }
      return true;
    }
    return false;
  });

  groupHooks.drawRibbon.push(function drawRibbonGroup2(ctx, id, R, t) {
    if (state.path.length < 3) return false;
    const head = samplePath(1), tail = samplePath(0.05);

    if (id === '11') {
      // 11 Cyber Neon: razor-crisp dual parallel hot-pink & electric-cyan laser filaments!
      ctx.globalCompositeOperation = 'lighter';
      const rails = [
        { glow: 'rgba(255,32,154,0.38)', main: 'rgba(255,68,186,0.95)', off: R * 0.56 },
        { glow: 'rgba(0,224,255,0.38)', main: 'rgba(64,244,255,0.95)', off: -R * 0.56 }
      ];
      for (const rl of rails) {
        const outer = buildRibbon(42, u => R * (0.03 + 0.16 * Math.pow(u, 0.7)), () => rl.off);
        const g1 = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        g1.addColorStop(0, 'rgba(0,0,0,0)'); g1.addColorStop(0.25, rl.glow); g1.addColorStop(1, rl.glow);
        fillClosedRibbon(ctx, outer, g1);
        const core = buildRibbon(42, u => Math.max(0.8, R * 0.055 * Math.pow(u, 0.5)), () => rl.off);
        const g2 = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        g2.addColorStop(0, 'rgba(255,255,255,0)'); g2.addColorStop(0.3, rl.main); g2.addColorStop(1, '#ffffff');
        fillClosedRibbon(ctx, core, g2);
      }
      return true;
    } else if (id === '18') {
      // 18 Laser Grid: razor-thin crimson targeting laser filament
      ctx.globalCompositeOperation = 'lighter';
      const beam = buildRibbon(42, u => Math.max(0.8, R * 0.055 * Math.pow(u, 0.4)), null);
      const g2 = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
      g2.addColorStop(0, 'rgba(255,48,82,0)'); g2.addColorStop(0.25, 'rgba(255,72,96,0.92)'); g2.addColorStop(1, '#ffffff');
      fillClosedRibbon(ctx, beam, g2);
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesOpaque.push(function drawOpaqueGroup2(ctx, p, life, fade) {
    if (p.kind === 'pixelBlock') {
      const [r, g, b] = p.col;
      const step = Math.floor(life * 4);
      const sz = Math.max(2, Math.round(p.sz * (1 - step * 0.2)));
      const gx = Math.round(p.x / 2) * 2, gy = Math.round(p.y / 2) * 2;
      ctx.globalAlpha = fade * 0.96;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(gx - sz * 0.5, gy - sz * 0.5, sz, sz);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(gx - sz * 0.5, gy - sz * 0.5, sz, Math.max(1, sz * 0.2));
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesAdd.push(function drawAddGroup2(ctx, p, life, fade, t) {
    if (p.kind === 'matrixChar') {
      const ch = Math.floor(t * 7 + p.flipT) % 2 === 0 ? p.ch : (p.ch === '0' ? '1' : '0');
      ctx.font = `700 ${p.sz}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = (p.lead && life < 0.35) ? `rgba(220,255,232,${fade.toFixed(3)})` : `rgba(34,242,96,${(fade * 0.94).toFixed(3)})`;
      ctx.fillText(ch, p.x, p.y);
      return true;
    } else if (p.kind === 'rgbGlitchBlock') {
      const jit = Math.sin(Math.floor(t * 24) * 19 + p.seed) * p.split;
      ctx.globalAlpha = fade * 0.78;
      ctx.fillStyle = 'rgba(255,32,64,0.85)'; ctx.fillRect(p.x - p.w * 0.5 - p.split + jit, p.y - p.h * 0.5, p.w, p.h);
      ctx.fillStyle = 'rgba(32,255,112,0.78)'; ctx.fillRect(p.x - p.w * 0.5 + jit * 0.3, p.y - p.h * 0.5 - 1.5, p.w, p.h);
      ctx.fillStyle = 'rgba(42,138,255,0.85)'; ctx.fillRect(p.x - p.w * 0.5 + p.split - jit, p.y - p.h * 0.5 + 1.5, p.w, p.h);
      return true;
    } else if (p.kind === 'rgbSlice') {
      const [r, g, b] = p.col;
      ctx.fillStyle = `rgba(${r},${g},${b},${(fade * 0.85).toFixed(3)})`;
      ctx.fillRect(p.x - p.w * 0.5, p.y - p.h * 0.5, p.w, p.h);
      return true;
    } else if (p.kind === 'plasmaCloud' || p.kind === 'ionPuff') {
      const spr = getRidgedFire(p.kind === 'plasmaCloud' ? 'nebulaV' : 'comet', p.v);
      const sz = p.sz * (0.72 + life * p.grow);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.82;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'machDiamond') {
      const sc = p.sz * (1 - life * 0.55);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
      ctx.fillStyle = `rgba(216,244,255,${(fade * 0.94).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(sc * 1.4, 0); ctx.lineTo(0, -sc * 0.52); ctx.lineTo(-sc * 1.4, 0); ctx.lineTo(0, sc * 0.52); ctx.closePath(); ctx.fill();
      ctx.restore();
      return true;
    } else if (p.kind === 'warpStreak') {
      const [r, g, b] = p.tint, len = p.len * (0.35 + 0.75 * fade);
      ctx.strokeStyle = `rgba(${r},${g},${b},${fade.toFixed(3)})`; ctx.lineWidth = p.w * (0.5 + 0.5 * fade); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.tx * len, p.y - p.ty * len); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${(fade * 0.9).toFixed(3)})`; ctx.lineWidth = p.w * 0.45;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.tx * len * 0.45, p.y - p.ty * len * 0.45); ctx.stroke();
      return true;
    } else if (p.kind === 'pcbTrace') {
      const pts = p.pts;
      ctx.strokeStyle = `rgba(16,238,142,${(fade * 0.85).toFixed(3)})`; ctx.lineWidth = 1.8; ctx.lineJoin = 'miter';
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) if (i === 0) ctx.moveTo(pts[i][0], pts[i][1]); else ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.stroke();
      const end = pts[pts.length - 1];
      ctx.strokeStyle = `rgba(128,255,204,${fade.toFixed(3)})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(end[0], end[1], p.nodeR, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(235,255,246,${(fade * 0.9).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(end[0], end[1], p.nodeR * 0.45, 0, Math.PI * 2); ctx.fill();
      return true;
    } else if (p.kind === 'holoRing') {
      const sc = 0.72 + 0.35 * (1 - life), flk = 0.78 + 0.22 * Math.sin(t * 28 + p.x * 0.1);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
      ctx.strokeStyle = `rgba(34,238,255,${(fade * flk * 0.88).toFixed(3)})`; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 0.38 * sc, p.r * sc, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = `rgba(178,248,255,${(fade * flk * 0.65).toFixed(3)})`; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.ellipse(0, 0, p.r * 0.24 * sc, p.r * 0.72 * sc, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return true;
    } else if (p.kind === 'laserCross') {
      const s = p.sz * (0.75 + 0.25 * fade), gap = s * 0.28;
      ctx.strokeStyle = `rgba(255,58,86,${(fade * 0.88).toFixed(3)})`; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y); ctx.lineTo(p.x - gap, p.y); ctx.moveTo(p.x + gap, p.y); ctx.lineTo(p.x + s, p.y);
      ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x, p.y - gap); ctx.moveTo(p.x, p.y + gap); ctx.lineTo(p.x, p.y + s);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,212,220,${fade.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, 1.8, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    return false;
  });

  groupHooks.drawOrbWrap.push(function drawWrapGroup2(ctx, id, R, t) {
    if (id === '13') {
      const jit = Math.sin(Math.floor(t * 22) * 13) * R * 0.24;
      ctx.save(); ctx.translate(state.x, state.y); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255,34,68,0.68)'; ctx.lineWidth = 2.0; ctx.beginPath(); ctx.arc(-jit, 0, R * 1.02, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(42,158,255,0.68)'; ctx.beginPath(); ctx.arc(jit, 0, R * 1.02, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return true;
    }
    return false;
  });
})(api);


// GROUP 3: SPACE & COSMIC (21–30) — ZERO THICK AI CONES · PURE COSMIC ASSETS & TEXTURES
(function registerGroup3(api) {
  const { rand, getRidgedFire, getVoronoiMagma, getStarFlare, getCrescentMoon, samplePath, groupHooks } = api;

  groupHooks.emit.push(function emitGroup3(id, ex, ey, tx, ty, nx, ny, spd, sm) {
    const R = state.orbR, bx = -tx, by = -ty, lifeScale = 1 / Math.pow(sm, 0.34);
    if (id === '21') {
      // 21 Stardust: deep-indigo cosmic dust puffs + dense twinkling 4-point gold & white optical stars (NO solid indigo cone!)
      if (rand() < 0.45) {
        const s = (rand() - 0.5) * R * 1.1;
        state.parts.push({ kind: 'nebulaPuff', pal: 'nebulaV', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (12 + rand() * 30) + nx * (rand() - 0.5) * 28, vy: by * (12 + rand() * 30) + ny * (rand() - 0.5) * 28, age: 0, maxAge: (0.72 + rand() * 0.58) * lifeScale, sz: R * (0.95 + rand() * 0.95), grow: 1.15, rot: rand() * 6.28, vrot: (rand() - 0.5) * 1.2, v: (rand() * 3) | 0, curl: 34, drag: 0.976 });
      }
      if (rand() < 0.80) {
        const s = (rand() + rand() - 1) * R * 1.6;
        const isGold = rand() < 0.55;
        state.parts.push({ kind: 'star4Opt', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (12 + rand() * 38) + nx * (rand() - 0.5) * 32, vy: by * (12 + rand() * 38) + ny * (rand() - 0.5) * 32, age: 0, maxAge: (0.72 + rand() * 0.72) * lifeScale, sz: (14 + rand() * 22) * (R / 24), col: isGold ? [255,216,88] : [232,242,255], curl: 26, drag: 0.978, h: rand() });
      }
      for (let k = 0; k < 3; k++) {
        const s = (rand() - 0.5) * R * 1.7;
        state.parts.push({ kind: 'dustSpeck', x: ex + nx * s, y: ey + ny * s, vx: bx * 16 + nx * (rand() - 0.5) * 30, vy: by * 16 + ny * (rand() - 0.5) * 30, age: 0, maxAge: 0.65 * lifeScale, sz: 1.0 + rand() * 1.8, col: rand() < 0.5 ? [255,232,148] : [188,198,255], drag: 0.98, h: rand() });
      }
      return true;
    } else if (id === '22') {
      // 22 Comet Tail: pure layered icy-white & ice-blue ridged cosmic mist clouds + sparkling comet ice dust (NO solid cone!)
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.74) {
          const s = (rand() - 0.5) * R * 0.85;
          state.parts.push({ kind: 'cometMist', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (26 + rand() * 72) + nx * (rand() - 0.5) * 66, vy: by * (26 + rand() * 72) + ny * (rand() - 0.5) * 66, age: 0, maxAge: (0.68 + rand() * 0.68) * lifeScale, sz: R * (1.1 + rand() * 1.25), grow: 1.75, rot: rand() * 6.28, vrot: (rand() - 0.5) * 1.8, v: (rand() * 3) | 0, curl: 40, drag: 0.97 });
        }
      }
      for (let k = 0; k < 3; k++) {
        const s = (rand() - 0.5) * R * 1.5;
        state.parts.push({ kind: 'dustSpeck', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (42 + rand() * 94) + nx * (rand() - 0.5) * 58, vy: by * (42 + rand() * 94) + ny * (rand() - 0.5) * 58, age: 0, maxAge: (0.58 + rand() * 0.58) * lifeScale, sz: 1.1 + rand() * 2.1, col: [204,242,255], drag: 0.972, h: rand() });
      }
      return true;
    } else if (id === '23') {
      // 23 Black Hole: dark gravitational distortion puffs + light specks pulled INWARD along curved spiral orbits (NO thick purple cone!)
      if (rand() < 0.55) {
        const s = (rand() - 0.5) * R * 0.6;
        state.parts.push({ kind: 'nebulaPuff', pal: 'nebulaV', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * 14, vy: by * 14, age: 0, maxAge: 0.55 * lifeScale, sz: R * (1.15 + rand() * 0.7), grow: 0.45, rot: rand() * 6.28, vrot: (rand() - 0.5) * 3.8, v: (rand() * 3) | 0, drag: 0.97 });
      }
      for (let k = 0; k < 3; k++) {
        if (rand() < 0.85) {
          const ang = rand() * 6.28, dist = R * (2.2 + rand() * 2.6);
          const sx = ex + Math.cos(ang) * dist, sy = ey + Math.sin(ang) * dist;
          state.parts.push({ kind: 'gravSpeck', x: sx, y: sy, tx: ex, ty: ey, vx: -Math.sin(ang) * 52, vy: Math.cos(ang) * 52, pullIn: 28 + rand() * 18, age: 0, maxAge: (0.54 + rand() * 0.44) * lifeScale, sz: 1.4 + rand() * 2.2, col: rand() < 0.55 ? [216,158,255] : [255,244,255], drag: 0.975, h: rand() });
        }
      }
      return true;
    } else if (id === '24') {
      const spacing = R * 1.9;
      if ((Math.floor(state.distAccum / spacing) !== Math.floor((state.distAccum - 6) / spacing))) {
        const hue = (state.distAccum * 0.65) % 360;
        state.parts.push({ kind: 'novaRing', x: ex + bx * R * 0.25, y: ey + by * R * 0.25, vx: 0, vy: 0, hue, age: 0, maxAge: 0.72 * lifeScale, r: R * 0.55, drag: 1 });
      }
      if (rand() < 0.48) {
        const a = rand() * 6.28, sp = 35 + rand() * 95;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.25, y: ey + by * R * 0.25, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, maxAge: 0.42 * lifeScale, sz: 1.5 + rand() * 2.2, col: rand() < 0.33 ? [255,108,218] : (rand() < 0.66 ? [78,228,255] : [255,222,96]), drag: 0.95 });
      }
      return true;
    } else if (id === '25') {
      if (rand() < 0.76) {
        const s = (rand() - 0.5) * R * 1.25;
        const kinds = ['nebulaV', 'nebulaM', 'nebulaT'];
        state.parts.push({ kind: 'nebulaPuff', pal: kinds[(rand() * 3) | 0], x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (12 + rand() * 34) + nx * (rand() - 0.5) * 36, vy: by * (12 + rand() * 34) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.88 + rand() * 0.72) * lifeScale, sz: R * (1.28 + rand() * 1.38), grow: 1.38, rot: rand() * 6.28, vrot: (rand() - 0.5) * 1.2, v: (rand() * 3) | 0, curl: 46, drag: 0.976 });
      }
      if (rand() < 0.42) {
        const s = (rand() - 0.5) * R * 1.75;
        state.parts.push({ kind: 'dustSpeck', x: ex + nx * s, y: ey + ny * s, vx: bx * 10, vy: by * 10, age: 0, maxAge: 0.80 * lifeScale, sz: 1.1 + rand() * 1.7, col: [242,232,255], drag: 0.985, h: rand() });
      }
      return true;
    } else if (id === '26') {
      // 26 Meteor Shower: craggy Voronoi meteorite rocks + fiery solar plumes + angled shooting mini-meteors (NO solid orange cone!)
      if (rand() < 0.56) {
        const s = (rand() - 0.5) * R * 0.9;
        state.parts.push({ kind: 'meteorRock', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (22 + rand() * 50) + nx * (rand() - 0.5) * 38, vy: by * (22 + rand() * 50) + ny * (rand() - 0.5) * 38, age: 0, maxAge: (0.56 + rand() * 0.44) * lifeScale, sz: R * (0.72 + rand() * 0.62), rot: rand() * 6.28, vrot: (rand() - 0.5) * 5.2, v: (rand() * 3) | 0, drag: 0.968 });
      }
      if (rand() < 0.62) {
        const s = (rand() - 0.5) * R * 0.85;
        state.parts.push({ kind: 'solarFire', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (28 + rand() * 56) + nx * (rand() - 0.5) * 32, vy: by * (28 + rand() * 56) + ny * (rand() - 0.5) * 32, age: 0, maxAge: (0.36 + rand() * 0.34) * lifeScale, sz: R * (0.95 + rand() * 0.8), grow: 0.72, rot: rand() * 6.28, vrot: (rand() - 0.5) * 3, v: (rand() * 3) | 0, curl: 48, drag: 0.96 });
      }
      if (rand() < 0.62) {
        const side = rand() < 0.5 ? 1 : -1;
        const ang = Math.atan2(by, bx) + side * (0.35 + rand() * 0.68);
        const sp = (115 + rand() * 200) * Math.sqrt(sm);
        state.parts.push({ kind: 'miniMeteor', x: ex + bx * R * 0.3, y: ey + by * R * 0.3, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, age: 0, maxAge: (0.36 + rand() * 0.36) * lifeScale, len: (18 + rand() * 26) * (R / 24), sz: 2.2 + rand() * 2.2, drag: 0.955 });
      }
      return true;
    } else if (id === '27') {
      if (rand() < 0.38) {
        const s = (rand() - 0.5) * R * 1.4;
        state.parts.push({ kind: 'dustSpeck', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 - rand() * R * 1.8, vx: bx * 10, vy: -18 - rand() * 26, age: 0, maxAge: 0.72 * lifeScale, sz: 1.2 + rand() * 1.8, col: rand() < 0.6 ? [68,248,176] : [178,118,255], drag: 0.985, h: rand() });
      }
      return true;
    } else if (id === '28') {
      const spacing = R * 3.1;
      if ((Math.floor(state.distAccum / spacing) !== Math.floor((state.distAccum - 6) / spacing))) {
        const s = (rand() - 0.5) * R * 1.65;
        state.anchors.push({ x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, age: 0, maxAge: 2.2 * lifeScale, major: false });
      }
      return true;
    } else if (id === '29') {
      // 29 Moonlight: pure pixel-shaded 3D crater crescent moons + shimmering pearl moon-dust & stars (NO solid white ribbon!)
      if (rand() < 0.44) {
        const s = (rand() - 0.5) * R * 1.6;
        state.parts.push({ kind: 'crescentMoon', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (14 + rand() * 34) + nx * (rand() - 0.5) * 36, vy: by * (14 + rand() * 34) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.92 + rand() * 0.76) * lifeScale, sz: (14 + rand() * 13) * (R / 24), rot: (rand() - 0.5) * 1.1, vrot: (rand() - 0.5) * 1.5, curl: 28, drag: 0.98 });
      }
      if (rand() < 0.42) {
        const s = (rand() - 0.5) * R * 1.65;
        state.parts.push({ kind: 'star4Opt', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * 14, vy: by * 14, age: 0, maxAge: 0.65 * lifeScale, sz: (10 + rand() * 12) * (R / 24), col: [220,236,255], drag: 0.98, h: rand() });
      }
      for (let k = 0; k < 2; k++) {
        const s = (rand() - 0.5) * R * 1.6;
        state.parts.push({ kind: 'dustSpeck', x: ex + nx * s, y: ey + ny * s, vx: bx * 16 + nx * (rand() - 0.5) * 26, vy: by * 16 + ny * (rand() - 0.5) * 26, age: 0, maxAge: 0.68 * lifeScale, sz: 1.0 + rand() * 1.7, col: [232,242,255], drag: 0.98, h: rand() });
      }
      return true;
    } else if (id === '30') {
      if (rand() < 0.52) {
        const side = rand() < 0.5 ? 1 : -1;
        state.parts.push({ kind: 'dustSpeck', x: ex + bx * R * 0.3 + nx * side * R * (0.4 + rand() * 0.9), y: ey + by * R * 0.3 + ny * side * R * (0.4 + rand() * 0.9), vx: bx * (22 + rand() * 48) + nx * side * (16 + rand() * 28), vy: by * (22 + rand() * 48) + ny * side * (16 + rand() * 28), age: 0, maxAge: (0.58 + rand() * 0.52) * lifeScale, sz: 1.2 + rand() * 2.0, col: [255,222,96], drag: 0.974, h: rand() });
      }
      return true;
    }
    return false;
  });

  groupHooks.drawRibbon.push(function drawRibbonGroup3(ctx, id, R, t) {
    if (state.path.length < 3) return false;
    const head = samplePath(1), tail = samplePath(0.05);

    if (id === '27') {
      // 27 Aurora Borealis: wavy vertical polar light curtains shifting emerald green -> mystic violet!
      ctx.globalCompositeOperation = 'lighter';
      const rays = 44;
      for (let i = 1; i <= rays; i++) {
        const u = i / rays, pt = samplePath(u), env = Math.sin(u * Math.PI);
        const wave = Math.sin(u * 10 - t * 4.5) * R * 0.55;
        const hUp = R * (1.8 + 1.35 * Math.sin(u * 14 + t * 3.8)) * env, hDn = R * 0.52 * env;
        const bx = pt.x, by = pt.y + wave;
        const g = ctx.createLinearGradient(bx, by + hDn, bx, by - hUp);
        g.addColorStop(0.0, 'rgba(16,185,129,0)');
        g.addColorStop(0.24, `rgba(42,248,162,${(env * 0.58).toFixed(3)})`);
        g.addColorStop(0.62, `rgba(56,214,226,${(env * 0.36).toFixed(3)})`);
        g.addColorStop(0.84, `rgba(156,92,255,${(env * 0.38).toFixed(3)})`);
        g.addColorStop(1.0, 'rgba(147,51,234,0)');
        ctx.strokeStyle = g; ctx.lineWidth = Math.max(2.5, (R * 0.32)); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(bx, by + hDn); ctx.lineTo(bx, by - hUp); ctx.stroke();
      }
      return true;
    } else if (id === '28') {
      // 28 Constellation: crisp thin white astronomical lines connecting anchored stars + live orb!
      ctx.globalCompositeOperation = 'lighter';
      const pts = state.anchors.slice();
      pts.push({ x: state.x, y: state.y, age: 0, maxAge: 1, major: true });
      if (pts.length >= 2) {
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], al = Math.min(1 - a.age / a.maxAge, 1 - b.age / b.maxAge);
          if (al <= 0.02) continue;
          ctx.strokeStyle = `rgba(220,238,255,${(al * 0.72).toFixed(3)})`; ctx.lineWidth = 1.25;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      for (let i = 0; i < state.anchors.length; i++) {
        const st = state.anchors[i], al = 1 - st.age / st.maxAge;
        const spr = getStarFlare('cst_w', 186, 224, 255);
        const sz = (st.major ? 26 : 16) * (R / 24) * (0.65 + 0.35 * al);
        ctx.globalAlpha = al; ctx.drawImage(spr, st.x - sz * 0.5, st.y - sz * 0.5, sz, sz);
        if (st.major) {
          ctx.strokeStyle = `rgba(186,226,255,${(al * 0.55).toFixed(3)})`; ctx.lineWidth = 1.0;
          ctx.beginPath(); ctx.arc(st.x, st.y, R * 0.42, 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      return true;
    } else if (id === '30') {
      // 30 Solar Wind: delicate thin golden magnetic field wave-lines rippling outward
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 5; k++) {
        const lane = k - 2;
        ctx.beginPath();
        for (let i = 0; i <= 44; i++) {
          const u = i / 44, pt = samplePath(u), env = Math.sin(u * Math.PI);
          const spread = lane * R * (0.28 + 0.65 * (1 - u)) * env + Math.sin(u * 12 - t * 9 + k * 0.9) * R * 0.24 * env;
          const px = pt.x + pt.nx * spread, py = pt.y + pt.ny * spread;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        g.addColorStop(0, 'rgba(245,158,11,0)'); g.addColorStop(0.5, lane === 0 ? 'rgba(255,238,148,0.88)' : 'rgba(255,196,52,0.68)'); g.addColorStop(1, 'rgba(255,248,196,0.92)');
        ctx.strokeStyle = g; ctx.lineWidth = lane === 0 ? 2.0 : 1.3; ctx.stroke();
      }
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesOpaque.push(function drawOpaqueGroup3(ctx, p, life, fade) {
    if (p.kind === 'meteorRock') {
      const spr = getVoronoiMagma(p.v);
      const sz = p.sz * (0.65 + 0.4 * fade);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'crescentMoon') {
      const spr = getCrescentMoon();
      const sz = p.sz * (0.65 + 0.4 * Math.sin(life * Math.PI));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, fade * 1.15);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesAdd.push(function drawAddGroup3(ctx, p, life, fade, t) {
    if (p.kind === 'star4Opt') {
      const [r, g, b] = p.col;
      const spr = getStarFlare('s4_' + r + '_' + g + '_' + b, r, g, b);
      const tw = 0.52 + 0.48 * Math.sin(t * 15 + p.h * 24);
      const sz = p.sz * (0.35 + 0.85 * Math.sin(life * Math.PI)) * tw;
      ctx.globalAlpha = fade;
      ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      return true;
    } else if (p.kind === 'dustSpeck' || p.kind === 'gravSpeck') {
      const [r, g, b] = p.col;
      const tw = 0.48 + 0.52 * Math.sin(t * 18 + p.h * 26);
      ctx.fillStyle = `rgba(${r},${g},${b},${(fade * tw).toFixed(3)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * (0.55 + 0.45 * fade), 0, Math.PI * 2); ctx.fill();
      if (p.kind === 'gravSpeck') {
        ctx.strokeStyle = `rgba(${r},${g},${b},${(fade * 0.62).toFixed(3)})`; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.055, p.y - p.vy * 0.055); ctx.stroke();
      }
      return true;
    } else if (p.kind === 'cometMist' || p.kind === 'nebulaPuff') {
      const spr = getRidgedFire(p.kind === 'cometMist' ? 'comet' : p.pal, p.v);
      const sz = p.sz * (0.72 + life * p.grow);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * (p.kind === 'cometMist' ? 0.68 : 0.62);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'novaRing') {
      const rad = p.r * (1 + life * 2.8), hue = (p.hue + life * 160) % 360;
      ctx.strokeStyle = `hsla(${hue.toFixed(0)}, 96%, 64%, ${(fade * 0.92).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, (1 - life) * 4.5);
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `hsla(${((hue + 45) % 360).toFixed(0)}, 98%, 78%, ${(fade * 0.55).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, (1 - life) * 2.0);
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.84, 0, Math.PI * 2); ctx.stroke();
      return true;
    } else if (p.kind === 'miniMeteor') {
      const sp = Math.hypot(p.vx, p.vy) || 1, l = p.len * fade;
      const dx = (p.vx / sp) * l, dy = (p.vy / sp) * l;
      const g = ctx.createLinearGradient(p.x - dx, p.y - dy, p.x, p.y);
      g.addColorStop(0, 'rgba(255,82,16,0)'); g.addColorStop(0.65, `rgba(255,152,38,${fade.toFixed(3)})`); g.addColorStop(1, `rgba(255,252,216,${fade.toFixed(3)})`);
      ctx.strokeStyle = g; ctx.lineWidth = p.sz * fade; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(p.x - dx, p.y - dy); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.fillStyle = `rgba(255,255,232,${fade.toFixed(3)})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.sz * 0.75 * fade, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    return false;
  });

  groupHooks.drawOrbWrap.push(function drawWrapGroup3(ctx, id, R, t) {
    if (id === '23') {
      ctx.save(); ctx.translate(state.x, state.y); ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(192,132,252,0.88)'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(0, 0, R * 1.06, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(126,34,206,0.56)'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.ellipse(0, 0, R * 1.52, R * 0.42, t * 2.2, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      return true;
    }
    return false;
  });
})(api);


// GROUP 4: ARCADE, GLOSSY & FUN (31–40) — ZERO THICK AI CONES · PURE 3D PBR COINS, SPLATS, CANDY & DRIPS
(function registerGroup4(api) {
  const { rand, getGlossyEmoji, getSmoothGoldCoin, getGlossyLiquidGlob, getWetPaintSplat, getPeppermintCandy, samplePath, groupHooks } = api;

  groupHooks.emit.push(function emitGroup4(id, ex, ey, tx, ty, nx, ny, spd, sm) {
    const R = state.orbR, bx = -tx, by = -ty, lifeScale = 1 / Math.pow(sm, 0.34);
    if (id === '31') {
      // 31 Prism Rainbow: shimmering prismatic diamond flares & micro-glints along 7 delicate gossamer spectrum rays!
      if (rand() < 0.42) {
        const pal = [[255,68,96],[255,158,42],[255,232,56],[62,238,128],[48,220,255],[118,136,255],[214,88,255]];
        const s = (rand() - 0.5) * R * 1.65;
        state.parts.push({ kind: 'star4Opt', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * 18 + nx * (rand() - 0.5) * 28, vy: by * 18 + ny * (rand() - 0.5) * 28, age: 0, maxAge: 0.52 * lifeScale, sz: (11 + rand() * 14) * (R / 24), col: pal[(rand() * pal.length) | 0], drag: 0.978, h: rand() });
      }
      return true;
    } else if (id === '32') {
      // 32 Confetti Party: 3D-tumbling shaded paper rectangles, triangles & curled streamers!
      const pal = [[255,58,92],[255,214,38],[42,198,255],[62,226,108],[255,98,208],[255,142,36],[172,108,255]];
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.82) {
          const s = (rand() - 0.5) * R * 1.65;
          state.parts.push({ kind: 'confetti3D', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * (20 + rand() * 68) + nx * (rand() - 0.5) * 76, vy: by * (20 + rand() * 68) + ny * (rand() - 0.5) * 76, age: 0, maxAge: (0.85 + rand() * 0.82) * lifeScale, w: (5.2 + rand() * 5.2) * (R / 24), h: (3.0 + rand() * 3.8) * (R / 24), shape: (rand() * 3) | 0, rot: rand() * 6.28, vrot: (rand() - 0.5) * 8.5, flipS: 6 + rand() * 9, flipP: rand() * 6.28, col: pal[(rand() * pal.length) | 0], curl: 70, grav: 44, drag: 0.968 });
        }
      }
      return true;
    } else if (id === '33') {
      // 33 Bubblegum Pop: 3D pixel-shaded translucent glossy pink bubblegum spheres swelling & popping!
      if (rand() < 0.62) {
        const s = (rand() - 0.5) * R * 1.4;
        state.parts.push({ kind: 'gumBubble', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (14 + rand() * 40) + nx * (rand() - 0.5) * 44, vy: by * (14 + rand() * 40) + ny * (rand() - 0.5) * 44, age: 0, maxAge: (0.72 + rand() * 0.62) * lifeScale, sz: (10 + rand() * 14) * (R / 24), curl: 40, grav: -26, drag: 0.974, h: rand() });
      }
      return true;
    } else if (id === '34') {
      // 34 GOLD RUSH — ZERO THICK TRAIL! PURE SMOOTH THICK 3D CORNERLESS 24K MIRROR GOLD COINS + CRISP GOLD GLINTS!
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 1.55;
        state.parts.push({ kind: 'goldCoinPBR', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (18 + rand() * 52) + nx * (rand() - 0.5) * 56, vy: by * (18 + rand() * 52) + ny * (rand() - 0.5) * 54 - 22, age: 0, maxAge: (0.98 + rand() * 0.72) * lifeScale, sz: (22 + rand() * 14) * (R / 24), spinS: 8 + rand() * 9, spinP: rand() * 16, tilt: (rand() - 0.5) * 0.45, vrot: (rand() - 0.5) * 1.8, grav: 68, drag: 0.978 });
      }
      if (rand() < 0.48) {
        const s = (rand() - 0.5) * R * 1.65;
        state.parts.push({ kind: 'star4Opt', x: ex + bx * R * 0.25 + nx * s, y: ey + by * R * 0.25 + ny * s, vx: bx * 18 + nx * (rand() - 0.5) * 32, vy: by * 18 + ny * (rand() - 0.5) * 32, age: 0, maxAge: 0.56 * lifeScale, sz: (12 + rand() * 14) * (R / 24), col: [255,224,96], drag: 0.976, h: rand() });
      }
      return true;
    } else if (id === '35') {
      // 35 Candy Cane: pure 3D glazed red-and-white spiral peppermint candy discs + sparkling sugar crystals (NO thick cone!)
      if (rand() < 0.46) {
        const s = (rand() - 0.5) * R * 1.45;
        state.parts.push({ kind: 'peppermintDisc', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (18 + rand() * 48) + nx * (rand() - 0.5) * 52, vy: by * (18 + rand() * 48) + ny * (rand() - 0.5) * 52, age: 0, maxAge: (0.85 + rand() * 0.68) * lifeScale, sz: (15 + rand() * 11) * (R / 24), rot: rand() * 6.28, vrot: (rand() - 0.5) * 6.5, v: (rand() * 2) | 0, grav: 34, drag: 0.975 });
      }
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.62) {
          const s = (rand() - 0.5) * R * 1.65;
          state.parts.push({ kind: rand() < 0.35 ? 'star4Opt' : 'sugarCrystal', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (16 + rand() * 40) + nx * (rand() - 0.5) * 42, vy: by * (16 + rand() * 40) + ny * (rand() - 0.5) * 42, age: 0, maxAge: (0.58 + rand() * 0.56) * lifeScale, sz: (rand() < 0.35 ? 11 : 3.2) * (R / 24), col: [255,255,255], rot: rand() * 6.28, vrot: (rand() - 0.5) * 5, drag: 0.975, h: rand() });
        }
      }
      return true;
    } else if (id === '36') {
      // 36 Paint Splatter: pure 3D bump-mapped glossy wet multi-lobe acrylic paint splats + flung satellite droplets (NO thick cone!)
      const pal = [[255,46,142],[38,214,255],[255,204,28],[168,72,255]];
      const col = pal[Math.floor(state.distAccum / 130) % pal.length];
      if (rand() < 0.62) {
        const s = (rand() - 0.5) * R * 1.35;
        state.parts.push({ kind: 'paintSplat3D', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (12 + rand() * 32) + nx * (rand() - 0.5) * 34, vy: by * (12 + rand() * 32) + ny * (rand() - 0.5) * 34, age: 0, maxAge: (0.82 + rand() * 0.68) * lifeScale, sz: (16 + rand() * 18) * (R / 24), rot: rand() * 6.28, v: (rand() * 3) | 0, col, drag: 0.955 });
      }
      if (rand() < 0.72) {
        const side = rand() < 0.5 ? 1 : -1, dist = R * (0.5 + rand() * 1.55);
        state.parts.push({ kind: 'paintDrop', x: ex + bx * R * 0.3 + nx * side * dist, y: ey + by * R * 0.3 + ny * side * dist, vx: bx * (14 + rand() * 36) + nx * side * (22 + rand() * 62), vy: by * (14 + rand() * 36) + ny * side * (22 + rand() * 62), age: 0, maxAge: (0.76 + rand() * 0.68) * lifeScale, sz: (2.8 + rand() * 6.2) * (R / 24), col, drag: 0.94 });
      }
      return true;
    } else if (id === '38') {
      if (rand() < 0.44) {
        const s = (rand() - 0.5) * R * 1.55;
        state.parts.push({ kind: 'emojiBadge', emo: rand() < 0.65 ? 'heart' : 'smile', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (14 + rand() * 36) + nx * (rand() - 0.5) * 42, vy: by * (14 + rand() * 36) + ny * (rand() - 0.5) * 42, age: 0, maxAge: (0.84 + rand() * 0.68) * lifeScale, sz: (16 + rand() * 11) * (R / 24), rot: (rand() - 0.5) * 0.5, vrot: (rand() - 0.5) * 2.2, curl: 30, grav: -28, drag: 0.975 });
      }
      return true;
    } else if (id === '39') {
      // 39 Neon Checker: crisp 3D-tumbling black, white & electric-lime checkered racing tiles scattering off (NO stiff cone!)
      if (rand() < 0.85) {
        const row = (rand() * 3) | 0;
        const off = (row - 1) * R * 0.56 + (rand() - 0.5) * R * 0.22;
        const idx = Math.floor(state.distAccum / (R * 0.52)) + row;
        const col = idx % 3 === 0 ? [176,255,48] : (idx % 3 === 1 ? [246,250,255] : [32,38,52]);
        state.parts.push({ kind: 'checkerTile', x: ex + bx * R * 0.35 + nx * off, y: ey + by * R * 0.35 + ny * off, vx: bx * (16 + rand() * 44) + nx * (rand() - 0.5) * 34, vy: by * (16 + rand() * 44) + ny * (rand() - 0.5) * 34, age: 0, maxAge: (0.68 + rand() * 0.56) * lifeScale, sz: (7.5 + rand() * 4.5) * (R / 24), rot: Math.atan2(ty, tx) + (rand() - 0.5) * 0.4, vrot: (rand() - 0.5) * 4.5, flipS: 5 + rand() * 6, flipP: rand() * 6.28, col, border: idx % 3 === 2, drag: 0.97 });
      }
      return true;
    } else if (id === '40') {
      // 40 Honey Drip: pure 3D pixel-shaded glossy translucent amber-gold honey globs + slow sticky golden droplets dripping down (NO thick cone!)
      if (rand() < 0.74) {
        const s = (rand() - 0.5) * R * 1.1;
        state.parts.push({ kind: 'honeyGlob', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (12 + rand() * 28) + nx * (rand() - 0.5) * 24, vy: by * (12 + rand() * 28) + ny * (rand() - 0.5) * 22, age: 0, maxAge: (0.76 + rand() * 0.62) * lifeScale, sz: (9 + rand() * 13) * (R / 24), grav: 14, drag: 0.975 });
      }
      if (rand() < 0.52) {
        const s = (rand() - 0.5) * R * 1.05;
        state.parts.push({ kind: 'honeyDrop', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s + R * 0.25, vx: bx * (6 + rand() * 16) + (rand() - 0.5) * 12, vy: 18 + rand() * 32, age: 0, maxAge: (0.98 + rand() * 0.78) * lifeScale, sz: (4.2 + rand() * 5.2) * (R / 24), grav: 74, drag: 0.986 });
      }
      return true;
    }
    return false;
  });

  groupHooks.drawRibbon.push(function drawRibbonGroup4(ctx, id, R, t) {
    if (state.path.length < 3) return false;
    const head = samplePath(1), tail = samplePath(0.05);

    if (id === '31') {
      // 31 Prism Rainbow: 7 delicate shimmering prismatic light-ray filaments + gossamer white gleam (NO heavy solid block!)
      ctx.globalCompositeOperation = 'lighter';
      const cols = [[255,48,72],[255,142,28],[255,226,42],[52,226,104],[34,208,255],[88,108,255],[198,68,255]];
      const totalH = R * 1.5;
      for (let k = 0; k < cols.length; k++) {
        const offC = ((k + 0.5) / cols.length - 0.5) * totalH, [r, g, b] = cols[k];
        ctx.beginPath();
        for (let i = 0; i <= 42; i++) {
          const u = i / 42, pt = samplePath(u);
          const off = offC * (0.45 + 0.55 * Math.sin(u * Math.PI)) + Math.sin(u * 9 - t * 8 + k * 0.35) * R * 0.08;
          if (i === 0) ctx.moveTo(pt.x + pt.nx * off, pt.y + pt.ny * off); else ctx.lineTo(pt.x + pt.nx * off, pt.y + pt.ny * off);
        }
        const gr = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        gr.addColorStop(0, `rgba(${r},${g},${b},0)`); gr.addColorStop(0.35, `rgba(${r},${g},${b},0.72)`); gr.addColorStop(1, `rgba(${r},${g},${b},0.92)`);
        ctx.strokeStyle = gr; ctx.lineWidth = Math.max(1.5, R * 0.095); ctx.stroke();
      }
      return true;
    } else if (id === '37') {
      // 37 Music Equalizer: LED-segmented spectrum bars jumping up & down along the trail with white peak caps!
      ctx.globalCompositeOperation = 'lighter';
      const bars = 26;
      for (let i = 1; i <= bars; i++) {
        const u = i / bars, pt = samplePath(u);
        const fade = Math.min(1, u * 3.0) * (1 - Math.max(0, u - 0.96) * 8);
        if (fade <= 0.02) continue;
        const amp = (0.30 + 0.70 * Math.abs(Math.sin(pt.dist * 0.065 - t * 9.5) * Math.cos(pt.dist * 0.028 + t * 4.2))) * R * 1.65 * Math.pow(u, 0.45);
        const segs = Math.max(2, Math.floor(amp / 5.5)), barW = Math.max(3.5, R * 0.24);
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(Math.atan2(pt.ty, pt.tx));
        for (let s = 0; s < segs; s++) {
          const frac = s / Math.max(1, segs);
          ctx.fillStyle = frac < 0.4 ? `rgba(34,228,255,${(fade * 0.9).toFixed(3)})`
                        : frac < 0.75 ? `rgba(74,248,142,${(fade * 0.9).toFixed(3)})`
                        : `rgba(255,78,176,${(fade * 0.95).toFixed(3)})`;
          const yOff = 2 + s * 5.2;
          ctx.fillRect(-barW * 0.5, -yOff - 3.6, barW, 3.6);
          ctx.fillRect(-barW * 0.5, yOff, barW, 3.6);
        }
        const capY = 2 + segs * 5.2 + 2;
        ctx.fillStyle = `rgba(255,255,255,${fade.toFixed(3)})`;
        ctx.fillRect(-barW * 0.5, -capY - 2, barW, 2);
        ctx.fillRect(-barW * 0.5, capY, barW, 2);
        ctx.restore();
      }
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesOpaque.push(function drawOpaqueGroup4(ctx, p, life, fade, t) {
    if (p.kind === 'confetti3D') {
      const [r, g, b] = p.col;
      const fl = Math.cos(t * p.flipS + p.flipP), sy = Math.max(0.16, Math.abs(fl)), lit = fl >= 0 ? 1 : 0.72;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, sy);
      ctx.globalAlpha = Math.min(1, fade * 1.15);
      ctx.fillStyle = `rgb(${(r * lit) | 0},${(g * lit) | 0},${(b * lit) | 0})`;
      if (p.shape === 0) ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      else if (p.shape === 1) { ctx.beginPath(); ctx.moveTo(0, -p.w * 0.65); ctx.lineTo(p.w * 0.6, p.w * 0.5); ctx.lineTo(-p.w * 0.6, p.w * 0.5); ctx.closePath(); ctx.fill(); }
      else { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = Math.max(1.8, p.h * 0.65); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-p.w * 0.65, -p.h * 0.2); ctx.quadraticCurveTo(0, p.h * 0.75, p.w * 0.65, -p.h * 0.2); ctx.stroke(); }
      ctx.restore();
      return true;
    } else if (p.kind === 'gumBubble') {
      ctx.save(); ctx.translate(p.x, p.y);
      if (life < 0.80) {
        const spr = getGlossyLiquidGlob('gum', [255,112,188], [168,20,92], [255,220,242]);
        const sz = p.sz * (life < 0.14 ? life / 0.14 : 1) * (0.85 + life * 0.35);
        ctx.globalAlpha = 0.96;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      } else {
        const u = (life - 0.80) / 0.20, rad = p.sz * 0.55 * (1.1 + u * 0.9);
        ctx.strokeStyle = `rgba(255,148,208,${(1 - u).toFixed(3)})`; ctx.lineWidth = Math.max(1, (1 - u) * 2.4);
        ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
      return true;
    } else if (p.kind === 'goldCoinPBR') {
      // REAL 16-ANGLE ANALYTICAL 3D RAYMARCHED SMOOTH THICK CORNERLESS 24K MIRROR GOLD COIN!
      const frame = Math.floor(t * p.spinS + p.spinP);
      const spr = getSmoothGoldCoin(frame);
      const sz = p.sz * (life < 0.12 ? (life / 0.12) : (0.72 + 0.35 * fade));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.tilt + (p.vrot || 0) * p.age * 0.25);
      ctx.globalAlpha = Math.min(1, fade * 1.25);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'peppermintDisc') {
      const spr = getPeppermintCandy(p.v);
      const sz = p.sz * (0.65 + 0.4 * fade);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, fade * 1.2);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'paintSplat3D') {
      const [r, g, b] = p.col;
      const spr = getWetPaintSplat(p.v, r, g, b);
      const sz = p.sz * (life < 0.12 ? life / 0.12 : (0.75 + 0.3 * fade));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, fade * 1.15);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'paintDrop') {
      const [r, g, b] = p.col, rad = p.sz * (0.65 + 0.35 * fade);
      ctx.globalAlpha = fade * 0.96;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath(); ctx.arc(p.x - rad * 0.3, p.y - rad * 0.3, rad * 0.28, 0, Math.PI * 2); ctx.fill();
      return true;
    } else if (p.kind === 'emojiBadge') {
      const spr = getGlossyEmoji(p.emo);
      const sz = p.sz * (life < 0.14 ? life / 0.14 : (1 - (life - 0.14) * 0.72));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, fade * 1.18);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'checkerTile') {
      const [r, g, b] = p.col;
      const sy = Math.max(0.22, Math.abs(Math.cos(t * p.flipS + p.flipP)));
      const s = p.sz * (0.68 + 0.38 * fade);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, sy);
      ctx.globalAlpha = fade * 0.96;
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(-s * 0.5, -s * 0.5, s, s);
      if (p.border) { ctx.strokeStyle = 'rgba(176,255,48,0.85)'; ctx.lineWidth = 1.2; ctx.strokeRect(-s * 0.5, -s * 0.5, s, s); }
      ctx.restore();
      return true;
    } else if (p.kind === 'honeyGlob') {
      const spr = getGlossyLiquidGlob('honey', [248,176,22], [148,62,4], [255,244,168]);
      const sz = p.sz * (0.65 + 0.45 * Math.sin(life * Math.PI));
      ctx.globalAlpha = Math.min(1, fade * 1.15);
      ctx.drawImage(spr, p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
      return true;
    } else if (p.kind === 'honeyDrop') {
      const r = p.sz * (0.65 + 0.35 * fade), stretch = Math.min(2.4, 1 + Math.abs(p.vy) * 0.014);
      ctx.save(); ctx.translate(p.x, p.y); ctx.globalAlpha = fade * 0.96;
      const gr = ctx.createRadialGradient(-r * 0.25, -r * 0.1, r * 0.1, 0, 0, r * 1.3);
      gr.addColorStop(0, '#fef08a'); gr.addColorStop(0.45, '#f59e0b'); gr.addColorStop(1, '#b45309');
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.moveTo(0, -r * 1.7 * stretch); ctx.quadraticCurveTo(r * 1.15, 0, 0, r * 1.05); ctx.quadraticCurveTo(-r * 1.15, 0, 0, -r * 1.7 * stretch); ctx.fill();
      ctx.fillStyle = 'rgba(255,254,230,0.88)';
      ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.05, r * 0.22, r * 0.42, -0.25, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesAdd.push(function drawAddGroup4(ctx, p, life, fade) {
    if (p.kind === 'sugarCrystal') {
      const s = p.sz * 0.72 * fade;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = `rgba(255,255,255,${(fade * 0.95).toFixed(3)})`;
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.65, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.65, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
      return true;
    }
    return false;
  });
})(api);


// GROUP 5: DARK, MAGIC & ABSTRACT (41–50)
(function registerGroup5(api) {
  const { rand, getRidgedFire, getShadowSmoke, getArcaneRune, getCrystalPrism, samplePath, buildRibbon, fillClosedRibbon, groupHooks } = api;

  groupHooks.emit.push(function emitGroup5(id, ex, ey, tx, ty, nx, ny, spd, sm) {
    const R = state.orbR, bx = -tx, by = -ty, lifeScale = 1 / Math.pow(sm, 0.34);
    if (id === '41') {
      // 41 Shadow Smoke: volumetric pitch-black smoke clouds with razor-crisp glowing purple rim!
      if (rand() < 0.72) {
        const s = (rand() - 0.5) * R * 0.95;
        state.parts.push({ kind: 'shadowSmoke', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (14 + rand() * 38) + nx * (rand() - 0.5) * 36, vy: by * (14 + rand() * 38) + ny * (rand() - 0.5) * 36, age: 0, maxAge: (0.76 + rand() * 0.65) * lifeScale, sz: R * (1.2 + rand() * 1.15), grow: 1.25, rot: rand() * 6.28, vrot: (rand() - 0.5) * 2.1, v: (rand() * 3) | 0, curl: 64, grav: -16, drag: 0.972 });
      }
      if (rand() < 0.35) {
        const s = (rand() - 0.5) * R * 1.3;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (26 + rand() * 58) + nx * (rand() - 0.5) * 42, vy: by * (26 + rand() * 58) + ny * (rand() - 0.5) * 42, age: 0, maxAge: 0.45 * lifeScale, sz: 1.3 + rand() * 1.8, col: [176,82,255], curl: 54, drag: 0.96 });
      }
      return true;
    } else if (id === '42') {
      // 42 Arcane Runes: pure rotating intricate geometric rune sigils + delicate magic sparks (NO thick purple cone!)
      if (rand() < 0.56) {
        const s = (rand() - 0.5) * R * 1.75;
        state.parts.push({ kind: 'arcaneRune', x: ex + bx * R * 0.35 + nx * s, y: ey + by * R * 0.35 + ny * s, vx: bx * (14 + rand() * 34) + nx * (rand() - 0.5) * 42, vy: by * (14 + rand() * 34) + ny * (rand() - 0.5) * 42, age: 0, maxAge: (0.94 + rand() * 0.76) * lifeScale, sz: (16 + rand() * 14) * (R / 24), rot: rand() * 6.28, vrot: (rand() < 0.5 ? 1 : -1) * (1.4 + rand() * 2.4), v: (rand() * 6) | 0, curl: 28, drag: 0.98 });
      }
      if (rand() < 0.62) {
        const s = (rand() - 0.5) * R * 1.65;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * 26 + nx * (rand() - 0.5) * 38, vy: by * 26 + ny * (rand() - 0.5) * 38, age: 0, maxAge: 0.54 * lifeScale, sz: 1.3 + rand() * 1.8, col: [216,148,255], drag: 0.97 });
      }
      return true;
    } else if (id === '44') {
      const spacing = R * 1.75;
      if ((Math.floor(state.distAccum / spacing) !== Math.floor((state.distAccum - 6) / spacing))) {
        state.clones.push({ x: ex, y: ey, ang: state.visAngle, age: 0, maxAge: 0.62 * lifeScale, r: R });
        if (state.clones.length > 7) state.clones.shift();
      }
      return true;
    } else if (id === '45') {
      if (rand() < 0.56) {
        const s = (rand() - 0.5) * R * 1.65;
        state.parts.push({ kind: 'origamiTri', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (18 + rand() * 52) + nx * (rand() - 0.5) * 56, vy: by * (18 + rand() * 52) + ny * (rand() - 0.5) * 56, age: 0, maxAge: (0.92 + rand() * 0.78) * lifeScale, sz: (10 + rand() * 10) * (R / 24), rot: rand() * 6.28, vrot: (rand() - 0.5) * 3.8, foldS: 5 + rand() * 6, foldP: rand() * 6.28, curl: 58, grav: 16, drag: 0.975 });
      }
      return true;
    } else if (id === '46') {
      if (rand() < 0.52) {
        const side = rand() < 0.5 ? 1 : -1;
        const dist = R * (0.4 + rand() * 1.45);
        state.parts.push({ kind: 'inkDrop', x: ex + bx * R * 0.3 + nx * side * dist, y: ey + by * R * 0.3 + ny * side * dist, vx: bx * (18 + rand() * 44) + nx * side * (12 + rand() * 44), vy: by * (18 + rand() * 44) + ny * side * (12 + rand() * 44), age: 0, maxAge: (0.72 + rand() * 0.65) * lifeScale, sz: (1.8 + rand() * 4.5) * (R / 24), drag: 0.95 });
      }
      return true;
    } else if (id === '47') {
      const spacing = R * 2.15;
      if ((Math.floor(state.distAccum / spacing) !== Math.floor((state.distAccum - 6) / spacing))) {
        state.parts.push({ kind: 'sonarPulse', x: ex + bx * R * 0.25, y: ey + by * R * 0.25, vx: 0, vy: 0, age: 0, maxAge: 0.85 * lifeScale, r: R * 0.55, drag: 1 });
      }
      return true;
    } else if (id === '48') {
      // 48 Dragon Breath: pure curling spiraling emerald-and-gold ridged dragon flames + golden embers (NO solid ribbon!)
      for (let k = 0; k < 2; k++) {
        if (rand() < 0.78) {
          const spiralOff = (k === 0 ? 1 : -1) * Math.sin(state.distAccum * 0.055) * R * 0.72;
          state.parts.push({ kind: 'dragonFlame', x: ex + bx * R * 0.35 + nx * spiralOff, y: ey + by * R * 0.35 + ny * spiralOff, vx: bx * (22 + rand() * 58) + nx * (rand() - 0.5) * 48, vy: by * (22 + rand() * 58) + ny * (rand() - 0.5) * 48, age: 0, maxAge: (0.56 + rand() * 0.48) * lifeScale, sz: R * (1.15 + rand() * 1.0), grow: 1.15, rot: rand() * 6.28, vrot: (rand() - 0.5) * 4.2, v: (rand() * 3) | 0, curl: 84, grav: -26, drag: 0.964 });
        }
      }
      if (rand() < 0.68) {
        const s = (rand() - 0.5) * R * 1.45;
        state.parts.push({ kind: 'spark', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (44 + rand() * 98) + nx * (rand() - 0.5) * 62, vy: by * (44 + rand() * 98) + ny * (rand() - 0.5) * 62, age: 0, maxAge: 0.52 * lifeScale, sz: 1.6 + rand() * 2.4, col: rand() < 0.5 ? [255,218,74] : [48,248,148], curl: 70, grav: -32, drag: 0.96 });
      }
      return true;
    } else if (id === '49') {
      if (rand() < 0.68) {
        const side = rand() < 0.5 ? 1 : -1;
        const s = (rand() - 0.5) * R * 1.45;
        state.parts.push({ kind: 'crystalPrism', x: ex + bx * R * 0.3 + nx * s, y: ey + by * R * 0.3 + ny * s, vx: bx * (26 + rand() * 64) + nx * side * (24 + rand() * 62), vy: by * (26 + rand() * 64) + ny * side * (24 + rand() * 62), age: 0, maxAge: (0.76 + rand() * 0.68) * lifeScale, sz: (14 + rand() * 14) * (R / 24), rot: rand() * 6.28, vrot: (rand() - 0.5) * 7.8, v: (rand() * 2) | 0, drag: 0.968 });
      }
      return true;
    } else if (id === '50') {
      const spacing = R * 1.05;
      if ((Math.floor(state.distAccum / spacing) !== Math.floor((state.distAccum - 6) / spacing))) {
        state.parts.push({ kind: 'minDot', x: ex + bx * R * 0.25, y: ey + by * R * 0.25, vx: 0, vy: 0, age: 0, maxAge: 0.62 * lifeScale, r: R * 0.52, drag: 1 });
      }
      return true;
    }
    return false;
  });

  groupHooks.drawRibbon.push(function drawRibbonGroup5(ctx, id, R, t) {
    if (state.path.length < 3) return false;
    const head = samplePath(1), tail = samplePath(0.05);

    if (id === '43') {
      // 43 DNA Double Helix: two intertwined 3D-shaded cyan & magenta strands + glowing base-pair rungs!
      ctx.globalCompositeOperation = 'lighter';
      const steps = 54, amp = R * 0.88;
      for (let i = 3; i < steps; i += 3) {
        const u = i / steps, pt = samplePath(u), fade = Math.min(1, u * 3.2);
        const ph = pt.dist * 0.058 - t * 4.5;
        const o1 = Math.sin(ph) * amp * Math.pow(u, 0.35), o2 = -o1;
        const x1 = pt.x + pt.nx * o1, y1 = pt.y + pt.ny * o1;
        const x2 = pt.x + pt.nx * o2, y2 = pt.y + pt.ny * o2;
        const gr = ctx.createLinearGradient(x1, y1, x2, y2);
        gr.addColorStop(0, `rgba(34,211,238,${(fade * 0.72).toFixed(3)})`);
        gr.addColorStop(0.5, `rgba(255,255,255,${(fade * 0.85).toFixed(3)})`);
        gr.addColorStop(1, `rgba(244,114,182,${(fade * 0.72).toFixed(3)})`);
        ctx.strokeStyle = gr; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      for (let s = 0; s < 2; s++) {
        const phaseOff = s * Math.PI, [r, g, b] = s === 0 ? [34,218,255] : [244,82,196];
        for (let i = 0; i < steps; i++) {
          const u0 = i / steps, u1 = (i + 1) / steps, p0 = samplePath(u0), p1 = samplePath(u1);
          const ph0 = p0.dist * 0.058 - t * 4.5 + phaseOff, ph1 = p1.dist * 0.058 - t * 4.5 + phaseOff;
          const depth = 0.55 + 0.45 * Math.cos(ph0), fade = Math.min(1, u0 * 3.0);
          const o0 = Math.sin(ph0) * amp * Math.pow(u0, 0.35), o1 = Math.sin(ph1) * amp * Math.pow(u1, 0.35);
          ctx.strokeStyle = `rgba(${r},${g},${b},${(fade * depth * 0.95).toFixed(3)})`;
          ctx.lineWidth = (2.2 + 2.8 * depth) * Math.pow(u0, 0.3); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(p0.x + p0.nx * o0, p0.y + p0.ny * o0); ctx.lineTo(p1.x + p1.nx * o1, p1.y + p1.ny * o1); ctx.stroke();
        }
      }
      return true;
    } else if (id === '44') {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < state.clones.length; i++) {
        const cl = state.clones[i], al = Math.pow(1 - cl.age / cl.maxAge, 1.35);
        const rad = cl.r * (0.72 + 0.28 * al);
        ctx.save(); ctx.translate(cl.x, cl.y);
        const body = ctx.createRadialGradient(-rad * 0.25, -rad * 0.25, rad * 0.1, 0, 0, rad);
        body.addColorStop(0, `rgba(218,236,255,${(al * 0.34).toFixed(3)})`);
        body.addColorStop(0.65, `rgba(128,162,216,${(al * 0.18).toFixed(3)})`);
        body.addColorStop(0.92, `rgba(186,216,255,${(al * 0.45).toFixed(3)})`);
        body.addColorStop(1, 'rgba(186,216,255,0)');
        ctx.fillStyle = body; ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = `rgba(226,242,255,${(al * 0.62).toFixed(3)})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, 0, rad * 0.94, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      return true;
    } else if (id === '46') {
      ctx.globalCompositeOperation = 'source-over';
      const bristles = 14;
      for (let b = 0; b < bristles; b++) {
        const lane = (b / (bristles - 1) - 0.5) * 2;
        const startU = Math.abs(lane) * 0.28 + ((b * 37) % 10) * 0.025;
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= 48; i++) {
          const u = i / 48;
          if (u < startU) continue;
          const pt = samplePath(u);
          const drySplit = (1 - u) * R * 0.22 * lane;
          const w = R * (0.78 * Math.pow(u, 0.55) + 0.14) * lane + drySplit + Math.sin(pt.dist * 0.03 + b * 2.1) * 1.4;
          const px = pt.x + pt.nx * w, py = pt.y + pt.ny * w;
          if (!started) { ctx.moveTo(px, py); started = true; } else ctx.lineTo(px, py);
        }
        const isLightFiber = b % 3 === 0;
        const g = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        if (isLightFiber) {
          g.addColorStop(0, 'rgba(186,196,214,0)'); g.addColorStop(0.25, 'rgba(206,214,228,0.68)'); g.addColorStop(1, 'rgba(232,238,248,0.88)');
        } else {
          g.addColorStop(0, 'rgba(42,48,62,0)'); g.addColorStop(0.2, 'rgba(72,80,98,0.85)'); g.addColorStop(1, 'rgba(116,126,148,0.92)');
        }
        ctx.strokeStyle = g;
        ctx.lineWidth = isLightFiber ? 1.55 : (2.4 + (1 - Math.abs(lane)) * 2.2);
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      const core = buildRibbon(42, u => R * (0.04 + 0.42 * Math.pow(u, 0.95)), null);
      fillClosedRibbon(ctx, core, 'rgba(14,16,24,0.85)');
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesOpaque.push(function drawOpaqueGroup5(ctx, p, life, fade, t) {
    if (p.kind === 'shadowSmoke') {
      const spr = getShadowSmoke(p.v);
      const sz = p.sz * (0.70 + life * p.grow);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, fade * 1.15);
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'origamiTri') {
      // Real 3D-creased white origami paper triangle: sunlit facet + cool shadowed facet flapping smoothly!
      const fold = 0.25 + 0.75 * Math.abs(Math.cos(t * p.foldS + p.foldP));
      const s = p.sz * (0.7 + 0.35 * fade);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, fade * 1.18);
      // Left sunlit crisp white paper wing
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(0, -s * 1.15); ctx.lineTo(-s * 0.95 * fold, s * 0.75); ctx.lineTo(0, s * 0.32); ctx.closePath(); ctx.fill();
      // Right shadowed slate-silver paper wing (true 3D paper fold!)
      ctx.fillStyle = '#b8c6db';
      ctx.beginPath(); ctx.moveTo(0, -s * 1.15); ctx.lineTo(s * 0.95 * fold, s * 0.75); ctx.lineTo(0, s * 0.32); ctx.closePath(); ctx.fill();
      // Crisp central fold crease line
      ctx.strokeStyle = 'rgba(100,116,139,0.55)'; ctx.lineWidth = 0.9;
      ctx.beginPath(); ctx.moveTo(0, -s * 1.15); ctx.lineTo(0, s * 0.32); ctx.stroke();
      ctx.restore();
      return true;
    } else if (p.kind === 'inkDrop') {
      const r = p.sz * (0.65 + 0.35 * fade);
      ctx.globalAlpha = fade * 0.92;
      ctx.fillStyle = '#181c26'; ctx.beginPath(); ctx.arc(p.x, p.y, r + 1.1, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(216,226,242,0.72)'; ctx.lineWidth = 1.0; ctx.stroke();
      return true;
    } else if (p.kind === 'minDot') {
      const rad = Math.max(0.8, p.r * Math.pow(1 - life, 0.88));
      const gr = ctx.createRadialGradient(p.x - rad * 0.28, p.y - rad * 0.28, rad * 0.08, p.x, p.y, rad);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.75, '#f1f5f9'); gr.addColorStop(1, '#cbd5e1');
      ctx.globalAlpha = Math.pow(1 - life, 0.65);
      ctx.fillStyle = gr;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();
      return true;
    }
    return false;
  });

  groupHooks.drawParticlesAdd.push(function drawAddGroup5(ctx, p, life, fade) {
    if (p.kind === 'arcaneRune') {
      const spr = getArcaneRune(p.v);
      const sz = p.sz * (0.65 + 0.45 * Math.sin(life * Math.PI));
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.95;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'sonarPulse') {
      const rad = p.r * (1 + life * 3.1);
      ctx.strokeStyle = `rgba(45,236,212,${(fade * 0.92).toFixed(3)})`; ctx.lineWidth = Math.max(1.0, (1 - life) * 2.8);
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = `rgba(164,252,240,${(fade * 0.48).toFixed(3)})`; ctx.lineWidth = 1.0;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad * 0.72, 0, Math.PI * 2); ctx.stroke();
      return true;
    } else if (p.kind === 'dragonFlame') {
      const spr = getRidgedFire('dragon', p.v);
      const sz = p.sz * (0.72 + life * p.grow);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.85;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    } else if (p.kind === 'crystalPrism') {
      const spr = getCrystalPrism(p.v);
      const sz = p.sz * (0.55 + 0.55 * fade);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.globalAlpha = fade * 0.96;
      ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
      ctx.restore();
      return true;
    }
    return false;
  });
})(api);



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
    for (let g = 0; g < groupHooks.emit.length; g++) {
      if (groupHooks.emit[g](id, ex, ey, tx, ty, nx, ny, spd, sm)) break;
    }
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
          p.pts[j][0] += p.vx * clampedDt + (rand() - 0.5) * 1.8;
          p.pts[j][1] += p.vy * clampedDt + (rand() - 0.5) * 1.8;
        }
        p.vx *= 0.93;
        p.vy *= 0.93;
        continue;
      }
      if (p.kind === 'pcbTrace') continue;
      if (p.pullIn) {
        const dx = (p.tx !== undefined ? p.tx : state.x) - p.x;
        const dy = (p.ty !== undefined ? p.ty : state.y) - p.y;
        const dist = Math.hypot(dx, dy) + 6;
        const f = p.pullIn / Math.max(18, dist);
        p.vx += ((dx / dist) * f - (dy / dist) * f * 0.55) * clampedDt * 60;
        p.vy += ((dy / dist) * f + (dx / dist) * f * 0.55) * clampedDt * 60;
      }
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
    for (let i = state.anchors.length - 1; i >= 0; i--) {
      state.anchors[i].age += clampedDt;
      if (state.anchors[i].age >= state.anchors[i].maxAge) state.anchors.splice(i, 1);
    }
    for (let i = state.clones.length - 1; i >= 0; i--) {
      state.clones[i].age += clampedDt;
      if (state.clones[i].age >= state.clones[i].maxAge) state.clones.splice(i, 1);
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
    if (id === '28') {
      state.anchors.push({ x: px, y: py, age: 0, maxAge: 3.6, major: true });
    }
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

    // 1. Style ribbon / spline layer
    for (let g = 0; g < groupHooks.drawRibbon.length; g++) {
      if (groupHooks.drawRibbon[g](ctx, id, R, t)) break;
    }

    // 2. Pass 1: Opaque / Matte / Textured / Glossy / 3D particles
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < state.parts.length; i++) {
      ctx.globalAlpha = 1;
      const p = state.parts[i];
      const life = p.age / p.maxAge;
      const fade = life < 0.12 ? life / 0.12 : Math.pow(1 - (life - 0.12) / 0.88, 1.15);
      for (let g = 0; g < groupHooks.drawParticlesOpaque.length; g++) {
        if (groupHooks.drawParticlesOpaque[g](ctx, p, life, fade, t, R)) break;
      }
    }

    // 3. Pass 2: Luminous / Fire / Sparks / Energy / Stars / Runes
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < state.parts.length; i++) {
      ctx.globalAlpha = 1;
      const p = state.parts[i];
      const life = p.age / p.maxAge;
      const fade = life < 0.12 ? life / 0.12 : Math.pow(1 - (life - 0.12) / 0.88, 1.2);
      if (p.kind === 'spark') {
        const [r, g, b] = p.col;
        const sp = Math.hypot(p.vx, p.vy) || 1;
        const len = Math.min(13, sp * 0.032 + p.sz);
        ctx.strokeStyle = `rgba(${r},${g},${b},${fade.toFixed(3)})`;
        ctx.lineWidth = p.sz * 0.85;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - (p.vx / sp) * len, p.y - (p.vy / sp) * len);
        ctx.stroke();
        continue;
      }
      for (let g = 0; g < groupHooks.drawParticlesAdd.length; g++) {
        if (groupHooks.drawParticlesAdd[g](ctx, p, life, fade, t, R)) break;
      }
    }

    // Bounce impact rings
    for (let i = 0; i < state.flashes.length; i++) {
      const fl = state.flashes[i];
      const u = fl.age / fl.maxAge;
      const [r, g, b] = fl.col;
      const rad = R * (0.4 + u * 1.7);
      const a = (1 - u) * (1 - u);
      ctx.strokeStyle = `rgba(${r},${g},${b},${(a * 0.72).toFixed(3)})`;
      ctx.lineWidth = (1 - u) * 3.0;
      ctx.beginPath();
      ctx.arc(fl.x, fl.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 4. Optional orb head & style-authentic orb wrap (skipped if trail detached)
    if (!detached) {
      drawBlackOrb(ctx, id, R, t, showHead);
    }

    ctx.restore();
  }

  return { emit, stepParticles, draw, recordBounce };
}

export function getPackARunner(): TrailPackRunner {
  if (!cachedPackA) {
    cachedPackA = createPackARunner();
  }
  return cachedPackA;
}
