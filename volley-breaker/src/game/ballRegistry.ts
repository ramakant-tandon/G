import type {
  Ball,
  BallSkinConfig,
  BallSkinId,
  BallUnlockCondition,
  Brick,
  BrickMaterial,
  SaveDataV1,
} from './types';

export const COOL_BRICK_MATERIALS: ReadonlySet<BrickMaterial> = new Set([
  'cyan',
  'frost',
  'sapphire_crystal',
  'lapis',
  'emerald',
  'jade',
]);

export function isCoolBrickMaterial(material: BrickMaterial): boolean {
  return COOL_BRICK_MATERIALS.has(material);
}

export function isArmoredOrTopRow(brick: Brick): boolean {
  return brick.armorShield > 0 || brick.material === 'obsidian_armor' || brick.row === 0;
}

export function getNeighborBricks(
  bricks: Brick[],
  source: Brick,
  mode: 'side' | 'ortho' | 'any'
): Brick[] {
  const results: Brick[] = [];
  const srcColStart = source.col;
  const srcColEnd = source.col + source.colSpan - 1;
  const srcRowStart = source.row;
  const srcRowEnd = source.row + source.rowSpan - 1;

  for (const b of bricks) {
    if (b.markedDestroyed || b.id === source.id) continue;
    const bColStart = b.col;
    const bColEnd = b.col + b.colSpan - 1;
    const bRowStart = b.row;
    const bRowEnd = b.row + b.rowSpan - 1;

    const rowOverlap = bRowStart <= srcRowEnd && bRowEnd >= srcRowStart;
    const colOverlap = bColStart <= srcColEnd && bColEnd >= srcColStart;
    const colAdj = bColEnd === srcColStart - 1 || bColStart === srcColEnd + 1;
    const rowAdj = bRowEnd === srcRowStart - 1 || bRowStart === srcRowEnd + 1;

    if (mode === 'side') {
      if (rowOverlap && colAdj) results.push(b);
    } else if (mode === 'ortho') {
      if ((rowOverlap && colAdj) || (colOverlap && rowAdj)) results.push(b);
    } else {
      const colNear = bColStart <= srcColEnd + 1 && bColEnd >= srcColStart - 1;
      const rowNear = bRowStart <= srcRowEnd + 1 && bRowEnd >= srcRowStart - 1;
      if (colNear && rowNear) results.push(b);
    }
  }
  return results;
}

export function isPulsePeak(ball: Ball): boolean {
  if (ball.effectiveSkinId !== 'breathing_dot') return false;
  const period = ball.isMega ? 1.2 : 1.5;
  const phase = (ball.pulseTimer / period) * Math.PI * 2;
  return Math.sin(phase) >= 0.72;
}

export function getPulseVisualScale(ball: Ball): number {
  if (ball.effectiveSkinId !== 'breathing_dot') return 1;
  const period = ball.isMega ? 1.2 : 1.5;
  const s = Math.sin((ball.pulseTimer / period) * Math.PI * 2);
  return 1 + s * 0.22;
}

export function snapVelocityTo45(vx: number, vy: number, speed: number): { vx: number; vy: number } {
  const sx = vx >= 0 ? 1 : -1;
  const sy = vy >= 0 ? 1 : -1;
  const inv = Math.SQRT1_2;
  return {
    vx: sx * inv * speed,
    vy: sy * inv * speed,
  };
}

export function rotateVelocity(vx: number, vy: number, radians: number): { vx: number; vy: number } {
  const c = Math.cos(radians);
  const s = Math.sin(radians);
  return {
    vx: vx * c - vy * s,
    vy: vx * s + vy * c,
  };
}

export interface OrbImpactPlan {
  damage: number;
  poolCostScale: number; // 0 = free, 0.5 = half pool cost, 1 = normal
  shouldPierce: boolean;
  trueDamage: boolean; // ignores armor/shield absorption
  isCrit: boolean;
  popupText?: string;
  popupColor?: string;
  refundPool?: number;
}

/**
 * Evaluates pre-damage collision behavior for all 48 orbs in both
 * 1-by-1 Stream Mode and Single Combined (xN Mega) Mode.
 */
export function evaluateOrbImpact(
  ball: Ball,
  brick: Brick,
  hitNx: number,
  hitNy: number,
  cellWidth: number,
  volleyHitCount: number
): OrbImpactPlan {
  const id = ball.effectiveSkinId;
  const isDiagonalCorner = Math.abs(hitNx) > 0.35 && Math.abs(hitNy) > 0.35;
  const evenHp = Math.ceil(brick.hp) % 2 === 0;
  const armoredOrTop = isArmoredOrTopRow(brick);
  const brickTotalHp = brick.hp + (brick.armorDisabledTurns > 0 ? 0 : brick.armorShield);

  let damage = ball.isMega ? Math.max(1, ball.megaPower) : ball.damage;
  let poolCostScale = 1;
  let shouldPierce = false;
  let trueDamage = false;
  let isCrit = false;
  let popupText: string | undefined;
  let popupColor: string | undefined;
  let refundPool = 0;

  // Carry-over overkill from Logic Jump (Mega)
  if (ball.isMega && ball.overkillCarry > 0) {
    damage += ball.overkillCarry;
    ball.overkillCarry = 0;
  }

  // Acid Haze existing debuffs on target brick
  if (!ball.isMega && brick.acidMarkSingle) {
    damage += 1;
    brick.acidMarkSingle = false;
  }
  if (ball.isMega && brick.acidWeakenedMega) {
    damage *= 1.25;
  }

  // Frost Chill Mega next-turn vulnerability (+15% dmg)
  if (brick.frostVulnTurns > 0) {
    damage *= 1.15;
  }

  if (!ball.isMega) {
    // ==================== 1-BY-1 STREAM MODE ====================
    switch (id) {
      case 'solar_flare':
        if (ball.flareCharged) {
          damage += 2;
          ball.flareCharged = false;
          popupText = 'FLARE +2';
          popupColor = '#FDE047';
        }
        break;
      case 'lava_cracked':
        if (armoredOrTop) {
          damage += 2;
          popupText = 'TECTONIC +2';
          popupColor = '#FB923C';
        }
        break;
      case 'eclipse_ring':
        if (!ball.phaseUsed && !brick.isBoss) {
          ball.phaseUsed = true;
          shouldPierce = true;
          popupText = 'UMBRA PHASE';
          popupColor = '#FBBF24';
        }
        break;
      case 'molten_venus':
        if (ball.straightDist >= cellWidth * 4) {
          damage += 1;
          popupText = 'PRESSURE +1';
          popupColor = '#FDBA74';
        }
        break;
      case 'magenta_plasma':
        if (!ball.overPenUsed && !brick.isBoss && brick.hp <= 2) {
          ball.overPenUsed = true;
          shouldPierce = true;
          popupText = 'PIERCE';
          popupColor = '#E879F9';
        }
        break;
      case 'sunset_plasma':
        if (isDiagonalCorner) {
          damage += 1;
          isCrit = true;
          popupText = 'CORNER +1';
          popupColor = '#FDBA74';
        }
        break;
      case 'dual_polarity': {
        const brickCool = isCoolBrickMaterial(brick.material);
        const matched =
          (ball.polarity === 'cool' && brickCool) || (ball.polarity === 'warm' && !brickCool);
        if (matched) {
          damage += 1;
          popupText = ball.polarity === 'cool' ? 'COOL +1' : 'WARM +1';
          popupColor = ball.polarity === 'cool' ? '#38BDF8' : '#F472B6';
        }
        break;
      }
      case 'ruby_sphere':
        if (Math.random() < 0.2) {
          damage = Math.max(2, damage * 2);
          isCrit = true;
          popupText = 'RUBY CRIT!';
          popupColor = '#FB7185';
        }
        break;
      case 'obsidian_voronoi':
        if (brick.hp < brick.maxHp * 0.5) {
          damage += 2;
          popupText = 'FRACTURE +2';
          popupColor = '#E2E8F0';
        }
        break;
      case 'obsidian_spiral':
        trueDamage = true;
        break;
      case 'chrome_horizon':
        if (ball.justBouncedWall) {
          damage = Math.max(2, damage * 2);
          ball.justBouncedWall = false;
          popupText = 'MIRROR x2';
          popupColor = '#E0F2FE';
        }
        break;
      case 'purple_disco': {
        const bassBonus = Math.min(3, Math.floor(volleyHitCount / 5));
        if (bassBonus > 0) {
          damage += bassBonus;
        }
        break;
      }
      case 'breathing_dot':
        if (isPulsePeak(ball)) {
          damage += 2;
          isCrit = true;
          popupText = 'PULSE +2';
          popupColor = '#FDE047';
        }
        break;
      case 'crimson_ember':
        if (!ball.phaseUsed && !brick.isBoss) {
          ball.phaseUsed = true;
          shouldPierce = true;
          popupText = 'EMBER SHELL';
          popupColor = '#FB7185';
        }
        break;
      case 'number_matrix':
        if (evenHp) {
          damage += 2;
          popupText = 'EVEN +2';
          popupColor = '#4ADE80';
        }
        break;
      case 'liquid_marble':
        if (ball.slideRemaining > 0 && Math.abs(ball.vy) < Math.abs(ball.vx) * 0.72 && !brick.isBoss) {
          ball.slideRemaining--;
          shouldPierce = true;
        }
        break;
      case 'monochrome_rim':
        damage = Math.max(2, damage);
        break;
      default:
        break;
    }
  } else {
    // ==================== SINGLE COMBINED (MEGA xN) MODE ====================
    switch (id) {
      case 'lava_cracked':
        if (armoredOrTop) {
          damage *= 1.35;
          poolCostScale = 1 / 1.35;
          popupText = 'TECTONIC 1.35x';
          popupColor = '#FB923C';
        }
        break;
      case 'eclipse_ring':
        if (!ball.phaseUsed && !brick.isBoss) {
          ball.phaseUsed = true;
          shouldPierce = true;
          popupText = 'UMBRA PHASE';
          popupColor = '#FBBF24';
        }
        break;
      case 'molten_venus':
        if (ball.straightDist >= cellWidth * 4) {
          refundPool = 2;
          popupText = 'REFUND +2';
          popupColor = '#FDBA74';
        }
        break;
      case 'magenta_plasma':
        if (!brick.isBoss && brickTotalHp < ball.megaPower) {
          shouldPierce = true;
          popupText = 'PLASMA SLICE';
          popupColor = '#E879F9';
        }
        break;
      case 'sunset_plasma':
        if (isDiagonalCorner && ball.cornerFreeLeft > 0) {
          ball.cornerFreeLeft--;
          poolCostScale = 0;
          isCrit = true;
          popupText = 'FREE CORNER!';
          popupColor = '#FDBA74';
        }
        break;
      case 'dual_polarity': {
        const brickCool = isCoolBrickMaterial(brick.material);
        const matched =
          (ball.polarity === 'cool' && brickCool) || (ball.polarity === 'warm' && !brickCool);
        if (matched) {
          damage *= 1.25;
          poolCostScale = 1 / 1.25;
          popupText = ball.polarity === 'cool' ? 'COOL +25%' : 'WARM +25%';
          popupColor = ball.polarity === 'cool' ? '#38BDF8' : '#F472B6';
        }
        break;
      }
      case 'ruby_sphere':
        if ((ball.bounceCount + 1) % 4 === 0) {
          damage *= 2;
          poolCostScale = 0.5;
          isCrit = true;
          popupText = 'RUBY CRIT 2x!';
          popupColor = '#FB7185';
        }
        break;
      case 'obsidian_voronoi':
        if (brick.hp < brick.maxHp * 0.35) {
          poolCostScale = 0.5;
          popupText = 'HALF COST';
          popupColor = '#E2E8F0';
        }
        break;
      case 'obsidian_spiral':
        trueDamage = true;
        if (brick.armorShield > 0 || brick.material === 'obsidian_armor') {
          shouldPierce = true;
          popupText = 'ARMOR DRILL';
          popupColor = '#C4B5FD';
        }
        break;
      case 'chrome_horizon':
        if (ball.justBouncedWall) {
          damage *= 1.35;
          poolCostScale = 1 / 1.35;
          ball.justBouncedWall = false;
          popupText = 'MIRROR +35%';
          popupColor = '#E0F2FE';
        }
        break;
      case 'purple_disco': {
        const mult = 1 + Math.min(0.4, ball.consecHitsBeforeWall * 0.1);
        if (mult > 1) {
          damage *= mult;
          poolCostScale = 1 / mult;
        }
        break;
      }
      case 'breathing_dot':
        if (isPulsePeak(ball)) {
          damage *= 1.3;
          poolCostScale = 1 / 1.3;
          isCrit = true;
          popupText = 'PULSE +30%';
          popupColor = '#FDE047';
        }
        break;
      case 'crimson_ember':
        if (!ball.phaseUsed && !brick.isBoss) {
          ball.phaseUsed = true;
          shouldPierce = true;
          popupText = 'EMBER CRUSH';
          popupColor = '#FB7185';
        }
        break;
      case 'number_matrix':
        if (evenHp) {
          damage *= 1.25;
          poolCostScale = 1 / 1.25;
          popupText = 'BINARY +25%';
          popupColor = '#4ADE80';
        }
        break;
      case 'liquid_marble':
        if (ball.slideRemaining > 0 && Math.abs(ball.vy) < Math.abs(ball.vx) * 0.72 && !brick.isBoss) {
          ball.slideRemaining--;
          shouldPierce = true;
        }
        break;
      case 'emerald_wind': {
        const speedBonus = Math.floor(ball.bounceCount / 2);
        if (speedBonus > 0) {
          damage += speedBonus;
        }
        break;
      }
      default:
        break;
    }
  }

  return {
    damage: Math.max(0.5, Math.round(damage * 10) / 10),
    poolCostScale,
    shouldPierce,
    trueDamage,
    isCrit,
    popupText,
    popupColor,
    refundPool,
  };
}

export function getConditionProgressText(cond: BallUnlockCondition, save: SaveDataV1): string {
  if (cond.type === 'default') return 'Starter Unlocked';
  if (cond.type === 'stage') {
    return `Clear Stage ${cond.stage} (${Math.min(save.highestClearedStage, cond.stage)}/${cond.stage})`;
  }
  if (cond.type === 'coins') {
    return `Unlock for ${cond.cost.toLocaleString()} G`;
  }
  if (cond.type === 'ads') {
    return `Watch ${cond.count} Ads (${Math.min(save.rewardedAdsWatched, cond.count)}/${cond.count})`;
  }
  if (cond.type === 'rescue') {
    return `Rescue on Stage ${cond.stage}`;
  }
  return `Collect ${cond.count} Coins (${Math.min(save.totalGridCoinsCollected, cond.count)}/${cond.count})`;
}

export function isConditionMet(cond: BallUnlockCondition, save: SaveDataV1): boolean {
  if (cond.type === 'default') return true;
  if (cond.type === 'stage') return save.highestClearedStage >= cond.stage;
  if (cond.type === 'ads') return save.rewardedAdsWatched >= cond.count;
  if (cond.type === 'coins_collected') return save.totalGridCoinsCollected >= cond.count;
  if (cond.type === 'rescue') return false;
  return false;
}

export function getUnlockProgressText(cfg: BallSkinConfig, save: SaveDataV1): string {
  return getConditionProgressText(cfg.unlockCondition, save);
}

export function isMilestoneConditionMet(cfg: BallSkinConfig, save: SaveDataV1): boolean {
  return isConditionMet(cfg.unlockCondition, save);
}
