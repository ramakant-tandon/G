export interface TrailPathNode {
  x: number;
  y: number;
  tx: number;
  ty: number;
  nx: number;
  ny: number;
  age: number;
  dist: number;
  spd?: number;
}

export interface TrailSimState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  visAngle: number;
  orbR: number;
  time: number;
  distAccum: number;
  emitAccum: number;
  path: TrailPathNode[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  parts: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  anchors: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  clones: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  flashes: any[];
  activeId: string;
}

export interface TrailPackRunner {
  emit(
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
  ): void;
  stepParticles(s: TrailSimState, dt: number, maxParticles: number): void;
  draw(
    s: TrailSimState,
    id: string,
    ctx: CanvasRenderingContext2D,
    showHead: boolean,
    detached: boolean,
    R: number
  ): void;
  recordBounce(s: TrailSimState, id: string, px: number, py: number): void;
}
