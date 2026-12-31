import {
  BOARD_BOTTOM,
  BOARD_LEFT,
  BOARD_TOP,
  BOARD_WIDTH,
  CELL_GAP,
  CELL_HEIGHT,
  CELL_WIDTH,
  GAME_OVER_ROW,
  GRID_COLS,
  ROW_STEP,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './config';
import type { WorldId } from './types';

const worldBgCache: Record<string, HTMLCanvasElement> = {};

function getVerticalTracks(): number[] {
  const xs: number[] = [];
  for (let col = 1; col < GRID_COLS; col++) {
    xs.push(BOARD_LEFT + col * (CELL_WIDTH + CELL_GAP) + CELL_GAP * 0.5);
  }
  return xs;
}

const HORIZONTAL_TRACKS: number[] = (() => {
  const ys: number[] = [];
  const totalRows = Math.floor((BOARD_BOTTOM - BOARD_TOP) / ROW_STEP);
  for (let row = 1; row <= totalRows; row++) {
    ys.push(BOARD_TOP + row * ROW_STEP - CELL_GAP * 0.5);
  }
  return ys;
})();

function getBorderRect() {
  const x0 = BOARD_LEFT;
  const y0 = Math.max(0, BOARD_TOP - 2);
  const w = BOARD_WIDTH;
  const h = BOARD_BOTTOM - y0 + 2;
  return { x0, y0, w, h };
}

/**
 * Cached smooth dark obsidian-navy background keyed by world & current dynamic width/columns.
 * Borders sit flush at the absolute left & right edges (x = 0 .. WORLD_WIDTH).
 */
export function getWorldBackgroundCanvas(worldId: WorldId): HTMLCanvasElement {
  const cacheKey = `${worldId}_${WORLD_WIDTH}_${GRID_COLS}`;
  const existing = worldBgCache[cacheKey];
  if (existing) return existing;

  const scale = 2;
  const c = document.createElement('canvas');
  c.width = WORLD_WIDTH * scale;
  c.height = WORLD_HEIGHT * scale;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.scale(scale, scale);

  const rect = getBorderRect();
  const verticalTracks = getVerticalTracks();

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
  ctx.lineWidth = 1;

  for (const x of verticalTracks) {
    const px = Math.round(x) + 0.5;
    ctx.beginPath();
    ctx.moveTo(px, rect.y0);
    ctx.lineTo(px, rect.y0 + rect.h);
    ctx.stroke();
  }

  for (const y of HORIZONTAL_TRACKS) {
    const py = Math.round(y) + 0.5;
    ctx.beginPath();
    ctx.moveTo(rect.x0, py);
    ctx.lineTo(rect.x0 + rect.w, py);
    ctx.stroke();
  }

  // Edge-to-edge outer containment frame hairline flush at left & right bounds
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rect.x0 + 0.5, rect.y0 + 0.5, rect.w - 1, rect.h - 1);

  const dangerY = Math.round(BOARD_TOP + GAME_OVER_ROW * ROW_STEP) + 0.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.beginPath();
  ctx.moveTo(rect.x0 + 4, dangerY);
  ctx.lineTo(rect.x0 + rect.w - 4, dangerY);
  ctx.stroke();
  ctx.restore();

  // Keep cache bounded if user resizes continuously
  const keys = Object.keys(worldBgCache);
  if (keys.length > 12) {
    delete worldBgCache[keys[0]];
  }
  worldBgCache[cacheKey] = c;
  return c;
}

export function drawLedGridOverlay(_ctx: CanvasRenderingContext2D, _timeSec: number): void {
  // Moving background LEDs intentionally removed for a clean distraction-free arena.
}

export function getGridCellCenter(col: number, row: number): { x: number; y: number } {
  const x = BOARD_LEFT + CELL_GAP + col * (CELL_WIDTH + CELL_GAP) + CELL_WIDTH / 2;
  const y = BOARD_TOP + row * ROW_STEP + CELL_HEIGHT / 2;
  return { x, y };
}
