import type { BallTrail } from './trailEngine';

export type OrbCategory =
  | 'solar'
  | 'planetary'
  | 'plasma'
  | 'cryo'
  | 'kinetic'
  | 'arcane'
  | 'cosmic';

export type BallSkinId =
  // 1–6: Solar & Magma
  | 'sun'
  | 'solar_magma'
  | 'solar_flare'
  | 'lava_cracked'
  | 'eclipse_ring'
  | 'golden_flame'
  // 7–15: Planetary System
  | 'mercury'
  | 'venus'
  | 'molten_venus'
  | 'earth'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  // 16–20: Plasma & Voltage
  | 'neon_lightning'
  | 'magenta_plasma'
  | 'electric_core'
  | 'sunset_plasma'
  | 'dual_polarity'
  // 21–23: Cryo & Nacre
  | 'glacial_cloud'
  | 'glacial_neural'
  | 'iridescent_pearl'
  // 24–26: Ruby & Prism
  | 'ruby_sphere'
  | 'prismatic_firework'
  | 'kaleido_orb'
  // 27–32: Obsidian & Alloy
  | 'obsidian_voronoi'
  | 'obsidian_spiral'
  | 'chrome_horizon'
  | 'cobalt_mercury'
  | 'iridescent_lattice'
  | 'silver_disco'
  // 33–37: Synth & Pulse
  | 'purple_disco'
  | 'neon_synth'
  | 'halftone_earth'
  | 'breathing_dot'
  | 'radial_tendril'
  // 38–42: Crimson & Matrix
  | 'crimson_ember'
  | 'crimson_fire'
  | 'crimson_circuit'
  | 'number_matrix'
  | 'starburst_tunnel'
  // 43–48: Liquid, Emerald & Stardust
  | 'liquid_marble'
  | 'emerald_wind'
  | 'arcane_emerald'
  | 'emerald_aurora'
  | 'monochrome_rim'
  | 'white_ring';

export type TrailCategory =
  | 'elemental'
  | 'cyber'
  | 'cosmic'
  | 'sparkle'
  | 'arcane'
  | 'arcade'
  | 'anime';

export type TrailStyleId =
  // Pack A (01–50)
  | 'solar_flare'
  | 'frostbite'
  | 'high_voltage'
  | 'toxic_slime'
  | 'cherry_blossom'
  | 'magma_core'
  | 'aqua_jet'
  | 'tornado_gust'
  | 'sandstorm'
  | 'solar_eclipse'
  | 'cyber_neon'
  | 'matrix_code'
  | 'glitch_rgb'
  | 'plasma_beam'
  | 'warp_drive'
  | 'circuit_board'
  | 'hologram_echo'
  | 'laser_grid'
  | 'ion_thruster'
  | 'pixel_bit_crush'
  | 'stardust'
  | 'comet_tail'
  | 'black_hole'
  | 'supernova'
  | 'nebula_mist'
  | 'meteor_shower'
  | 'aurora_borealis'
  | 'constellation'
  | 'moonlight'
  | 'solar_wind'
  | 'prism_rainbow'
  | 'confetti_party'
  | 'bubblegum_pop'
  | 'gold_rush'
  | 'candy_cane'
  | 'paint_splatter'
  | 'music_equalizer'
  | 'emoji_hearts'
  | 'neon_checker'
  | 'honey_drip'
  | 'shadow_smoke'
  | 'arcane_runes'
  | 'dna_helix'
  | 'ghost_afterimage'
  | 'origami_paper'
  | 'ink_brush'
  | 'soundwave_sonar'
  | 'dragon_breath'
  | 'crystal_shards'
  | 'minimalist_dotted'
  // Pack B (51–98)
  | 'cosmic_blue_comet'
  | 'aurora_teal_wisp'
  | 'sakura_storm'
  | 'prismatic_laser'
  | 'silver_stardust'
  | 'plasma_smoke_bolt'
  | 'molten_fireball'
  | 'gilded_sparkle'
  | 'champagne_fairy'
  | 'crimson_petals'
  | 'spectral_beads'
  | 'inferno_shockwave'
  | 'cel_flame'
  | 'volt_blue'
  | 'rose_quartz_flash'
  | 'bubblegum_stars'
  | 'cyber_pink_burst'
  | 'orchid_matrix'
  | 'white_sparkler'
  | 'kawaii_star_cloud'
  | 'helix_fire_vortex'
  | 'celestial_silk'
  | 'azure_liquid_slash'
  | 'hyper_gold_blade'
  | 'golden_starlight'
  | 'sapphire_pixel_comet'
  | 'solar_blaze_embers'
  | 'candy_wave_rainbow'
  | 'obsidian_ash'
  | 'nebula_violet_dust'
  | 'desert_sand_dust'
  | 'midnight_stars'
  | 'prism_pixel_stars'
  | 'golden_constellation'
  | 'fiesta_confetti'
  | 'metallic_confetti'
  | 'neon_confetti'
  | 'anime_sakuga'
  | 'manga_impact'
  | 'anime_spirit_wisps'
  | 'cartoon_puffs'
  | 'pop_art_stars'
  | 'cartoon_bubbles'
  | 'emerald_dragonfire'
  | 'blue_furnace'
  | 'diamond_sparkles'
  | 'rainbow_sparkles'
  | 'holo_opal_glitter';

export type WorldId =
  | 'cyber_navy'
  | 'magma_forge'
  | 'arctic_reactor'
  | 'royal_egypt';

export type PowerUpId =
  | 'black_hole'
  | 'lightning'
  | 'nova_bomb'
  | 'fireball';

export type BrickMaterial =
  | 'ruby'
  | 'gold'
  | 'cyan'
  | 'emerald'
  | 'volcanic_magma'
  | 'obsidian_armor'
  | 'frost'
  | 'sapphire_crystal'
  | 'lapis'
  | 'jade'
  | 'gold_scarab'
  | 'sandstone'
  | 'bomb'
  | 'boss';

export type TurnPhase =
  | 'READY'
  | 'AIMING'
  | 'LAUNCHING'
  | 'VOLLEY'
  | 'ROW_DESCENDING'
  | 'VICTORY'
  | 'GAME_OVER'
  | 'PAUSED';

export type ScreenTab = 'play' | 'armory' | 'worlds' | 'power_lab' | 'shop';

export type ThrowMode = 'single' | 'trail' | 'mega';

export type SpeedMultiplier = 1 | 1.5 | 2;

export type ChestTier = 'bronze' | 'epic' | 'royal';

export type BossKind = 'shield' | 'splitter' | 'summoner';

export type BallUnlockCondition =
  | { type: 'default' }
  | { type: 'stage'; stage: number }
  | { type: 'coins'; cost: number }
  | { type: 'ads'; count: number }
  | { type: 'coins_collected'; count: number }
  | { type: 'rescue'; stage: number };

export interface BallSkinConfig {
  id: BallSkinId;
  orbNumber: number; // 1..48
  category: OrbCategory;
  name: string;
  tagline: string;
  passiveName: string;
  passiveDescription: string;
  oneByOneTitle: string;
  oneByOneDescription: string;
  megaTitle: string;
  megaDescription: string;
  megaModeBadge: string;
  singleModeBadge: string;
  unlockCondition: BallUnlockCondition;
  unlockLabel: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  rippleRgb: string;
  sparkRgbs: [string, string];
  defaultTrail: TrailStyleId;
  lightPreview?: boolean;
  unlockCost: number;
  unlockStage: number;
  baseDamage: number;
  damagePerLevel: number;
  baseSpeed: number; // world units / sec
  speedPerLevel: number;
  upgradeCosts: number[]; // lv1->2 .. lv14->15
}

export interface TrailStyleConfig {
  id: TrailStyleId;
  trailNumber: number; // 1..98
  pack: 'A' | 'B';
  packId: string; // '01'..'50' for A, '01'..'48' for B
  name: string;
  category: TrailCategory;
  accentColor: string;
  secondaryColor: string;
  description: string;
}

export interface WorldConfig {
  id: WorldId;
  index: number;
  name: string;
  subtitle: string;
  stageStart: number;
  stageEnd: number;
  accentColor: string;
  secondaryColor: string;
  bgTop: string;
  bgBottom: string;
  brickMaterials: BrickMaterial[];
  bossName: string;
  bossTitle: string;
}

export interface PowerUpConfig {
  id: PowerUpId;
  name: string;
  shortLabel: string;
  description: string;
  accentColor: string;
  secondaryColor: string;
  chargeCostCoins: number;
  upgradeCosts: number[]; // lv1->2 .. lv14->15
  statSummaryByLevel: (level: number) => string;
}

export interface Brick {
  id: number;
  col: number;
  row: number;
  colSpan: number;
  rowSpan: number;
  x: number;
  y: number;
  startX: number;
  targetX: number;
  targetY: number;
  startY: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  material: BrickMaterial;
  seed: number; // deterministic cracks
  flashTimer: number; // seconds, 90ms on hit
  hitScaleTimer: number; // seconds, 140ms scale pulse
  burnTurns: number; // End-of-turn burn turns
  burnDamage: number;
  burnTimer: number; // Real-time Solar Scorch burn remaining (seconds)
  burnDps: number; // Solar Scorch dmg/sec
  burnTickAccum: number;
  frozenTurns: number; // Chilled/Frozen turns
  stunnedTurns: number; // Lightning stun
  armorShield: number; // Obsidian Armor & Boss shield
  maxArmorShield: number;
  armorDisabledTurns: number; // Frost Chill 1-by-1: disables armor/regen for 1 turn
  frostVulnTurns: number; // Frost Chill Mega: +15% dmg on next turn
  acidMarkSingle: boolean; // Acid Haze 1-by-1: next orb deals +1 dmg
  acidWeakenedMega: boolean; // Acid Haze Mega: subsequent bounces deal +25% dmg
  isBoss: boolean;
  bossPhase: 1 | 2;
  bossKind?: BossKind;
  bossShieldGapAngle?: number;
  bossSplitDone?: boolean;
  bossDisplayName?: string;
  bossColorPrimary?: string;
  bossColorSecondary?: string;
  isShapeBrick?: boolean;
  isSideBrick?: boolean;
  specialType?: 'core' | 'mystery';
  coinValue: number;
  markedDestroyed: boolean;
}

export interface Pickup {
  id: number;
  type: 'plus_ball' | 'coin' | 'laser_crosshair' | 'cryo_orb' | 'rescue_orb' | 'multiplier';
  col: number;
  row: number;
  x: number;
  y: number;
  startX: number;
  targetX: number;
  targetY: number;
  startY: number;
  radius: number;
  value: number;
  collected: boolean;
  pulsePhase: number;
  triggeredThisTurn?: boolean;
  rescueBallId?: BallSkinId;
}

export interface Ball {
  id: number;
  volleyIndex: number; // 0-based order in turn
  effectiveSkinId: BallSkinId; // resolved orb behavior (supports Kaleidoscope)
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number; // collision radius
  visualRadius: number;
  baseSpeed: number;
  speed: number;
  damage: number;
  returned: boolean;
  pierceRemaining: number;
  isFireball: boolean;
  fireballTrailWidth: number;
  isMega: boolean;
  megaCount: number;
  megaPower: number; // remaining xN power pool in Single Combined Mode
  megaMaxPower: number;
  isMiniBall: boolean;
  isTwinSplit: boolean;
  hasSplit: boolean;
  doubled?: boolean;
  drillingToTop: boolean;
  orbitActive: boolean;
  orbitAngle: number;
  orbitProgress: number;
  orbitRadius: number;
  orbitFinished: boolean;
  trail: BallTrail;
  squashX: number;
  squashY: number;
  squashVx: number;
  squashVy: number;
  bounceCount: number;
  brickHitCount: number;
  wallBounceCount: number;
  consecHitsBeforeWall: number;
  straightDist: number;
  flareBoostUsed: boolean;
  flareCharged: boolean;
  justBouncedWall: boolean;
  phaseUsed: boolean;
  overPenUsed: boolean;
  cornerFreeLeft: number;
  polarity: 'cool' | 'warm';
  floorBounceUsed: boolean;
  warpLeft: number;
  overkillCarry: number;
  emberDropped: boolean;
  synthWaveUsed: boolean;
  pulseTimer: number;
  minesDropped: number;
  mineTimer: number;
  wakeTimer: number;
  speedBoostTimer: number;
  maxLifetime: number; // >0 for timed mini-pearls (3s)
  lifeElapsed: number;
  tiltSign: number;
  slideRemaining: number;
  deepTideHitsLeft: number;
  lastHitBrickId: number;
  lastHitCooldown: number;
  stuckTimer: number;
}

export interface ActiveBlackHole {
  x: number;
  y: number;
  radius: number;
  dps: number;
  remainingTime: number;
  duration: number;
  tickAccum: number;
  rotation: number;
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: number;
  rewardCoins: number;
  claimed: boolean;
  metric: 'bricks_broken' | 'stages_cleared' | 'powers_used' | 'combo_hits';
}

export interface SaveDataV1 {
  version: 3;
  coins: number;
  highestStage: number;
  highestClearedStage: number;
  currentStage: number;
  selectedBall: BallSkinId;
  unlockedBalls: BallSkinId[];
  selectedTrail: TrailStyleId;
  customTrailLocked: boolean;
  unlockedTrails: TrailStyleId[];
  ballLevels: Record<BallSkinId, number>; // 1..15
  powerLevels: Record<PowerUpId, number>; // 1..15
  powerStock: Record<PowerUpId, number>; // consumables
  stageStars: Record<number, number>; // stage -> 1..3
  dailyDate: string; // YYYY-MM-DD
  dailyChallenges: DailyChallenge[];
  dailySpinClaimedDate: string;
  soundMuted: boolean;
  soundVolume: number; // 0..1
  reducedMotion: boolean;
  throwMode: ThrowMode;
  totalBricksBroken: number;
  totalBossesDefeated: number;
  totalGridCoinsCollected: number;
  rewardedAdsWatched: number;
  freeCoinAdsDate?: string;
  freeCoinAdsClaimedToday?: number;
  claimedRescueStages?: number[];
  claimedMysteryCoinStages?: number[];
  hardMode?: boolean;
  endlessBestWave?: number;
}

export type PlayMode = 'user' | 'dev';

export interface DebugOptions {
  enabled: boolean;
  showCollisionCircles: boolean;
  showBrickBounds: boolean;
  showVelocityVectors: boolean;
  showAimRaycast: boolean;
  showTurnHud: boolean;
}

export interface RunSummary {
  stage: number;
  worldId: WorldId;
  victory: boolean;
  isEndless?: boolean;
  endlessWave?: number;
  stars: number;
  turnsUsed: number;
  bricksBroken: number;
  maxCombo: number;
  baseCoinsEarned: number;
  bonusCoinsEarned: number;
  bossDefeated: boolean;
  chestTier: ChestTier | null;
  chestRewardCoins: number;
  doubleCoinsClaimed: boolean;
  grantedPower: PowerUpId | null;
  reviveAvailable: boolean;
  rewardClaimId: string;
  rescuedOrbId?: BallSkinId | null;
}

export interface HudSnapshot {
  stage: number;
  worldId: WorldId;
  isEndless?: boolean;
  endlessWave?: number;
  hardMode?: boolean;
  turnPhase: TurnPhase;
  ballCount: number;
  ballsToThrow: number;
  ballsInFlight: number;
  nextTurnExtraBalls: number;
  throwMode: ThrowMode;
  activeBallId: BallSkinId;
  modeBadgeText: string | null;
  turnNumber: number;
  combo: number;
  stageCoins: number;
  bricksRemaining: number;
  dangerActive: boolean;
  fastForward: boolean;
  speedMultiplier: SpeedMultiplier;
  fireballArmed: boolean;
  activeBlackHole: boolean;
  bossHp: number;
  bossMaxHp: number;
  bossShield: number;
  bossMaxShield: number;
  bossPhase: 1 | 2;
  bossName: string;
  bossKind?: BossKind;
  isShapeStage?: boolean;
  shapeName?: string;
  score: number;
  launcherXNorm: number;
  canChangeOrb: boolean;
}

export type AdPlacement =
  | 'double_coins'
  | 'free_black_hole'
  | 'refill_power'
  | 'daily_spin'
  | 'unlock_ball'
  | 'revive_continue'
  | 'free_coins_pack'
  | 'interstitial_stage_end';
