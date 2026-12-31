/**
 * Shared WebGL & Canvas2D renderers for animated board pickups:
 *  - Glossy 3D Neon Glass Concentric Gyro Rings (replaces +1 / +2 ball pickups)
 *  - Shiny Cornerless 24K Mirror Gold 3D Coin (replaces G coin pickups)
 *  - Clean Rotating Sakura Neon Heart Crosshair (replaces laser crosshair pickups)
 *
 * Uses just TWO tiny shared offscreen WebGL canvases (96x96) rendered at most once
 * per frame, keeping gameplay buttery-smooth at 60/120 FPS with transparent compositing.
 */

const TEX_SIZE = 128;

// ==================== 1. GLOSSY CHROME SILVER ORB + 2/3 SMOOTH CONCENTRIC RINGS ====================

const RING_VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const RING_FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time, u_ringCount;

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

// Mathematically C-infinity smooth circular-tube torus — ZERO corners, ZERO bevels
float sdSmoothTorus(vec3 p, float R, float rTube) {
  vec2 q = vec2(length(p.xy) - R, p.z);
  return length(q) - rTube;
}

// 2-ring rotation kinematics (+1 pickup)
vec3 rotRing1_2(vec3 p, float t) {
  p.xz = rot2(t * 0.58 + 0.35) * p.xz;
  p.yz = rot2(0.42 + sin(t * 0.40) * 0.32) * p.yz;
  return p;
}
vec3 rotRing2_2(vec3 p, float t) {
  p.yz = rot2(t * 0.82 + 1.05) * p.yz;
  p.xz = rot2(-t * 0.52 + 0.70) * p.xz;
  p.xy = rot2(t * 0.25) * p.xy;
  return p;
}

// 3-ring rotation kinematics (+2 pickup)
vec3 rotRing1_3(vec3 p, float t) {
  p.xz = rot2(t * 0.52 + 0.25) * p.xz;
  p.yz = rot2(0.36 + sin(t * 0.36) * 0.28) * p.yz;
  return p;
}
vec3 rotRing2_3(vec3 p, float t) {
  p.yz = rot2(t * 0.76 + 0.95) * p.yz;
  p.xz = rot2(-t * 0.50 + 0.65) * p.xz;
  p.xy = rot2(t * 0.22) * p.xy;
  return p;
}
vec3 rotRing3_3(vec3 p, float t) {
  p.xz = rot2(t * 0.98 + 1.65) * p.xz;
  p.yz = rot2(-t * 0.68 + 0.45) * p.yz;
  p.xy = rot2(-t * 0.30) * p.xy;
  return p;
}

vec2 mapScene(vec3 p) {
  if (u_ringCount < 2.5) {
    float dOrb = length(p) - 0.34;
    float d1 = sdSmoothTorus(rotRing1_2(p, u_time), 0.62, 0.052);
    float d2 = sdSmoothTorus(rotRing2_2(p, u_time), 0.90, 0.054);
    vec2 res = vec2(dOrb, 0.0);
    if (d1 < res.x) res = vec2(d1, 1.0);
    if (d2 < res.x) res = vec2(d2, 2.0);
    return res;
  } else {
    float dOrb = length(p) - 0.28;
    float d1 = sdSmoothTorus(rotRing1_3(p, u_time), 0.50, 0.044);
    float d2 = sdSmoothTorus(rotRing2_3(p, u_time), 0.72, 0.045);
    float d3 = sdSmoothTorus(rotRing3_3(p, u_time), 0.94, 0.046);
    vec2 res = vec2(dOrb, 0.0);
    if (d1 < res.x) res = vec2(d1, 1.0);
    if (d2 < res.x) res = vec2(d2, 2.0);
    if (d3 < res.x) res = vec2(d3, 3.0);
    return res;
  }
}

vec3 localCoords(vec3 p, float id) {
  if (id < 0.5) { vec3 q = p; q.xz = rot2(u_time * 0.32) * q.xz; return q; }
  if (u_ringCount < 2.5) {
    if (id < 1.5) return rotRing1_2(p, u_time);
    return rotRing2_2(p, u_time);
  }
  if (id < 1.5) return rotRing1_3(p, u_time);
  if (id < 2.5) return rotRing2_3(p, u_time);
  return rotRing3_3(p, u_time);
}

vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.0009, -0.0009);
  return normalize(
    e.xyy * mapScene(p + e.xyy).x +
    e.yyx * mapScene(p + e.yyx).x +
    e.yxy * mapScene(p + e.yxy).x +
    e.xxx * mapScene(p + e.xxx).x
  );
}

// Ultra-fine machined liquid-silver micro-grain normal perturbation
vec3 detailNormal(vec3 N, vec3 pos, float id) {
  vec3 lp = localCoords(pos, id);
  float ang = atan(lp.y, lp.x);
  float rad = length(lp.xy);
  float brush = (sin(rad * 140.0 + sin(ang * 12.0) * 1.4) * 0.5 + sin(lp.z * 165.0) * 0.5) * 0.016;
  float micro = (sin(lp.x * 54.0 + lp.y * 47.0) * cos(lp.z * 58.0 - lp.x * 39.0)) * 0.010;
  vec3 tangent = normalize(cross(abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), N));
  vec3 bitan = cross(N, tangent);
  return normalize(N + tangent * brush + bitan * micro);
}

float calcAO(vec3 pos, vec3 nor) {
  float occ = 0.0, sca = 1.0;
  for (int i = 0; i < 3; i++) {
    float h = 0.018 + 0.075 * float(i);
    float d = mapScene(pos + h * nor).x;
    occ += (h - d) * sca;
    sca *= 0.65;
  }
  return clamp(1.0 - 2.0 * occ, 0.30, 1.0);
}

// High-Contrast HDR Liquid-Chrome Studio Environment
vec3 sampleChromeHDR(vec3 r) {
  float az = atan(r.x, r.z);
  float el = r.y;

  vec3 env = vec3(0.025, 0.028, 0.036);

  float band1 = smoothstep(0.06, 0.14, el) * (1.0 - smoothstep(0.20, 0.28, el));
  float band2 = smoothstep(-0.32, -0.22, el) * (1.0 - smoothstep(-0.14, -0.06, el));
  float band3 = smoothstep(0.54, 0.62, el) * (1.0 - smoothstep(0.74, 0.84, el));
  env += vec3(0.78, 0.83, 0.90) * band1 * 1.45;
  env += vec3(0.42, 0.47, 0.56) * band2 * 1.05;
  env += vec3(1.00, 1.00, 1.00) * band3 * 1.85;

  vec3 keyDir = normalize(vec3(-0.56, 0.60, 0.57));
  float kd = max(0.0, dot(r, keyDir));
  float softbox = smoothstep(0.84, 0.91, kd);
  env += vec3(1.00, 1.00, 1.00) * (softbox * 3.8 + pow(kd, 14.0) * 1.35);

  vec3 stripDir = normalize(vec3(0.78, 0.12, 0.61));
  float sd = max(0.0, dot(r, stripDir));
  float stripPanel = smoothstep(0.90, 0.955, sd);
  env += vec3(0.92, 0.96, 1.00) * (stripPanel * 3.1 + pow(sd, 22.0) * 1.15);

  vec3 kickDir = normalize(vec3(0.42, -0.68, 0.60));
  float kcd = max(0.0, dot(r, kickDir));
  env += vec3(0.68, 0.76, 0.88) * (smoothstep(0.91, 0.96, kcd) * 2.0 + pow(kcd, 18.0) * 0.72);

  float rib = 0.5 + 0.5 * sin(az * 6.0 + el * 4.0);
  env += vec3(0.18, 0.21, 0.27) * pow(rib, 5.0) * (1.0 - abs(el)) * 0.85;

  return env;
}

vec3 shadeChrome(vec3 pos, vec3 rd, float id) {
  vec3 N = detailNormal(calcNormal(pos), pos, id);
  vec3 V = -rd;
  vec3 R = reflect(-V, N);
  float ndotv = clamp(dot(N, V), 0.0, 1.0);
  float ao = (id < 0.5) ? 1.0 : calcAO(pos, N);

  vec3 reflCol = sampleChromeHDR(R);
  vec3 F0 = vec3(0.92, 0.94, 0.97);
  vec3 F = F0 + (1.0 - F0) * pow(1.0 - ndotv, 4.5);

  vec3 col = reflCol * F * (0.28 + 0.72 * ao);

  vec3 keyL = normalize(vec3(-0.56, 0.60, 0.57));
  vec3 rimL = normalize(vec3(0.78, 0.12, 0.61));
  float spec1 = pow(max(0.0, dot(N, normalize(keyL + V))), 260.0);
  float spec2 = pow(max(0.0, dot(N, normalize(rimL + V))), 320.0);
  col += vec3(1.0, 1.0, 1.0) * (spec1 * 2.8 + spec2 * 1.9) * ao;

  col += vec3(0.84, 0.89, 0.96) * pow(1.0 - ndotv, 4.2) * 0.52 * ao;

  // Filmic ACES tone mapping
  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(0.90));
  return col;
}

void main() {
  vec2 aspect = vec2(u_res.x / min(u_res.x, u_res.y), u_res.y / min(u_res.x, u_res.y));
  vec3 ro = vec3(0.0, 0.0, 3.10);
  vec3 rd = normalize(vec3(v_uv * aspect, -2.35));
  ro.yz = rot2(0.18) * ro.yz;
  rd.yz = rot2(0.18) * rd.yz;

  float b = dot(ro, rd);
  float c = dot(ro, ro) - 1.15 * 1.15;
  float h = b * b - c;
  if (h < 0.0) { gl_FragColor = vec4(0.0); return; }

  float t = max(0.0, -b - sqrt(h));
  float tMax = -b + sqrt(h);
  for (int i = 0; i < 48; i++) {
    vec3 pos = ro + rd * t;
    vec2 res = mapScene(pos);
    if (res.x < 0.0007) {
      vec3 col = shadeChrome(pos, rd, res.y);
      gl_FragColor = vec4(col, 1.0);
      return;
    }
    t += res.x;
    if (t > tMax) break;
  }
  gl_FragColor = vec4(0.0);
}
`;

// ==================== 2. SHINY CORNERLESS 24K MIRROR GOLD 3D COIN ====================

const COIN_FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_rotY, u_tilt;
uniform vec3 u_tint, u_deep, u_spec;
const float R_COIN = 0.74, T_COIN = 0.116;

mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
vec3 toLocal(vec3 p) { p.yz = rot2(u_tilt) * p.yz; p.xz = rot2(u_rotY) * p.xz; return p; }
vec3 toWorldDir(vec3 v) { v.xz = rot2(-u_rotY) * v.xz; v.yz = rot2(-u_tilt) * v.yz; return v; }

float coinField(vec3 q, out vec3 grad) {
  float invR2 = 1.0 / (R_COIN * R_COIN), invT2 = 1.0 / (T_COIN * T_COIN);
  float u = dot(q.xy, q.xy) * invR2;
  float u15 = u * sqrt(max(u, 1e-8));
  grad = vec3(5.0 * u15 * q.xy * invR2, 2.0 * q.z * invT2);
  return u15 * u + (q.z * q.z) * invT2 - 1.0;
}

vec3 sampleShinyGoldHDRI(vec3 r) {
  vec3 col = mix(u_deep * 0.75, u_tint * 0.85, smoothstep(0.08, 0.90, r.y * 0.5 + 0.5));
  float hb = exp(-pow((r.y - 0.24) * 5.2, 2.0));
  col *= (1.0 - 0.62 * exp(-pow((r.y + 0.14) * 5.8, 2.0)));
  col += u_tint * hb * 0.78 + u_spec * pow(hb, 3.0) * 0.88;
  vec3 k1 = normalize(vec3(-0.46, 0.54, 0.70)), k2 = normalize(vec3(0.72, 0.22, 0.66));
  col *= (1.0 - 0.56 * smoothstep(0.32, 0.88, dot(r, normalize(vec3(-0.76, -0.32, 0.56)))));
  col += u_tint * pow(max(0.0, dot(r, k1)), 6.0) * 0.98 + u_spec * pow(max(0.0, dot(r, k1)), 40.0) * 1.7 + vec3(1.0) * pow(max(0.0, dot(r, k1)), 160.0) * 1.45;
  col += u_tint * pow(max(0.0, dot(r, k2)), 10.0) * 0.88 + u_spec * pow(max(0.0, dot(r, k2)), 54.0) * 1.55;
  col += u_spec * pow(max(0.0, dot(r, normalize(vec3(-0.06, 0.94, 0.34)))), 22.0) * 1.18;
  col += u_tint * pow(max(0.0, dot(r, normalize(vec3(0.22, -0.78, 0.58)))), 4.0) * 0.68;
  col += u_spec * (pow(max(0.0, dot(r, normalize(vec3(0.92, 0.04, 0.39)))), 18.0) + pow(max(0.0, dot(r, normalize(vec3(-0.92, 0.14, 0.36)))), 18.0)) * 1.15;
  return col;
}

void main() {
  vec2 aspect = vec2(u_res.x / min(u_res.x, u_res.y), u_res.y / min(u_res.x, u_res.y));
  vec2 uv = v_uv * aspect;
  vec3 ro = vec3(0.0, 0.0, 2.58), rd = normalize(vec3(uv, -2.35));
  float b = dot(ro, rd), c = dot(ro, ro) - 0.82 * 0.82, h = b * b - c;

  if (h < 0.0) {
    gl_FragColor = vec4(0.0);
    return;
  }

  float t = max(0.0, -b - sqrt(h)), tMax = -b + sqrt(h);
  bool hit = false;
  vec3 hitGrad = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < 48; i++) {
    vec3 g;
    float f = coinField(toLocal(ro + rd * t), g);
    float dist = f / max(length(g), 0.02);
    if (dist < 0.0008) { hit = true; hitGrad = g; break; }
    t += clamp(dist * 0.68, 0.0006, 0.14);
    if (t > tMax) break;
  }

  if (!hit) {
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 N = normalize(toWorldDir(normalize(hitGrad))), V = -rd, R = reflect(-V, N);
  float ndotv = clamp(dot(N, V), 0.0, 1.0), fresnel = pow(1.0 - ndotv, 3.2);
  vec3 envCol = mix(sampleShinyGoldHDRI(normalize(mix(R, N, 0.09))), sampleShinyGoldHDRI(R), 0.90);
  vec3 col = envCol * mix(u_tint, u_spec, fresnel * 0.85) + u_spec * pow(1.0 - ndotv, 2.6) * 0.72;
  vec3 H1 = normalize(normalize(vec3(-0.42, 0.56, 0.71)) + V);
  vec3 H2 = normalize(normalize(vec3(0.62, 0.30, 0.72)) + V);
  col += vec3(1.0, 0.99, 0.92) * (pow(max(0.0, dot(N, H1)), 90.0) * 1.5 + pow(max(0.0, dot(N, H2)), 68.0) * 1.05);
  col = pow(clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0), vec3(0.92));
  gl_FragColor = vec4(col, 1.0);
}
`;

// ==================== SHARED WEBGL HELPER ====================

function createProgram(
  gl: WebGLRenderingContext,
  vertSrc: string,
  fragSrc: string
): WebGLProgram | null {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type);
    if (!s) return null;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, vertSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

class RingShaderBuffer {
  public readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private uRes: WebGLUniformLocation | null = null;
  private uTime: WebGLUniformLocation | null = null;
  private uRingCount: WebGLUniformLocation | null = null;
  public ready = false;

  // Separate 2D stamp caches for +1 (2 smooth chrome rings) and +2 (3 smooth chrome rings)
  public readonly plus1Canvas: HTMLCanvasElement;
  public readonly plus2Canvas: HTMLCanvasElement;
  private plus1Ctx: CanvasRenderingContext2D | null;
  private plus2Ctx: CanvasRenderingContext2D | null;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEX_SIZE;
    this.canvas.height = TEX_SIZE;

    this.plus1Canvas = document.createElement('canvas');
    this.plus1Canvas.width = TEX_SIZE;
    this.plus1Canvas.height = TEX_SIZE;
    this.plus1Ctx = this.plus1Canvas.getContext('2d');

    this.plus2Canvas = document.createElement('canvas');
    this.plus2Canvas.width = TEX_SIZE;
    this.plus2Canvas.height = TEX_SIZE;
    this.plus2Ctx = this.plus2Canvas.getContext('2d');

    const gl = this.canvas.getContext('webgl', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;
    const prog = createProgram(gl, RING_VERT, RING_FRAG);
    if (!prog) return;

    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, TEX_SIZE, TEX_SIZE);

    this.gl = gl;
    this.prog = prog;
    this.uRes = gl.getUniformLocation(prog, 'u_res');
    this.uTime = gl.getUniformLocation(prog, 'u_time');
    this.uRingCount = gl.getUniformLocation(prog, 'u_ringCount');
    this.ready = true;
  }

  public renderVariant(
    timeSec: number,
    ringCount: 2 | 3,
    targetCtx: CanvasRenderingContext2D | null
  ): void {
    if (!this.ready || !this.gl || !this.prog || !targetCtx) return;
    const gl = this.gl;
    gl.useProgram(this.prog);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.uniform2f(this.uRes, TEX_SIZE, TEX_SIZE);
    gl.uniform1f(this.uTime, timeSec * 1.15);
    gl.uniform1f(this.uRingCount, ringCount);

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    targetCtx.clearRect(0, 0, TEX_SIZE, TEX_SIZE);
    targetCtx.drawImage(this.canvas, 0, 0);
  }

  public prepare(timeSec: number, needPlus1: boolean, needPlus2: boolean): void {
    if (!this.ready) return;
    if (needPlus1) this.renderVariant(timeSec, 2, this.plus1Ctx);
    if (needPlus2) this.renderVariant(timeSec, 3, this.plus2Ctx);
  }
}

class CoinShaderBuffer {
  public readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private uRes: WebGLUniformLocation | null = null;
  private uRotY: WebGLUniformLocation | null = null;
  private uTilt: WebGLUniformLocation | null = null;
  private uTint: WebGLUniformLocation | null = null;
  private uDeep: WebGLUniformLocation | null = null;
  private uSpec: WebGLUniformLocation | null = null;
  public ready = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEX_SIZE;
    this.canvas.height = TEX_SIZE;

    const gl = this.canvas.getContext('webgl', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;
    const prog = createProgram(gl, RING_VERT, COIN_FRAG);
    if (!prog) return;

    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, TEX_SIZE, TEX_SIZE);

    this.gl = gl;
    this.prog = prog;
    this.uRes = gl.getUniformLocation(prog, 'u_res');
    this.uRotY = gl.getUniformLocation(prog, 'u_rotY');
    this.uTilt = gl.getUniformLocation(prog, 'u_tilt');
    this.uTint = gl.getUniformLocation(prog, 'u_tint');
    this.uDeep = gl.getUniformLocation(prog, 'u_deep');
    this.uSpec = gl.getUniformLocation(prog, 'u_spec');
    this.ready = true;
  }

  public prepare(timeSec: number): void {
    if (!this.ready || !this.gl || !this.prog) return;
    const gl = this.gl;
    gl.useProgram(this.prog);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.uniform2f(this.uRes, TEX_SIZE, TEX_SIZE);
    gl.uniform1f(this.uRotY, timeSec * 1.85 + 0.55);
    gl.uniform1f(this.uTilt, 0.10 + Math.sin(timeSec * 1.1) * 0.05);
    // 24K Mirror Gold finish
    gl.uniform3f(this.uTint, 1.0, 0.83, 0.36);
    gl.uniform3f(this.uDeep, 0.18, 0.09, 0.01);
    gl.uniform3f(this.uSpec, 1.0, 0.98, 0.88);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

// ==================== 3. COSMIC BLUE TRANSPARENT CRYSTAL (x2 MULTIPLIER) ====================

const CRYSTAL_FRAG = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_spin, u_pitch, u_yaw;

mat2 rot2(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, -s, s, c);
}

struct CrystalHit {
  bool hit;
  float tNear;
  float tFar;
  vec3 nNear;
  vec3 nFar;
  float edgeNear;
  float edgeFar;
};

void testPlane(
  vec3 ro, vec3 rd, vec3 n, float d,
  inout float tNear, inout float tFar,
  inout vec3 nNear, inout vec3 nFar,
  inout float tNear2, inout float tFar2
) {
  float denom = dot(rd, n);
  float dist = d - dot(ro, n);
  if (abs(denom) < 1e-6) {
    if (dist < 0.0) { tNear = 1e9; tFar = -1e9; }
    return;
  }
  float t = dist / denom;
  if (denom < 0.0) {
    if (t > tNear) { tNear2 = tNear; tNear = t; nNear = n; }
    else if (t > tNear2) { tNear2 = t; }
  } else {
    if (t < tFar) { tFar2 = tFar; tFar = t; nFar = n; }
    else if (t < tFar2) { tFar2 = t; }
  }
}

CrystalHit intersectCrystal(vec3 ro, vec3 rd) {
  CrystalHit res;
  res.hit = false;
  float tNear = -1e9, tFar = 1e9;
  float tNear2 = -1e9, tFar2 = 1e9;
  vec3 nNear = vec3(0.0, 1.0, 0.0);
  vec3 nFar  = vec3(0.0, -1.0, 0.0);

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float ang = fi * 1.04719755 + 0.22;
    float ca = cos(ang), sa = sin(ang);
    float stepH = (mod(fi, 2.0) < 0.5) ? 0.045 : -0.040;
    float rad = (mod(fi, 2.0) < 0.5) ? 0.365 : 0.345;

    vec3 nUp = normalize(vec3(ca, 0.335 + stepH * 0.22, sa));
    float dUp = rad * 0.94 + stepH * 0.14;
    testPlane(ro, rd, nUp, dUp, tNear, tFar, nNear, nFar, tNear2, tFar2);

    vec3 nDn = normalize(vec3(ca, -(0.325 - stepH * 0.20), sa));
    float dDn = rad * 0.94 - stepH * 0.12;
    testPlane(ro, rd, nDn, dDn, tNear, tFar, nNear, nFar, tNear2, tFar2);
  }

  if (tNear < tFar && tFar > 0.0) {
    res.hit = true;
    res.tNear = max(0.0, tNear);
    res.tFar = tFar;
    res.nNear = normalize(nNear);
    res.nFar = normalize(nFar);
    res.edgeNear = clamp(1.0 - (tNear - tNear2) * 14.5, 0.0, 1.0);
    res.edgeFar  = clamp(1.0 - (tFar2 - tFar) * 14.5, 0.0, 1.0);
  }
  return res;
}

vec3 sampleCosmicEnv(vec3 dir) {
  vec3 col = vec3(0.015, 0.045, 0.16);

  vec3 l1 = normalize(vec3(-0.62, 0.52, 0.58));
  vec3 l2 = normalize(vec3(0.74, -0.28, 0.61));
  vec3 l3 = normalize(vec3(0.18, 0.85, -0.49));
  vec3 l4 = normalize(vec3(-0.45, -0.78, -0.42));

  float d1 = max(0.0, dot(dir, l1));
  float d2 = max(0.0, dot(dir, l2));
  float d3 = max(0.0, dot(dir, l3));
  float d4 = max(0.0, dot(dir, l4));

  col += vec3(0.45, 0.82, 1.00) * pow(d1, 8.0) * 1.85;
  col += vec3(1.00, 1.00, 1.00) * smoothstep(0.86, 0.94, d1) * 4.2;

  col += vec3(0.22, 0.44, 1.00) * pow(d2, 6.0) * 2.1;
  col += vec3(0.72, 0.52, 1.00) * smoothstep(0.88, 0.95, d2) * 3.4;

  col += vec3(0.18, 0.68, 1.00) * pow(d3, 10.0) * 2.0;
  col += vec3(0.85, 0.96, 1.00) * smoothstep(0.90, 0.96, d3) * 2.8;

  col += vec3(0.10, 0.28, 0.95) * pow(d4, 5.0) * 1.5;

  float band = exp(-pow((dir.y - 0.08) * 6.5, 2.0));
  col += vec3(0.12, 0.46, 1.00) * band * 0.95;

  return col;
}

vec3 traceInternalRay(vec3 pIn, vec3 dirIn, float ior) {
  CrystalHit ex = intersectCrystal(pIn + dirIn * 0.002, dirIn);
  float thickness = ex.hit ? ex.tFar : 0.35;
  vec3 pOut = pIn + dirIn * thickness;
  vec3 nOut = ex.hit ? ex.nFar : -dirIn;

  vec3 absorb = exp(-thickness * vec3(4.2, 1.55, 0.38));

  vec3 refrOut = refract(dirIn, -nOut, ior);
  vec3 reflIn  = reflect(dirIn, -nOut);
  vec3 envCol;
  if (length(refrOut) < 0.001) {
    envCol = sampleCosmicEnv(reflIn) * 1.45;
  } else {
    float fBack = 0.08 + 0.92 * pow(1.0 - clamp(dot(-dirIn, nOut), 0.0, 1.0), 4.0);
    vec3 transmitted = sampleCosmicEnv(refrOut) * 0.72;
    vec3 bounced = sampleCosmicEnv(reflIn) * 1.25;
    envCol = mix(transmitted, bounced, fBack);
  }

  float backEdge = ex.hit ? pow(ex.edgeFar, 2.8) : 0.0;
  vec3 internalEdgeGlow = vec3(0.26, 0.68, 1.00) * backEdge * 1.85;

  float coreDist = length(pOut.xz + pIn.xz) * 0.5;
  float innerAxis = exp(-coreDist * coreDist * 26.0) * (1.0 - abs(pIn.y) * 0.75);
  vec3 innerGlow = vec3(0.16, 0.52, 1.00) * innerAxis * 0.55;

  return (envCol + internalEdgeGlow + innerGlow) * absorb;
}

vec4 renderPixel(vec2 uv) {
  vec2 aspect = vec2(u_res.x / min(u_res.x, u_res.y), u_res.y / min(u_res.x, u_res.y));
  vec3 ro = vec3(0.0, 0.0, 2.72);
  vec3 rd = normalize(vec3(uv * aspect, -2.35));

  ro.yz = rot2(u_pitch) * ro.yz; rd.yz = rot2(u_pitch) * rd.yz;
  ro.xz = rot2(u_yaw + u_spin) * ro.xz; rd.xz = rot2(u_yaw + u_spin) * rd.xz;

  CrystalHit h = intersectCrystal(ro, rd);
  if (!h.hit) return vec4(0.0);

  vec3 pIn = ro + rd * h.tNear;
  vec3 N = h.nNear;
  vec3 V = -rd;
  float ndotv = clamp(dot(N, V), 0.0, 1.0);

  float fresnel = 0.06 + 0.94 * pow(1.0 - ndotv, 4.2);

  vec3 rdR = refract(rd, N, 1.0 / 1.52);
  vec3 rdG = refract(rd, N, 1.0 / 1.57);
  vec3 rdB = refract(rd, N, 1.0 / 1.64);

  float cR = traceInternalRay(pIn, rdR, 1.52).r;
  float cG = traceInternalRay(pIn, rdG, 1.57).g;
  float cB = traceInternalRay(pIn, rdB, 1.64).b;
  vec3 refracted = vec3(cR, cG, cB);

  vec3 R = reflect(-V, N);
  vec3 reflected = sampleCosmicEnv(R);

  vec3 col = mix(refracted, reflected, fresnel);

  float ridge = pow(h.edgeNear, 3.2);
  float fineRidge = pow(h.edgeNear, 9.0);
  col += vec3(0.24, 0.62, 1.00) * ridge * 1.45;
  col += vec3(0.92, 0.97, 1.00) * fineRidge * 2.20;

  vec3 keyL = normalize(vec3(-0.52, 0.56, 0.64));
  float spec = pow(max(0.0, dot(N, normalize(keyL + V))), 180.0);
  col += vec3(0.92, 0.98, 1.00) * spec * 3.2;

  col = (col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14);
  col = pow(clamp(col, 0.0, 1.0), vec3(0.92));
  return vec4(col, 1.0);
}

void main() {
  vec2 px = 1.0 / u_res;
  vec4 acc =
    renderPixel(v_uv + vec2(-0.25, -0.25) * px * 2.0) +
    renderPixel(v_uv + vec2( 0.25, -0.25) * px * 2.0) +
    renderPixel(v_uv + vec2(-0.25,  0.25) * px * 2.0) +
    renderPixel(v_uv + vec2( 0.25,  0.25) * px * 2.0);
  gl_FragColor = acc * 0.25;
}
`;

class CrystalShaderBuffer {
  public readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private uRes: WebGLUniformLocation | null = null;
  private uSpin: WebGLUniformLocation | null = null;
  private uPitch: WebGLUniformLocation | null = null;
  private uYaw: WebGLUniformLocation | null = null;
  public ready = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = TEX_SIZE;
    this.canvas.height = TEX_SIZE;

    const gl = this.canvas.getContext('webgl', {
      antialias: true,
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
    });
    if (!gl) return;
    const prog = createProgram(gl, RING_VERT, CRYSTAL_FRAG);
    if (!prog) return;

    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.viewport(0, 0, TEX_SIZE, TEX_SIZE);

    this.gl = gl;
    this.prog = prog;
    this.uRes = gl.getUniformLocation(prog, 'u_res');
    this.uSpin = gl.getUniformLocation(prog, 'u_spin');
    this.uPitch = gl.getUniformLocation(prog, 'u_pitch');
    this.uYaw = gl.getUniformLocation(prog, 'u_yaw');
    this.ready = true;
  }

  public prepare(timeSec: number): void {
    if (!this.ready || !this.gl || !this.prog) return;
    const gl = this.gl;
    gl.useProgram(this.prog);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.uniform2f(this.uRes, TEX_SIZE, TEX_SIZE);
    gl.uniform1f(this.uSpin, timeSec * 1.15 + 0.35);
    gl.uniform1f(this.uPitch, 0.08 + Math.sin(timeSec * 0.9) * 0.04);
    gl.uniform1f(this.uYaw, 0.0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

let ringBuffer: RingShaderBuffer | null = null;
let coinBuffer: CoinShaderBuffer | null = null;
let crystalBuffer: CrystalShaderBuffer | null = null;

function ensureBuffers(): void {
  if (!ringBuffer) ringBuffer = new RingShaderBuffer();
  if (!coinBuffer) coinBuffer = new CoinShaderBuffer();
  if (!crystalBuffer) crystalBuffer = new CrystalShaderBuffer();
}

export function preparePickupBuffers(
  timeSec: number,
  needPlus1: boolean,
  needPlus2: boolean,
  needCoin: boolean,
  needMultiplier = false
): void {
  if (!needPlus1 && !needPlus2 && !needCoin && !needMultiplier) return;
  ensureBuffers();
  if (ringBuffer && (needPlus1 || needPlus2)) {
    ringBuffer.prepare(timeSec, needPlus1, needPlus2);
  }
  if (coinBuffer && needCoin) {
    coinBuffer.prepare(timeSec);
  }
  if (crystalBuffer && needMultiplier) {
    crystalBuffer.prepare(timeSec);
  }
}

/**
 * Renders the Glossy Chrome Silver Orb + 2 (+1) or 3 (+2) Smooth Concentric Rings pickup.
 */
export function drawRingPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  value: number,
  timeSec: number
): void {
  ensureBuffers();
  const pulse = 1 + Math.sin(timeSec * 3.2 + x * 0.05) * 0.045;
  const drawSize = radius * 3.45 * pulse;

  ctx.save();
  ctx.translate(x, y);

  if (ringBuffer && ringBuffer.ready) {
    const src = value >= 2 ? ringBuffer.plus2Canvas : ringBuffer.plus1Canvas;
    ctx.drawImage(src, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    // Glossy chrome silver orb + 2 or 3 smooth concentric silver rings 2D fallback
    const orbR = radius * (value >= 2 ? 0.42 : 0.48);
    const orbGrad = ctx.createRadialGradient(-orbR * 0.35, -orbR * 0.38, orbR * 0.08, 0, 0, orbR);
    orbGrad.addColorStop(0, '#FFFFFF');
    orbGrad.addColorStop(0.42, '#CBD5E1');
    orbGrad.addColorStop(0.78, '#334155');
    orbGrad.addColorStop(1, '#94A3B8');
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(0, 0, orbR, 0, Math.PI * 2);
    ctx.fill();

    const ringRadii = value >= 2 ? [1.28, 0.98, 0.7] : [1.24, 0.86];
    ringRadii.forEach((mult, idx) => {
      ctx.save();
      ctx.rotate(timeSec * (1.05 + idx * 0.55) * (idx % 2 === 0 ? 1 : -1));
      ctx.strokeStyle = idx % 2 === 0 ? '#E2E8F0' : '#94A3B8';
      ctx.lineWidth = value >= 2 ? 1.85 : 2.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, radius * mult, radius * mult * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  ctx.restore();
}

/**
 * Renders the Shiny Cornerless Smooth 3D 24K Mirror Gold Coin pickup (replacing flat G coin).
 */
export function drawGoldCoinPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  timeSec: number
): void {
  ensureBuffers();
  const bob = Math.sin(timeSec * 3.6 + x * 0.04) * 1.8;
  const drawSize = radius * 3.05;

  ctx.save();
  ctx.translate(x, y + bob);

  if (coinBuffer && coinBuffer.ready) {
    ctx.drawImage(coinBuffer.canvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    // 2D metallic gold fallback
    const scaleX = Math.max(0.22, Math.abs(Math.cos(timeSec * 1.85)));
    ctx.scale(scaleX, 1);
    const g = ctx.createRadialGradient(-3, -4, 1, 0, 0, radius);
    g.addColorStop(0, '#FFFBEB');
    g.addColorStop(0.45, '#FACC15');
    g.addColorStop(1, '#92400E');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders the Spinning 3D Cosmic Blue Transparent Crystal pickup with centered "x2" label.
 */
export function drawMultiplierCrystalPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  timeSec: number
): void {
  ensureBuffers();
  const bob = Math.sin(timeSec * 3.1 + x * 0.05) * 1.8;
  const pulse = 1 + Math.sin(timeSec * 3.8 + y * 0.03) * 0.04;
  const drawSize = radius * 3.25 * pulse;

  ctx.save();
  ctx.translate(x, y + bob);

  // Subtle cosmic-blue ambient halo
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius * 1.55);
  halo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
  halo.addColorStop(0.55, 'rgba(37, 99, 235, 0.16)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (crystalBuffer && crystalBuffer.ready) {
    ctx.drawImage(crystalBuffer.canvas, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
  } else {
    // 2D faceted cosmic blue crystal fallback
    const h = radius * 1.45;
    const w = radius * 0.78;
    const grad = ctx.createLinearGradient(-w, -h, w, h);
    grad.addColorStop(0, '#E0F2FE');
    grad.addColorStop(0.35, '#38BDF8');
    grad.addColorStop(0.7, '#2563EB');
    grad.addColorStop(1, '#1E1B4B');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -h);
    ctx.lineTo(w, 0);
    ctx.lineTo(0, h);
    ctx.lineTo(-w, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#BAE6FD';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  ctx.restore();
}

// ==================== 3. CLEAN ROTATING NEON HEART CROSSHAIR ====================

const HEART_STEPS = 72;
const heartBaseX = new Float32Array(HEART_STEPS);
const heartBaseY = new Float32Array(HEART_STEPS);
for (let i = 0; i < HEART_STEPS; i++) {
  const t = (i / HEART_STEPS) * Math.PI * 2;
  const s = Math.sin(t);
  heartBaseX[i] = (16 * s * s * s) / 16.5;
  heartBaseY[i] =
    (-(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) + 1.8) /
    16.5;
}

function traceHeart3D(
  ctx: CanvasRenderingContext2D,
  scale: number,
  rotY: number,
  zOff: number
): void {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  ctx.beginPath();
  for (let i = 0; i < HEART_STEPS; i++) {
    const px = heartBaseX[i] * scale * cosY + zOff * sinY;
    const py = heartBaseY[i] * scale;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/**
 * Renders the Clean Rotating Sakura Neon Heart Crosshair (exact visual port of neon-heart-crosshair.html),
 * replacing the plain cyan laser crosshair pickup.
 */
export function drawNeonHeartCrosshairPickup(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  timeSec: number,
  triggered: boolean
): void {
  const pulse = triggered ? 1.12 : 1 + Math.sin(timeSec * 3.8 + x * 0.05) * 0.05;
  const outerR = radius * 1.18 * pulse;
  const innerR = outerR * 0.675;
  const strokeW = Math.max(1.55, outerR * 0.088);

  const ringCore = 'rgba(255, 244, 252, 0.9)';
  const ringMain = triggered ? '#FFE4F7' : '#FFCEF0';
  const ringGlow = triggered ? 'rgba(255, 160, 224, 0.45)' : 'rgba(255, 118, 208, 0.28)';
  const heartMain = '#FF0E92';
  const heartDeep = 'rgba(188, 0, 102, 0.88)';
  const heartCore = 'rgba(255, 218, 242, 0.78)';

  ctx.save();
  ctx.translate(x, y);

  const drawCrispRing = (rad: number, w: number) => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = ringGlow;
    ctx.lineWidth = w * 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = ringMain;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = ringCore;
    ctx.lineWidth = w * 0.44;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawCrispRing(outerR, strokeW);
  drawCrispRing(innerR, strokeW * 0.92);

  // 4 cardinal crosshair bars extending cleanly across the dual rings
  const barInnerStart = innerR * 0.62;
  const barOuterEnd = outerR * 1.32;
  ctx.lineCap = 'butt';
  for (let k = 0; k < 4; k++) {
    const ang = k * Math.PI * 0.5;
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const x0 = dx * barInnerStart;
    const y0 = dy * barInnerStart;
    const x1 = dx * barOuterEnd;
    const y1 = dy * barOuterEnd;

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = ringGlow;
    ctx.lineWidth = strokeW * 2.3;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = ringMain;
    ctx.lineWidth = strokeW * 0.95;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = ringCore;
    ctx.lineWidth = strokeW * 0.44;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  }

  // 3D rotating neon heart at the center
  const heartRotY = timeSec * 1.95;
  const heartScale = innerR * 0.44;
  const tubeW = Math.max(1.4, heartScale * 0.22);
  const depthHalf = heartScale * 0.16;

  ctx.globalCompositeOperation = 'lighter';
  const hGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, heartScale * 1.85);
  hGlow.addColorStop(0.0, 'rgba(255, 14, 146, 0.44)');
  hGlow.addColorStop(0.55, 'rgba(255, 14, 146, 0.12)');
  hGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = hGlow;
  ctx.beginPath();
  ctx.arc(0, 0, heartScale * 1.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const frontDir = Math.cos(heartRotY) >= 0 ? 1 : -1;
  for (let s = 0; s < 5; s++) {
    const z = (-depthHalf + (s / 4) * depthHalf * 2) * frontDir;
    traceHeart3D(ctx, heartScale, heartRotY, z);
    if (s < 4) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = heartDeep;
      ctx.lineWidth = tubeW * 1.04;
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(255, 14, 146, 0.45)';
      ctx.lineWidth = tubeW * 2.2;
      ctx.stroke();

      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = heartMain;
      ctx.lineWidth = tubeW;
      ctx.stroke();

      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = heartCore;
      ctx.lineWidth = tubeW * 0.36;
      ctx.stroke();
    }
  }

  ctx.restore();
}
