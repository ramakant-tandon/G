import {
  BALL_SKIN_ORDER,
  BALL_SKINS,
  DEFAULT_BALL_ID,
  MAX_ORB_LEVEL,
  MAX_POWER_LEVEL,
  POWER_UP_ORDER,
  STARTER_BALL_IDS,
  STARTER_TRAIL_IDS,
  TOTAL_STAGES,
  TRAIL_STYLE_ORDER,
  getTrailUnlockSpec,
} from './config';
import { isConditionMet, isMilestoneConditionMet } from './ballRegistry';
import type {
  BallSkinId,
  DailyChallenge,
  PlayMode,
  PowerUpId,
  SaveDataV1,
  ThrowMode,
  TrailStyleId,
} from './types';

const USER_STORAGE_KEY = 'volley_breaker_save_v6_300stages_user';
const PLAY_MODE_KEY = 'volley_breaker_play_mode_v1';

const LEGACY_BALL_MAP: Record<string, BallSkinId> = {
  crystals: 'sun',
  atom: 'iridescent_pearl',
  gradient: 'neon_lightning',
  ribbon: 'obsidian_spiral',
  ripple: 'glacial_cloud',
  spiral: 'earth',
  fireworks: 'prismatic_firework',
  planet: 'eclipse_ring',
  dots: 'radial_tendril',
  plasma: 'magenta_plasma',
};

const LEGACY_TRAIL_MAP: Record<string, TrailStyleId> = {
  blue_comet: 'cosmic_blue_comet',
  silver_comet: 'silver_stardust',
  star_chain: 'golden_starlight',
  fireflies: 'solar_flare',
  gold_glitter: 'gilded_sparkle',
  pixel_dust: 'pixel_bit_crush',
  plasma_beam: 'plasma_beam',
  lightning: 'high_voltage',
  rainbow_glitter: 'holo_opal_glitter',
  rainbow_fireflies: 'aurora_borealis',
  rainbow_stars: 'rainbow_sparkles',
  rainbow_comet: 'prism_rainbow',
  rainbow_pixels: 'prism_pixel_stars',
};

export function resolveValidBallId(raw: unknown): BallSkinId {
  if (typeof raw === 'string') {
    if (BALL_SKIN_ORDER.includes(raw as BallSkinId)) {
      return raw as BallSkinId;
    }
    if (raw in LEGACY_BALL_MAP) {
      return LEGACY_BALL_MAP[raw];
    }
  }
  return DEFAULT_BALL_ID;
}

export function resolveValidTrailId(raw: unknown, fallback: TrailStyleId): TrailStyleId {
  if (typeof raw === 'string') {
    if (TRAIL_STYLE_ORDER.includes(raw as TrailStyleId)) {
      return raw as TrailStyleId;
    }
    if (raw in LEGACY_TRAIL_MAP) {
      return LEGACY_TRAIL_MAP[raw];
    }
  }
  return fallback;
}

export function getTodayKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createDailyChallenges(): DailyChallenge[] {
  return [
    {
      id: 'dc_bricks',
      title: 'Shatter 120 Bricks',
      description: 'Destroy bricks across any arena world.',
      target: 120,
      progress: 0,
      rewardCoins: 55,
      claimed: false,
      metric: 'bricks_broken',
    },
    {
      id: 'dc_stages',
      title: 'Clear 3 Stages',
      description: 'Complete full arena stages with any orb.',
      target: 3,
      progress: 0,
      rewardCoins: 75,
      claimed: false,
      metric: 'stages_cleared',
    },
    {
      id: 'dc_powers',
      title: 'Trigger 4 Active Powers',
      description: 'Use Black Hole, Lightning, Nova Bomb, or Fireball.',
      target: 4,
      progress: 0,
      rewardCoins: 50,
      claimed: false,
      metric: 'powers_used',
    },
    {
      id: 'dc_combo',
      title: 'Reach a 25-Hit Volley Combo',
      description: 'Chain 25 brick hits in a single turn.',
      target: 25,
      progress: 0,
      rewardCoins: 65,
      claimed: false,
      metric: 'combo_hits',
    },
  ];
}

/**
 * Real Player (User Mode) initial save:
 * - Tight starter coin purse (120 G)
 * - Only Stage 1 of 300 unlocked
 * - Only 3 starter ("ok-ok") orbs unlocked; remaining 45 orbs locked
 * - 1 starter charge of each tactical power
 */
export function createDefaultSave(): SaveDataV1 {
  const ballLevels = {} as Record<BallSkinId, number>;
  for (const id of BALL_SKIN_ORDER) {
    ballLevels[id] = 1;
  }

  const powerLevels = {} as Record<PowerUpId, number>;
  const powerStock = {} as Record<PowerUpId, number>;
  for (const id of POWER_UP_ORDER) {
    powerLevels[id] = 1;
    powerStock[id] = 1;
  }

  return {
    version: 3,
    coins: 120,
    highestStage: 1,
    highestClearedStage: 0,
    currentStage: 1,
    selectedBall: DEFAULT_BALL_ID,
    unlockedBalls: [...STARTER_BALL_IDS],
    selectedTrail: STARTER_TRAIL_IDS[0],
    customTrailLocked: true,
    unlockedTrails: [...STARTER_TRAIL_IDS],
    ballLevels,
    powerLevels,
    powerStock,
    stageStars: {},
    dailyDate: getTodayKey(),
    dailyChallenges: createDailyChallenges(),
    dailySpinClaimedDate: '',
    soundMuted: false,
    soundVolume: 0.7,
    reducedMotion: false,
    throwMode: 'single',
    totalBricksBroken: 0,
    totalBossesDefeated: 0,
    totalGridCoinsCollected: 0,
    rewardedAdsWatched: 0,
    freeCoinAdsDate: getTodayKey(),
    freeCoinAdsClaimedToday: 0,
    claimedRescueStages: [],
    claimedMysteryCoinStages: [],
    hardMode: false,
    endlessBestWave: 0,
  };
}

/**
 * Developer Sandbox (Dev Mode) save:
 * - All 300 stages unlocked
 * - All 48 orbs unlocked
 * - High test coin balance & 99 of every power charge
 * Kept completely isolated from the real User Mode save!
 */
export function createDevSave(baseSettings?: Partial<SaveDataV1>): SaveDataV1 {
  const ballLevels = {} as Record<BallSkinId, number>;
  for (const id of BALL_SKIN_ORDER) {
    ballLevels[id] = 1;
  }

  const powerLevels = {} as Record<PowerUpId, number>;
  const powerStock = {} as Record<PowerUpId, number>;
  for (const id of POWER_UP_ORDER) {
    powerLevels[id] = 1;
    powerStock[id] = 99;
  }

  return {
    version: 3,
    coins: 999_999,
    highestStage: TOTAL_STAGES,
    highestClearedStage: TOTAL_STAGES,
    currentStage: baseSettings?.currentStage ?? 1,
    selectedBall: baseSettings?.selectedBall ?? DEFAULT_BALL_ID,
    unlockedBalls: [...BALL_SKIN_ORDER],
    selectedTrail: baseSettings?.selectedTrail ?? STARTER_TRAIL_IDS[0],
    customTrailLocked: true,
    unlockedTrails: [...TRAIL_STYLE_ORDER],
    ballLevels,
    powerLevels,
    powerStock,
    stageStars: {},
    dailyDate: getTodayKey(),
    dailyChallenges: createDailyChallenges(),
    dailySpinClaimedDate: '',
    soundMuted: baseSettings?.soundMuted ?? false,
    soundVolume: baseSettings?.soundVolume ?? 0.7,
    reducedMotion: baseSettings?.reducedMotion ?? false,
    throwMode: baseSettings?.throwMode ?? 'single',
    totalBricksBroken: 0,
    totalBossesDefeated: 0,
    totalGridCoinsCollected: 0,
    rewardedAdsWatched: 0,
    freeCoinAdsDate: getTodayKey(),
    freeCoinAdsClaimedToday: 0,
    claimedRescueStages: [],
    claimedMysteryCoinStages: [],
    hardMode: baseSettings?.hardMode ?? false,
    endlessBestWave: baseSettings?.endlessBestWave ?? 0,
  };
}

export function evaluateMilestoneUnlocks(save: SaveDataV1): {
  unlockedBalls: BallSkinId[];
  newlyUnlocked: BallSkinId[];
  unlockedTrails: TrailStyleId[];
  newlyUnlockedTrails: TrailStyleId[];
} {
  const ballSet = new Set<BallSkinId>(save.unlockedBalls);
  for (const starter of STARTER_BALL_IDS) {
    ballSet.add(starter);
  }
  const newlyUnlocked: BallSkinId[] = [];

  for (const id of BALL_SKIN_ORDER) {
    if (ballSet.has(id)) continue;
    const cfg = BALL_SKINS[id];
    if (cfg.unlockCondition.type !== 'coins' && isMilestoneConditionMet(cfg, save)) {
      ballSet.add(id);
      newlyUnlocked.push(id);
    }
  }

  const trailSet = new Set<TrailStyleId>(save.unlockedTrails);
  for (const starterTrail of STARTER_TRAIL_IDS) {
    trailSet.add(starterTrail);
  }
  const newlyUnlockedTrails: TrailStyleId[] = [];

  for (const tid of TRAIL_STYLE_ORDER) {
    if (trailSet.has(tid)) continue;
    const spec = getTrailUnlockSpec(tid);
    if (spec.unlockCondition.type !== 'coins' && isConditionMet(spec.unlockCondition, save)) {
      trailSet.add(tid);
      newlyUnlockedTrails.push(tid);
    }
  }

  return {
    unlockedBalls: BALL_SKIN_ORDER.filter((id) => ballSet.has(id)),
    newlyUnlocked,
    unlockedTrails: TRAIL_STYLE_ORDER.filter((id) => trailSet.has(id)),
    newlyUnlockedTrails,
  };
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(val)));
}

export function sanitizeSave(raw: unknown): SaveDataV1 {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  const coins = clampInt(obj.coins, 0, 99_999_999, base.coins);
  const highestClearedStage = clampInt(obj.highestClearedStage, 0, TOTAL_STAGES, base.highestClearedStage);
  const highestStage = Math.min(
    TOTAL_STAGES,
    Math.max(
      Math.min(TOTAL_STAGES, highestClearedStage + 1),
      clampInt(obj.highestStage, 1, TOTAL_STAGES, base.highestStage)
    )
  );
  const currentStage = clampInt(obj.currentStage, 1, highestStage, 1);

  const unlockedSet = new Set<BallSkinId>(STARTER_BALL_IDS);
  if (Array.isArray(obj.unlockedBalls)) {
    for (const item of obj.unlockedBalls) {
      const resolved = resolveValidBallId(item);
      if (BALL_SKIN_ORDER.includes(resolved)) {
        unlockedSet.add(resolved);
      }
    }
  }
  const unlockedBalls: BallSkinId[] = BALL_SKIN_ORDER.filter((id) => unlockedSet.has(id));
  const rawSelectedBall = resolveValidBallId(obj.selectedBall);
  const selectedBall: BallSkinId = unlockedSet.has(rawSelectedBall)
    ? rawSelectedBall
    : DEFAULT_BALL_ID;

  const unlockedTrailSet = new Set<TrailStyleId>(STARTER_TRAIL_IDS);
  if (Array.isArray(obj.unlockedTrails)) {
    for (const item of obj.unlockedTrails) {
      const resolved = resolveValidTrailId(item, STARTER_TRAIL_IDS[0]);
      if (TRAIL_STYLE_ORDER.includes(resolved)) {
        unlockedTrailSet.add(resolved);
      }
    }
  }
  const unlockedTrails: TrailStyleId[] = TRAIL_STYLE_ORDER.filter((id) => unlockedTrailSet.has(id));
  const rawSelectedTrail = resolveValidTrailId(obj.selectedTrail, STARTER_TRAIL_IDS[0]);
  const selectedTrail: TrailStyleId = unlockedTrailSet.has(rawSelectedTrail)
    ? rawSelectedTrail
    : STARTER_TRAIL_IDS[0];

  const ballLevels = { ...base.ballLevels };
  if (obj.ballLevels && typeof obj.ballLevels === 'object') {
    const src = obj.ballLevels as Record<string, unknown>;
    for (const id of BALL_SKIN_ORDER) {
      ballLevels[id] = clampInt(src[id], 1, MAX_ORB_LEVEL, 1);
    }
  }

  const powerLevels = { ...base.powerLevels };
  if (obj.powerLevels && typeof obj.powerLevels === 'object') {
    const src = obj.powerLevels as Record<string, unknown>;
    for (const id of POWER_UP_ORDER) {
      powerLevels[id] = clampInt(src[id], 1, MAX_POWER_LEVEL, 1);
    }
  }

  const powerStock = { ...base.powerStock };
  if (obj.powerStock && typeof obj.powerStock === 'object') {
    const src = obj.powerStock as Record<string, unknown>;
    for (const id of POWER_UP_ORDER) {
      powerStock[id] = clampInt(src[id], 0, 99, base.powerStock[id]);
    }
  }

  const stageStars: Record<number, number> = {};
  if (obj.stageStars && typeof obj.stageStars === 'object') {
    for (const [k, v] of Object.entries(obj.stageStars as Record<string, unknown>)) {
      const stageNum = Number(k);
      if (Number.isInteger(stageNum) && stageNum >= 1 && stageNum <= TOTAL_STAGES) {
        stageStars[stageNum] = clampInt(v, 1, 3, 1);
      }
    }
  }

  const today = getTodayKey();
  let dailyChallenges = createDailyChallenges();
  if (obj.dailyDate === today && Array.isArray(obj.dailyChallenges)) {
    dailyChallenges = base.dailyChallenges.map((template) => {
      const match = (obj.dailyChallenges as Array<Record<string, unknown>>).find(
        (c) => c && c.id === template.id
      );
      if (!match) return template;
      return {
        ...template,
        progress: clampInt(match.progress, 0, template.target, 0),
        claimed: Boolean(match.claimed),
      };
    });
  }

  const freeCoinAdsDate = typeof obj.freeCoinAdsDate === 'string' ? obj.freeCoinAdsDate : today;
  const freeCoinAdsClaimedToday =
    freeCoinAdsDate === today ? clampInt(obj.freeCoinAdsClaimedToday, 0, 50, 0) : 0;

  const soundVolume =
    typeof obj.soundVolume === 'number' && Number.isFinite(obj.soundVolume)
      ? Math.max(0, Math.min(1, obj.soundVolume))
      : base.soundVolume;

  const throwMode: ThrowMode =
    obj.throwMode === 'mega' ? 'mega' : obj.throwMode === 'trail' ? 'trail' : 'single';

  const result: SaveDataV1 = {
    version: 3,
    coins,
    highestStage,
    highestClearedStage,
    currentStage,
    selectedBall,
    unlockedBalls,
    selectedTrail,
    customTrailLocked: Boolean(obj.customTrailLocked),
    unlockedTrails,
    ballLevels,
    powerLevels,
    powerStock,
    stageStars,
    dailyDate: today,
    dailyChallenges,
    dailySpinClaimedDate:
      typeof obj.dailySpinClaimedDate === 'string' ? obj.dailySpinClaimedDate : '',
    soundMuted: Boolean(obj.soundMuted),
    soundVolume,
    reducedMotion: Boolean(obj.reducedMotion),
    throwMode,
    totalBricksBroken: clampInt(obj.totalBricksBroken, 0, 99_999_999, 0),
    totalBossesDefeated: clampInt(obj.totalBossesDefeated, 0, 99_999, 0),
    totalGridCoinsCollected: clampInt(obj.totalGridCoinsCollected, 0, 99_999_999, 0),
    rewardedAdsWatched: clampInt(obj.rewardedAdsWatched, 0, 99_999, 0),
    freeCoinAdsDate: today,
    freeCoinAdsClaimedToday,
    claimedRescueStages: Array.isArray(obj.claimedRescueStages)
      ? Array.from(
          new Set(
            (obj.claimedRescueStages as unknown[])
              .filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= TOTAL_STAGES)
          )
        )
      : [],
    claimedMysteryCoinStages: Array.isArray(obj.claimedMysteryCoinStages)
      ? Array.from(
          new Set(
            (obj.claimedMysteryCoinStages as unknown[])
              .filter((v): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= TOTAL_STAGES)
          )
        )
      : [],
    hardMode: Boolean(obj.hardMode),
    endlessBestWave: clampInt(obj.endlessBestWave, 0, 99_999, 0),
  };

  const evaluated = evaluateMilestoneUnlocks(result);
  result.unlockedBalls = evaluated.unlockedBalls;
  result.unlockedTrails = evaluated.unlockedTrails;
  return result;
}

export function loadSave(): SaveDataV1 {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) {
      const fresh = createDefaultSave();
      persistSave(fresh);
      return fresh;
    }
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return createDefaultSave();
  }
}

export function persistSave(save: SaveDataV1): void {
  try {
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or restricted-iframe storage errors gracefully
  }
}

export function resetSave(): SaveDataV1 {
  const fresh = createDefaultSave();
  persistSave(fresh);
  return fresh;
}

export function loadPlayMode(): PlayMode {
  try {
    const raw = window.localStorage.getItem(PLAY_MODE_KEY);
    return raw === 'dev' ? 'dev' : 'user';
  } catch {
    return 'user';
  }
}

export function persistPlayMode(mode: PlayMode): void {
  try {
    window.localStorage.setItem(PLAY_MODE_KEY, mode);
  } catch {
    // Ignore restricted-iframe storage errors gracefully
  }
}
