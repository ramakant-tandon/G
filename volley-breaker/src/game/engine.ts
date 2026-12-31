import { getCachedAssetBank } from './assets';
import { soundEngine } from './audio';
import {
  evaluateOrbImpact,
  getNeighborBricks,
  getPulseVisualScale,
  rotateVelocity,
  snapVelocityTo45,
} from './ballRegistry';
import { drawBrick } from './brickArt';
import { logFrame } from './logger';
import {
  BALL_COLLISION_RADIUS,
  BALL_SKINS,
  BALL_VISUAL_RADIUS,
  BOARD_BOTTOM,
  BOARD_LEFT,
  BOARD_RIGHT,
  BOARD_TOP,
  BOARD_WIDTH,
  CELL_GAP,
  CELL_HEIGHT,
  CELL_WIDTH,
  DANGER_ROW,
  DEFAULT_BALL_ID,
  DEFAULT_TRAIL_ID,
  GAME_OVER_ROW,
  GRID_COLS,
  GRID_ROWS,
  LAUNCHER_Y,
  LAUNCH_INTERVAL_SEC,
  MAX_BALL_COUNT,
  MIN_LAUNCH_ANGLE_RAD,
  POWER_UP_ORDER,
  ROW_STEP,
  TOTAL_STAGES,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  getBallDamage,
  getBallSpeed,
  getBlackHoleStats,
  getFireballStats,
  getLightningStats,
  getNovaStats,
  getWorldForStage,
  updateArenaDimensions,
} from './config';
import { drawVortexBlackHole } from './hazardVisuals';
import {
  generateEndlessStart,
  generateEndlessWaveRow,
  generateReinforcementRow,
  generateStage,
  getBaseBrickHp,
  getBrickCellX,
  getPickupCellX,
  isBossStageNumber,
  isShapeStageNumber,
  makeBrick,
} from './levelGen';
import { sharedOrbBuffer } from './orbRenderer';
import {
  drawGoldCoinPickup,
  drawMultiplierCrystalPickup,
  drawNeonHeartCrosshairPickup,
  drawRingPickup,
  preparePickupBuffers,
} from './pickupShaders';
import { BallTrail } from './trailEngine';
import type {
  ActiveBlackHole,
  Ball,
  BallSkinId,
  Brick,
  ChestTier,
  DebugOptions,
  HudSnapshot,
  Pickup,
  PowerUpId,
  RunSummary,
  SpeedMultiplier,
  ThrowMode,
  TrailStyleId,
  TurnPhase,
  WorldId,
} from './types';
import { VfxEngine } from './vfx';
import { drawLedGridOverlay, getWorldBackgroundCanvas } from './worldArt';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunComplete: (summary: RunSummary) => void;
  onBricksBrokenDelta: (count: number) => void;
  onComboReached: (combo: number) => void;
  onPowerUsed: (powerId: PowerUpId) => void;
  onGridCoinCollected: (amount: number) => void;
  onMysteryCoinsClaimed?: (stage: number, coins: number) => void;
}

export class VolleyBreakerEngine {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private lastTimestamp = 0;
  private elapsedTime = 0;
  private orbSpin = 0;
  private hudEmitAccum = 0;

  private readonly vfx = new VfxEngine();
  private readonly callbacks: EngineCallbacks;

  // Authoritative Stage & Turn State
  private stage = 1;
  private worldId: WorldId = 'cyber_navy';
  private isBossStage = false;
  private isShapeStage = false;
  private isEndless = false;
  private endlessWave = 1;
  private hardMode = false;
  private shapeName = '';
  private mysteryCoinsAlreadyClaimedForStage = false;
  private rescuedOrbIdThisRun: BallSkinId | null = null;
  private coreBlastInProgress = false;
  private turnPhase: TurnPhase = 'READY';
  private phaseBeforePause: TurnPhase = 'READY';

  private skinId: BallSkinId = DEFAULT_BALL_ID;
  private previousTurnOrbId: BallSkinId = DEFAULT_BALL_ID;
  private unlockedBalls: BallSkinId[] = [DEFAULT_BALL_ID];
  private skinLevel = 1;
  private trailStyleId: TrailStyleId = DEFAULT_TRAIL_ID;
  private powerLevels: Record<PowerUpId, number> = {
    black_hole: 1,
    lightning: 1,
    nova_bomb: 1,
    fireball: 1,
  };

  private nextEntityId = { current: 1 };
  private bricks: Brick[] = [];
  private pickups: Pickup[] = [];
  private balls: Ball[] = [];
  private lingeringTrails: BallTrail[] = [];

  // 48-Orb Specialized Board Sub-Entities
  private cryoLinks: number[][] = [];
  private delayedStrikes: Array<{ brickId: number; timer: number; dmg: number; x: number; y: number }> = [];
  private emberDrops: Array<{ x: number; y: number; vy: number; dmg: number; radius: number; isHeavy: boolean }> = [];
  private miniSparks: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    dmg: number;
    life: number;
    maxLife: number;
    color: string;
  }> = [];
  private auroraWakes: Array<{
    x: number;
    y: number;
    life: number;
    maxLife: number;
    isMega: boolean;
    tickTimer: number;
  }> = [];
  private stardustMines: Array<{ x: number; y: number; dmg: number; radius: number; pulse: number }> = [];

  // Per-Volley & Cross-Turn Orb Counters
  private volleyHitCount = 0;
  private volleyCoinsDropped = 0;
  private manaSiphonHitAccum = 0;
  private manaSiphonDmgAccum = 0;
  private tempOrbsThisTurn = 0;
  private nextTurnTempOrbs = 0;
  private nextTurnTempMegaPower = 0;

  private launcherX = WORLD_WIDTH / 2;
  private nextLauncherX: number | null = null;
  private crosshairOverlapMap = new Map<number, Set<number>>();
  private aimAngle = -Math.PI / 2;
  private isDraggingAim = false;
  private pointerWorldX = WORLD_WIDTH / 2;
  private pointerWorldY = WORLD_HEIGHT / 2;

  private ballCount = 5;
  private singleShotsRemaining = 5;
  private nextTurnExtraBalls = 0;
  private launchQueueRemaining = 0;
  private launchIntervalTimer = 0;
  private launchedIndexCounter = 0;
  private turnStarted = false;
  private throwMode: ThrowMode = 'single';
  private lastTapTimeMs = 0;
  private lastTapX = 0;
  private lastTapY = 0;
  private modeBadgeText: string | null = null;
  private modeBadgeTimer = 0;
  private modeBadgeDuration = 1.25;

  private turnNumber = 1;
  private reinforcementWavesLeft = 0;
  private rowDropTimer = 0;
  private readonly rowDropDuration = 0.52; // 2-stage smooth descent: first straight down, then sideways glide

  private combo = 0;
  private maxCombo = 0;
  private bricksBrokenThisRun = 0;
  private stageCoins = 0;
  private score = 0;
  private bossDefeatedThisRun = false;

  private speedMultiplier: SpeedMultiplier = 1;
  private isRecalling = false;
  private recallTargetX = WORLD_WIDTH / 2;
  private fireballArmed = false;
  private fireballShotsLeft = 0;
  private activeBlackHole: ActiveBlackHole | null = null;
  private lastBlackHolePos: { x: number; y: number } | null = null;
  private pendingSkinId: BallSkinId | null = null;
  private pendingSkinLevel: number | null = null;
  private reviveUsedThisRun = false;

  private debug: DebugOptions = {
    enabled: false,
    showCollisionCircles: true,
    showBrickBounds: true,
    showVelocityVectors: true,
    showAimRaycast: true,
    showTurnHud: true,
  };

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;
  }

  public attachCanvas(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resizeCanvas(true, isShapeStageNumber(this.stage) ? 10 : 6);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver?.disconnect();
      this.resizeObserver = new ResizeObserver(() => {
        // Never change column count in the middle of an active level on resize/rotation
        this.resizeCanvas(false);
      });
      this.resizeObserver.observe(canvas);
    }
    this.startLoop();
  }

  public detachCanvas(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.canvas = null;
    this.ctx = null;
  }

  private getMinLauncherX(): number {
    // Never place the resting/next launcher orb behind the bottom-left PowerStackToggle column
    const cssWidth = this.canvas?.clientWidth || 390;
    const toggleClearanceWorld = (62 / Math.max(240, cssWidth)) * WORLD_WIDTH + BALL_VISUAL_RADIUS + 8;
    return Math.min(WORLD_WIDTH * 0.42, Math.max(BOARD_LEFT + 88, Math.round(toggleClearanceWorld)));
  }

  public resizeCanvas(allowColChange = false, minCols?: number): void {
    if (!this.canvas || !this.ctx) return;
    const rect = this.canvas.getBoundingClientRect();
    const prevWidth = WORLD_WIDTH;
    const resolvedMinCols = minCols ?? (this.isShapeStage ? 10 : 6);
    const changed =
      rect.width > 10 && rect.height > 10
        ? updateArenaDimensions(rect.width, rect.height, allowColChange, resolvedMinCols)
        : false;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(WORLD_WIDTH * dpr);
    const targetH = Math.round(WORLD_HEIGHT * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    if (changed && prevWidth > 0) {
      const ratioX = WORLD_WIDTH / prevWidth;
      const minX = this.getMinLauncherX();
      this.launcherX = Math.max(
        minX,
        Math.min(BOARD_RIGHT - 26, this.launcherX * ratioX)
      );
      if (this.nextLauncherX !== null) {
        this.nextLauncherX = Math.max(
          minX,
          Math.min(BOARD_RIGHT - 26, this.nextLauncherX * ratioX)
        );
      }
      this.pointerWorldX = Math.max(0, Math.min(WORLD_WIDTH, this.pointerWorldX * ratioX));

      for (const b of this.bricks) {
        b.width = b.colSpan * CELL_WIDTH + (b.colSpan - 1) * CELL_GAP;
        const bx = getBrickCellX(b.col);
        b.x = bx;
        b.startX = bx;
        b.targetX = bx;
      }
      for (const p of this.pickups) {
        const px = getPickupCellX(p.col);
        p.x = px;
        p.startX = px;
        p.targetX = px;
      }
      for (const ball of this.balls) {
        if (!ball.returned) {
          ball.x = Math.max(
            BOARD_LEFT + ball.radius,
            Math.min(BOARD_RIGHT - ball.radius, ball.x * ratioX)
          );
        }
      }
    }
  }

  private get activeSkinId(): BallSkinId {
    return this.skinId;
  }

  private get activeTrailStyleId(): TrailStyleId {
    return this.trailStyleId;
  }

  public canChangeOrbNow(): boolean {
    if (this.turnPhase === 'VICTORY' || this.turnPhase === 'GAME_OVER') {
      return true;
    }
    return (
      this.turnPhase === 'READY' &&
      !this.turnStarted &&
      this.balls.length === 0 &&
      this.launchQueueRemaining === 0
    );
  }

  public setLoadout(
    skinId: BallSkinId,
    skinLevel: number,
    trailStyleId: TrailStyleId,
    powerLevels: Record<PowerUpId, number>,
    reducedMotion: boolean,
    unlockedBalls?: BallSkinId[]
  ): void {
    if (this.canChangeOrbNow()) {
      this.skinId = skinId;
      this.skinLevel = skinLevel;
      this.pendingSkinId = null;
      this.pendingSkinLevel = null;
    } else {
      // Never swap the orb mid-flight or mid-turn even if a single orb was shot
      this.pendingSkinId = skinId;
      this.pendingSkinLevel = skinLevel;
    }
    if (unlockedBalls) {
      this.unlockedBalls = [...unlockedBalls];
    }
    if (this.trailStyleId !== trailStyleId) {
      this.trailStyleId = trailStyleId;
      for (const ball of this.balls) {
        if (!ball.returned) {
          ball.trail.setStyle(trailStyleId);
        }
      }
    }
    this.powerLevels = { ...powerLevels };
    this.vfx.setReducedMotion(reducedMotion);
    this.emitHud();
  }

  public setDebugOptions(opts: DebugOptions): void {
    this.debug = { ...opts };
  }

  public setThrowMode(mode: ThrowMode, announce = false): void {
    const changed = this.throwMode !== mode;
    this.throwMode = mode;
    if (mode === 'single' && this.turnPhase === 'LAUNCHING' && this.launchQueueRemaining > 0) {
      this.singleShotsRemaining += this.launchQueueRemaining;
      this.launchQueueRemaining = 0;
      this.turnPhase = 'VOLLEY';
    }
    if (announce || changed) {
      const cfg = BALL_SKINS[this.activeSkinId];
      const badge =
        mode === 'mega'
          ? cfg.megaModeBadge
          : mode === 'trail'
          ? 'TRAIL STREAM'
          : cfg.singleModeBadge;
      this.showModeBadge(badge, 1.25);
    }
    this.emitHud();
  }

  public showModeBadge(text: string, duration = 1.25): void {
    this.modeBadgeText = text;
    this.modeBadgeTimer = duration;
    this.modeBadgeDuration = duration;
  }

  public setHardMode(enabled: boolean): void {
    this.hardMode = Boolean(enabled);
    this.emitHud();
  }

  public startEndless(unlockedBalls?: BallSkinId[]): void {
    if (unlockedBalls) {
      this.unlockedBalls = [...unlockedBalls];
    }
    this.stage = 1;
    this.isEndless = true;
    this.endlessWave = 1;
    this.isBossStage = false;
    this.isShapeStage = false;
    this.shapeName = '';
    this.mysteryCoinsAlreadyClaimedForStage = true;
    this.rescuedOrbIdThisRun = null;
    this.coreBlastInProgress = false;

    this.resizeCanvas(true, 6);
    this.nextEntityId.current = 1;
    const generated = generateEndlessStart(this.nextEntityId);
    this.worldId = generated.worldId;
    this.bricks = generated.bricks;
    this.pickups = generated.pickups;
    this.balls = [];
    this.lingeringTrails = [];
    this.cryoLinks = [];
    this.delayedStrikes = [];
    this.emberDrops = [];
    this.miniSparks = [];
    this.auroraWakes = [];
    this.stardustMines = [];
    this.volleyHitCount = 0;
    this.volleyCoinsDropped = 0;
    this.manaSiphonHitAccum = 0;
    this.manaSiphonDmgAccum = 0;
    this.tempOrbsThisTurn = 0;
    this.nextTurnTempOrbs = 0;
    this.nextTurnTempMegaPower = 0;

    this.ballCount = generated.startingBalls;
    this.singleShotsRemaining = generated.startingBalls;
    this.nextTurnExtraBalls = 0;
    this.reinforcementWavesLeft = generated.reinforcementWavesLeft;

    this.launcherX = WORLD_WIDTH / 2;
    this.nextLauncherX = null;
    this.crosshairOverlapMap.clear();
    this.aimAngle = -Math.PI / 2;
    this.isDraggingAim = false;
    this.launchQueueRemaining = 0;
    this.launchIntervalTimer = 0;
    this.launchedIndexCounter = 0;
    this.turnStarted = false;

    this.turnNumber = 1;
    this.rowDropTimer = 0;

    this.combo = 0;
    this.maxCombo = 0;
    this.bricksBrokenThisRun = 0;
    this.stageCoins = 0;
    this.score = 0;
    this.bossDefeatedThisRun = false;

    this.isRecalling = false;
    this.fireballArmed = false;
    this.fireballShotsLeft = 0;
    this.activeBlackHole = null;
    this.reviveUsedThisRun = false;
    if (this.pendingSkinId) {
      this.skinId = this.pendingSkinId;
      this.skinLevel = this.pendingSkinLevel ?? this.skinLevel;
      this.pendingSkinId = null;
      this.pendingSkinLevel = null;
    }

    this.vfx.clear();
    this.turnPhase = 'READY';
    this.vfx.emitTurnReadyShockwave(this.launcherX, LAUNCHER_Y, this.activeSkinId);
    this.emitHud();
  }

  public startStage(
    stage: number,
    unlockedBalls?: BallSkinId[],
    stageMeta?: {
      claimedMysteryCoinStages?: number[];
      claimedRescueStages?: number[];
    }
  ): void {
    this.stage = Math.max(1, stage);
    this.isEndless = false;
    this.endlessWave = 1;
    if (unlockedBalls) {
      this.unlockedBalls = [...unlockedBalls];
    }
    const world = getWorldForStage(this.stage);
    this.worldId = world.id;
    this.isBossStage = isBossStageNumber(this.stage);
    this.isShapeStage = !this.isBossStage && isShapeStageNumber(this.stage);
    this.shapeName = '';
    this.mysteryCoinsAlreadyClaimedForStage = Boolean(
      stageMeta?.claimedMysteryCoinStages?.includes(this.stage)
    );
    this.rescuedOrbIdThisRun = null;
    this.coreBlastInProgress = false;

    this.resizeCanvas(true, this.isShapeStage ? 10 : 6);
    this.nextEntityId.current = 1;
    const generated = generateStage(this.stage, this.nextEntityId, {
      unlockedBalls: this.unlockedBalls,
      claimedRescueStages: stageMeta?.claimedRescueStages,
    });
    this.isShapeStage = generated.isShapeStage;
    this.shapeName = generated.shapeName ?? '';
    this.bricks = generated.bricks;
    this.pickups = generated.pickups;
    this.balls = [];
    this.lingeringTrails = [];
    this.cryoLinks = [];
    this.delayedStrikes = [];
    this.emberDrops = [];
    this.miniSparks = [];
    this.auroraWakes = [];
    this.stardustMines = [];
    this.volleyHitCount = 0;
    this.volleyCoinsDropped = 0;
    this.manaSiphonHitAccum = 0;
    this.manaSiphonDmgAccum = 0;
    this.tempOrbsThisTurn = 0;
    this.nextTurnTempOrbs = 0;
    this.nextTurnTempMegaPower = 0;

    this.ballCount = generated.startingBalls;
    this.singleShotsRemaining = generated.startingBalls;
    this.nextTurnExtraBalls = 0;
    this.reinforcementWavesLeft = generated.reinforcementWavesLeft;

    this.launcherX = WORLD_WIDTH / 2;
    this.nextLauncherX = null;
    this.crosshairOverlapMap.clear();
    this.aimAngle = -Math.PI / 2;
    this.isDraggingAim = false;
    this.launchQueueRemaining = 0;
    this.launchIntervalTimer = 0;
    this.launchedIndexCounter = 0;
    this.turnStarted = false;

    this.turnNumber = 1;
    this.rowDropTimer = 0;

    this.combo = 0;
    this.maxCombo = 0;
    this.bricksBrokenThisRun = 0;
    this.stageCoins = 0;
    this.score = 0;
    this.bossDefeatedThisRun = false;

    this.isRecalling = false;
    this.fireballArmed = false;
    this.fireballShotsLeft = 0;
    this.activeBlackHole = null;
    this.reviveUsedThisRun = false;
    if (this.pendingSkinId) {
      this.skinId = this.pendingSkinId;
      this.skinLevel = this.pendingSkinLevel ?? this.skinLevel;
      this.pendingSkinId = null;
      this.pendingSkinLevel = null;
    }

    this.vfx.clear();
    this.turnPhase = 'READY';
    this.vfx.emitTurnReadyShockwave(this.launcherX, LAUNCHER_Y, this.activeSkinId);
    this.emitHud();
  }

  /**
   * Rewarded Ad Revive: clears the bottom 2 danger rows and resumes the current stage!
   */
  public reviveAfterAd(): boolean {
    if (this.turnPhase !== 'GAME_OVER' || this.reviveUsedThisRun) return false;
    this.reviveUsedThisRun = true;

    for (const brick of this.bricks) {
      if (brick.row + brick.rowSpan - 1 >= GAME_OVER_ROW - 1) {
        if (brick.isBoss) {
          brick.row = Math.max(0, brick.row - 3);
          brick.y = BOARD_TOP + brick.row * ROW_STEP;
          brick.startY = brick.y;
          brick.targetY = brick.y;
        } else {
          brick.markedDestroyed = true;
          this.vfx.emitBrickShatter(
            brick.x + brick.width / 2,
            brick.y + brick.height / 2,
            brick.material
          );
        }
      }
    }
    this.cleanupDestroyedBricks();
    this.pickups = this.pickups.filter((p) => p.row < GAME_OVER_ROW - 1);

    this.balls = [];
    this.isRecalling = false;
    this.turnStarted = false;
    this.singleShotsRemaining = Math.min(MAX_BALL_COUNT, this.ballCount);
    this.launchQueueRemaining = 0;
    this.turnPhase = 'READY';
    if (this.pendingSkinId) {
      this.skinId = this.pendingSkinId;
      this.skinLevel = this.pendingSkinLevel ?? this.skinLevel;
      this.pendingSkinId = null;
      this.pendingSkinLevel = null;
    }
    this.vfx.emitNamedExplosion('nova_bomb', WORLD_WIDTH / 2, BOARD_TOP + (GAME_OVER_ROW - 1) * ROW_STEP, 130);
    this.vfx.emitTurnReadyShockwave(this.launcherX, LAUNCHER_Y, this.activeSkinId);
    soundEngine.play('victory');
    this.emitHud();
    return true;
  }

  /** Dev Mode helper to immediately clear the active stage for testing progression & ads */
  public devInstantWin(): void {
    if (this.turnPhase === 'VICTORY' || this.turnPhase === 'GAME_OVER') return;
    if (this.isBossStage) {
      this.bossDefeatedThisRun = true;
    }
    this.bricksBrokenThisRun += this.bricks.length;
    this.bricks = [];
    this.triggerVictory();
  }

  public pause(): void {
    if (this.turnPhase === 'PAUSED' || this.turnPhase === 'VICTORY' || this.turnPhase === 'GAME_OVER') {
      return;
    }
    this.phaseBeforePause = this.turnPhase;
    this.isDraggingAim = false;
    this.turnPhase = 'PAUSED';
    this.emitHud();
  }

  public resume(): void {
    if (this.turnPhase !== 'PAUSED') return;
    this.turnPhase = this.phaseBeforePause;
    this.lastTimestamp = performance.now();
    this.emitHud();
  }

  public cycleSpeedMultiplier(): SpeedMultiplier {
    this.speedMultiplier =
      this.speedMultiplier === 1 ? 1.5 : this.speedMultiplier === 1.5 ? 2 : 1;
    this.emitHud();
    return this.speedMultiplier;
  }

  public toggleFastForward(): void {
    this.cycleSpeedMultiplier();
  }

  private detachTrail(trail: BallTrail): void {
    if (trail.path.length < 2 && trail.parts.length === 0) return;
    trail.detached = true;
    this.lingeringTrails.push(trail);
    if (this.lingeringTrails.length > 40) {
      this.lingeringTrails.shift();
    }
  }

  public recallVolley(): void {
    if (this.turnPhase !== 'LAUNCHING' && this.turnPhase !== 'VOLLEY') return;
    if (this.isRecalling) return;

    this.launchQueueRemaining = 0;
    this.singleShotsRemaining = 0;
    this.isDraggingAim = false;
    this.turnPhase = 'VOLLEY';

    const activeBalls = this.balls.filter((b) => !b.returned);
    if (activeBalls.length === 0) {
      this.completeVolleyTurn();
      return;
    }

    this.isRecalling = true;
    this.recallTargetX = Math.max(
      this.getMinLauncherX(),
      Math.min(BOARD_RIGHT - 26, this.nextLauncherX ?? this.launcherX)
    );
    for (const ball of activeBalls) {
      ball.trail.recordCorner(ball.x, ball.y);
      const dx = this.recallTargetX - ball.x;
      const dy = LAUNCHER_Y - ball.y;
      const dist = Math.hypot(dx, dy) || 1;
      ball.vx = (dx / dist) * 1650;
      ball.vy = (dy / dist) * 1650;
    }
    this.emitHud();
  }

  private stepRecallingBalls(rawDt: number): void {
    const recallScale = this.speedMultiplier >= 2 ? 1.45 : this.speedMultiplier > 1 ? 1.2 : 1;
    const recallSpeed = 1720 * recallScale;
    const stepDist = recallSpeed * rawDt;
    let arrivedNow = false;

    for (const ball of this.balls) {
      if (ball.returned) continue;
      const dx = this.recallTargetX - ball.x;
      const dy = LAUNCHER_Y - ball.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= stepDist + 10) {
        ball.x = this.recallTargetX;
        ball.y = LAUNCHER_Y;
        ball.returned = true;
        ball.trail.recordCorner(ball.x, LAUNCHER_Y);
        this.detachTrail(ball.trail);
        arrivedNow = true;
      } else {
        ball.x += (dx / dist) * stepDist;
        ball.y += (dy / dist) * stepDist;
        ball.trail.update(ball.x, ball.y, rawDt, 1.35, 95);
      }
    }

    if (arrivedNow) {
      soundEngine.play('ball_return');
    }

    if (this.balls.every((b) => b.returned)) {
      this.isRecalling = false;
      this.completeVolleyTurn();
    }
  }

  private canAimNow(): boolean {
    if (this.turnPhase === 'READY' || this.turnPhase === 'AIMING') return true;
    if (this.turnPhase === 'VOLLEY' && this.singleShotsRemaining > 0) return true;
    return false;
  }

  // Convert client pointer event to exact logical 450x800 world coordinates
  private pointerToWorld(clientX: number, clientY: number): { x: number; y: number } | null {
    if (!this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((clientX - rect.left) / rect.width) * WORLD_WIDTH;
    const y = ((clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    return { x, y };
  }

  public triggerMegaDoubleTapSplit(): boolean {
    if (this.turnPhase !== 'VOLLEY' && this.turnPhase !== 'LAUNCHING') return false;
    const megas = this.balls.filter((b) => !b.returned && b.isMega && !b.isMiniBall);
    if (megas.length === 0) return false;

    const singleDmg = Math.max(0.5, getBallDamage(this.activeSkinId, this.skinLevel));
    const singleSpeed = getBallSpeed(this.activeSkinId, this.skinLevel);
    const aliveBricks = this.bricks.filter((b) => !b.markedDestroyed);
    // Starting (front/bottom-most) line of bricks that rising orbs encounter first
    const brickStartY =
      aliveBricks.length > 0
        ? Math.max(...aliveBricks.map((b) => b.y + b.height))
        : BOARD_TOP + ROW_STEP;
    let didSplit = false;

    for (const mega of megas) {
      // Always split into the FULL original N balls (mega.megaCount), even if megaPower already dropped to 1 after piercing bricks
      const spawnCount = Math.min(MAX_BALL_COUNT, Math.max(1, Math.round(mega.megaCount)));
      const perBallDmg = singleDmg;

      // Remove parent Mega Orb and keep its fading trail
      const idx = this.balls.indexOf(mega);
      if (idx !== -1) {
        this.balls.splice(idx, 1);
      }
      this.lingeringTrails.push(mega.trail);

      const effId = mega.effectiveSkinId;
      const orbSpeed = effId === 'mercury' ? singleSpeed * 1.2 : singleSpeed;
      const orbRad = effId === 'jupiter' ? BALL_COLLISION_RADIUS * 1.25 : BALL_COLLISION_RADIUS;
      const orbVisRad = effId === 'jupiter' ? BALL_VISUAL_RADIUS * 1.16 : BALL_VISUAL_RADIUS;
      const safeX = Math.max(BOARD_LEFT + orbRad + 2, Math.min(BOARD_RIGHT - orbRad - 2, mega.x));
      const safeY = Math.max(BOARD_TOP + orbRad + 2, Math.min(LAUNCHER_Y - orbRad - 8, mega.y));
      // Only allow downward/backward split directions once the Mega Orb has reached/passed the brick start line
      const pastBrickStart = safeY <= brickStartY;
      const minForwardAngle = -Math.PI + 0.22;
      const maxForwardAngle = -0.22;
      const forwardSpan = maxForwardAngle - minForwardAngle;

      for (let i = 0; i < spawnCount; i++) {
        let angle: number;
        if (pastBrickStart) {
          // Past starting brick line: full random 360° scatter
          angle =
            ((i + Math.random() * 0.85) / spawnCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
          // Avoid near-horizontal infinite side-bounce locks
          const sinA = Math.sin(angle);
          if (Math.abs(sinA) < 0.16) {
            angle += sinA >= 0 ? 0.2 : -0.2;
          }
        } else {
          // Before reaching bricks: strictly forward/upward spread so zero balls are wasted backward
          angle =
            minForwardAngle +
            ((i + 0.15 + Math.random() * 0.7) / spawnCount) * forwardSpan +
            (Math.random() - 0.5) * 0.14;
          angle = Math.max(minForwardAngle, Math.min(maxForwardAngle, angle));
        }
        const jitterSpeed = orbSpeed * (0.94 + Math.random() * 0.12);
        const trail = new BallTrail(this.activeTrailStyleId);
        trail.update(safeX, safeY, 0.001, 1.1, 60);

        this.balls.push(
          this.createBallBase({
            volleyIndex: i,
            effectiveSkinId: effId,
            x: safeX,
            y: safeY,
            vx: Math.cos(angle) * jitterSpeed,
            vy: Math.sin(angle) * jitterSpeed,
            radius: orbRad,
            visualRadius: orbVisRad,
            baseSpeed: jitterSpeed,
            speed: jitterSpeed,
            damage: perBallDmg,
            isFireball: mega.isFireball,
            pierceRemaining: mega.isFireball ? Math.max(1, mega.pierceRemaining) : 0,
            fireballTrailWidth: mega.isFireball ? mega.fireballTrailWidth : 10,
            isMega: false,
            megaCount: 1,
            megaPower: 0,
            megaMaxPower: 0,
            hasSplit: true,
            trail,
            lastHitCooldown: 0.03,
          })
        );
      }

      this.vfx.emitNamedExplosion('mega_launch', safeX, safeY, 82);
      this.vfx.emitPopup(safeX, safeY - 16, `SPLIT x${spawnCount}!`, '#FEF08A', true);
      didSplit = true;
    }

    if (didSplit) {
      this.vfx.triggerScreenShake(3.0);
      soundEngine.play('power_activate');
      this.emitHud();
    }
    return didSplit;
  }

  public handlePointerDown(clientX: number, clientY: number): void {
    soundEngine.unlock();

    // Double-tap screen while Mega Orb is flying -> always split into N balls
    if (this.turnPhase === 'VOLLEY' || this.turnPhase === 'LAUNCHING') {
      const hasActiveMega = this.balls.some((b) => !b.returned && b.isMega && !b.isMiniBall);
      if (hasActiveMega) {
        const now = performance.now();
        const dtMs = now - this.lastTapTimeMs;
        const dist = Math.hypot(clientX - this.lastTapX, clientY - this.lastTapY);
        if (dtMs > 0 && dtMs <= 340 && dist <= 64) {
          this.lastTapTimeMs = 0;
          this.triggerMegaDoubleTapSplit();
          return;
        }
        this.lastTapTimeMs = now;
        this.lastTapX = clientX;
        this.lastTapY = clientY;
        return;
      }
    }

    if (!this.canAimNow()) return;
    const pt = this.pointerToWorld(clientX, clientY);
    if (!pt) return;
    this.isDraggingAim = true;
    if (this.turnPhase === 'READY') {
      this.turnPhase = 'AIMING';
    }
    this.updateAimFromPoint(pt.x, pt.y);
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    if (!this.isDraggingAim || !this.canAimNow()) return;
    const pt = this.pointerToWorld(clientX, clientY);
    if (!pt) return;
    this.updateAimFromPoint(pt.x, pt.y);
  }

  public handlePointerUp(clientX: number, clientY: number): void {
    if (!this.isDraggingAim || !this.canAimNow()) return;
    const pt = this.pointerToWorld(clientX, clientY);
    if (pt) this.updateAimFromPoint(pt.x, pt.y);
    this.isDraggingAim = false;
    this.launchShot();
  }

  public handlePointerCancel(): void {
    if (this.isDraggingAim) {
      this.isDraggingAim = false;
      if (this.turnPhase === 'AIMING') {
        this.turnPhase = 'READY';
        this.emitHud();
      }
    }
  }

  private updateAimFromPoint(wx: number, wy: number): void {
    this.pointerWorldX = wx;
    this.pointerWorldY = wy;

    let dx = wx - this.launcherX;
    let dy = wy - LAUNCHER_Y;

    // If dragging below launcher, behave like intuitive slingshot pull-back
    if (dy > 14) {
      dx = -dx;
      dy = -dy;
    }

    if (Math.hypot(dx, dy) < 8) {
      this.aimAngle = -Math.PI / 2;
      return;
    }

    let angle = Math.atan2(dy, dx);
    const minUp = -Math.PI + MIN_LAUNCH_ANGLE_RAD;
    const maxUp = -MIN_LAUNCH_ANGLE_RAD;
    if (angle > 0) {
      angle = angle < Math.PI / 2 ? maxUp : minUp;
    } else {
      angle = Math.max(minUp, Math.min(maxUp, angle));
    }
    this.aimAngle = angle;
  }

  private beginTurnIfNeeded(): void {
    if (this.turnStarted) return;
    this.turnStarted = true;
    this.nextLauncherX = null;
    this.launchedIndexCounter = 0;
    this.combo = 0;
    this.volleyHitCount = 0;
    this.volleyCoinsDropped = 0;
    this.manaSiphonHitAccum = 0;
    this.manaSiphonDmgAccum = 0;
    this.cryoLinks = [];
    for (const p of this.pickups) {
      p.triggeredThisTurn = false;
    }
  }

  private launchShot(): void {
    if (!this.canAimNow()) return;

    if (this.throwMode === 'single') {
      if (this.singleShotsRemaining <= 0) return;
      this.beginTurnIfNeeded();
      this.spawnLaunchedBall(true, false, 1);
      this.singleShotsRemaining = Math.max(0, this.singleShotsRemaining - 1);
      this.turnPhase = 'VOLLEY';
      this.vfx.emitLaunchShockwave(this.launcherX, LAUNCHER_Y, this.activeSkinId);
      this.emitHud();
      return;
    }

    if (this.throwMode === 'trail') {
      // Trail Stream Mode: aim once and auto-fire all remaining orbs one behind another along that exact angle
      const streamCount =
        this.singleShotsRemaining > 0 ? this.singleShotsRemaining : this.ballCount;
      if (streamCount <= 0) return;
      this.beginTurnIfNeeded();
      this.singleShotsRemaining = 0;
      this.spawnLaunchedBall(false, false, 1);
      this.launchQueueRemaining = Math.max(0, streamCount - 1);
      this.launchIntervalTimer = LAUNCH_INTERVAL_SEC;
      this.turnPhase = this.launchQueueRemaining > 0 ? 'LAUNCHING' : 'VOLLEY';
      this.vfx.emitLaunchShockwave(this.launcherX, LAUNCHER_Y, this.activeSkinId);
      this.emitHud();
      return;
    }

    // Mega Ball Mode: combine ALL remaining balls into ONE giant supercharged Mega Orb
    const combinedCount =
      this.singleShotsRemaining > 0 ? this.singleShotsRemaining : this.ballCount;
    if (combinedCount <= 0) return;
    this.beginTurnIfNeeded();
    this.singleShotsRemaining = 0;
    this.launchQueueRemaining = 0;
    this.spawnLaunchedBall(true, true, combinedCount);
    this.turnPhase = 'VOLLEY';
    this.vfx.emitNamedExplosion('mega_launch', this.launcherX, LAUNCHER_Y, 84);
    this.vfx.triggerScreenShake(2.2);
    soundEngine.play('power_activate');
    this.emitHud();
  }

  // Activate one of the 4 active power-ups
  public activatePowerUp(powerId: PowerUpId): boolean {
    soundEngine.unlock();
    if (
      this.turnPhase === 'PAUSED' ||
      this.turnPhase === 'VICTORY' ||
      this.turnPhase === 'GAME_OVER' ||
      this.turnPhase === 'ROW_DESCENDING'
    ) {
      return false;
    }

    const level = this.powerLevels[powerId] ?? 1;

    if (powerId === 'black_hole') {
      if (this.activeBlackHole) return false;
      const aliveBricks = this.bricks.filter((b) => !b.markedDestroyed);
      if (aliveBricks.length === 0) return false;

      const stats = getBlackHoleStats(level);
      const padX = Math.min(stats.radius * 0.42, Math.max(36, (BOARD_RIGHT - BOARD_LEFT) * 0.1));
      const minX = BOARD_LEFT + padX;
      const maxX = Math.max(minX + 10, BOARD_RIGHT - padX);
      const minY = BOARD_TOP + 28;
      const maxY = Math.max(minY + 24, LAUNCHER_Y - 82);

      // Prefer a random brick away from the previous Void spot so placement stays varied & never wasted
      let pool = aliveBricks;
      if (this.lastBlackHolePos && aliveBricks.length > 1) {
        const far = aliveBricks.filter((b) => {
          const cx = b.x + b.width * 0.5;
          const cy = b.y + b.height * 0.5;
          return Math.hypot(cx - this.lastBlackHolePos!.x, cy - this.lastBlackHolePos!.y) >= 74;
        });
        if (far.length > 0) pool = far;
      }

      const anchor = pool[Math.floor(Math.random() * pool.length)];
      const anchorCx = anchor.x + anchor.width * 0.5;
      const anchorCy = anchor.y + anchor.height * 0.5;

      // Random jitter around the chosen brick, strictly staying within damage radius so at least 1 brick is ALWAYS hit
      const maxOffset = stats.radius * 0.62;
      const jitterAngle = Math.random() * Math.PI * 2;
      const jitterDist = Math.random() * maxOffset;
      let spawnX = Math.max(minX, Math.min(maxX, anchorCx + Math.cos(jitterAngle) * jitterDist));
      let spawnY = Math.max(minY, Math.min(maxY, anchorCy + Math.sin(jitterAngle) * jitterDist));

      if (Math.hypot(anchorCx - spawnX, anchorCy - spawnY) > stats.radius * 0.85) {
        spawnX = Math.max(BOARD_LEFT + 22, Math.min(BOARD_RIGHT - 22, anchorCx));
        spawnY = Math.max(BOARD_TOP + 22, Math.min(LAUNCHER_Y - 64, anchorCy));
      }

      this.lastBlackHolePos = { x: spawnX, y: spawnY };

      this.activeBlackHole = {
        x: spawnX,
        y: spawnY,
        radius: stats.radius,
        dps: stats.dps,
        duration: stats.duration,
        remainingTime: stats.duration,
        tickAccum: 0,
        rotation: 0,
      };
      this.vfx.emitNamedExplosion(
        'trial_crate',
        this.activeBlackHole.x,
        this.activeBlackHole.y,
        stats.radius * 0.78
      );
      soundEngine.play('power_activate');
      this.callbacks.onPowerUsed(powerId);
      this.emitHud();
      return true;
    }

    if (powerId === 'lightning') {
      const alive = this.bricks.filter((b) => !b.markedDestroyed);
      if (alive.length === 0) return false;
      const stats = getLightningStats(level);
      const baseDmg = getBallDamage(this.skinId, this.skinLevel) * stats.damageMultiplier;
      const sorted = [...alive].sort((a, b) => b.hp - a.hp);
      const targets = sorted.slice(0, Math.min(stats.jumps, sorted.length));

      let prevX = this.launcherX;
      let prevY = LAUNCHER_Y - 12;

      for (const brick of targets) {
        const bx = brick.x + brick.width / 2;
        const by = brick.y + brick.height / 2;
        this.vfx.emitLightningArc(prevX, prevY, bx, by, '#FACC15', 1.2);
        prevX = bx;
        prevY = by;

        if (Math.random() < stats.stunChance) {
          brick.stunnedTurns = Math.max(brick.stunnedTurns, 1);
        }
        this.damageBrick(brick, baseDmg, { source: 'lightning' });
      }
      soundEngine.play('lightning');
      this.vfx.triggerScreenShake(3);
      this.callbacks.onPowerUsed(powerId);
      this.cleanupDestroyedBricks();
      this.checkVictoryAfterInstantEffect();
      this.emitHud();
      return true;
    }

    if (powerId === 'nova_bomb') {
      const alive = this.bricks.filter((b) => !b.markedDestroyed);
      if (alive.length === 0) return false;
      const stats = getNovaStats(level);
      const baseDmg = getBallDamage(this.skinId, this.skinLevel) * stats.damageMultiplier;

      let bestBrick = alive[0];
      let bestScore = -1;
      for (const candidate of alive) {
        const cx = candidate.x + candidate.width / 2;
        const cy = candidate.y + candidate.height / 2;
        let clusterScore = candidate.isBoss ? 8 : 0;
        for (const other of alive) {
          const d = Math.hypot(
            other.x + other.width / 2 - cx,
            other.y + other.height / 2 - cy
          );
          if (d <= stats.cellRadius * CELL_WIDTH * 1.15) {
            clusterScore += 1;
          }
        }
        if (clusterScore > bestScore) {
          bestScore = clusterScore;
          bestBrick = candidate;
        }
      }

      const blastX = bestBrick.x + bestBrick.width / 2;
      const blastY = bestBrick.y + bestBrick.height / 2;
      const blastPixelRadius = stats.cellRadius * CELL_WIDTH;

      this.vfx.emitNamedExplosion('nova_bomb', blastX, blastY, blastPixelRadius * 0.85);
      this.vfx.triggerScreenShake(4);
      soundEngine.play('bomb');

      for (const brick of alive) {
        const bx = brick.x + brick.width / 2;
        const by = brick.y + brick.height / 2;
        if (Math.hypot(bx - blastX, by - blastY) <= blastPixelRadius) {
          this.damageBrick(brick, baseDmg, { source: 'nova' });
        }
      }

      const remaining = this.bricks.filter((b) => !b.markedDestroyed);
      for (let i = 0; i < stats.sparks && remaining.length > 0; i++) {
        const target = remaining[i % remaining.length];
        if (!target.markedDestroyed) {
          const tx = target.x + target.width / 2;
          const ty = target.y + target.height / 2;
          this.vfx.emitLightningArc(blastX, blastY, tx, ty, '#FB923C');
          this.damageBrick(target, baseDmg * 0.35, { source: 'nova' });
        }
      }

      this.callbacks.onPowerUsed(powerId);
      this.cleanupDestroyedBricks();
      this.checkVictoryAfterInstantEffect();
      this.emitHud();
      return true;
    }

    if (powerId === 'fireball') {
      if (this.fireballArmed) return false;
      const stats = getFireballStats(level);
      const inFlight = this.balls.filter((b) => !b.returned && !b.isFireball);
      if (
        this.singleShotsRemaining === 0 &&
        (this.turnPhase === 'VOLLEY' || this.turnPhase === 'LAUNCHING') &&
        inFlight.length > 0
      ) {
        for (let i = 0; i < Math.min(3, inFlight.length); i++) {
          inFlight[i].isFireball = true;
          inFlight[i].pierceRemaining = stats.pierceCount;
          inFlight[i].fireballTrailWidth = stats.trailWidth;
          inFlight[i].damage = Math.round(inFlight[i].damage * stats.damageMultiplier * 10) / 10;
        }
      } else {
        this.fireballArmed = true;
        this.fireballShotsLeft = 3;
      }
      this.vfx.emitNamedExplosion('fireball_ignite', this.launcherX, LAUNCHER_Y, 68);
      soundEngine.play('power_activate');
      this.callbacks.onPowerUsed(powerId);
      this.emitHud();
      return true;
    }

    return false;
  }

  private lastRafTime = performance.now();
  private idleSkip = false;
  private lastHudKey = '';

  private startLoop(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      const gap = now - this.lastRafTime;
      this.lastRafTime = now;
      // Idle board (READY) draws at about 30 FPS to reduce heat and throttling.
      this.idleSkip = this.turnPhase === 'READY' && !this.idleSkip;
      const t0 = performance.now();
      this.step(rawDt);
      const t1 = performance.now();
      if (!this.idleSkip) this.render();
      logFrame(now, gap, t1 - t0, performance.now() - t1, this.turnPhase);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private step(rawDt: number): void {
    if (this.turnPhase === 'PAUSED') return;

    this.elapsedTime += rawDt;
    this.orbSpin += rawDt * 1.15;

    if (this.modeBadgeTimer > 0) {
      this.modeBadgeTimer = Math.max(0, this.modeBadgeTimer - rawDt);
      if (this.modeBadgeTimer <= 0) {
        this.modeBadgeText = null;
      }
    }

    const simScale =
      this.turnPhase === 'LAUNCHING' || this.turnPhase === 'VOLLEY' ? this.speedMultiplier : 1;
    const dt = rawDt * simScale;

    // Smoothly retract & fade detached lingering trails
    for (let i = this.lingeringTrails.length - 1; i >= 0; i--) {
      const tr = this.lingeringTrails[i];
      tr.update(0, 0, rawDt, 2, 48);
      if (tr.isDone()) {
        this.lingeringTrails.splice(i, 1);
      }
    }

    // Update brick visual flash/scale timers & real-time Solar Scorch burn ticks
    for (const brick of this.bricks) {
      if (brick.flashTimer > 0) brick.flashTimer = Math.max(0, brick.flashTimer - rawDt);
      if (brick.hitScaleTimer > 0) brick.hitScaleTimer = Math.max(0, brick.hitScaleTimer - rawDt);
      if (!brick.markedDestroyed && brick.burnTimer > 0 && brick.burnDps > 0) {
        brick.burnTimer = Math.max(0, brick.burnTimer - dt);
        brick.burnTickAccum += dt;
        if (brick.burnTickAccum >= 0.5) {
          brick.burnTickAccum -= 0.5;
          const tickDmg = Math.max(0.5, Math.round(brick.burnDps * 0.5 * 10) / 10);
          this.damageBrick(brick, tickDmg, { source: 'burn' });
        }
      }
    }

    // Step specialized 48-orb sub-entities (Staccato Tap echoes, Magma Drops, Sparks, Aurora Wakes)
    this.stepOrbSubEntities(dt, rawDt);

    // Update pickup idle pulses
    for (const p of this.pickups) {
      p.pulsePhase += rawDt * 4.2;
    }

    // Update active Black Hole power-up
    this.updateBlackHole(dt);

    // Turn state execution
    if (this.turnPhase === 'LAUNCHING') {
      this.launchIntervalTimer -= dt;
      while (this.launchQueueRemaining > 0 && this.launchIntervalTimer <= 0) {
        this.spawnLaunchedBall(false);
        this.launchQueueRemaining--;
        this.launchIntervalTimer += LAUNCH_INTERVAL_SEC;
      }
      if (this.launchQueueRemaining <= 0) {
        if (this.singleShotsRemaining <= 0) {
          this.fireballArmed = false;
          this.fireballShotsLeft = 0;
        }
        this.turnPhase = 'VOLLEY';
      }
    }

    if (this.turnPhase === 'LAUNCHING' || this.turnPhase === 'VOLLEY') {
      if (this.isRecalling) {
        this.stepRecallingBalls(rawDt);
      } else {
        this.stepBalls(dt, rawDt);
        this.cleanupDestroyedBricks();

        if (this.bricks.length === 0) {
          this.triggerVictory();
          return;
        }

        if (
          this.turnPhase === 'VOLLEY' &&
          this.launchQueueRemaining <= 0 &&
          this.singleShotsRemaining <= 0 &&
          this.balls.every((b) => b.returned)
        ) {
          this.completeVolleyTurn();
        }
      }
    } else if (this.turnPhase === 'ROW_DESCENDING') {
      this.rowDropTimer += rawDt;
      const effectiveDuration = this.isShapeStage ? 0.28 : this.rowDropDuration;
      const t = Math.min(1, this.rowDropTimer / effectiveDuration);

      if (this.isShapeStage) {
        // Shape levels move strictly straight down 1 row with zero sideways shift
        const easeDown = 1 - Math.pow(1 - t, 3);
        for (const b of this.bricks) {
          b.x = b.startX;
          b.y = b.startY + (b.targetY - b.startY) * easeDown;
        }
        for (const p of this.pickups) {
          p.x = p.startX;
          p.y = p.startY + (p.targetY - p.startY) * easeDown;
        }
      } else {
        const dropSplit = 0.48;
        if (t <= dropSplit) {
          // Stage 1: Bricks & pickups visibly drop straight down 1 step first
          const td = t / dropSplit;
          const easeDown = 1 - Math.pow(1 - td, 3);
          for (const b of this.bricks) {
            b.x = b.startX;
            b.y = b.startY + (b.targetY - b.startY) * easeDown;
          }
          for (const p of this.pickups) {
            p.x = p.startX;
            p.y = p.startY + (p.targetY - p.startY) * easeDown;
          }
        } else {
          // Stage 2: After stepping down, bricks & pickups visibly glide sideways into their new column
          const ts = (t - dropSplit) / (1 - dropSplit);
          const easeSide = ts < 0.5 ? 4 * ts * ts * ts : 1 - Math.pow(-2 * ts + 2, 3) / 2;
          for (const b of this.bricks) {
            b.x = b.startX + (b.targetX - b.startX) * easeSide;
            b.y = b.targetY;
          }
          for (const p of this.pickups) {
            p.x = p.startX + (p.targetX - p.startX) * easeSide;
            p.y = p.targetY;
          }
        }
      }

      if (t >= 1) {
        for (const b of this.bricks) {
          b.x = b.targetX;
          b.y = b.targetY;
        }
        for (const p of this.pickups) {
          p.x = p.targetX;
          p.y = p.targetY;
        }
        this.finishRowDescent();
      }
    }

    const dangerActive = this.isDangerActive();
    this.vfx.update(rawDt, dangerActive);

    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private resolveEffectiveSkinId(skinId: BallSkinId): BallSkinId {
    if (skinId === 'kaleido_orb') {
      return this.previousTurnOrbId !== 'kaleido_orb' ? this.previousTurnOrbId : DEFAULT_BALL_ID;
    }
    return skinId;
  }

  private createBallBase(overrides: Partial<Ball> & {
    x: number;
    y: number;
    vx: number;
    vy: number;
    speed: number;
    baseSpeed: number;
    damage: number;
    effectiveSkinId: BallSkinId;
    trail: BallTrail;
  }): Ball {
    return {
      id: this.nextEntityId.current++,
      volleyIndex: 0,
      radius: BALL_COLLISION_RADIUS,
      visualRadius: BALL_VISUAL_RADIUS,
      returned: false,
      pierceRemaining: 0,
      isFireball: false,
      fireballTrailWidth: 10,
      isMega: false,
      megaCount: 1,
      megaPower: 0,
      megaMaxPower: 0,
      isMiniBall: false,
      isTwinSplit: false,
      hasSplit: false,
      doubled: false,
      drillingToTop: false,
      orbitActive: false,
      orbitAngle: 0,
      orbitProgress: 0,
      orbitRadius: 122,
      orbitFinished: true,
      squashX: 0,
      squashY: 0,
      squashVx: 0,
      squashVy: -3.2,
      bounceCount: 0,
      brickHitCount: 0,
      wallBounceCount: 0,
      consecHitsBeforeWall: 0,
      straightDist: 0,
      flareBoostUsed: false,
      flareCharged: false,
      justBouncedWall: false,
      phaseUsed: false,
      overPenUsed: false,
      cornerFreeLeft: 0,
      polarity: 'cool',
      floorBounceUsed: false,
      warpLeft: 0,
      overkillCarry: 0,
      emberDropped: false,
      synthWaveUsed: false,
      pulseTimer: 0,
      minesDropped: 0,
      mineTimer: 0.22,
      wakeTimer: 0,
      speedBoostTimer: 0,
      maxLifetime: 0,
      lifeElapsed: 0,
      tiltSign: 1,
      slideRemaining: 0,
      deepTideHitsLeft: 0,
      lastHitBrickId: -1,
      lastHitCooldown: 0,
      stuckTimer: 0,
      ...overrides,
    };
  }

  private cloneBallForMultiplier(ball: Ball): Ball {
    const rot = rotateVelocity(ball.vx, ball.vy, 0.35);
    const mag = Math.hypot(rot.vx, rot.vy) || 1;
    const vx = (rot.vx / mag) * ball.speed;
    const vy = (rot.vy / mag) * ball.speed;
    const newTrail = new BallTrail(this.trailStyleId);
    newTrail.update(ball.x, ball.y, 0.001, 1, 120);

    const cloned = {} as Record<string, unknown>;
    for (const [key, val] of Object.entries(ball as unknown as Record<string, unknown>)) {
      if (key === 'trail') continue;
      if (Array.isArray(val)) {
        cloned[key] = val.slice();
      } else if (val instanceof Set) {
        cloned[key] = new Set(val);
      } else if (val instanceof Map) {
        cloned[key] = new Map(val);
      } else {
        cloned[key] = val;
      }
    }

    return {
      ...(cloned as unknown as Ball),
      id: this.nextEntityId.current++,
      vx,
      vy,
      trail: newTrail,
      doubled: true,
    };
  }

  private spawnLaunchedBall(manualSingle = false, isMega = false, megaCount = 1): void {
    const idx = this.launchedIndexCounter++;
    const activeId = this.activeSkinId;
    const effId = this.resolveEffectiveSkinId(activeId);
    const rawBaseSpeed = getBallSpeed(activeId, this.skinLevel);
    const baseDmg = getBallDamage(activeId, this.skinLevel);
    const fbStats = getFireballStats(this.powerLevels.fireball);
    const isFireball = this.fireballArmed && this.fireballShotsLeft > 0;
    if (isFireball) {
      this.fireballShotsLeft--;
      if (this.fireballShotsLeft <= 0) {
        this.fireballArmed = false;
      }
    }

    // Per-orb launch speed scaling (Swift Quicksilver: +20% 1x1, +30% Mega)
    let launchSpeed = isMega ? rawBaseSpeed * 0.94 : rawBaseSpeed;
    if (effId === 'mercury') {
      launchSpeed = isMega ? rawBaseSpeed * 1.3 : rawBaseSpeed * 1.2;
    }

    // Per-orb radius scaling (Heavy Giant: +25% 1x1, +45% Mega)
    let radius = isMega ? BALL_COLLISION_RADIUS * 1.24 : BALL_COLLISION_RADIUS;
    let visualRadius = isMega ? BALL_VISUAL_RADIUS * 1.48 : BALL_VISUAL_RADIUS;
    if (effId === 'jupiter') {
      radius = isMega ? BALL_COLLISION_RADIUS * 1.45 : BALL_COLLISION_RADIUS * 1.25;
      visualRadius = isMega ? BALL_VISUAL_RADIUS * 1.72 : BALL_VISUAL_RADIUS * 1.16;
    }

    // Calculate Mega xN power pool (+ Mana Siphon bonus stacks + Zen Balance 1.2x)
    const bonusMegaStacks = isMega ? this.nextTurnTempMegaPower : 0;
    if (isMega && this.nextTurnTempMegaPower > 0) {
      this.nextTurnTempMegaPower = 0;
    }
    const basePool = Math.round((megaCount + bonusMegaStacks) * baseDmg * 10) / 10;
    const zenMult = isMega && effId === 'monochrome_rim' ? 1.2 : 1;
    const fbMult = isFireball ? fbStats.damageMultiplier : 1;
    const megaPool = isMega ? Math.round(basePool * zenMult * fbMult * 10) / 10 : 0;
    const singleDmg = Math.round(baseDmg * fbMult * 10) / 10;

    const trail = new BallTrail(this.activeTrailStyleId);
    trail.update(this.launcherX, LAUNCHER_Y, 0.001, 1, 120);

    const ball = this.createBallBase({
      volleyIndex: idx,
      effectiveSkinId: effId,
      x: this.launcherX,
      y: LAUNCHER_Y,
      vx: Math.cos(this.aimAngle) * launchSpeed,
      vy: Math.sin(this.aimAngle) * launchSpeed,
      radius,
      visualRadius,
      baseSpeed: launchSpeed,
      speed: launchSpeed,
      damage: isMega ? megaPool : singleDmg,
      pierceRemaining: isFireball ? fbStats.pierceCount : 0,
      isFireball,
      fireballTrailWidth: isFireball ? fbStats.trailWidth : isMega ? 18 : 10,
      isMega,
      megaCount: megaCount + bonusMegaStacks,
      megaPower: megaPool,
      megaMaxPower: megaPool,
      trail,
      cornerFreeLeft: isMega && effId === 'sunset_plasma' ? 3 : 0,
      warpLeft: effId === 'starburst_tunnel' ? (isMega ? 2 : 1) : 0,
      slideRemaining: effId === 'liquid_marble' ? (isMega ? 2 : 1) : 0,
      deepTideHitsLeft: effId === 'neptune' ? (isMega ? 2 : 1) : 0,
      polarity: idx % 2 === 0 ? 'cool' : 'warm',
    });

    this.balls.push(ball);
    if (manualSingle || idx % 3 === 0) {
      soundEngine.play('launch', isMega ? 0.78 : 1 + Math.min(0.25, idx * 0.018));
    }
  }

  private spawnMiniPearls(ball: Ball, originX: number, originY: number): void {
    const activeMiniCount = this.balls.filter((b) => !b.returned && b.isMiniBall).length;
    const allowed = Math.max(0, Math.min(2, 24 - activeMiniCount));
    if (allowed <= 0) return;

    const baseAngle = Math.atan2(ball.vy, ball.vx);
    const speed = ball.baseSpeed * 1.04;
    for (let i = 0; i < allowed; i++) {
      const offset = (i === 0 ? -1 : 1) * 0.42;
      const angle = baseAngle + offset;
      const trail = new BallTrail(this.activeTrailStyleId);
      trail.update(originX, originY, 0.001, 1.4, 42);
      this.balls.push(
        this.createBallBase({
          volleyIndex: 999,
          effectiveSkinId: ball.effectiveSkinId,
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: BALL_COLLISION_RADIUS * 0.68,
          visualRadius: BALL_VISUAL_RADIUS * 0.68,
          baseSpeed: speed,
          speed,
          damage: 1,
          isMiniBall: true,
          hasSplit: true,
          maxLifetime: 3,
          trail,
          lastHitCooldown: 0.05,
        })
      );
    }
  }

  private spawnTwinMegaOrb(parent: Ball, originX: number, originY: number, halfPower: number): void {
    const baseAngle = Math.atan2(parent.vy, parent.vx);
    const deg25 = (25 * Math.PI) / 180;
    // Deflect parent -25 deg and spawn twin at +25 deg
    const pAngle = baseAngle - deg25;
    parent.vx = Math.cos(pAngle) * parent.speed;
    parent.vy = Math.sin(pAngle) * parent.speed;
    parent.megaPower = halfPower;
    parent.megaMaxPower = halfPower;
    parent.isTwinSplit = true;
    parent.hasSplit = true;

    const tAngle = baseAngle + deg25;
    const trail = new BallTrail(this.activeTrailStyleId);
    trail.update(originX, originY, 0.001, 1.2, 60);
    this.balls.push(
      this.createBallBase({
        volleyIndex: parent.volleyIndex,
        effectiveSkinId: parent.effectiveSkinId,
        x: originX,
        y: originY,
        vx: Math.cos(tAngle) * parent.speed,
        vy: Math.sin(tAngle) * parent.speed,
        radius: parent.radius * 0.88,
        visualRadius: parent.visualRadius * 0.88,
        baseSpeed: parent.baseSpeed,
        speed: parent.speed,
        damage: halfPower,
        isMega: true,
        isTwinSplit: true,
        hasSplit: true,
        megaCount: Math.max(1, Math.round(parent.megaCount * 0.5)),
        megaPower: halfPower,
        megaMaxPower: halfPower,
        trail,
        lastHitBrickId: parent.lastHitBrickId,
        lastHitCooldown: 0.06,
      })
    );
  }

  private spawnPrismSparks(cx: number, cy: number, count: number, dmg: number, color: string): void {
    const speed = 420;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count + 0.3;
      this.miniSparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        dmg,
        life: 0.28,
        maxLife: 0.28,
        color,
      });
    }
  }

  private stepOrbSubEntities(dt: number, rawDt: number): void {
    // 1. Staccato Tap delayed echo strikes
    for (let i = this.delayedStrikes.length - 1; i >= 0; i--) {
      const ds = this.delayedStrikes[i];
      ds.timer -= dt;
      if (ds.timer <= 0) {
        this.delayedStrikes.splice(i, 1);
        const target = this.bricks.find((b) => b.id === ds.brickId && !b.markedDestroyed);
        if (target) {
          this.damageBrick(target, ds.dmg, { source: 'echo' });
        }
      }
    }

    // 2. Magma Drip falling embers & heavy globs
    for (let i = this.emberDrops.length - 1; i >= 0; i--) {
      const drop = this.emberDrops[i];
      drop.y += drop.vy * dt;
      if (drop.y > LAUNCHER_Y) {
        this.emberDrops.splice(i, 1);
        continue;
      }
      let hit = false;
      for (const brick of this.bricks) {
        if (brick.markedDestroyed) continue;
        if (
          drop.x >= brick.x - drop.radius &&
          drop.x <= brick.x + brick.width + drop.radius &&
          drop.y >= brick.y - drop.radius &&
          drop.y <= brick.y + brick.height + drop.radius
        ) {
          this.damageBrick(brick, drop.dmg, { source: 'magma' });
          hit = true;
          break;
        }
      }
      if (hit) {
        this.emberDrops.splice(i, 1);
      }
    }

    // 3. Prism Burst short radial sparks
    for (let i = this.miniSparks.length - 1; i >= 0; i--) {
      const sp = this.miniSparks[i];
      sp.life -= dt;
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      if (
        sp.life <= 0 ||
        sp.x < BOARD_LEFT ||
        sp.x > BOARD_RIGHT ||
        sp.y < BOARD_TOP ||
        sp.y > BOARD_BOTTOM
      ) {
        this.miniSparks.splice(i, 1);
        continue;
      }
      let hit = false;
      for (const brick of this.bricks) {
        if (brick.markedDestroyed) continue;
        if (
          sp.x >= brick.x &&
          sp.x <= brick.x + brick.width &&
          sp.y >= brick.y &&
          sp.y <= brick.y + brick.height
        ) {
          this.damageBrick(brick, sp.dmg, { source: 'spark' });
          hit = true;
          break;
        }
      }
      if (hit) {
        this.miniSparks.splice(i, 1);
      }
    }

    // 4. Aurora Veil glowing wakes (speed boost in 1x1, 1 chip dmg/sec to touching bricks in Mega)
    for (let i = this.auroraWakes.length - 1; i >= 0; i--) {
      const wk = this.auroraWakes[i];
      wk.life -= dt;
      if (wk.life <= 0) {
        this.auroraWakes.splice(i, 1);
        continue;
      }
      if (wk.isMega) {
        wk.tickTimer += dt;
        if (wk.tickTimer >= 0.5) {
          wk.tickTimer -= 0.5;
          for (const brick of this.bricks) {
            if (brick.markedDestroyed) continue;
            const cx = Math.max(brick.x, Math.min(wk.x, brick.x + brick.width));
            const cy = Math.max(brick.y, Math.min(wk.y, brick.y + brick.height));
            if (Math.hypot(wk.x - cx, wk.y - cy) <= 18) {
              this.damageBrick(brick, 0.5, { source: 'aurora' });
            }
          }
        }
      }
    }

    // 5. Stardust Halo mines pulse animation & direct contact check
    for (const m of this.stardustMines) {
      m.pulse += rawDt * 6;
    }
  }

  private detonateStardustMinesOnOverlap(): void {
    if (this.stardustMines.length === 0) return;
    for (let i = this.stardustMines.length - 1; i >= 0; i--) {
      const mine = this.stardustMines[i];
      let triggered = false;
      for (const brick of this.bricks) {
        if (brick.markedDestroyed) continue;
        const cx = Math.max(brick.x, Math.min(mine.x, brick.x + brick.width));
        const cy = Math.max(brick.y, Math.min(mine.y, brick.y + brick.height));
        if (Math.hypot(mine.x - cx, mine.y - cy) <= mine.radius + 4) {
          triggered = true;
          this.damageBrick(brick, mine.dmg, { source: 'mine' });
        }
      }
      if (triggered) {
        this.vfx.emitExplosionShockwave(mine.x, mine.y, '#F8FAFC', 36);
        soundEngine.play('bomb');
        this.stardustMines.splice(i, 1);
      }
    }
  }

  private triggerSquash(ball: Ball, nx: number, ny: number): void {
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    if (ax >= ay) {
      ball.squashVx = Math.min(6.8, ball.squashVx + 4.8);
    } else {
      ball.squashVy = Math.min(6.8, ball.squashVy + 4.8);
    }
  }

  private applyWallBounceOrbRules(ball: Ball, wall: 'left' | 'right' | 'top'): void {
    const id = ball.effectiveSkinId;
    ball.wallBounceCount++;
    ball.consecHitsBeforeWall = 0;
    ball.straightDist = 0;
    ball.justBouncedWall = true;

    // Dual Polarity flips cool/warm every bounce
    if (id === 'dual_polarity') {
      ball.polarity = ball.polarity === 'cool' ? 'warm' : 'cool';
    }

    // Solar Flare (Flare Tip)
    if (id === 'solar_flare') {
      if (!ball.isMega && ball.wallBounceCount % 4 === 0) {
        ball.flareCharged = true;
      } else if (ball.isMega && !ball.flareBoostUsed && ball.wallBounceCount % 2 === 0) {
        ball.flareBoostUsed = true;
        const gain = Math.max(1, Math.round(ball.megaPower * 0.2 * 10) / 10);
        ball.megaPower += gain;
      }
    }

    // Mars (Red Dust Ricochet) on side walls
    if (id === 'mars' && (wall === 'left' || wall === 'right')) {
      if (!ball.isMega) {
        // 10 degrees steeper downward
        const rad = (10 * Math.PI) / 180;
        const sign = wall === 'left' ? 1 : -1;
        const rot = rotateVelocity(ball.vx, ball.vy, sign * rad);
        const mag = Math.hypot(rot.vx, rot.vy) || 1;
        ball.vx = (rot.vx / mag) * ball.speed;
        ball.vy = (rot.vy / mag) * ball.speed;
      } else {
        // Snap directly toward the lowest brick in the nearest column
        let target: Brick | null = null;
        let bestColDist = Infinity;
        let bestRow = -1;
        for (const b of this.bricks) {
          if (b.markedDestroyed) continue;
          const bx = b.x + b.width / 2;
          const colDist = Math.abs(bx - ball.x);
          const bRow = b.row + b.rowSpan - 1;
          if (colDist < bestColDist - 12 || (Math.abs(colDist - bestColDist) <= 12 && bRow > bestRow)) {
            bestColDist = colDist;
            bestRow = bRow;
            target = b;
          }
        }
        if (target) {
          const tx = target.x + target.width / 2 - ball.x;
          const ty = target.y + target.height / 2 - ball.y;
          const mag = Math.hypot(tx, ty) || 1;
          ball.vx = (tx / mag) * ball.speed;
          ball.vy = (ty / mag) * ball.speed;
        }
      }
    }

    // Swift Quicksilver Mega: 15% tighter rebound angles
    if (id === 'mercury' && ball.isMega) {
      if (wall === 'left' || wall === 'right') {
        ball.vy *= 0.85;
      } else {
        ball.vx *= 0.85;
      }
      const mag = Math.hypot(ball.vx, ball.vy) || 1;
      ball.vx = (ball.vx / mag) * ball.speed;
      ball.vy = (ball.vy / mag) * ball.speed;
    }

    // Tilted Axis (Uranus): ±12° in 1x1, ±18° in Mega
    if (id === 'uranus') {
      const deg = ball.isMega ? 18 : 12;
      const rot = rotateVelocity(ball.vx, ball.vy, (ball.tiltSign * deg * Math.PI) / 180);
      ball.tiltSign = -ball.tiltSign;
      const mag = Math.hypot(rot.vx, rot.vy) || 1;
      ball.vx = (rot.vx / mag) * ball.speed;
      ball.vy = (rot.vy / mag) * ball.speed;
    }

    // Grid Lock (Iridescent Lattice): snap to crisp 45° diagonals
    if (id === 'iridescent_lattice') {
      const snapped = snapVelocityTo45(ball.vx, ball.vy, ball.speed);
      ball.vx = snapped.vx;
      ball.vy = snapped.vy;
    }

    // Tailwind (Emerald Wind) Mega: +15% speed per bounce (max +60%)
    if (id === 'emerald_wind' && ball.isMega) {
      const maxSpd = ball.baseSpeed * 1.6;
      ball.speed = Math.min(maxSpd, ball.baseSpeed * (1 + ball.bounceCount * 0.15));
      const mag = Math.hypot(ball.vx, ball.vy) || 1;
      ball.vx = (ball.vx / mag) * ball.speed;
      ball.vy = (ball.vy / mag) * ball.speed;
    }
  }

  private triggerStaticChargeFloorBeam(ball: Ball): void {
    // Find lowest brick in this ball's column
    let target: Brick | null = null;
    let lowestY = -Infinity;
    for (const b of this.bricks) {
      if (b.markedDestroyed) continue;
      if (ball.x >= b.x - 16 && ball.x <= b.x + b.width + 16) {
        const by = b.y + b.height;
        if (by > lowestY) {
          lowestY = by;
          target = b;
        }
      }
    }
    if (!target) {
      // Fallback: lowest brick closest horizontally
      let bestDist = Infinity;
      for (const b of this.bricks) {
        if (b.markedDestroyed) continue;
        const dist = Math.abs(b.x + b.width / 2 - ball.x);
        if (dist < bestDist) {
          bestDist = dist;
          target = b;
        }
      }
    }
    if (!target) return;

    const tx = target.x + target.width / 2;
    const ty = target.y + target.height / 2;
    const dmg = ball.isMega
      ? Math.max(2, Math.round(ball.megaMaxPower * 0.3 * 10) / 10)
      : 2;
    this.vfx.emitLaserBeam(ball.x, LAUNCHER_Y, tx, ty, '#38BDF8', 'crosshair');
    soundEngine.play('lightning');
    this.damageBrick(target, dmg, { source: 'static_charge' });
  }

  private stepBalls(dt: number, rawDt: number): void {
    let inFlightCount = 0;
    for (const b of this.balls) {
      if (!b.returned) inFlightCount++;
    }
    const densityScale = inFlightCount <= 4 ? 1 : inFlightCount <= 14 ? 1.8 : 3.2;
    const maxParts = inFlightCount <= 4 ? 150 : inFlightCount <= 14 ? 65 : 32;

    for (const ball of this.balls) {
      if (ball.returned) continue;

      const activeId = this.activeSkinId;
      const effId = ball.effectiveSkinId;

      // Timed mini-pearls (Nacre Split 3s lifetime)
      if (ball.maxLifetime > 0) {
        ball.lifeElapsed += dt;
        if (ball.lifeElapsed >= ball.maxLifetime) {
          ball.returned = true;
          this.detachTrail(ball.trail);
          continue;
        }
      }

      // Pulse Rhythm timer
      ball.pulseTimer += dt;

      // Damped harmonic spring for juicy squash & stretch on impacts
      ball.squashVx += (-420 * ball.squashX - 15 * ball.squashVx) * rawDt;
      ball.squashX += ball.squashVx * rawDt;
      ball.squashVy += (-420 * ball.squashY - 15 * ball.squashVy) * rawDt;
      ball.squashY += ball.squashVy * rawDt;

      if (ball.lastHitCooldown > 0) {
        ball.lastHitCooldown = Math.max(0, ball.lastHitCooldown - dt);
        if (ball.lastHitCooldown <= 0) ball.lastHitBrickId = -1;
      }

      // Aurora Veil wake emission & speed-boost check for other orbs
      if (effId === 'emerald_aurora') {
        ball.wakeTimer -= dt;
        if (ball.wakeTimer <= 0) {
          ball.wakeTimer = ball.isMega ? 0.08 : 0.14;
          if (this.auroraWakes.length < 48) {
            this.auroraWakes.push({
              x: ball.x,
              y: ball.y,
              life: ball.isMega ? 2.5 : 1.0,
              maxLife: ball.isMega ? 2.5 : 1.0,
              isMega: ball.isMega,
              tickTimer: 0,
            });
          }
        }
      }
      if (!ball.isMega && effId !== 'monochrome_rim' && this.auroraWakes.length > 0) {
        for (const wk of this.auroraWakes) {
          if (!wk.isMega && Math.hypot(ball.x - wk.x, ball.y - wk.y) <= 22) {
            ball.speedBoostTimer = 0.25;
            break;
          }
        }
      }
      if (ball.speedBoostTimer > 0) {
        ball.speedBoostTimer = Math.max(0, ball.speedBoostTimer - dt);
      }

      // Stardust Halo mine dropping along path (2 in 1x1, 4 in Mega)
      if (effId === 'white_ring') {
        const maxMines = ball.isMega ? 4 : 2;
        if (ball.minesDropped < maxMines && ball.y < LAUNCHER_Y - 55) {
          ball.mineTimer -= dt;
          if (ball.mineTimer <= 0) {
            ball.mineTimer = ball.isMega ? 0.28 : 0.36;
            ball.minesDropped++;
            if (this.stardustMines.length < 24) {
              this.stardustMines.push({
                x: ball.x,
                y: ball.y,
                dmg: ball.isMega ? 2 : 1,
                radius: ball.isMega ? 14 : 11,
                pulse: 0,
              });
            }
          }
        }
      }

      // Terra Anchor (Earth): +15% downward gravity curve in 1x1, +25% in Mega
      if (effId === 'earth') {
        const grav = ball.isMega ? 310 : 185;
        ball.vy += grav * dt;
        const mag = Math.hypot(ball.vx, ball.vy) || 1;
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;
      }

      // Void Tether (Radial Tendril): pulls nearby +1 orbs & G coins within 1.5 tiles (1x1) or 2.5 tiles (Mega)
      if (effId === 'radial_tendril') {
        const tetherR = CELL_WIDTH * (ball.isMega ? 2.5 : 1.5);
        for (const p of this.pickups) {
          if (p.collected || (p.type !== 'plus_ball' && p.type !== 'coin')) continue;
          const dxp = ball.x - p.x;
          const dyp = ball.y - p.y;
          const d = Math.hypot(dxp, dyp);
          if (d < tetherR && d > 2) {
            const pullStep = (ball.isMega ? 300 : 220) * dt;
            p.x += (dxp / d) * pullStep;
            p.y += (dyp / d) * pullStep;
            p.targetY = p.y;
          }
        }
      }

      // Deep Tide (Neptune): slows 15% (1x1) / 25% (Mega) inside tight brick pockets
      let currentSpeed = ball.speed;
      if (effId === 'neptune') {
        let nearby = 0;
        const pocketR = CELL_WIDTH * 1.65;
        for (const b of this.bricks) {
          if (b.markedDestroyed) continue;
          if (Math.hypot(b.x + b.width / 2 - ball.x, b.y + b.height / 2 - ball.y) <= pocketR) {
            nearby++;
            if (nearby >= 2) break;
          }
        }
        if (nearby >= 2) {
          currentSpeed = ball.speed * (ball.isMega ? 0.75 : 0.85);
        }
      } else if (ball.speedBoostTimer > 0 && effId !== 'monochrome_rim') {
        currentSpeed = ball.speed * 1.25;
      }

      // Active Power: Black Hole gravitational pull on balls (Zen Balance is immune!)
      if (this.activeBlackHole && effId !== 'monochrome_rim') {
        const dx = this.activeBlackHole.x - ball.x;
        const dy = this.activeBlackHole.y - ball.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 10 && dist < this.activeBlackHole.radius * 1.45) {
          const pull = 240 * dt;
          ball.vx += (dx / dist) * pull;
          ball.vy += (dy / dist) * pull;
          const mag = Math.hypot(ball.vx, ball.vy) || 1;
          ball.vx = (ball.vx / mag) * ball.speed;
          ball.vy = (ball.vy / mag) * ball.speed;
        }
      }

      // Anti-stuck: prevent infinite flat horizontal bouncing
      if (Math.abs(ball.vy) < ball.speed * 0.12) {
        ball.stuckTimer += dt;
        if (ball.stuckTimer > 0.35) {
          ball.vy += (ball.vy >= 0 ? 1 : -1) * ball.speed * 0.16;
          const mag = Math.hypot(ball.vx, ball.vy) || 1;
          ball.vx = (ball.vx / mag) * ball.speed;
          ball.vy = (ball.vy / mag) * ball.speed;
          ball.stuckTimer = 0;
        }
      } else {
        ball.stuckTimer = Math.max(0, ball.stuckTimer - dt);
      }

      // Sub-stepped swept integration to prevent tunneling at high speed
      const speedRatio = currentSpeed / Math.max(1, ball.speed);
      const stepDist = currentSpeed * dt;
      const subSteps = Math.max(1, Math.min(10, Math.ceil(stepDist / 4.5)));
      const subDt = (dt / subSteps) * speedRatio;

      for (let s = 0; s < subSteps; s++) {
        const prevX = ball.x;
        const prevY = ball.y;
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;
        ball.straightDist += Math.hypot(ball.x - prevX, ball.y - prevY);

        // Left wall (or Warp Tunnel teleport to Right wall!)
        if (ball.x - ball.radius < BOARD_LEFT) {
          if (effId === 'starburst_tunnel' && ball.warpLeft > 0) {
            ball.warpLeft--;
            ball.x = BOARD_RIGHT - ball.radius - 2;
            ball.trail.recordCorner(BOARD_LEFT + ball.radius, ball.y);
            soundEngine.play('power_activate');
          } else {
            ball.x = BOARD_LEFT + ball.radius;
            ball.vx = Math.abs(ball.vx);
            ball.bounceCount++;
            this.triggerSquash(ball, 1, 0);
            ball.trail.recordCorner(ball.x, ball.y);
            this.applyWallBounceOrbRules(ball, 'left');
            if (inFlightCount <= 16 || ball.volleyIndex % 3 === 0) {
              this.vfx.emitOrbImpact(BOARD_LEFT + 2, ball.y, 1, 0, activeId, 4);
            }
            soundEngine.play('wall_bounce');
          }
        }
        // Right wall (or Warp Tunnel teleport to Left wall!)
        if (ball.x + ball.radius > BOARD_RIGHT) {
          if (effId === 'starburst_tunnel' && ball.warpLeft > 0) {
            ball.warpLeft--;
            ball.x = BOARD_LEFT + ball.radius + 2;
            ball.trail.recordCorner(BOARD_RIGHT - ball.radius, ball.y);
            soundEngine.play('power_activate');
          } else {
            ball.x = BOARD_RIGHT - ball.radius;
            ball.vx = -Math.abs(ball.vx);
            ball.bounceCount++;
            this.triggerSquash(ball, -1, 0);
            ball.trail.recordCorner(ball.x, ball.y);
            this.applyWallBounceOrbRules(ball, 'right');
            if (inFlightCount <= 16 || ball.volleyIndex % 3 === 0) {
              this.vfx.emitOrbImpact(BOARD_RIGHT - 2, ball.y, -1, 0, activeId, 4);
            }
            soundEngine.play('wall_bounce');
          }
        }
        // Top ceiling
        if (ball.y - ball.radius < BOARD_TOP) {
          ball.y = BOARD_TOP + ball.radius;
          ball.vy = Math.abs(ball.vy);
          ball.bounceCount++;
          this.triggerSquash(ball, 0, 1);
          ball.trail.recordCorner(ball.x, ball.y);
          this.applyWallBounceOrbRules(ball, 'top');
          if (inFlightCount <= 16 || ball.volleyIndex % 3 === 0) {
            this.vfx.emitOrbImpact(ball.x, BOARD_TOP + 2, 0, 1, activeId, 4);
          }
          soundEngine.play('wall_bounce');
        }
        // Bottom return line (Alloy Ricochet floor bounce & Static Charge upward beam!)
        if (ball.y >= LAUNCHER_Y && ball.vy > 0) {
          // Alloy Ricochet (Cobalt Mercury) bounces off floor once per volley
          const canFloorBounce =
            effId === 'cobalt_mercury' &&
            !ball.floorBounceUsed &&
            (!ball.isMega || ball.megaPower >= ball.megaMaxPower * 0.25);

          if (canFloorBounce) {
            ball.floorBounceUsed = true;
            ball.y = LAUNCHER_Y - 2;
            ball.vy = -Math.abs(ball.vy);
            ball.bounceCount++;
            this.triggerSquash(ball, 0, -1);
            ball.trail.recordCorner(ball.x, ball.y);
            soundEngine.play('wall_bounce');
          } else {
            // Static Charge (Electric Core) fires vertical upward spark/beam on floor touch
            if (effId === 'electric_core' && (!ball.isMega || ball.megaPower > 0)) {
              this.triggerStaticChargeFloorBeam(ball);
            }
            // Prism Burst Mega detonates into 5 radial prismatic sparks at the end of its run
            if (ball.isMega && effId === 'prismatic_firework') {
              this.spawnPrismSparks(ball.x, LAUNCHER_Y - 12, 5, 2, '#F472B6');
              soundEngine.play('bomb');
            }

            ball.returned = true;
            ball.y = LAUNCHER_Y;
            ball.trail.recordCorner(ball.x, LAUNCHER_Y);
            this.detachTrail(ball.trail);
            if (!ball.isMiniBall && this.nextLauncherX === null) {
              this.nextLauncherX = Math.max(
                this.getMinLauncherX(),
                Math.min(BOARD_RIGHT - 26, ball.x)
              );
            }
            ball.x = this.nextLauncherX ?? this.launcherX;
            if (!ball.isMiniBall) {
              soundEngine.play('ball_return');
            }
            break;
          }
        }

        // Pickups collision
        this.checkPickupCollisions(ball);

        // Brick collision (1 resolved collision per sub-step)
        this.checkBrickCollisions(ball, inFlightCount);
        if (ball.returned) break;
      }

      // Advance dynamic back trail behind ball
      if (!ball.returned) {
        ball.trail.update(ball.x, ball.y, dt, densityScale, maxParts);
      }
    }
  }

  private checkPickupCollisions(ball: Ball): void {
    for (const p of this.pickups) {
      if (p.collected) continue;
      const dist = Math.hypot(ball.x - p.x, ball.y - p.y);

      if (p.type === 'laser_crosshair') {
        let overlapSet = this.crosshairOverlapMap.get(p.id);
        if (dist <= ball.radius + p.radius) {
          if (!overlapSet) {
            overlapSet = new Set<number>();
            this.crosshairOverlapMap.set(p.id, overlapSet);
          }
          if (!overlapSet.has(ball.id)) {
            overlapSet.add(ball.id);
            p.triggeredThisTurn = true;
            this.triggerLaserCrosshair(p);
          }
        } else if (overlapSet && dist > ball.radius + p.radius + 3) {
          overlapSet.delete(ball.id);
        }
        continue;
      }

      if (dist > ball.radius + p.radius) continue;

      if (p.type === 'plus_ball') {
        p.collected = true;
        this.nextTurnExtraBalls += p.value;
        soundEngine.play('coin');
        this.vfx.emitPopup(p.x, p.y - 6, `+${p.value} ORB`, '#34D399', true);
      } else if (p.type === 'coin') {
        p.collected = true;
        const coinGain = Math.max(10, p.value);
        this.stageCoins += coinGain;
        this.callbacks.onGridCoinCollected(coinGain);
        soundEngine.play('coin');
        this.vfx.emitPopup(p.x, p.y - 6, `+${coinGain}G`, '#FACC15', true);
      } else if (p.type === 'multiplier') {
        if (this.isRecalling || ball.doubled || ball.isMiniBall) continue;
        let activeBallsOnScreen = 0;
        for (const b of this.balls) {
          if (!b.returned) activeBallsOnScreen++;
        }
        if (activeBallsOnScreen >= 100) continue;

        // Create ONE extra orb of the exact same N (including Mega orbs of the exact same N), never doubling N
        ball.doubled = true;
        const copy = this.cloneBallForMultiplier(ball);
        this.balls.push(copy);

        if (!p.triggeredThisTurn) {
          p.triggeredThisTurn = true;
          soundEngine.play('turn_ready');
        }
      } else if (p.type === 'cryo_orb') {
        p.collected = true;
        this.triggerCryoOrb(p);
      } else if (p.type === 'rescue_orb') {
        p.collected = true;
        this.rescuedOrbIdThisRun = p.rescueBallId ?? null;
        this.nextTurnExtraBalls += 1;
        soundEngine.play('victory');
        this.vfx.emitNamedExplosion('boss_shield_break', p.x, p.y, 72);
        const orbName = p.rescueBallId ? BALL_SKINS[p.rescueBallId].name : 'Orb';
        this.vfx.emitPopup(p.x, p.y - 10, `RESCUED ${orbName.toUpperCase()}! +1 BALL`, '#FACC15', true);
      }
    }
  }

  private triggerLaserCrosshair(pickup: Pickup): void {
    const dmg = Math.max(2, getBallDamage(this.skinId, this.skinLevel) * 2.2);
    this.vfx.emitLaserBeam(pickup.x, pickup.y, BOARD_LEFT + 4, pickup.y, '#22D3EE', 'crosshair');
    this.vfx.emitLaserBeam(pickup.x, pickup.y, BOARD_RIGHT - 4, pickup.y, '#22D3EE', 'crosshair');
    this.vfx.emitLaserBeam(pickup.x, pickup.y, pickup.x, BOARD_TOP + 4, '#22D3EE', 'crosshair');
    this.vfx.emitLaserBeam(pickup.x, pickup.y, pickup.x, BOARD_BOTTOM - 20, '#22D3EE', 'crosshair');
    soundEngine.play('lightning');

    for (const brick of this.bricks) {
      if (brick.markedDestroyed) continue;
      const hitRow = pickup.y >= brick.y - 6 && pickup.y <= brick.y + brick.height + 6;
      const hitCol = pickup.x >= brick.x - 6 && pickup.x <= brick.x + brick.width + 6;
      if (hitRow || hitCol) {
        this.damageBrick(brick, dmg, { source: 'laser' });
      }
    }
  }

  private triggerCryoOrb(pickup: Pickup): void {
    const radius = CELL_WIDTH * 2.15;
    this.vfx.emitNamedExplosion('cryo_nova', pickup.x, pickup.y, radius * 0.88);
    soundEngine.play('power_activate');
    for (const brick of this.bricks) {
      if (brick.markedDestroyed) continue;
      const bx = brick.x + brick.width / 2;
      const by = brick.y + brick.height / 2;
      if (Math.hypot(bx - pickup.x, by - pickup.y) <= radius) {
        brick.frozenTurns = Math.max(brick.frozenTurns, 2);
      }
    }
  }

  private checkBrickCollisions(ball: Ball, inFlightCount: number): void {
    const activeId = this.activeSkinId;
    const effId = ball.effectiveSkinId;

    for (const brick of this.bricks) {
      if (brick.markedDestroyed) continue;
      if (brick.id === ball.lastHitBrickId && ball.lastHitCooldown > 0) continue;

      const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.width));
      const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.height));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq > ball.radius * ball.radius) continue;

      const dist = Math.sqrt(distSq);
      const hitNx = dist > 0.0001 ? dx / dist : 0;
      const hitNy = dist > 0.0001 ? dy / dist : -1;

      // Shield Guardian Boss: normal (non-Mega, non-Fireball) balls must enter through the open shield gap.
      // Power-ups and Mega balls ALWAYS damage every boss regardless of shield orientation!
      if (brick.isBoss && brick.bossKind === 'shield' && !ball.isMega && !ball.isFireball) {
        const bossCx = brick.x + brick.width / 2;
        const bossCy = brick.y + brick.height / 2;
        const impactAngle = Math.atan2(closestY - bossCy, closestX - bossCx);
        const gapAngle = brick.bossShieldGapAngle ?? Math.PI * 0.5;
        const gapHalf = brick.bossPhase === 2 ? 0.62 : 0.78;
        const angleDiff = Math.abs(
          Math.atan2(Math.sin(impactAngle - gapAngle), Math.cos(impactAngle - gapAngle))
        );
        if (angleDiff > gapHalf) {
          if (dist > 0.0001) {
            const overlap = ball.radius - dist + 0.6;
            ball.x += hitNx * overlap;
            ball.y += hitNy * overlap;
            if (Math.abs(hitNx) > Math.abs(hitNy) * 1.18) {
              ball.vx = Math.abs(ball.vx) * Math.sign(hitNx);
            } else if (Math.abs(hitNy) > Math.abs(hitNx) * 1.18) {
              ball.vy = Math.abs(ball.vy) * Math.sign(hitNy);
            } else {
              const dot = ball.vx * hitNx + ball.vy * hitNy;
              ball.vx -= 2 * dot * hitNx;
              ball.vy -= 2 * dot * hitNy;
            }
          } else {
            ball.vy = -ball.vy;
          }
          const mag = Math.hypot(ball.vx, ball.vy) || 1;
          ball.vx = (ball.vx / mag) * ball.speed;
          ball.vy = (ball.vy / mag) * ball.speed;
          ball.bounceCount++;
          ball.lastHitBrickId = brick.id;
          ball.lastHitCooldown = 0.035;
          this.triggerSquash(ball, hitNx, hitNy);
          ball.trail.recordCorner(ball.x, ball.y);
          this.vfx.emitOrbImpact(closestX, closestY, hitNx, hitNy, activeId, 4);
          soundEngine.play('wall_bounce', 1.25);
          return;
        }
      }

      const plan = evaluateOrbImpact(
        ball,
        brick,
        hitNx,
        hitNy,
        CELL_WIDTH,
        this.volleyHitCount
      );

      const brickTotalBefore =
        brick.hp + (plan.trueDamage || brick.armorDisabledTurns > 0 ? 0 : brick.armorShield);
      const singleFloor = Math.max(1, getBallDamage(this.activeSkinId, this.skinLevel));

      // Mega Ball pierces straight through any brick it overkills (e.g. N=6 vs brick HP=5 -> pierces with 1 left);
      // once remaining power <= brick HP (or down to singleFloor=1), it deflects normally on every hit.
      let shouldPierce = ball.isMega ? ball.megaPower > brickTotalBefore : plan.shouldPierce;
      if (ball.isFireball && ball.pierceRemaining > 0) {
        shouldPierce = true;
        ball.pierceRemaining--;
      }

      if (!shouldPierce) {
        if (dist > 0.0001) {
          const overlap = ball.radius - dist + 0.5;
          ball.x += hitNx * overlap;
          ball.y += hitNy * overlap;

          if (Math.abs(hitNx) > Math.abs(hitNy) * 1.18) {
            ball.vx = Math.abs(ball.vx) * Math.sign(hitNx);
          } else if (Math.abs(hitNy) > Math.abs(hitNx) * 1.18) {
            ball.vy = Math.abs(ball.vy) * Math.sign(hitNy);
          } else {
            const dot = ball.vx * hitNx + ball.vy * hitNy;
            ball.vx -= 2 * dot * hitNx;
            ball.vy -= 2 * dot * hitNy;
          }
        } else {
          ball.vy = -ball.vy;
        }

        // Post-reflection angle modifiers (Swift Quicksilver Mega, Tilted Axis, Grid Lock)
        if (effId === 'mercury' && ball.isMega) {
          if (Math.abs(hitNx) > Math.abs(hitNy)) ball.vy *= 0.85;
          else ball.vx *= 0.85;
        }
        if (effId === 'uranus') {
          const deg = ball.isMega ? 18 : 12;
          const rot = rotateVelocity(ball.vx, ball.vy, (ball.tiltSign * deg * Math.PI) / 180);
          ball.tiltSign = -ball.tiltSign;
          ball.vx = rot.vx;
          ball.vy = rot.vy;
        }
        if (effId === 'iridescent_lattice') {
          const snapped = snapVelocityTo45(ball.vx, ball.vy, ball.speed);
          ball.vx = snapped.vx;
          ball.vy = snapped.vy;
        }

        const mag = Math.hypot(ball.vx, ball.vy) || 1;
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;

        ball.bounceCount++;
        this.triggerSquash(ball, hitNx, hitNy);
        ball.trail.recordCorner(ball.x, ball.y);
      }

      ball.brickHitCount++;
      ball.consecHitsBeforeWall++;
      ball.straightDist = 0;
      this.volleyHitCount++;

      // Dual Polarity flips polarity every bounce
      if (effId === 'dual_polarity') {
        ball.polarity = ball.polarity === 'cool' ? 'warm' : 'cool';
      }

      // Tailwind (Emerald Wind): +10% speed per brick hit (max +40%) in 1x1; +15% per bounce (max +60%) in Mega
      if (effId === 'emerald_wind') {
        if (!ball.isMega) {
          ball.speed = Math.min(ball.baseSpeed * 1.4, ball.baseSpeed * (1 + ball.brickHitCount * 0.1));
        } else {
          ball.speed = Math.min(ball.baseSpeed * 1.6, ball.baseSpeed * (1 + ball.bounceCount * 0.15));
        }
        const mag = Math.hypot(ball.vx, ball.vy) || 1;
        ball.vx = (ball.vx / mag) * ball.speed;
        ball.vy = (ball.vy / mag) * ball.speed;
      }

      if (inFlightCount <= 16 || ball.volleyIndex % 3 === 0) {
        this.vfx.emitOrbImpact(closestX, closestY, hitNx, hitNy, activeId, ball.isMega ? 8 : 5);
      }

      ball.lastHitBrickId = brick.id;
      ball.lastHitCooldown = shouldPierce ? 0.065 : effId === 'neptune' ? 0.012 : 0.025;

      this.combo++;
      if (this.combo > this.maxCombo) {
        this.maxCombo = this.combo;
        this.callbacks.onComboReached(this.maxCombo);
      }
      if (this.combo === 15 || (this.combo > 15 && this.combo % 15 === 0)) {
        this.vfx.triggerScreenShake(3);
      }

      // Compute damage & Heavy Giant 2-brick cleave
      let actualDealt = plan.damage;
      let secondaryBrick: Brick | null = null;

      if (effId === 'jupiter') {
        const sideNeighbors = getNeighborBricks(this.bricks, brick, 'side');
        if (sideNeighbors.length > 0) {
          secondaryBrick = sideNeighbors.reduce((best, cur) =>
            Math.hypot(cur.x + cur.width / 2 - ball.x, cur.y + cur.height / 2 - ball.y) <
            Math.hypot(best.x + best.width / 2 - ball.x, best.y + best.height / 2 - ball.y)
              ? cur
              : best
          );
        }
      }

      const wasDestroyedBefore = brick.markedDestroyed;
      let totalPoolConsumed = 0;

      if (ball.isMega && effId === 'jupiter' && secondaryBrick) {
        // Heavy Giant Mega: splits N damage across both adjacent bricks/columns simultaneously
        const halfDmg = Math.max(1, Math.round(plan.damage * 0.5 * 10) / 10);
        const secTotalBefore =
          secondaryBrick.hp + (secondaryBrick.armorDisabledTurns > 0 ? 0 : secondaryBrick.armorShield);
        const dealtA = Math.min(halfDmg, brickTotalBefore);
        const dealtB = Math.min(halfDmg, secTotalBefore);
        actualDealt = dealtA + dealtB;
        totalPoolConsumed = actualDealt * plan.poolCostScale;
        this.damageBrick(brick, halfDmg, {
          source: 'ball',
          isCrit: plan.isCrit,
          isPierced: shouldPierce,
          trueDamage: plan.trueDamage,
        });
        this.damageBrick(secondaryBrick, halfDmg, {
          source: 'ball',
          trueDamage: plan.trueDamage,
        });
      } else {
        const dealtToPrimary = ball.isMega ? Math.min(plan.damage, brickTotalBefore) : plan.damage;
        actualDealt = dealtToPrimary;
        totalPoolConsumed = ball.isMega ? dealtToPrimary * plan.poolCostScale : 0;

        this.damageBrick(brick, plan.damage, {
          source: 'ball',
          isCrit: plan.isCrit,
          isPierced: shouldPierce,
          trueDamage: plan.trueDamage,
        });

        // Heavy Giant 1x1 clips adjacent brick for 1 dmg
        if (!ball.isMega && effId === 'jupiter' && secondaryBrick) {
          this.damageBrick(secondaryBrick, 1, { source: 'giant_clip' });
        }
      }

      // Cinder Execute (Crimson Fire): execute low-HP survivors immediately
      if (effId === 'crimson_fire' && !brick.markedDestroyed) {
        const execThresh = ball.isMega ? Math.max(2, brick.maxHp * 0.1) : 1;
        if (brick.hp <= execThresh) {
          this.destroyBrick(brick);
        }
      }

      // Logic Jump (Crimson Circuit): overflow / overkill transfer on shatter
      if (!wasDestroyedBefore && brick.markedDestroyed && effId === 'crimson_circuit') {
        if (!ball.isMega) {
          const rowMates = this.bricks
            .filter((b) => !b.markedDestroyed && b.row === brick.row)
            .sort((a, b) => a.hp - b.hp);
          if (rowMates.length > 0) {
            const t = rowMates[0];
            this.vfx.emitLightningArc(
              brick.x + brick.width / 2,
              brick.y + brick.height / 2,
              t.x + t.width / 2,
              t.y + t.height / 2,
              '#FB7185',
              0.95
            );
            this.damageBrick(t, 1, { source: 'logic_jump' });
          }
        } else {
          const overkill = Math.max(0, plan.damage - brickTotalBefore);
          if (overkill > 0) {
            ball.overkillCarry = Math.min(ball.megaMaxPower, ball.overkillCarry + overkill);
          }
        }
      }

      // Deduct consumed Mega power after impact; leftover power carries over to the next brick
      // and floors at singleFloor (1 at Lv1) for all subsequent bounces while keeping full megaCount intact for double-tap split.
      if (ball.isMega) {
        const remainingPool = Math.round((ball.megaPower - totalPoolConsumed) * 10) / 10;
        ball.megaPower = Math.max(singleFloor, remainingPool);
        if (plan.refundPool && plan.refundPool > 0) {
          ball.megaPower = Math.min(ball.megaMaxPower * 1.5, ball.megaPower + plan.refundPool);
        }
        ball.damage = ball.megaPower;
      }

      // Run post-hit & shatter orb abilities (all 48 orbs)
      this.applyPostHitOrbAbilities(ball, brick, actualDealt, !wasDestroyedBefore && brick.markedDestroyed);

      break;
    }
  }

  private applyPostHitOrbAbilities(
    ball: Ball,
    brick: Brick,
    dealtDmg: number,
    shatteredNow: boolean
  ): void {
    const id = ball.effectiveSkinId;
    const bx = brick.x + brick.width / 2;
    const by = brick.y + brick.height / 2;

    // 1. Solar Scorch (Sun): 2s burn (1 dmg/s) in 1x1; 3s burn (15% of N dmg/s, cap 5/s) in Mega
    if (id === 'sun' && !brick.markedDestroyed) {
      if (!ball.isMega) {
        brick.burnTimer = 2;
        brick.burnDps = Math.max(brick.burnDps, 1);
      } else {
        brick.burnTimer = 3;
        brick.burnDps = Math.max(brick.burnDps, Math.min(5, Math.max(1, ball.megaMaxPower * 0.15)));
      }
    }

    // 2. Magma Drip (Solar Magma): drops 1 ember bead (1 dmg) or heavy magma glob (25% of N) on 1st hit
    if (id === 'solar_magma' && !ball.emberDropped) {
      ball.emberDropped = true;
      const dropDmg = ball.isMega ? Math.max(2, Math.round(ball.megaMaxPower * 0.25)) : 1;
      this.emberDrops.push({
        x: bx,
        y: brick.y + brick.height + 4,
        vy: ball.isMega ? 360 : 300,
        dmg: dropDmg,
        radius: ball.isMega ? 8 : 5,
        isHeavy: ball.isMega,
      });
    }

    // 6. Gilded Rim (Golden Flame): killing blow drops +1G (max 3/volley 1x1, max 4/volley Mega)
    if (id === 'golden_flame' && shatteredNow) {
      const cap = ball.isMega ? 4 : 3;
      if (this.volleyCoinsDropped < cap) {
        this.volleyCoinsDropped++;
        this.stageCoins += 1;
        this.callbacks.onGridCoinCollected(1);
      }
    }

    // 8. Acid Haze (Venus): mark brick for next orb +1 dmg (1x1) or +25% subsequent bounces (Mega)
    if (id === 'venus' && !brick.markedDestroyed) {
      if (!ball.isMega) brick.acidMarkSingle = true;
      else brick.acidWeakenedMega = true;
    }

    // 13. Ring Graze (Saturn): horizontal ring grazes left/right neighbors (1 dmg 1x1, 2 dmg Mega)
    if (id === 'saturn') {
      const sideNeighbors = getNeighborBricks(this.bricks, brick, 'side');
      const grazeDmg = ball.isMega ? 2 : 1;
      for (const nb of sideNeighbors) {
        this.damageBrick(nb, grazeDmg, { source: 'ring_graze' });
      }
    }

    // 15. Deep Tide (Neptune): squeeze in 1 (1x1) or 2 (Mega) extra rapid micro-hits in tight clusters
    if (id === 'neptune' && !brick.markedDestroyed && ball.deepTideHitsLeft > 0) {
      const neighbors = getNeighborBricks(this.bricks, brick, 'any');
      if (neighbors.length >= 1) {
        ball.deepTideHitsLeft--;
        const microDmg = ball.isMega ? Math.max(1, Math.min(2, ball.megaPower)) : 1;
        this.delayedStrikes.push({
          brickId: brick.id,
          timer: 0.08,
          dmg: microDmg,
          x: bx,
          y: by,
        });
      }
    }

    // 16. Arc Spark (Neon Lightning): every 3rd hit zaps 1 neighbor (1 dmg); Mega every 2nd bounce zaps for 20% N (min 2)
    if (id === 'neon_lightning') {
      const shouldZap = ball.isMega
        ? ball.bounceCount > 0 && ball.bounceCount % 2 === 0
        : ball.brickHitCount % 3 === 0;
      if (shouldZap) {
        const neighbors = getNeighborBricks(this.bricks, brick, 'any');
        if (neighbors.length > 0) {
          const target = neighbors[Math.floor(Math.random() * neighbors.length)];
          const zapDmg = ball.isMega ? Math.max(2, Math.round(ball.megaPower * 0.2)) : 1;
          this.vfx.emitLightningArc(
            bx,
            by,
            target.x + target.width / 2,
            target.y + target.height / 2,
            '#4ADE80',
            1.15
          );
          soundEngine.play('lightning');
          this.damageBrick(target, zapDmg, { source: 'arc_spark' });
        }
      }
    }

    // 21. Frost Chill (Glacial Cloud): 1x1 disables armor for 1 turn; Mega freezes & +15% next-turn vuln
    if (id === 'glacial_cloud' && !brick.markedDestroyed) {
      if (!ball.isMega) {
        brick.armorDisabledTurns = Math.max(brick.armorDisabledTurns, 1);
      } else {
        brick.frozenTurns = Math.max(brick.frozenTurns, 1);
        brick.frostVulnTurns = Math.max(brick.frostVulnTurns, 2);
      }
    }

    // 22. Cryo Link (Glacial Neural): link 2 bricks (1x1) or up to 3 bricks (Mega)
    if (id === 'glacial_neural' && !brick.markedDestroyed) {
      const maxLinks = ball.isMega ? 3 : 2;
      let group = this.cryoLinks.find((g) => g.length < maxLinks && !g.includes(brick.id));
      if (!group) {
        group = [brick.id];
        this.cryoLinks.push(group);
      } else {
        group.push(brick.id);
      }
    }

    // 23. Nacre Split (Iridescent Pearl): 1st hit splits into 2 mini-pearls (3s) or twin 50% N Mega orbs
    if (id === 'iridescent_pearl' && !ball.hasSplit && !ball.isMiniBall && !ball.isTwinSplit) {
      ball.hasSplit = true;
      if (!ball.isMega) {
        this.spawnMiniPearls(ball, ball.x, ball.y);
      } else if (ball.megaPower >= 2) {
        const half = Math.max(1, Math.round(ball.megaPower * 0.5 * 10) / 10);
        this.spawnTwinMegaOrb(ball, ball.x, ball.y, half);
      }
    }

    // 25. Prism Burst (Prismatic Firework): 1x1 every 5th hit fires 3 short sparks (1 dmg)
    if (id === 'prismatic_firework' && !ball.isMega && ball.brickHitCount % 5 === 0) {
      this.spawnPrismSparks(bx, by, 3, 1, '#F472B6');
    }

    // 31. Grid Lock (Iridescent Lattice) Mega: +1 extra ricochet chip on nearest neighbor
    if (id === 'iridescent_lattice' && ball.isMega) {
      const neighbors = getNeighborBricks(this.bricks, brick, 'ortho');
      if (neighbors.length > 0) {
        this.damageBrick(neighbors[0], 1, { source: 'grid_lock' });
      }
    }

    // 32. Strobe Bounce (Silver Disco): 1x1 every 4th bounce pulses 1 dmg ortho; Mega every 3rd bounce pulses 3 dmg ortho
    if (id === 'silver_disco') {
      const trig = ball.isMega
        ? ball.bounceCount > 0 && ball.bounceCount % 3 === 0
        : ball.bounceCount > 0 && ball.bounceCount % 4 === 0;
      if (trig) {
        const ortho = getNeighborBricks(this.bricks, brick, 'ortho');
        const pulseDmg = ball.isMega ? 3 : 1;
        this.vfx.emitExplosionShockwave(bx, by, '#E2E8F0', CELL_WIDTH * 1.45);
        for (const nb of ortho) {
          this.damageBrick(nb, pulseDmg, { source: 'strobe' });
        }
      }
    }

    // 34. Synth Wave (Neon Synth): 1st hit emits 1-tile left/right wave (1 dmg 1x1, 20% N min 2 Mega)
    if (id === 'neon_synth' && !ball.synthWaveUsed) {
      ball.synthWaveUsed = true;
      const side = getNeighborBricks(this.bricks, brick, 'side');
      const waveDmg = ball.isMega ? Math.max(2, Math.round(ball.megaMaxPower * 0.2)) : 1;
      this.vfx.emitLaserBeam(bx - CELL_WIDTH * 1.2, by, bx + CELL_WIDTH * 1.2, by, '#F472B6', 'crosshair');
      for (const nb of side) {
        this.damageBrick(nb, waveDmg, { source: 'synth_wave' });
      }
    }

    // 35. Staccato Tap (Halftone Earth): 0.15s echo (1 dmg) in 1x1; 0.2s echo (20% impact) in Mega
    if (id === 'halftone_earth' && !brick.markedDestroyed) {
      this.delayedStrikes.push({
        brickId: brick.id,
        timer: ball.isMega ? 0.2 : 0.15,
        dmg: ball.isMega ? Math.max(1, Math.round(dealtDmg * 0.2)) : 1,
        x: bx,
        y: by,
      });
    }

    // 45. Mana Siphon (Arcane Emerald): every 6 hits -> +1 temp orb next turn (1x1); every 15 dmg -> +1 temp Mega stack (Mega)
    if (id === 'arcane_emerald') {
      if (!ball.isMega) {
        this.manaSiphonHitAccum++;
        if (this.manaSiphonHitAccum >= 6) {
          this.manaSiphonHitAccum -= 6;
          this.nextTurnTempOrbs++;
        }
      } else {
        this.manaSiphonDmgAccum += dealtDmg;
        while (this.manaSiphonDmgAccum >= 15) {
          this.manaSiphonDmgAccum -= 15;
          this.nextTurnTempMegaPower++;
        }
      }
    }
  }

  private damageBrick(
    brick: Brick,
    rawDamage: number,
    meta: { source: string; isCrit?: boolean; isPierced?: boolean; trueDamage?: boolean }
  ): void {
    if (brick.markedDestroyed) return;

    // Chilled/frozen bricks take +25% extra damage
    let finalDmg = brick.frozenTurns > 0 ? rawDamage * 1.25 : rawDamage;
    finalDmg = Math.max(0.5, Math.round(finalDmg * 10) / 10);

    brick.flashTimer = 0.09;
    brick.hitScaleTimer = 0.14;

    const bx = brick.x + brick.width / 2;
    const by = brick.y + brick.height / 2;

    const bypassArmor = Boolean(meta.trueDamage) || brick.armorDisabledTurns > 0;
    if (brick.armorShield > 0 && !bypassArmor) {
      const absorbed = Math.min(brick.armorShield, finalDmg);
      brick.armorShield -= absorbed;
      finalDmg -= absorbed;
      if (brick.armorShield <= 0) {
        brick.armorShield = 0;
        if (brick.isBoss) {
          this.vfx.emitNamedExplosion('boss_shield_break', bx, by, 92);
          this.vfx.triggerScreenShake(4);
          soundEngine.play('boss_shield_break');
        }
      }
    }

    if (finalDmg > 0) {
      brick.hp -= finalDmg;
    }

    if (brick.isBoss && brick.bossPhase === 1 && brick.hp > 0 && brick.hp <= brick.maxHp * 0.5) {
      brick.bossPhase = 2;
      this.vfx.emitNamedExplosion('boss_phase2', bx, by, 108);
      this.vfx.triggerScreenShake(5);
      soundEngine.play('power_activate');

      if (brick.bossKind === 'splitter' && !brick.bossSplitDone) {
        brick.bossSplitDone = true;
        const remainingHp = Math.max(2, Math.ceil(brick.hp));
        const halfHp = Math.max(1, Math.ceil(remainingHp / 2));
        const halfMaxHp = Math.max(halfHp, Math.ceil(brick.maxHp / 2));
        const twinShield = Math.round(brick.maxArmorShield * 0.25);

        const twinColSpan = 2;
        const twinRowSpan = 2;
        const leftCol = Math.max(0, Math.min(GRID_COLS - twinColSpan * 2, brick.col - 1));
        const rightCol = Math.min(GRID_COLS - twinColSpan, leftCol + twinColSpan);

        // Clear any non-boss brick occupying the twin spawn footprint so there is zero overlap
        for (const other of this.bricks) {
          if (other.id === brick.id || other.isBoss || other.markedDestroyed) continue;
          const overlapsLeft =
            other.col < leftCol + twinColSpan &&
            other.col + other.colSpan > leftCol &&
            other.row < brick.row + twinRowSpan &&
            other.row + other.rowSpan > brick.row;
          const overlapsRight =
            other.col < rightCol + twinColSpan &&
            other.col + other.colSpan > rightCol &&
            other.row < brick.row + twinRowSpan &&
            other.row + other.rowSpan > brick.row;
          if (overlapsLeft || overlapsRight) {
            other.markedDestroyed = true;
            this.vfx.emitBrickShatter(
              other.x + other.width / 2,
              other.y + other.height / 2,
              other.material,
              6
            );
          }
        }

        // Convert original boss into Left Twin
        brick.col = leftCol;
        brick.colSpan = twinColSpan;
        brick.rowSpan = twinRowSpan;
        brick.x = getBrickCellX(leftCol);
        brick.startX = brick.x;
        brick.targetX = brick.x;
        brick.width = twinColSpan * CELL_WIDTH + (twinColSpan - 1) * CELL_GAP;
        brick.height = twinRowSpan * CELL_HEIGHT + (twinRowSpan - 1) * CELL_GAP;
        brick.hp = halfHp;
        brick.maxHp = halfMaxHp;
        brick.armorShield = twinShield;
        brick.maxArmorShield = Math.max(brick.maxArmorShield, twinShield);

        // Spawn Right Twin sharing the other half of remaining HP
        const rightTwin = makeBrick(
          this.nextEntityId.current++,
          rightCol,
          brick.row,
          halfHp,
          'boss',
          brick.seed + 777,
          {
            colSpan: twinColSpan,
            rowSpan: twinRowSpan,
            armorShield: twinShield,
            isBoss: true,
            bossKind: 'splitter',
            bossDisplayName: brick.bossDisplayName,
            bossColorPrimary: brick.bossColorPrimary,
            bossColorSecondary: brick.bossColorSecondary,
            coinValue: Math.max(10, Math.round(brick.coinValue * 0.6)),
          }
        );
        rightTwin.bossPhase = 2;
        rightTwin.bossSplitDone = true;
        rightTwin.maxHp = halfMaxHp;
        rightTwin.maxArmorShield = brick.maxArmorShield;
        this.bricks.push(rightTwin);
      } else if (brick.bossKind === 'shield') {
        brick.armorShield = Math.round(brick.maxArmorShield * 0.35);
      } else if (brick.bossKind === 'summoner') {
        brick.armorShield = Math.round(brick.maxArmorShield * 0.4);
      } else {
        brick.armorShield = Math.round(brick.maxArmorShield * 0.45);
      }
    }

    if (meta.isCrit) {
      soundEngine.play('corner_crit');
    } else if (meta.isPierced) {
      soundEngine.play('brick_hit', 1.25);
    } else if (meta.source === 'ball') {
      soundEngine.play('brick_hit', 1 + Math.min(0.45, this.combo * 0.015));
    }

    if (brick.hp <= 0) {
      this.destroyBrick(brick);
    }
  }

  private destroyBrick(brick: Brick): void {
    if (brick.markedDestroyed) return;
    brick.markedDestroyed = true;
    brick.hp = 0;

    const bx = brick.x + brick.width / 2;
    const by = brick.y + brick.height / 2;

    this.bricksBrokenThisRun++;
    this.callbacks.onBricksBrokenDelta(1);

    const coinDrop = brick.coinValue;
    this.stageCoins += coinDrop;
    const pts = Math.round(brick.maxHp * 10);
    this.score += pts;

    this.vfx.emitBrickShatter(bx, by, brick.material, brick.isBoss ? 28 : 10);
    if (coinDrop >= 6) {
      this.vfx.emitPopup(bx, by, `+${coinDrop}G`, '#FACC15', true);
    }

    // Cryo Link (Glacial Neural) shatter propagation
    for (let i = this.cryoLinks.length - 1; i >= 0; i--) {
      const group = this.cryoLinks[i];
      if (!group.includes(brick.id)) continue;
      const others = group.filter((id) => id !== brick.id);
      this.cryoLinks.splice(i, 1);
      const linkDmg = this.throwMode === 'mega' ? Math.max(2, Math.round(brick.maxHp * 0.25)) : 2;
      for (const otherId of others) {
        const other = this.bricks.find((b) => b.id === otherId && !b.markedDestroyed);
        if (other) {
          this.vfx.emitLightningArc(
            bx,
            by,
            other.x + other.width / 2,
            other.y + other.height / 2,
            '#7DD3FC',
            1.1
          );
          this.damageBrick(other, linkDmg, { source: 'cryo_link' });
        }
      }
    }

    if (brick.isBoss) {
      const anyBossLeft = this.bricks.some(
        (b) => b.isBoss && !b.markedDestroyed && b.id !== brick.id
      );
      if (!anyBossLeft) {
        this.bossDefeatedThisRun = true;
      }
      this.vfx.emitNamedExplosion('boss_defeat', bx, by, 118);
      this.vfx.triggerScreenShake(4);
      soundEngine.play('boss_defeat');
    } else {
      soundEngine.play('brick_destroy', 0.95 + Math.random() * 0.15);
    }

    if (brick.material === 'bomb') {
      const blastR = CELL_WIDTH * 1.65;
      this.vfx.emitNamedExplosion('bomb_3x3', bx, by, blastR * 0.88);
      this.vfx.triggerScreenShake(4);
      soundEngine.play('bomb');
      for (const other of this.bricks) {
        if (other.markedDestroyed) continue;
        const ox = other.x + other.width / 2;
        const oy = other.y + other.height / 2;
        if (Math.hypot(ox - bx, oy - by) <= blastR) {
          this.damageBrick(other, Math.max(4, brick.maxHp * 1.35), { source: 'bomb' });
        }
      }
    }

    // Core (*) brick: breaking it shatters the rest of the shape (NOT side bricks!)
    if (brick.specialType === 'core' && !this.coreBlastInProgress) {
      this.coreBlastInProgress = true;
      this.vfx.emitNamedExplosion('nova_bomb', bx, by, Math.max(110, BOARD_WIDTH * 0.42));
      this.vfx.triggerScreenShake(5);
      this.vfx.emitPopup(bx, by - 14, 'CORE BLAST!', '#FDE047', true);
      soundEngine.play('bomb');
      for (const other of this.bricks) {
        if (other.markedDestroyed || other.id === brick.id) continue;
        if (other.isShapeBrick && !other.isSideBrick) {
          this.destroyBrick(other);
        }
      }
      this.coreBlastInProgress = false;
    }

    // Mystery (?) brick: 1 random outcome (3 good: +1 ball, coins, clear row; 1 bad: neighbors +25% HP)
    if (brick.specialType === 'mystery') {
      const roll = Math.floor(Math.random() * 4);
      if (roll === 0) {
        this.nextTurnExtraBalls += 1;
        this.vfx.emitPopup(bx, by - 14, 'MYSTERY: +1 BALL!', '#34D399', true);
        soundEngine.play('turn_ready');
      } else if (roll === 1) {
        if (!this.mysteryCoinsAlreadyClaimedForStage) {
          const mysteryCoins = 15;
          this.mysteryCoinsAlreadyClaimedForStage = true;
          this.stageCoins += mysteryCoins;
          this.callbacks.onMysteryCoinsClaimed?.(this.stage, mysteryCoins);
          this.vfx.emitPopup(bx, by - 14, `MYSTERY: +${mysteryCoins}G!`, '#FACC15', true);
          soundEngine.play('coin');
        } else {
          // Coins from mystery bricks never pay again on replay
          this.nextTurnExtraBalls += 1;
          this.vfx.emitPopup(bx, by - 14, 'MYSTERY: +1 BALL!', '#34D399', true);
          soundEngine.play('turn_ready');
        }
      } else if (roll === 2) {
        this.vfx.emitPopup(bx, by - 14, 'MYSTERY: ROW CLEAR!', '#38BDF8', true);
        this.vfx.emitLightningArc(BOARD_LEFT + 6, by, BOARD_RIGHT - 6, by, '#38BDF8', 2.4);
        soundEngine.play('lightning');
        for (const other of this.bricks) {
          if (other.markedDestroyed || other.id === brick.id) continue;
          if (other.row === brick.row) {
            if (other.isBoss) {
              this.damageBrick(other, Math.max(10, brick.maxHp * 2), { source: 'mystery_row' });
            } else {
              this.destroyBrick(other);
            }
          }
        }
      } else {
        const neighbors = getNeighborBricks(this.bricks, brick, 'any');
        for (const nb of neighbors) {
          if (nb.markedDestroyed) continue;
          const bonus = Math.max(1, Math.round(nb.hp * 0.25));
          nb.hp += bonus;
          nb.maxHp = Math.max(nb.maxHp, nb.hp);
          nb.flashTimer = 0.09;
        }
        this.vfx.emitPopup(bx, by - 14, 'MYSTERY: FOES +25% HP!', '#FB7185', true);
        soundEngine.play('purchase_fail');
      }
    }
  }

  private cleanupDestroyedBricks(): void {
    this.bricks = this.bricks.filter((b) => !b.markedDestroyed);
    this.pickups = this.pickups.filter((p) => !p.collected);
  }

  private updateBlackHole(dt: number): void {
    if (!this.activeBlackHole) return;
    const bh = this.activeBlackHole;
    bh.remainingTime -= dt;
    bh.rotation += dt * 4.5;
    bh.tickAccum += dt;

    if (bh.tickAccum >= 0.25) {
      bh.tickAccum -= 0.25;
      const tickDmg = bh.dps * 0.25;
      for (const brick of this.bricks) {
        if (brick.markedDestroyed) continue;
        const bx = brick.x + brick.width / 2;
        const by = brick.y + brick.height / 2;
        if (Math.hypot(bx - bh.x, by - bh.y) <= bh.radius) {
          this.damageBrick(brick, tickDmg, { source: 'black_hole' });
        }
      }
      this.cleanupDestroyedBricks();
      this.checkVictoryAfterInstantEffect();
    }

    if (bh.remainingTime <= 0) {
      this.activeBlackHole = null;
    }
  }

  private completeVolleyTurn(): void {
    this.balls = [];
    this.isRecalling = false;
    this.crosshairOverlapMap.clear();

    // Remove collected pickups and x2 multiplier pickups used during this turn; reset crosshair visual state
    this.pickups = this.pickups.filter(
      (p) => !p.collected && !(p.type === 'multiplier' && p.triggeredThisTurn)
    );
    for (const p of this.pickups) {
      if (p.type === 'laser_crosshair') {
        p.triggeredThisTurn = false;
      }
    }

    // Remember orb used on this turn for Kaleidoscope
    if (this.activeSkinId !== 'kaleido_orb') {
      this.previousTurnOrbId = this.activeSkinId;
    }

    if (this.nextLauncherX !== null) {
      this.launcherX = Math.max(
        this.getMinLauncherX(),
        Math.min(BOARD_RIGHT - 26, this.nextLauncherX)
      );
      this.nextLauncherX = null;
    }

    if (this.nextTurnExtraBalls > 0) {
      this.ballCount = Math.min(MAX_BALL_COUNT, this.ballCount + this.nextTurnExtraBalls);
      this.nextTurnExtraBalls = 0;
    }

    // Tick end-of-turn Burn, Frozen, Armor-Disabled, and Frost Vulnerability decay
    for (const brick of this.bricks) {
      if (brick.markedDestroyed) continue;
      if (brick.burnTurns > 0) {
        this.damageBrick(brick, brick.burnDamage, { source: 'burn' });
        brick.burnTurns--;
      }
      if (brick.frozenTurns > 0) {
        brick.frozenTurns--;
      }
      if (brick.armorDisabledTurns > 0) {
        brick.armorDisabledTurns--;
      }
      if (brick.frostVulnTurns > 0) {
        brick.frostVulnTurns--;
      }
      brick.acidMarkSingle = false;
      brick.acidWeakenedMega = false;
    }

    this.cleanupDestroyedBricks();
    if (this.bricks.length === 0) {
      if (this.isEndless) {
        // Endless board clear bonus: +2 orbs & +10 coins, then continue spawning waves!
        this.ballCount = Math.min(MAX_BALL_COUNT, this.ballCount + 2);
        this.stageCoins += 10;
        this.callbacks.onGridCoinCollected(10);
        soundEngine.play('victory');
      } else {
        this.triggerVictory();
        return;
      }
    }

    // Build authoritative non-overlapping grid occupancy for the next turn
    const occupiedCells = new Set<string>();
    const canFitCells = (col: number, row: number, colSpan: number, rowSpan: number): boolean => {
      if (col < 0 || col + colSpan > GRID_COLS || row < 0) return false;
      for (let c = col; c < col + colSpan; c++) {
        for (let r = row; r < row + rowSpan; r++) {
          if (occupiedCells.has(`${c},${r}`)) return false;
        }
      }
      return true;
    };
    const reserveCells = (col: number, row: number, colSpan: number, rowSpan: number): void => {
      for (let c = col; c < col + colSpan; c++) {
        for (let r = row; r < row + rowSpan; r++) {
          occupiedCells.add(`${c},${r}`);
        }
      }
    };

    if (this.isShapeStage) {
      // Shape level movement: every brick & pickup moves straight down 1 row in its own column.
      // Nothing moves sideways; empty columns stay empty; no reinforcement rows.
      // Stunned bricks stay in place and any brick or pickup above waits cleanly with zero overlap.
      const movers: Array<
        | { kind: 'brick'; row: number; brick: Brick }
        | { kind: 'pickup'; row: number; pickup: Pickup }
      > = [
        ...this.bricks.map((brick) => ({ kind: 'brick' as const, row: brick.row, brick })),
        ...this.pickups.map((pickup) => ({ kind: 'pickup' as const, row: pickup.row, pickup })),
      ];
      movers.sort((a, b) => b.row - a.row || (a.kind === 'brick' ? -1 : 1));

      for (const item of movers) {
        if (item.kind === 'brick') {
          const brick = item.brick;
          brick.startX = brick.x;
          brick.startY = brick.y;
          if (brick.stunnedTurns > 0) {
            brick.stunnedTurns--;
            brick.targetX = brick.x;
            brick.targetY = brick.y;
          } else if (canFitCells(brick.col, brick.row + 1, brick.colSpan, brick.rowSpan)) {
            brick.row += 1;
            brick.targetX = brick.x;
            brick.targetY = BOARD_TOP + brick.row * ROW_STEP;
          } else {
            // Cell below is occupied (stunned brick below stayed) -> wait in place
            brick.targetX = brick.x;
            brick.targetY = brick.y;
          }
          reserveCells(brick.col, brick.row, brick.colSpan, brick.rowSpan);
        } else {
          const p = item.pickup;
          p.startX = p.x;
          p.startY = p.y;
          if (canFitCells(p.col, p.row + 1, 1, 1)) {
            p.row += 1;
            p.targetX = p.x;
            p.targetY = BOARD_TOP + p.row * ROW_STEP + CELL_HEIGHT / 2;
          } else {
            p.targetX = p.x;
            p.targetY = p.y;
          }
          reserveCells(p.col, p.row, 1, 1);
        }
      }

      this.rowDropTimer = 0;
      this.turnPhase = 'ROW_DESCENDING';
      this.emitHud();
      return;
    }

    // 1. Move Boss brick(s) FIRST so no brick or reinforcement can EVER overlap the Boss
    const bossBricks = this.bricks.filter((b) => b.isBoss);
    for (const boss of bossBricks) {
      boss.startX = boss.x;
      boss.startY = boss.y;
      if (boss.stunnedTurns > 0) {
        boss.stunnedTurns--;
        boss.targetX = boss.x;
        boss.targetY = boss.y;
      } else {
        const nextRow = this.turnNumber % 2 === 1 ? boss.row : boss.row + 1;
        const dir = Math.random() < 0.5 ? -1 : 1;
        const candidates = [boss.col + dir, boss.col - dir, boss.col];
        let chosenCol = boss.col;
        for (const cand of candidates) {
          if (canFitCells(cand, nextRow, boss.colSpan, boss.rowSpan)) {
            chosenCol = cand;
            break;
          }
        }
        boss.col = chosenCol;
        boss.row = nextRow;
        boss.targetX = getBrickCellX(boss.col);
        boss.targetY = BOARD_TOP + boss.row * ROW_STEP;

        // Shield Guardian: rotate open shield gap to a new angle every turn
        if (boss.bossKind === 'shield') {
          const prevAngle = boss.bossShieldGapAngle ?? Math.PI * 0.5;
          const step = (Math.random() < 0.5 ? 1 : -1) * (1.0 + Math.random() * 0.75);
          let nextAngle = prevAngle + step;
          while (nextAngle > Math.PI) nextAngle -= Math.PI * 2;
          while (nextAngle < -Math.PI) nextAngle += Math.PI * 2;
          boss.bossShieldGapAngle = nextAngle;
        }
      }
      reserveCells(boss.col, boss.row, boss.colSpan, boss.rowSpan);
    }

    // 2. Move normal bricks bottom-to-top: 1 step down + random sideways shift (zero overlap!)
    const normalBricks = this.bricks
      .filter((b) => !b.isBoss)
      .sort((a, b) => b.row - a.row || (Math.random() < 0.5 ? -1 : 1));

    for (const brick of normalBricks) {
      brick.startX = brick.x;
      brick.startY = brick.y;

      if (brick.stunnedTurns > 0) {
        brick.stunnedTurns--;
        if (canFitCells(brick.col, brick.row, brick.colSpan, brick.rowSpan)) {
          brick.targetX = brick.x;
          brick.targetY = brick.y;
        } else {
          // Boss moved into stunned brick's cell -> displace safely to nearest free column
          let placed = false;
          for (let offset = 1; offset < GRID_COLS && !placed; offset++) {
            for (const cand of [brick.col - offset, brick.col + offset]) {
              if (canFitCells(cand, brick.row, brick.colSpan, brick.rowSpan)) {
                brick.col = cand;
                brick.targetX = getBrickCellX(brick.col);
                brick.targetY = BOARD_TOP + brick.row * ROW_STEP;
                placed = true;
                break;
              }
            }
          }
          if (!placed) {
            brick.row += 1;
            brick.targetX = getBrickCellX(brick.col);
            brick.targetY = BOARD_TOP + brick.row * ROW_STEP;
          }
        }
        reserveCells(brick.col, brick.row, brick.colSpan, brick.rowSpan);
        continue;
      }

      const nextRow = brick.row + 1;
      const dir = Math.random() < 0.5 ? -1 : 1;
      // Prioritize a random sideways shift (-1 or +1) while stepping down 1 row
      const colCandidates: number[] = [brick.col + dir, brick.col - dir, brick.col];
      for (let dist = 2; dist < GRID_COLS; dist++) {
        colCandidates.push(brick.col + dir * dist, brick.col - dir * dist);
      }

      let chosenCol = brick.col;
      let chosenRow = nextRow;
      let found = false;
      for (const cand of colCandidates) {
        if (canFitCells(cand, nextRow, brick.colSpan, brick.rowSpan)) {
          chosenCol = cand;
          chosenRow = nextRow;
          found = true;
          break;
        }
      }
      if (!found) {
        // Fallback: stay on current row in nearest free slot if entire next row is blocked
        for (const cand of colCandidates) {
          if (canFitCells(cand, brick.row, brick.colSpan, brick.rowSpan)) {
            chosenCol = cand;
            chosenRow = brick.row;
            found = true;
            break;
          }
        }
      }

      brick.col = chosenCol;
      brick.row = chosenRow;
      brick.targetX = getBrickCellX(brick.col);
      brick.targetY = BOARD_TOP + brick.row * ROW_STEP;
      reserveCells(brick.col, brick.row, brick.colSpan, brick.rowSpan);
    }

    // 3. Spawn Reinforcement / Endless Wave Row in unoccupied row 0 columns
    const newPickups: Pickup[] = [];
    if (this.isEndless || this.reinforcementWavesLeft > 0) {
      const blockedRow0Cols = new Set<number>();
      for (let c = 0; c < GRID_COLS; c++) {
        if (occupiedCells.has(`${c},0`)) {
          blockedRow0Cols.add(c);
        }
      }

      let waveBricks: Brick[];
      let wavePickups: Pickup[];
      if (this.isEndless) {
        this.endlessWave++;
        const endlessWaveRes = generateEndlessWaveRow(
          this.endlessWave,
          this.nextEntityId,
          blockedRow0Cols
        );
        this.worldId = endlessWaveRes.worldId;
        waveBricks = endlessWaveRes.bricks;
        wavePickups = endlessWaveRes.pickups;
      } else {
        const wave = generateReinforcementRow(
          this.stage,
          this.worldId,
          this.turnNumber,
          this.nextEntityId,
          blockedRow0Cols
        );
        waveBricks = wave.bricks;
        wavePickups = wave.pickups;
        this.reinforcementWavesLeft--;
      }

      for (const nb of waveBricks) {
        if (!canFitCells(nb.col, 0, nb.colSpan, nb.rowSpan)) continue;
        nb.y = BOARD_TOP - ROW_STEP;
        nb.startY = BOARD_TOP - ROW_STEP;
        nb.startX = nb.x;
        nb.targetX = nb.x;
        nb.row = 0;
        nb.targetY = BOARD_TOP;
        this.bricks.push(nb);
        reserveCells(nb.col, 0, nb.colSpan, nb.rowSpan);
      }
      for (const np of wavePickups) {
        if (!canFitCells(np.col, 0, 1, 1)) continue;
        np.y = BOARD_TOP - ROW_STEP + CELL_HEIGHT / 2;
        np.startY = np.y;
        np.startX = np.x;
        np.targetX = np.x;
        np.row = 0;
        np.targetY = BOARD_TOP + CELL_HEIGHT / 2;
        newPickups.push(np);
        reserveCells(np.col, 0, 1, 1);
      }
    }

    // 3b. Summoner Boss: every 2 turns adds 3 bricks in FREE cells only, NEVER in the bottom 3 rows (rows 9, 10, 11)
    const activeSummoner = bossBricks.find(
      (b) => b.bossKind === 'summoner' && !b.markedDestroyed && b.stunnedTurns <= 0
    );
    if (activeSummoner && this.turnNumber % 2 === 0) {
      const maxSummonRow = GRID_ROWS - 4; // rows 0..8 only; never bottom 3 rows (9, 10, 11)
      const freeCells: Array<{ col: number; row: number }> = [];
      for (let r = 0; r <= maxSummonRow; r++) {
        for (let c = 0; c < GRID_COLS; c++) {
          if (!occupiedCells.has(`${c},${r}`)) {
            freeCells.push({ col: c, row: r });
          }
        }
      }
      // Fisher-Yates shuffle free cells
      for (let i = freeCells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = freeCells[i];
        freeCells[i] = freeCells[j];
        freeCells[j] = tmp;
      }
      const worldCfg = getWorldForStage(this.stage);
      const summonBaseHp = getBaseBrickHp(this.stage);
      const summonHp = Math.max(
        3,
        Math.round(summonBaseHp * (activeSummoner.bossPhase === 2 ? 0.85 : 0.65))
      );
      const countToSummon = Math.min(3, freeCells.length);
      for (let i = 0; i < countToSummon; i++) {
        const cell = freeCells[i];
        const mat = worldCfg.brickMaterials[i % worldCfg.brickMaterials.length];
        const summoned = makeBrick(
          this.nextEntityId.current++,
          cell.col,
          cell.row,
          summonHp,
          mat,
          Math.floor(Math.random() * 100000)
        );
        summoned.startY = summoned.targetY - 18;
        summoned.y = summoned.startY;
        this.bricks.push(summoned);
        reserveCells(cell.col, cell.row, 1, 1);
      }
      if (countToSummon > 0) {
        soundEngine.play('power_activate');
      }
    }

    // 4. Move existing pickups 1 row down + random sideways shift into free non-overlapping slots
    for (const p of this.pickups) {
      p.startX = p.x;
      p.startY = p.y;
      const nextRow = p.row + 1;
      const dir = Math.random() < 0.5 ? -1 : 1;
      const cands = [p.col + dir, p.col - dir, p.col];
      for (let dist = 2; dist < GRID_COLS; dist++) {
        cands.push(p.col + dir * dist, p.col - dir * dist);
      }
      let chosenCol = p.col;
      let chosenRow = nextRow;
      let found = false;
      for (const cand of cands) {
        if (canFitCells(cand, nextRow, 1, 1)) {
          chosenCol = cand;
          chosenRow = nextRow;
          found = true;
          break;
        }
      }
      if (!found) {
        for (const cand of cands) {
          if (canFitCells(cand, p.row, 1, 1)) {
            chosenCol = cand;
            chosenRow = p.row;
            break;
          }
        }
      }
      p.col = chosenCol;
      p.row = chosenRow;
      p.targetX = getPickupCellX(p.col);
      p.targetY = BOARD_TOP + p.row * ROW_STEP + CELL_HEIGHT / 2;
      reserveCells(p.col, p.row, 1, 1);
    }

    for (const np of newPickups) {
      this.pickups.push(np);
    }

    this.rowDropTimer = 0;
    this.turnPhase = 'ROW_DESCENDING';
    this.emitHud();
  }

  private finishRowDescent(): void {
    // Stardust Halo mines detonate when bricks drop onto them during row descent!
    this.detonateStardustMinesOnOverlap();
    this.cleanupDestroyedBricks();
    if (this.bricks.length === 0) {
      if (this.isEndless) {
        this.endlessWave++;
        const nextWave = generateEndlessWaveRow(this.endlessWave, this.nextEntityId);
        this.worldId = nextWave.worldId;
        for (const nb of nextWave.bricks) {
          this.bricks.push(nb);
        }
        for (const np of nextWave.pickups) {
          this.pickups.push(np);
        }
      } else {
        this.triggerVictory();
        return;
      }
    }

    this.pickups = this.pickups.filter((p) => p.row < GAME_OVER_ROW);

    const breached = this.bricks.some((b) => b.row + b.rowSpan - 1 >= GAME_OVER_ROW);
    if (breached) {
      this.triggerGameOver();
      return;
    }

    this.turnNumber++;
    this.turnStarted = false;
    if (this.pendingSkinId) {
      this.skinId = this.pendingSkinId;
      this.skinLevel = this.pendingSkinLevel ?? this.skinLevel;
      this.pendingSkinId = null;
      this.pendingSkinLevel = null;
    }
    this.tempOrbsThisTurn = this.nextTurnTempOrbs;
    this.nextTurnTempOrbs = 0;
    this.singleShotsRemaining = Math.min(MAX_BALL_COUNT, this.ballCount + this.tempOrbsThisTurn);
    this.fireballArmed = false;
    this.fireballShotsLeft = 0;
    this.turnPhase = 'READY';
    this.vfx.emitTurnReadyShockwave(this.launcherX, LAUNCHER_Y, this.activeSkinId);
    soundEngine.play('turn_ready');
    this.emitHud();
  }

  private checkVictoryAfterInstantEffect(): void {
    if (this.isEndless) return;
    if (
      this.bricks.length === 0 &&
      this.turnPhase !== 'VICTORY' &&
      this.turnPhase !== 'GAME_OVER'
    ) {
      this.triggerVictory();
    }
  }

  private triggerVictory(): void {
    this.turnPhase = 'VICTORY';
    this.isDraggingAim = false;
    this.singleShotsRemaining = 0;
    this.launchQueueRemaining = 0;
    for (const ball of this.balls) {
      if (!ball.returned) this.detachTrail(ball.trail);
    }
    this.balls = [];
    this.isRecalling = false;
    this.activeBlackHole = null;
    soundEngine.play('victory');

    const stars = this.turnNumber <= 7 ? 3 : this.turnNumber <= 12 ? 2 : 1;
    // Tight coin economy: modest earned coins scaling smoothly across 300 stages
    const stageClearBonus = Math.round(12 + Math.min(88, this.stage * 0.3));
    let chestTier: ChestTier | null = null;
    let chestRewardCoins = 0;

    if (this.isBossStage && this.bossDefeatedThisRun) {
      chestTier =
        this.stage % 75 === 0 ? 'royal' : this.stage % 30 === 0 ? 'epic' : 'bronze';
      chestRewardCoins = chestTier === 'royal' ? 110 : chestTier === 'epic' ? 55 : 28;
    } else if (this.stage % 15 === 0) {
      chestTier = 'bronze';
      chestRewardCoins = 22;
    }

    // Grant 1 random tactical power for the next round
    const grantedPower =
      POWER_UP_ORDER[Math.floor(Math.random() * POWER_UP_ORDER.length)];

    const summary: RunSummary = {
      stage: Math.min(TOTAL_STAGES, this.stage),
      worldId: this.worldId,
      victory: true,
      stars,
      turnsUsed: this.turnNumber,
      bricksBroken: this.bricksBrokenThisRun,
      maxCombo: this.maxCombo,
      baseCoinsEarned: stageClearBonus,
      bonusCoinsEarned: 0,
      bossDefeated: this.bossDefeatedThisRun,
      chestTier,
      chestRewardCoins,
      doubleCoinsClaimed: false,
      grantedPower,
      rescuedOrbId: this.rescuedOrbIdThisRun,
      reviveAvailable: false,
      rewardClaimId: `win_${this.stage}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };

    this.emitHud();
    this.callbacks.onRunComplete(summary);
  }

  private triggerGameOver(): void {
    this.turnPhase = 'GAME_OVER';
    this.isDraggingAim = false;
    this.singleShotsRemaining = 0;
    this.launchQueueRemaining = 0;
    this.balls = [];
    this.isRecalling = false;
    this.lingeringTrails = [];
    this.activeBlackHole = null;
    soundEngine.play('purchase_fail');

    const noPayout = this.reviveUsedThisRun || this.bricksBrokenThisRun < 20;
    const grantedPower =
      !noPayout && this.turnNumber >= 2
        ? POWER_UP_ORDER[Math.floor(Math.random() * POWER_UP_ORDER.length)]
        : null;
    const baseCoinsEarned = noPayout
      ? 0
      : this.isEndless
      ? Math.min(60, Math.max(5, Math.floor(this.endlessWave * 1.5 + this.bricksBrokenThisRun * 0.15)))
      : Math.min(10, Math.max(2, Math.floor(this.bricksBrokenThisRun * 0.25)));

    const summary: RunSummary = {
      stage: this.stage,
      worldId: this.worldId,
      isEndless: this.isEndless,
      endlessWave: this.isEndless ? this.endlessWave : undefined,
      victory: false,
      stars: 0,
      turnsUsed: this.turnNumber,
      bricksBroken: this.bricksBrokenThisRun,
      maxCombo: this.maxCombo,
      baseCoinsEarned,
      bonusCoinsEarned: 0,
      bossDefeated: false,
      chestTier: null,
      chestRewardCoins: 0,
      doubleCoinsClaimed: false,
      grantedPower,
      rescuedOrbId: null,
      reviveAvailable: !this.reviveUsedThisRun,
      rewardClaimId: `${this.isEndless ? 'endless' : 'loss'}_${this.stage}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    };

    this.emitHud();
    this.callbacks.onRunComplete(summary);
  }

  private isDangerActive(): boolean {
    return this.bricks.some((b) => !b.markedDestroyed && b.row + b.rowSpan - 1 >= DANGER_ROW);
  }

  private emitHud(): void {
    const activeBosses = this.bricks.filter((b) => b.isBoss && !b.markedDestroyed);
    const primaryBoss = activeBosses[0];
    const bossHpTotal = activeBosses.reduce((sum, b) => sum + Math.ceil(b.hp), 0);
    const bossMaxHpTotal = activeBosses.reduce((sum, b) => sum + b.maxHp, 0);
    const bossShieldTotal = activeBosses.reduce((sum, b) => sum + Math.ceil(b.armorShield), 0);
    const bossMaxShieldTotal = activeBosses.reduce((sum, b) => sum + b.maxArmorShield, 0);
    const bossMaxPhase: 1 | 2 = activeBosses.some((b) => b.bossPhase === 2) ? 2 : 1;
    const world = getWorldForStage(this.stage);
    const snapshot: HudSnapshot = {
      stage: this.stage,
      worldId: this.worldId,
      turnPhase: this.turnPhase,
      ballCount: this.ballCount,
      ballsToThrow:
        this.turnPhase === 'LAUNCHING' ? this.launchQueueRemaining : this.singleShotsRemaining,
      ballsInFlight: this.balls.filter((b) => !b.returned).length,
      nextTurnExtraBalls: this.nextTurnExtraBalls,
      throwMode: this.throwMode,
      activeBallId: this.activeSkinId,
      modeBadgeText: this.modeBadgeText,
      turnNumber: this.turnNumber,
      combo: this.combo,
      stageCoins: this.stageCoins,
      bricksRemaining: this.bricks.length,
      dangerActive: this.isDangerActive(),
      fastForward: this.speedMultiplier > 1,
      speedMultiplier: this.speedMultiplier,
      fireballArmed: this.fireballArmed,
      activeBlackHole: Boolean(this.activeBlackHole),
      bossHp: bossHpTotal,
      bossMaxHp: bossMaxHpTotal,
      bossShield: bossShieldTotal,
      bossMaxShield: bossMaxShieldTotal,
      bossPhase: primaryBoss ? bossMaxPhase : 1,
      bossName: primaryBoss ? (primaryBoss.bossDisplayName || world.bossName) : '',
      bossKind: primaryBoss ? primaryBoss.bossKind : undefined,
      isShapeStage: this.isShapeStage,
      shapeName: this.shapeName,
      isEndless: this.isEndless,
      endlessWave: this.endlessWave,
      hardMode: this.hardMode,
      score: this.score,
      launcherXNorm: Math.max(0, Math.min(1, this.launcherX / Math.max(1, WORLD_WIDTH))),
      canChangeOrb: this.canChangeOrbNow(),
    };
    // Skip React re-render when nothing on the HUD changed.
    const key = JSON.stringify(snapshot);
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;
    this.callbacks.onHudUpdate(snapshot);
  }

  // ==================== RENDERING ====================

  private render(): void {
    if (!this.canvas || !this.ctx) return;
    const ctx = this.ctx;
    const dpr = this.canvas.width / WORLD_WIDTH;
    const assets = getCachedAssetBank();
    const activeId = this.activeSkinId;

    // Stamp equipped (or trial) live animated orb ONCE per frame for 60/120 FPS performance
    sharedOrbBuffer.prepareFrame(activeId, this.elapsedTime, this.orbSpin);

    // Prepare shared WebGL 3D pickup buffers once per frame only for active pickup types on board
    let needPlus1 = false;
    let needPlus2 = false;
    let needCoin = false;
    let needMultiplier = false;
    for (const p of this.pickups) {
      if (p.collected) continue;
      if (p.type === 'plus_ball') {
        if (p.value >= 2) needPlus2 = true;
        else needPlus1 = true;
      } else if (p.type === 'coin') {
        needCoin = true;
      } else if (p.type === 'multiplier') {
        needMultiplier = true;
      }
    }
    preparePickupBuffers(this.elapsedTime, needPlus1, needPlus2, needCoin, needMultiplier);

    ctx.save();
    ctx.scale(dpr, dpr);

    // 1. Cached Obsidian-Navy Grid Background + 60 FPS Optical-Fiber LED Runners
    const bgCanvas = getWorldBackgroundCanvas(this.worldId);
    ctx.drawImage(bgCanvas, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    drawLedGridOverlay(ctx, this.elapsedTime);

    // 2. Apply board-only damped screen shake
    const shake = this.vfx.getShakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);

    // 3. Active Black Hole Singularity
    if (this.activeBlackHole) {
      this.renderBlackHole(ctx, this.activeBlackHole);
    }

    // 5. Bricks & Cryo Link tethers
    for (const brick of this.bricks) {
      drawBrick(ctx, brick, this.elapsedTime, this.hardMode);
    }
    this.renderOrbSubEntities(ctx);

    // 6. Pickups (+1 Orb, +10G Coin, Trial Ball Crate, Laser Crosshair, Cryo-Freeze Orb)
    for (const p of this.pickups) {
      if (!p.collected) this.renderPickup(ctx, p);
    }

    // 7. Aiming Raycast Preview (works both before first shot and mid-turn between single throws)
    if (this.isDraggingAim && this.canAimNow()) {
      this.renderAimRaycast(ctx);
    }

    // 8. ALL Back Trails strictly BEHIND launcher & active orbs
    for (const tr of this.lingeringTrails) {
      tr.draw(ctx, false, 1.28);
    }
    for (const ball of this.balls) {
      if (!ball.returned) {
        const scale = ball.isMega ? 1.85 : ball.isMiniBall ? 0.85 : ball.isFireball ? 1.55 : 1.34;
        ball.trail.draw(ctx, false, scale);
      }
    }

    // 9. Launcher Base & Ready Live Animated Orb + Floating Mode Switch Badge
    this.renderLauncher(ctx, assets);

    // 10. Active In-Flight Animated Orbs (with squash & stretch, Mega xN power pool, pulse swell, and polarity)
    for (const ball of this.balls) {
      if (ball.returned) continue;
      const pulseScale = getPulseVisualScale(ball);
      const polarityRing =
        ball.effectiveSkinId === 'dual_polarity'
          ? ball.polarity === 'cool'
            ? '#00D8F5'
            : '#E8389B'
          : undefined;
      this.renderLiveOrb(
        ctx,
        ball.x,
        ball.y,
        ball.visualRadius * pulseScale,
        ball.isFireball,
        ball.squashX,
        ball.squashY,
        ball.isMega,
        ball.isMega ? Math.max(1, Math.ceil(ball.megaPower)) : 1,
        ball.flareCharged,
        polarityRing
      );
    }

    // 11. Pooled VFX (Bounce Ripples, Sparks, Shockwaves, Lasers, Lightning, Shards, Popups, Danger)
    this.vfx.render(ctx, assets.launcherRings, this.isDangerActive());

    // 12. Optional Debug Overlay
    if (this.debug.enabled) {
      this.renderDebugOverlay(ctx);
    }

    ctx.restore(); // end shake
    ctx.restore(); // end dpr scale
  }

  private renderOrbSubEntities(ctx: CanvasRenderingContext2D): void {
    // 1. Aurora Veil glowing wakes
    for (const wk of this.auroraWakes) {
      const a = Math.max(0, wk.life / wk.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a * 0.55;
      const r = wk.isMega ? 18 : 13;
      const grad = ctx.createRadialGradient(wk.x, wk.y, 1, wk.x, wk.y, r);
      grad.addColorStop(0, '#6EE7B7');
      grad.addColorStop(0.55, '#10B981');
      grad.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(wk.x, wk.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Cryo Link glowing tethers between linked bricks
    if (this.cryoLinks.length > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      for (const group of this.cryoLinks) {
        for (let i = 0; i < group.length - 1; i++) {
          const b1 = this.bricks.find((b) => b.id === group[i] && !b.markedDestroyed);
          const b2 = this.bricks.find((b) => b.id === group[i + 1] && !b.markedDestroyed);
          if (!b1 || !b2) continue;
          ctx.beginPath();
          ctx.moveTo(b1.x + b1.width / 2, b1.y + b1.height / 2);
          ctx.lineTo(b2.x + b2.width / 2, b2.y + b2.height / 2);
          ctx.stroke();
        }
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 3. Stardust Halo stationary mines
    for (const m of this.stardustMines) {
      const p = 1 + Math.sin(m.pulse) * 0.14;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(0, 0, 1, 0, 0, m.radius * 1.45 * p);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      g.addColorStop(0.5, 'rgba(226, 232, 240, 0.48)');
      g.addColorStop(1, 'rgba(226, 232, 240, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, m.radius * 1.45 * p, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, m.radius * 0.72 * p, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Magma Drip falling embers & globs
    for (const drop of this.emberDrops) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(drop.x, drop.y, 1, drop.x, drop.y, drop.radius * 2.1);
      g.addColorStop(0, '#FEF08A');
      g.addColorStop(0.5, '#F97316');
      g.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(drop.x, drop.y, drop.radius * 2.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Prism Burst short radial sparks
    for (const sp of this.miniSparks) {
      const a = Math.max(0, sp.life / sp.maxLife);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      ctx.strokeStyle = sp.color;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x - sp.vx * 0.025, sp.y - sp.vy * 0.025);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderBlackHole(ctx: CanvasRenderingContext2D, bh: ActiveBlackHole): void {
    drawVortexBlackHole(ctx, bh.x, bh.y, bh.radius, this.elapsedTime);
  }

  private renderPickup(ctx: CanvasRenderingContext2D, p: Pickup): void {
    if (p.type === 'plus_ball') {
      drawRingPickup(ctx, p.x, p.y, p.radius, p.value, this.elapsedTime);
      return;
    }
    if (p.type === 'coin') {
      drawGoldCoinPickup(ctx, p.x, p.y, p.radius, this.elapsedTime);
      return;
    }
    if (p.type === 'multiplier') {
      drawMultiplierCrystalPickup(ctx, p.x, p.y, p.radius, this.elapsedTime);
      return;
    }
    if (p.type === 'laser_crosshair') {
      drawNeonHeartCrosshairPickup(
        ctx,
        p.x,
        p.y,
        p.radius,
        this.elapsedTime,
        Boolean(p.triggeredThisTurn)
      );
      return;
    }

    const pulse = 1 + Math.sin(p.pulsePhase) * 0.1;
    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.type === 'cryo_orb') {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#BAE6FD';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(-Math.cos(a) * 7, -Math.sin(a) * 7);
        ctx.lineTo(Math.cos(a) * 7, Math.sin(a) * 7);
        ctx.stroke();
      }
    } else if (p.type === 'rescue_orb') {
      const skin = p.rescueBallId ? BALL_SKINS[p.rescueBallId] : BALL_SKINS[DEFAULT_BALL_ID];
      const r = p.radius * pulse;

      // Golden beacon aura
      const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.85);
      aura.addColorStop(0, `${skin.primaryColor}AA`);
      aura.addColorStop(0.55, 'rgba(250, 204, 21, 0.35)');
      aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.85, 0, Math.PI * 2);
      ctx.fill();

      // Glowing trapped orb core inside the cage
      const orbGrad = ctx.createRadialGradient(-r * 0.22, -r * 0.24, 1, 0, 0, r * 0.72);
      orbGrad.addColorStop(0, skin.accentColor);
      orbGrad.addColorStop(0.55, skin.primaryColor);
      orbGrad.addColorStop(1, skin.secondaryColor);
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      // Metallic prison cage ring + vertical bars
      ctx.strokeStyle = '#FDE047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.98, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.92)';
      ctx.lineWidth = 1.8;
      for (const offset of [-0.46, 0, 0.46]) {
        const bx = offset * r;
        const halfH = Math.sqrt(Math.max(0, r * r * 0.92 - bx * bx));
        ctx.beginPath();
        ctx.moveTo(bx, -halfH);
        ctx.lineTo(bx, halfH);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  private renderAimRaycast(ctx: CanvasRenderingContext2D): void {
    const cfg = BALL_SKINS[this.activeSkinId];
    let ox = this.launcherX;
    let oy = LAUNCHER_Y;
    let dx = Math.cos(this.aimAngle);
    let dy = Math.sin(this.aimAngle);

    const points: Array<{ x: number; y: number }> = [{ x: ox, y: oy }];
    let totalDist = 0;
    const maxDist = 560;
    let bounces = 0;

    while (totalDist < maxDist && bounces <= 1) {
      const step = 6;
      ox += dx * step;
      oy += dy * step;
      totalDist += step;

      if (ox - BALL_COLLISION_RADIUS <= BOARD_LEFT) {
        ox = BOARD_LEFT + BALL_COLLISION_RADIUS;
        dx = Math.abs(dx);
        points.push({ x: ox, y: oy });
        bounces++;
      } else if (ox + BALL_COLLISION_RADIUS >= BOARD_RIGHT) {
        ox = BOARD_RIGHT - BALL_COLLISION_RADIUS;
        dx = -Math.abs(dx);
        points.push({ x: ox, y: oy });
        bounces++;
      } else if (oy - BALL_COLLISION_RADIUS <= BOARD_TOP) {
        oy = BOARD_TOP + BALL_COLLISION_RADIUS;
        dy = Math.abs(dy);
        points.push({ x: ox, y: oy });
        bounces++;
      } else {
        let hitBrick = false;
        for (const brick of this.bricks) {
          if (brick.markedDestroyed) continue;
          const cx = Math.max(brick.x, Math.min(ox, brick.x + brick.width));
          const cy = Math.max(brick.y, Math.min(oy, brick.y + brick.height));
          const ddx = ox - cx;
          const ddy = oy - cy;
          if (ddx * ddx + ddy * ddy <= BALL_COLLISION_RADIUS * BALL_COLLISION_RADIUS) {
            points.push({ x: ox, y: oy });
            if (Math.abs(ddx) > Math.abs(ddy)) dx = -dx;
            else dy = -dy;
            bounces++;
            hitBrick = true;
            break;
          }
        }
        if (hitBrick && bounces > 1) break;
      }
    }
    points.push({ x: ox, y: oy });

    ctx.save();
    ctx.strokeStyle = this.fireballArmed ? '#FB923C' : cfg.primaryColor;
    ctx.lineWidth = this.throwMode === 'mega' ? 3.4 : 2.2;
    ctx.setLineDash(this.throwMode === 'mega' ? [8, 7] : [4, 9]);
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    if (points.length >= 2) {
      const impact = points[1];
      ctx.fillStyle = this.fireballArmed ? '#FACC15' : cfg.accentColor;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(impact.x, impact.y, this.throwMode === 'mega' ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderLauncher(
    ctx: CanvasRenderingContext2D,
    assets: ReturnType<typeof getCachedAssetBank>
  ): void {
    const activeId = this.activeSkinId;
    const cfg = BALL_SKINS[activeId];
    const hasBallsToThrow = this.singleShotsRemaining > 0 || this.launchQueueRemaining > 0;
    const allLaunchedInFlight =
      (this.turnPhase === 'LAUNCHING' || this.turnPhase === 'VOLLEY') && !hasBallsToThrow;
    const displayX = this.isRecalling
      ? this.recallTargetX
      : hasBallsToThrow
      ? this.launcherX
      : (this.nextLauncherX ?? this.launcherX);
    const isMegaArmed = this.throwMode === 'mega' && hasBallsToThrow;
    const readyCount = this.singleShotsRemaining > 0 ? this.singleShotsRemaining : this.ballCount;

    // Once all balls are launched, remove the bottom source completely (show only a faint homing target if actively recalling)
    if (allLaunchedInFlight) {
      if (this.isRecalling) {
        ctx.save();
        ctx.translate(displayX, LAUNCHER_Y);
        ctx.strokeStyle = cfg.accentColor;
        ctx.globalAlpha = 0.5 + Math.sin(this.elapsedTime * 18) * 0.25;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, BALL_VISUAL_RADIUS * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    // Subtle next-turn landing marker if a ball already returned while more throws remain
    if (
      hasBallsToThrow &&
      this.nextLauncherX !== null &&
      Math.abs(this.nextLauncherX - this.launcherX) > 4
    ) {
      ctx.save();
      ctx.translate(this.nextLauncherX, LAUNCHER_Y);
      ctx.strokeStyle = cfg.accentColor;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, BALL_VISUAL_RADIUS * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(displayX, LAUNCHER_Y);

    if (assets.launcherRings[activeId]) {
      ctx.save();
      ctx.rotate(this.elapsedTime * (isMegaArmed ? 1.8 : 0.9));
      ctx.globalAlpha = this.isDraggingAim || isMegaArmed ? 0.92 : 0.56;
      const ringSize = isMegaArmed
        ? 82 + Math.sin(this.elapsedTime * 8) * 4
        : this.isDraggingAim
        ? 68
        : 58;
      ctx.drawImage(assets.launcherRings[activeId], -ringSize / 2, -ringSize / 2, ringSize, ringSize);
      ctx.restore();
    }

    if (this.fireballArmed) {
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, 26 + Math.sin(this.elapsedTime * 12) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    if (
      this.turnPhase === 'READY' ||
      this.turnPhase === 'AIMING' ||
      this.nextLauncherX !== null ||
      hasBallsToThrow
    ) {
      this.renderLiveOrb(
        ctx,
        displayX,
        LAUNCHER_Y,
        isMegaArmed ? BALL_VISUAL_RADIUS * 1.34 : BALL_VISUAL_RADIUS + 1.5,
        this.fireballArmed,
        0,
        0,
        isMegaArmed,
        readyCount,
        false
      );
    }

    ctx.save();
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = isMegaArmed ? '#FEF08A' : cfg.accentColor;
    let countLabel: string;
    if (isMegaArmed) {
      countLabel = `MEGA x${readyCount}`;
    } else if (this.turnPhase === 'VOLLEY' && this.singleShotsRemaining > 0) {
      countLabel = `x${this.singleShotsRemaining} left`;
    } else {
      countLabel = `x${this.ballCount}${this.nextTurnExtraBalls > 0 ? ` (+${this.nextTurnExtraBalls})` : ''}`;
    }
    ctx.fillText(countLabel, displayX, LAUNCHER_Y + (isMegaArmed ? 25 : 23));
    ctx.restore();

    // 1-second Floating Mode Switch / Trial Activation Badge directly above launcher
    if (this.modeBadgeText && this.modeBadgeTimer > 0) {
      const progress = 1 - this.modeBadgeTimer / Math.max(0.01, this.modeBadgeDuration);
      const alpha = progress < 0.12 ? progress / 0.12 : progress > 0.78 ? (1 - progress) / 0.22 : 1;
      const floatY = LAUNCHER_Y - 56 - progress * 10;
      const badgeX = Math.max(BOARD_LEFT + 115, Math.min(BOARD_RIGHT - 115, displayX));

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.font = '800 10.5px "JetBrains Mono", monospace';
      const textW = ctx.measureText(this.modeBadgeText).width;
      const padX = 12;
      const boxW = Math.min(BOARD_WIDTH - 24, textW + padX * 2);
      const boxH = 24;

      ctx.fillStyle = 'rgba(13, 14, 18, 0.92)';
      ctx.strokeStyle = cfg.primaryColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(badgeX - boxW / 2, floatY - boxH / 2, boxW, boxH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#FEF9C3';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.modeBadgeText, badgeX, floatY + 0.5, boxW - 10);
      ctx.restore();
    }
  }

  private renderLiveOrb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    visualRadius: number,
    isFireball: boolean,
    squashX: number,
    squashY: number,
    isMega = false,
    megaCount = 1,
    isChargedRing = false,
    polarityColor?: string
  ): void {
    ctx.save();
    ctx.translate(x, y);

    if (isMega) {
      const cfg = BALL_SKINS[this.activeSkinId];
      const pulse = 1 + Math.sin(this.elapsedTime * 11) * 0.08;
      const glow = ctx.createRadialGradient(0, 0, visualRadius * 0.35, 0, 0, visualRadius * 1.95 * pulse);
      glow.addColorStop(0, `${cfg.primaryColor}99`);
      glow.addColorStop(0.55, `${cfg.secondaryColor}44`);
      glow.addColorStop(1, `${cfg.primaryColor}00`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, visualRadius * 1.95 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isFireball) {
      const glow = ctx.createRadialGradient(0, 0, visualRadius * 0.4, 0, 0, visualRadius * 2.1);
      glow.addColorStop(0, 'rgba(250, 204, 21, 0.85)');
      glow.addColorStop(0.55, 'rgba(249, 115, 22, 0.45)');
      glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, 0, visualRadius * 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isChargedRing || polarityColor) {
      ctx.strokeStyle = polarityColor ?? '#FACC15';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, visualRadius * 1.18 + Math.sin(this.elapsedTime * 16) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }

    const sx = Math.max(0.76, Math.min(1.26, 1 - squashX + squashY * 0.55));
    const sy = Math.max(0.76, Math.min(1.26, 1 - squashY + squashX * 0.55));
    ctx.scale(sx, sy);

    sharedOrbBuffer.drawStamped(ctx, visualRadius);

    ctx.restore();
  }

  private renderDebugOverlay(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    if (this.debug.showBrickBounds) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.7)';
      ctx.lineWidth = 1;
      for (const b of this.bricks) {
        ctx.strokeRect(b.x, b.y, b.width, b.height);
      }
    }
    if (this.debug.showCollisionCircles) {
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 1.2;
      for (const ball of this.balls) {
        if (ball.returned) continue;
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (this.debug.showVelocityVectors) {
      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 1.2;
      for (const ball of this.balls) {
        if (ball.returned) continue;
        ctx.beginPath();
        ctx.moveTo(ball.x, ball.y);
        ctx.lineTo(ball.x + ball.vx * 0.045, ball.y + ball.vy * 0.045);
        ctx.stroke();
      }
    }
    if (this.debug.showTurnHud) {
      ctx.fillStyle = 'rgba(13, 14, 18, 0.85)';
      ctx.fillRect(BOARD_LEFT + 6, BOARD_TOP + 6, 250, 44);
      ctx.fillStyle = '#34D399';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.fillText(
        `PHASE:${this.turnPhase} ORBS:${this.balls.length} BRICKS:${this.bricks.length}`,
        BOARD_LEFT + 12,
        BOARD_TOP + 21
      );
      ctx.fillText(
        `ORB:${this.skinId} TRAIL:${this.trailStyleId}`,
        BOARD_LEFT + 12,
        BOARD_TOP + 37
      );
    }
    ctx.restore();
  }
}
