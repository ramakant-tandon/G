import {
  BOARD_LEFT,
  BOARD_TOP,
  CELL_GAP,
  CELL_HEIGHT,
  CELL_WIDTH,
  GRID_COLS,
  ROW_STEP,
  STAGES_PER_WORLD,
  getWorldForStage,
  resolveRescueOrbForStage,
} from './config';
import { getShapeAssignmentForStage, isShapeStageNumber } from './shapes';
import type { BallSkinId, BossKind, Brick, BrickMaterial, Pickup, WorldId } from './types';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface GeneratedStage {
  stage: number;
  worldId: WorldId;
  isBossStage: boolean;
  isShapeStage: boolean;
  shapeName?: string;
  bossKind?: BossKind;
  bossDisplayName?: string;
  rescueOrbId?: BallSkinId | null;
  startingBalls: number;
  bricks: Brick[];
  pickups: Pickup[];
  reinforcementWavesLeft: number;
}

export function isBossStageNumber(stage: number): boolean {
  return stage > 0 && (stage % 10 === 0 || stage === 75 || stage === 225 || stage % STAGES_PER_WORLD === 0);
}

export interface BossThemeSpec {
  name: string;
  primary: string;
  secondary: string;
}

export const BOSS_THEMES: Record<WorldId, Record<BossKind, BossThemeSpec>> = {
  cyber_navy: {
    shield: { name: 'Aegis Sentinel', primary: '#38BDF8', secondary: '#0284C7' },
    splitter: { name: 'Binary Hydra', primary: '#EC4899', secondary: '#9333EA' },
    summoner: { name: 'Nexus Fabricator', primary: '#22C55E', secondary: '#0EA5E9' },
  },
  magma_forge: {
    shield: { name: 'Basalt Bastion', primary: '#F97316', secondary: '#9A3412' },
    splitter: { name: 'Magma Twin', primary: '#EF4444', secondary: '#F59E0B' },
    summoner: { name: 'Forge Caller', primary: '#FACC15', secondary: '#DC2626' },
  },
  arctic_reactor: {
    shield: { name: 'Glacier Aegis', primary: '#7DD3FC', secondary: '#1D4ED8' },
    splitter: { name: 'Frost Mitosis', primary: '#A5F3FC', secondary: '#6366F1' },
    summoner: { name: 'Cryo Architect', primary: '#818CF8', secondary: '#0891B2' },
  },
  royal_egypt: {
    shield: { name: 'Pharaoh Warden', primary: '#FACC15', secondary: '#B45309' },
    splitter: { name: 'Dual Sphinx', primary: '#F59E0B', secondary: '#10B981' },
    summoner: { name: 'Obelisk Conjurer', primary: '#A855F7', secondary: '#D97706' },
  },
};

export function getBossKindForStage(stage: number): BossKind {
  if (stage === 75) return 'summoner';
  if (stage === 225) return 'shield';
  const order: readonly BossKind[] = ['shield', 'splitter', 'summoner'];
  const idx = Math.max(0, Math.floor(stage / 10) - 1) % 3;
  return order[idx];
}

export { isShapeStageNumber };

export function getBrickCellX(col: number): number {
  return BOARD_LEFT + CELL_GAP + col * (CELL_WIDTH + CELL_GAP);
}

export function getPickupCellX(col: number): number {
  return BOARD_LEFT + CELL_GAP + col * (CELL_WIDTH + CELL_GAP) + CELL_WIDTH / 2;
}

export function makeBrick(
  id: number,
  col: number,
  row: number,
  hp: number,
  material: BrickMaterial,
  seed: number,
  opts?: {
    colSpan?: number;
    rowSpan?: number;
    armorShield?: number;
    isBoss?: boolean;
    bossKind?: BossKind;
    bossShieldGapAngle?: number;
    bossDisplayName?: string;
    bossColorPrimary?: string;
    bossColorSecondary?: string;
    isShapeBrick?: boolean;
    isSideBrick?: boolean;
    specialType?: 'core' | 'mystery';
    coinValue?: number;
  }
): Brick {
  const colSpan = opts?.colSpan ?? 1;
  const rowSpan = opts?.rowSpan ?? 1;
  const x = getBrickCellX(col);
  const y = BOARD_TOP + row * ROW_STEP;
  const width = colSpan * CELL_WIDTH + (colSpan - 1) * CELL_GAP;
  const height = rowSpan * CELL_HEIGHT + (rowSpan - 1) * CELL_GAP;
  const armorShield = opts?.armorShield ?? 0;

  return {
    id,
    col,
    row,
    colSpan,
    rowSpan,
    x,
    y,
    startX: x,
    targetX: x,
    targetY: y,
    startY: y,
    width,
    height,
    hp,
    maxHp: hp,
    material,
    seed,
    flashTimer: 0,
    hitScaleTimer: 0,
    burnTurns: 0,
    burnDamage: 0,
    burnTimer: 0,
    burnDps: 0,
    burnTickAccum: 0,
    frozenTurns: 0,
    stunnedTurns: 0,
    armorShield,
    maxArmorShield: armorShield,
    armorDisabledTurns: 0,
    frostVulnTurns: 0,
    acidMarkSingle: false,
    acidWeakenedMega: false,
    isBoss: Boolean(opts?.isBoss),
    bossPhase: 1,
    bossKind: opts?.bossKind,
    bossShieldGapAngle: opts?.bossShieldGapAngle,
    bossDisplayName: opts?.bossDisplayName,
    bossColorPrimary: opts?.bossColorPrimary,
    bossColorSecondary: opts?.bossColorSecondary,
    isShapeBrick: opts?.isShapeBrick,
    isSideBrick: opts?.isSideBrick,
    specialType: opts?.specialType,
    coinValue:
      opts?.coinValue ??
      (material === 'gold_scarab' ? 4 : material === 'gold' ? 2 : opts?.isBoss ? 25 : 1),
    markedDestroyed: false,
  };
}

export const HP_PER_ORB_FIRST = 0.55;
export const HP_PER_ORB_LAST = 0.7;

export function getStartingBalls(stage: number): number {
  return Math.min(36, 8 + Math.floor((stage - 1) / 8) * 2);
}

export function getBaseBrickHp(stage: number): number {
  const hpPerOrb =
    HP_PER_ORB_FIRST + (HP_PER_ORB_LAST - HP_PER_ORB_FIRST) * Math.min(1, stage / 300);
  return Math.max(3, Math.round(getStartingBalls(stage) * hpPerOrb));
}

export function makePickup(
  id: number,
  type: Pickup['type'],
  col: number,
  row: number,
  value = 1,
  rescueBallId?: BallSkinId
): Pickup {
  const x = getPickupCellX(col);
  const y = BOARD_TOP + row * ROW_STEP + CELL_HEIGHT / 2;
  const resolvedValue = type === 'coin' ? 2 : value;
  return {
    id,
    type,
    col,
    row,
    x,
    y,
    startX: x,
    targetX: x,
    targetY: y,
    startY: y,
    radius:
      type === 'multiplier'
        ? 17
        : type === 'rescue_orb'
        ? 16
        : type === 'laser_crosshair' || type === 'cryo_orb'
        ? 14
        : 12,
    value: resolvedValue,
    collected: false,
    pulsePhase: (col + row) * 0.7,
    triggeredThisTurn: false,
    rescueBallId,
  };
}

export function generateStage(
  stage: number,
  nextIdRef: { current: number },
  opts?: {
    unlockedBalls?: BallSkinId[];
    claimedRescueStages?: number[];
  }
): GeneratedStage {
  const world = getWorldForStage(stage);
  const isBoss = isBossStageNumber(stage);
  const rng = createRng(stage * 97813 + 31337);
  const bricks: Brick[] = [];
  const pickups: Pickup[] = [];

  const startingBalls = getStartingBalls(stage);
  const baseHp = getBaseBrickHp(stage);
  const centerCol = Math.floor(GRID_COLS / 2);

  if (isBoss) {
    const isWorldFinale = stage % STAGES_PER_WORLD === 0;
    const bossKind = getBossKindForStage(stage);
    const bossTheme = BOSS_THEMES[world.id][bossKind];
    const bossColSpan = 3;
    const bossRowSpan = 2;
    const bossCol = Math.max(0, Math.floor((GRID_COLS - bossColSpan) / 2));
    const bossHp = Math.round(baseHp * (isWorldFinale ? 14.5 : 11.0));
    const bossShield = Math.round(baseHp * (isWorldFinale ? 4.8 : 3.5));

    bricks.push(
      makeBrick(nextIdRef.current++, bossCol, 0, bossHp, 'boss', Math.floor(rng() * 100000), {
        colSpan: bossColSpan,
        rowSpan: bossRowSpan,
        armorShield: bossShield,
        isBoss: true,
        bossKind,
        bossShieldGapAngle: bossKind === 'shield' ? Math.PI * 0.5 : undefined,
        bossDisplayName: bossTheme.name,
        bossColorPrimary: bossTheme.primary,
        bossColorSecondary: bossTheme.secondary,
        coinValue: isWorldFinale ? 40 : 24 + Math.floor(stage * 0.25),
      })
    );

    const occupied = new Set<string>();
    for (let c = bossCol; c < bossCol + bossColSpan; c++) {
      for (let r = 0; r < bossRowSpan; r++) {
        occupied.add(`${c},${r}`);
      }
    }

    const flankMat = world.brickMaterials[0];
    for (let col = 0; col < GRID_COLS; col++) {
      if (occupied.has(`${col},1`)) continue;
      const hp = Math.max(3, Math.round(baseHp * (0.9 + rng() * 0.4)));
      bricks.push(
        makeBrick(nextIdRef.current++, col, 1, hp, flankMat, Math.floor(rng() * 100000), {
          armorShield: world.id === 'magma_forge' ? Math.round(hp * 0.2) : 0,
        })
      );
      occupied.add(`${col},1`);
    }

    for (let col = 0; col < GRID_COLS; col++) {
      if (col === centerCol) {
        pickups.push(makePickup(nextIdRef.current++, 'plus_ball', col, 3, 2));
        occupied.add(`${col},3`);
      } else if (col === Math.max(0, bossCol - 1) && world.id === 'cyber_navy') {
        pickups.push(makePickup(nextIdRef.current++, 'laser_crosshair', col, 3, 1));
        occupied.add(`${col},3`);
      } else if (col === Math.min(GRID_COLS - 1, bossCol + bossColSpan) && world.id === 'arctic_reactor') {
        pickups.push(makePickup(nextIdRef.current++, 'cryo_orb', col, 3, 1));
        occupied.add(`${col},3`);
      } else if (col === bossCol || col === bossCol + bossColSpan - 1) {
        const mat: BrickMaterial =
          world.id === 'cyber_navy' && col === bossCol + bossColSpan - 1
            ? 'bomb'
            : world.id === 'royal_egypt' && col === bossCol
            ? 'gold_scarab'
            : world.brickMaterials[1];
        bricks.push(
          makeBrick(
            nextIdRef.current++,
            col,
            3,
            Math.max(3, Math.round(baseHp * 0.85)),
            mat,
            Math.floor(rng() * 100000)
          )
        );
        occupied.add(`${col},3`);
      }
    }

    // Place one x2 multiplier pickup near the bottom of each boss level (free cell only)
    const multRowCandidates = [5, 6, 4];
    let multPlaced = false;
    for (const r of multRowCandidates) {
      if (multPlaced) break;
      const startCol = (centerCol + (stage % 2 === 0 ? 1 : -1) + GRID_COLS) % GRID_COLS;
      for (let i = 0; i < GRID_COLS; i++) {
        const col = (startCol + i) % GRID_COLS;
        if (!occupied.has(`${col},${r}`)) {
          pickups.push(makePickup(nextIdRef.current++, 'multiplier', col, r, 2));
          occupied.add(`${col},${r}`);
          multPlaced = true;
          break;
        }
      }
    }

    return {
      stage,
      worldId: world.id,
      isBossStage: true,
      isShapeStage: false,
      bossKind,
      bossDisplayName: bossTheme.name,
      startingBalls,
      bricks,
      pickups,
      reinforcementWavesLeft: bossKind === 'summoner' ? 0 : 2,
    };
  }

  // Shape levels: stages ending in 3 or 4 (60 total across 300 stages)
  const shapeAssignment = getShapeAssignmentForStage(stage);
  if (shapeAssignment) {
    const { shape, mirrored, sideRows, sideMaterial } = shapeAssignment;
    const cols = Math.max(10, GRID_COLS);
    const outerCols = cols - 8; // 6 shape + 2 empty columns
    const leftSideCount = Math.floor(outerCols / 2);
    const emptyLeftCol = leftSideCount;
    const shapeStartCol = leftSideCount + 1; // col leftSideCount is empty
    const emptyRightCol = shapeStartCol + 6; // col shapeStartCol + 6 is empty

    const sideColIndices: number[] = [];
    for (let c = 0; c < leftSideCount; c++) sideColIndices.push(c);
    for (let c = emptyRightCol + 1; c < cols; c++) sideColIndices.push(c);

    const shapeHp = baseHp;
    const sideHp = Math.max(2, Math.round(shapeHp * 0.6));
    const coreHp = Math.max(6, Math.round(shapeHp * 3));

    let mysteryPlaced = 0;
    for (let r = 0; r < 6; r++) {
      const rawRow = shape.rows[r];
      const rowStr = mirrored ? rawRow.split('').reverse().join('') : rawRow;
      for (let c = 0; c < 6; c++) {
        const ch = rowStr[c];
        const col = shapeStartCol + c;
        if (ch === '.') continue;
        if (ch === '+') {
          pickups.push(makePickup(nextIdRef.current++, 'plus_ball', col, r, 1));
          continue;
        }
        if (ch === '*') {
          bricks.push(
            makeBrick(nextIdRef.current++, col, r, coreHp, shape.accentMaterial, Math.floor(rng() * 100000), {
              isShapeBrick: true,
              specialType: 'core',
              coinValue: 3,
            })
          );
          continue;
        }
        if (ch === '?') {
          const allowMystery = mysteryPlaced < 3;
          if (allowMystery) mysteryPlaced++;
          bricks.push(
            makeBrick(nextIdRef.current++, col, r, shapeHp, shape.accentMaterial, Math.floor(rng() * 100000), {
              isShapeBrick: true,
              specialType: allowMystery ? 'mystery' : undefined,
            })
          );
          continue;
        }
        const mat = ch === '@' ? shape.accentMaterial : shape.mainMaterial;
        bricks.push(
          makeBrick(nextIdRef.current++, col, r, shapeHp, mat, Math.floor(rng() * 100000), {
            isShapeBrick: true,
          })
        );
      }
    }

    for (const col of sideColIndices) {
      for (const r of sideRows) {
        bricks.push(
          makeBrick(nextIdRef.current++, col, r, sideHp, sideMaterial, Math.floor(rng() * 100000), {
            isSideBrick: true,
          })
        );
      }
    }

    // Place one x2 multiplier pickup in one of the empty columns beside the shape so it never covers the shape
    const multCol = rng() < 0.5 ? emptyLeftCol : emptyRightCol;
    const multRow = 4;
    pickups.push(makePickup(nextIdRef.current++, 'multiplier', multCol, multRow, 2));

    return {
      stage,
      worldId: world.id,
      isBossStage: false,
      isShapeStage: true,
      shapeName: shape.name,
      startingBalls,
      bricks,
      pickups,
      reinforcementWavesLeft: 0,
    };
  }

  const patternType = stage % 4;
  const initialRows = Math.min(5, 4 + Math.floor(((stage - 1) % 10) / 5));

  for (let row = 0; row < initialRows; row++) {
    let placedInRow = 0;
    let placedPickup = false;

    for (let col = 0; col < GRID_COLS; col++) {
      const distFromCenter = Math.abs(col - centerCol);
      let shouldPlace = false;
      if (patternType === 0) {
        shouldPlace = (col + row) % 2 === 0 || distFromCenter <= 1;
      } else if (patternType === 1) {
        shouldPlace = col !== centerCol || row === 0 || row === initialRows - 1;
      } else if (patternType === 2) {
        shouldPlace = distFromCenter <= row + 1 || rng() < 0.42;
      } else {
        shouldPlace = rng() < 0.66;
      }

      if (!shouldPlace) {
        if (!placedPickup && row >= 1 && rng() < 0.34) {
          placedPickup = true;
          const pType = chooseWorldPickup(world.id, rng);
          pickups.push(makePickup(nextIdRef.current++, pType, col, row, 1));
        }
        continue;
      }

      placedInRow++;
      const material = chooseBrickMaterial(world.id, world.brickMaterials, stage, rng);
      const variance = 0.78 + rng() * 0.52;
      let hp = Math.max(2, Math.round(baseHp * variance));
      let armorShield = 0;

      if (material === 'obsidian_armor') {
        armorShield = Math.max(2, Math.round(hp * 0.25));
      } else if (material === 'bomb') {
        hp = Math.max(2, Math.round(baseHp * 0.65));
      } else if (material === 'gold_scarab') {
        hp = Math.max(3, Math.round(baseHp * 1.15));
      }

      bricks.push(
        makeBrick(nextIdRef.current++, col, row, hp, material, Math.floor(rng() * 100000), {
          armorShield,
        })
      );
    }

    if (placedInRow < 2) {
      bricks.push(
        makeBrick(
          nextIdRef.current++,
          centerCol,
          row,
          baseHp,
          world.brickMaterials[0],
          Math.floor(rng() * 100000)
        )
      );
    }
  }

  const rescueOrbId = resolveRescueOrbForStage(
    stage,
    opts?.unlockedBalls,
    opts?.claimedRescueStages
  );
  if (rescueOrbId) {
    // Place the caged Rescue Orb visibly near the center of the formation (row 2 or 3)
    const rescueRow = Math.min(3, Math.max(2, initialRows - 2));
    const rescueCol = centerCol;
    // Clear any brick/pickup occupying that exact cage cell so the caged orb sits cleanly with zero overlap
    for (let i = bricks.length - 1; i >= 0; i--) {
      if (bricks[i].col === rescueCol && bricks[i].row === rescueRow) {
        bricks.splice(i, 1);
      }
    }
    for (let i = pickups.length - 1; i >= 0; i--) {
      if (pickups[i].col === rescueCol && pickups[i].row === rescueRow) {
        pickups.splice(i, 1);
      }
    }
    pickups.push(
      makePickup(nextIdRef.current++, 'rescue_orb', rescueCol, rescueRow, 1, rescueOrbId)
    );
  }

  const occupied = new Set<string>([
    ...bricks.map((b) => `${b.col},${b.row}`),
    ...pickups.map((p) => `${p.col},${p.row}`),
  ]);

  const placeOnFreeSlot = (row: number): { col: number; row: number } => {
    const startCol = Math.floor(rng() * GRID_COLS);
    for (let i = 0; i < GRID_COLS; i++) {
      const col = (startCol + i) % GRID_COLS;
      if (!occupied.has(`${col},${row}`)) {
        occupied.add(`${col},${row}`);
        return { col, row };
      }
    }
    occupied.add(`${startCol},${row + 1}`);
    return { col: startCol, row: row + 1 };
  };

  if (!pickups.some((p) => p.type === 'plus_ball')) {
    const slot = placeOnFreeSlot(initialRows);
    pickups.push(makePickup(nextIdRef.current++, 'plus_ball', slot.col, slot.row, 1));
  }

  if (!pickups.some((p) => p.type === 'coin') && rng() < 0.55) {
    const slot = placeOnFreeSlot(Math.max(1, initialRows - 1));
    pickups.push(makePickup(nextIdRef.current++, 'coin', slot.col, slot.row, 2));
  }

  // Always place one x2 multiplier crystal pickup in every normal level on a free slot
  const multSlot = placeOnFreeSlot(Math.min(initialRows, 4));
  pickups.push(makePickup(nextIdRef.current++, 'multiplier', multSlot.col, multSlot.row, 2));

  const reinforcementWavesLeft = Math.min(5, 1 + Math.floor(((stage - 1) % 15) / 4));

  return {
    stage,
    worldId: world.id,
    isBossStage: false,
    isShapeStage: false,
    rescueOrbId,
    startingBalls,
    bricks,
    pickups,
    reinforcementWavesLeft,
  };
}

export function generateReinforcementRow(
  stage: number,
  worldId: WorldId,
  waveIndex: number,
  nextIdRef: { current: number },
  blockedCols?: Set<number>
): { bricks: Brick[]; pickups: Pickup[] } {
  const world = getWorldForStage(stage);
  const rng = createRng(stage * 4111 + waveIndex * 997 + 7);
  const baseHp = getBaseBrickHp(stage);
  const bricks: Brick[] = [];
  const pickups: Pickup[] = [];

  const freeCols: number[] = [];
  for (let col = 0; col < GRID_COLS; col++) {
    if (!blockedCols?.has(col)) {
      freeCols.push(col);
    }
  }
  if (freeCols.length === 0) {
    return { bricks, pickups };
  }

  const pickupCol = freeCols[Math.floor(rng() * freeCols.length)];
  for (const col of freeCols) {
    if (col === pickupCol) {
      const pRoll = rng();
      const pType =
        pRoll < 0.3
          ? 'multiplier'
          : pRoll < 0.73
          ? 'plus_ball'
          : chooseWorldPickup(worldId, rng);
      pickups.push(makePickup(nextIdRef.current++, pType, col, 0, pType === 'multiplier' ? 2 : 1));
      continue;
    }
    if (rng() < 0.68) {
      const mat = chooseBrickMaterial(worldId, world.brickMaterials, stage, rng);
      const hp = Math.max(3, Math.round(baseHp * (0.8 + rng() * 0.45)));
      bricks.push(
        makeBrick(nextIdRef.current++, col, 0, hp, mat, Math.floor(rng() * 100000), {
          armorShield: mat === 'obsidian_armor' ? Math.max(2, Math.round(hp * 0.25)) : 0,
        })
      );
    }
  }

  return { bricks, pickups };
}

function chooseBrickMaterial(
  worldId: WorldId,
  pool: BrickMaterial[],
  stage: number,
  rng: () => number
): BrickMaterial {
  const roll = rng();
  if (worldId === 'cyber_navy' && roll < 0.1) return 'bomb';
  if (worldId === 'magma_forge' && roll < 0.22) return 'obsidian_armor';
  if (worldId === 'royal_egypt' && roll < 0.16) return 'gold_scarab';
  if (stage >= 4 && roll > 0.92) return 'bomb';
  return pool[Math.floor(rng() * pool.length)];
}

function chooseWorldPickup(worldId: WorldId, rng: () => number): Pickup['type'] {
  const r = rng();
  if (r < 0.4) return 'plus_ball';
  if (r < 0.72) return 'coin';
  if (worldId === 'cyber_navy' && r < 0.9) return 'laser_crosshair';
  if (worldId === 'arctic_reactor' && r < 0.9) return 'cryo_orb';
  return 'coin';
}

const ENDLESS_WORLDS: readonly { id: WorldId; materials: BrickMaterial[] }[] = [
  { id: 'cyber_navy', materials: ['cyan', 'ruby', 'emerald', 'gold'] },
  { id: 'magma_forge', materials: ['volcanic_magma', 'ruby', 'gold', 'obsidian_armor'] },
  { id: 'arctic_reactor', materials: ['frost', 'sapphire_crystal', 'cyan', 'jade'] },
  { id: 'royal_egypt', materials: ['gold_scarab', 'lapis', 'sandstone', 'emerald'] },
];

export function getEndlessWorldForWave(wave: number): { id: WorldId; materials: BrickMaterial[] } {
  const idx = Math.floor(Math.max(0, wave - 1) / 10) % ENDLESS_WORLDS.length;
  return ENDLESS_WORLDS[idx];
}

/**
 * Generates the initial Endless Mode board designed for long, rewarding runs:
 * - Starts with 12 orbs so players can immediately build momentum
 * - Only 3 gentle initial rows (rows 0..2) with generous spacing
 * - Guaranteed +1 ORB and a Multiplier Crystal on row 3
 */
export function generateEndlessStart(nextIdRef: { current: number }): GeneratedStage {
  const rng = createRng(Date.now() & 0xfffffff);
  const world = ENDLESS_WORLDS[0];
  const bricks: Brick[] = [];
  const pickups: Pickup[] = [];
  const centerCol = Math.floor(GRID_COLS / 2);

  for (let row = 0; row < 3; row++) {
    let placed = 0;
    for (let col = 0; col < GRID_COLS; col++) {
      const shouldPlace = rng() < 0.56 || (row === 0 && Math.abs(col - centerCol) <= 1);
      if (!shouldPlace) continue;
      placed++;
      const isBomb = row >= 1 && rng() < 0.12;
      const material: BrickMaterial = isBomb
        ? 'bomb'
        : world.materials[Math.floor(rng() * world.materials.length)];
      const hp = isBomb ? 4 : 5 + Math.floor(rng() * 4);
      bricks.push(
        makeBrick(nextIdRef.current++, col, row, hp, material, Math.floor(rng() * 100000))
      );
    }
    if (placed < 2) {
      bricks.push(
        makeBrick(
          nextIdRef.current++,
          centerCol,
          row,
          6,
          world.materials[0],
          Math.floor(rng() * 100000)
        )
      );
    }
  }

  // Place a guaranteed +1 ORB and a Multiplier Crystal in row 3
  const orbCol = Math.max(0, centerCol - 1);
  const multCol = Math.min(GRID_COLS - 1, centerCol + 1);
  pickups.push(makePickup(nextIdRef.current++, 'plus_ball', orbCol, 3, 1));
  pickups.push(makePickup(nextIdRef.current++, 'multiplier', multCol, 3, 2));

  return {
    stage: 1,
    worldId: world.id,
    isBossStage: false,
    isShapeStage: false,
    startingBalls: 12,
    bricks,
    pickups,
    reinforcementWavesLeft: 999999,
  };
}

/**
 * Generates a single incoming Endless Mode wave row at row 0.
 * Tuned so players survive long and build exciting combos:
 * - Smooth, forgiving HP ramp that scales comfortably with orb growth
 * - Guaranteed +1 ORB on EVERY single wave
 * - Bonus utility pickup (multiplier / laser_crosshair / cryo_orb) every 3rd wave
 * - ~14% bomb bricks and ~56-62% density so lanes stay open for ricochets
 */
export function generateEndlessWaveRow(
  wave: number,
  nextIdRef: { current: number },
  blockedCols?: Set<number>
): { bricks: Brick[]; pickups: Pickup[]; worldId: WorldId } {
  const world = getEndlessWorldForWave(wave);
  const rng = createRng(wave * 7919 + ((Date.now() >>> 4) & 0xfff) + 31);
  const baseHp = Math.max(4, Math.round(5 + wave * 1.15 + Math.pow(wave, 1.06) * 0.22));
  const bricks: Brick[] = [];
  const pickups: Pickup[] = [];

  const freeCols: number[] = [];
  for (let col = 0; col < GRID_COLS; col++) {
    if (!blockedCols?.has(col)) {
      freeCols.push(col);
    }
  }
  if (freeCols.length === 0) {
    return { bricks, pickups, worldId: world.id };
  }

  // Always reserve 1 free column for guaranteed +1 ORB
  const plusIdx = Math.floor(rng() * freeCols.length);
  const plusCol = freeCols[plusIdx];
  pickups.push(makePickup(nextIdRef.current++, 'plus_ball', plusCol, 0, 1));

  // Every 3rd wave, reserve a second free column for a high-value utility pickup
  let bonusCol = -1;
  if (wave % 3 === 0 && freeCols.length >= 3) {
    const candidates = freeCols.filter((c) => c !== plusCol);
    bonusCol = candidates[Math.floor(rng() * candidates.length)];
    const roll = rng();
    const bonusType: Pickup['type'] =
      roll < 0.48 ? 'multiplier' : roll < 0.78 ? 'laser_crosshair' : 'cryo_orb';
    pickups.push(
      makePickup(nextIdRef.current++, bonusType, bonusCol, 0, bonusType === 'multiplier' ? 2 : 1)
    );
  }

  const density = Math.min(0.62, 0.54 + Math.min(0.08, wave * 0.0012));
  let placed = 0;
  for (const col of freeCols) {
    if (col === plusCol || col === bonusCol) continue;
    if (rng() < density) {
      placed++;
      const bombRoll = rng();
      let mat: BrickMaterial;
      if (bombRoll < 0.14) {
        mat = 'bomb';
      } else {
        mat = world.materials[Math.floor(rng() * world.materials.length)];
        if (mat === 'obsidian_armor' && wave < 12) {
          mat = world.materials[0];
        }
      }
      const variance = 0.78 + rng() * 0.42;
      const hp =
        mat === 'bomb'
          ? Math.max(3, Math.round(baseHp * 0.6))
          : Math.max(4, Math.round(baseHp * variance));
      const armorShield =
        mat === 'obsidian_armor' && wave >= 12 ? Math.max(2, Math.round(hp * 0.2)) : 0;
      bricks.push(
        makeBrick(nextIdRef.current++, col, 0, hp, mat, Math.floor(rng() * 100000), {
          armorShield,
        })
      );
    }
  }

  // Ensure at least 2 bricks spawn on open rows
  if (placed < 2) {
    for (const col of freeCols) {
      if (col === plusCol || col === bonusCol) continue;
      if (bricks.some((b) => b.col === col)) continue;
      bricks.push(
        makeBrick(
          nextIdRef.current++,
          col,
          0,
          baseHp,
          world.materials[0],
          Math.floor(rng() * 100000)
        )
      );
      placed++;
      if (placed >= 2) break;
    }
  }

  return { bricks, pickups, worldId: world.id };
}
