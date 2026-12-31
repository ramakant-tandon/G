import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronsDown,
  Crosshair,
  Download,
  FastForward,
  Flame,
  FlaskConical,
  Gamepad2,
  Globe2,
  Infinity as InfinityIcon,
  Pause,
  Play,
  ShoppingBag,
  Swords,
  Trophy,
  Tv,
  User,
  Wind,
  Wrench,
} from 'lucide-react';
import { AdBannerSlot } from './components/AdBannerSlot';
import { ArmoryPanel } from './components/ArmoryPanel';
import { CoinCounter } from './components/CoinCounter';
import { CoinIcon } from './components/GameIcons';
import { PowerLabPanel } from './components/PowerLabPanel';
import { PowerRestockModal } from './components/PowerRestockModal';
import { PowerStackToggle } from './components/PowerStackToggle';
import { QuickOrbSwitcher } from './components/QuickOrbSwitcher';
import { RewardedAdModal } from './components/RewardedAdModal';
import { PauseModal, ResultModal } from './components/RunModal';
import { ShopPanel } from './components/ShopPanel';
import { WorldsPanel } from './components/WorldsPanel';
import {
  FREE_COIN_AD_REWARD,
  MAX_DAILY_FREE_COIN_ADS,
  adManager,
  type AdSessionMetrics,
} from './game/adManager';
import { preloadAssets } from './game/assets';
import { soundEngine } from './game/audio';
import {
  BALL_SKINS,
  DEFAULT_BALL_ID,
  MAX_ORB_LEVEL,
  MAX_POWER_LEVEL,
  POWER_UP_ORDER,
  POWER_UPS,
  TOTAL_STAGES,
  TRAIL_STYLES_META,
  getTrailUnlockSpec,
  getWorldForStage,
} from './game/config';
import { VolleyBreakerEngine } from './game/engine';
import {
  createDevSave,
  evaluateMilestoneUnlocks,
  getTodayKey,
  loadPlayMode,
  loadSave,
  persistPlayMode,
  persistSave,
  resetSave,
} from './game/persistence';
import type {
  AdPlacement,
  BallSkinId,
  DebugOptions,
  HudSnapshot,
  PlayMode,
  PowerUpId,
  RunSummary,
  SaveDataV1,
  ScreenTab,
  ThrowMode,
  TrailStyleId,
} from './game/types';

interface PendingAd {
  placement: AdPlacement;
  token: string;
  previewText: string;
  targetPowerId?: PowerUpId;
  afterInterstitialAction?: () => void;
}

const INITIAL_HUD: HudSnapshot = {
  stage: 1,
  worldId: 'cyber_navy',
  turnPhase: 'READY',
  ballCount: 5,
  ballsToThrow: 5,
  ballsInFlight: 0,
  nextTurnExtraBalls: 0,
  throwMode: 'single',
  activeBallId: DEFAULT_BALL_ID,
  modeBadgeText: null,
  turnNumber: 1,
  combo: 0,
  stageCoins: 0,
  bricksRemaining: 0,
  dangerActive: false,
  fastForward: false,
  speedMultiplier: 1,
  fireballArmed: false,
  activeBlackHole: false,
  bossHp: 0,
  bossMaxHp: 0,
  bossShield: 0,
  bossMaxShield: 0,
  bossPhase: 1,
  bossName: '',
  isEndless: false,
  endlessWave: 1,
  hardMode: false,
  score: 0,
  launcherXNorm: 0.5,
  canChangeOrb: true,
};

// VITE_DEV_MENU=true keeps the dev menu in test APKs. Set false for Play Store builds.
const IS_RELEASE_APK =
  import.meta.env.VITE_DEV_MENU !== 'true' &&
  (import.meta.env.VITE_APK_BUILD === 'true' ||
  (typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor
        ?.isNativePlatform?.()
    )));

export default function App() {
  const [playMode, setPlayMode] = useState<PlayMode>(() =>
    IS_RELEASE_APK ? 'user' : loadPlayMode()
  );
  const [userSave, setUserSave] = useState<SaveDataV1>(() => loadSave());
  const [devSave, setDevSave] = useState<SaveDataV1>(() => createDevSave(loadSave()));
  const save = !IS_RELEASE_APK && playMode === 'dev' ? devSave : userSave;

  const [activeTab, setActiveTab] = useState<ScreenTab>('play');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [assetsReady, setAssetsReady] = useState(false);

  const [restockPower, setRestockPower] = useState<PowerUpId | null>(null);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [chestOpened, setChestOpened] = useState(false);
  const [pendingAd, setPendingAd] = useState<PendingAd | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [adMetrics, setAdMetrics] = useState<AdSessionMetrics>(() => adManager.getMetrics());
  const [devStageInput, setDevStageInput] = useState<string>('1');

  const [debug, setDebug] = useState<DebugOptions>({
    enabled: false,
    showCollisionCircles: true,
    showBrickBounds: true,
    showVelocityVectors: true,
    showAimRaycast: true,
    showTurnHud: true,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<VolleyBreakerEngine | null>(null);
  const saveRef = useRef<SaveDataV1>(save);
  const userSaveRef = useRef<SaveDataV1>(userSave);
  const devSaveRef = useRef<SaveDataV1>(devSave);
  const playModeRef = useRef<PlayMode>(playMode);
  const hudRef = useRef<HudSnapshot>(hud);
  const claimedTokensRef = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);

  saveRef.current = save;
  userSaveRef.current = userSave;
  devSaveRef.current = devSave;
  playModeRef.current = playMode;
  hudRef.current = hud;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const updateSave = useCallback((updater: (prev: SaveDataV1) => SaveDataV1) => {
    if (playModeRef.current === 'dev') {
      setDevSave((prev) => updater(prev));
    } else {
      setUserSave((prev) => {
        const next = updater(prev);
        persistSave(next);
        return next;
      });
    }
  }, []);

  // Subscribe to AdMob mediation session metrics for Dev telemetry strip
  useEffect(() => {
    return adManager.subscribe(setAdMetrics);
  }, []);

  // Keep Dev Stage Jump input synced with active stage
  useEffect(() => {
    setDevStageInput(String(hud.stage));
  }, [hud.stage]);

  // Preload procedural launcher rings once on startup
  useEffect(() => {
    let active = true;
    void preloadAssets().then(() => {
      if (active) setAssetsReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync sound settings
  useEffect(() => {
    soundEngine.configure(save.soundMuted, save.soundVolume);
  }, [save.soundMuted, save.soundVolume]);

  // Increment daily challenge progress cleanly
  const advanceChallengeMetric = useCallback(
    (metric: 'bricks_broken' | 'stages_cleared' | 'powers_used' | 'combo_hits', amount: number) => {
      updateSave((prev) => {
        const nextTotalBricks =
          metric === 'bricks_broken' ? prev.totalBricksBroken + amount : prev.totalBricksBroken;
        const dailyChallenges = prev.dailyChallenges.map((ch) => {
          if (ch.metric !== metric) return ch;
          const nextProgress =
            metric === 'combo_hits'
              ? Math.max(ch.progress, amount)
              : Math.min(ch.target, ch.progress + amount);
          return { ...ch, progress: nextProgress };
        });
        return {
          ...prev,
          totalBricksBroken: nextTotalBricks,
          dailyChallenges,
        };
      });
    },
    [updateSave]
  );

  // Initialize authoritative game engine once
  useEffect(() => {
    const engine = new VolleyBreakerEngine({
      onHudUpdate: (nextHud) => setHud(nextHud),
      onBricksBrokenDelta: (delta) => advanceChallengeMetric('bricks_broken', delta),
      onComboReached: (combo) => advanceChallengeMetric('combo_hits', combo),
      onPowerUsed: () => advanceChallengeMetric('powers_used', 1),
      onGridCoinCollected: (amount) => {
        updateSave((prev) => {
          const updated: SaveDataV1 = {
            ...prev,
            coins: prev.coins + amount,
            totalGridCoinsCollected: prev.totalGridCoinsCollected + amount,
          };
          const evalRes = evaluateMilestoneUnlocks(updated);
          if (evalRes.newlyUnlocked.length > 0) {
            const first = evalRes.newlyUnlocked[0];
            window.setTimeout(() => {
              soundEngine.play('victory');
              showToast(`New Orb Unlocked: ${BALL_SKINS[first].name}!`);
            }, 0);
          } else if (evalRes.newlyUnlockedTrails.length > 0) {
            const firstTrail = evalRes.newlyUnlockedTrails[0];
            window.setTimeout(() => {
              soundEngine.play('victory');
              showToast(`New Trail Unlocked: ${TRAIL_STYLES_META[firstTrail].name}!`);
            }, 0);
          }
          return {
            ...updated,
            unlockedBalls: evalRes.unlockedBalls,
            unlockedTrails: evalRes.unlockedTrails,
          };
        });
      },
      onMysteryCoinsClaimed: (stage, coins) => {
        updateSave((prev) => {
          const prevClaimed = prev.claimedMysteryCoinStages ?? [];
          if (prevClaimed.includes(stage)) return prev;
          return {
            ...prev,
            coins: prev.coins + coins,
            claimedMysteryCoinStages: [...prevClaimed, stage],
          };
        });
      },
      onRunComplete: (summary) => {
        if (claimedTokensRef.current.has(summary.rewardClaimId)) return;
        claimedTokensRef.current.add(summary.rewardClaimId);

        const alreadyCleared =
          summary.stage <= saveRef.current.highestClearedStage ||
          (saveRef.current.stageStars[summary.stage] ?? 0) > 0;

        const alreadyClaimedRescue = Boolean(
          summary.rescuedOrbId &&
            (saveRef.current.claimedRescueStages ?? []).includes(summary.stage)
        );
        const effectiveRescuedOrb =
          summary.victory && summary.rescuedOrbId && !alreadyClaimedRescue
            ? summary.rescuedOrbId
            : null;

        // Replaying an already-cleared stage never pays the victory chest again
        const effectiveSummary: RunSummary = {
          ...summary,
          rescuedOrbId: effectiveRescuedOrb,
          ...(summary.victory && alreadyCleared
            ? {
                chestTier: null,
                chestRewardCoins: 0,
              }
            : {}),
        };

        setRestockPower(null);
        setChestOpened(false);
        setRunSummary(effectiveSummary);

        updateSave((prev) => {
          const wasCleared =
            summary.stage <= prev.highestClearedStage ||
            (prev.stageStars[summary.stage] ?? 0) > 0;
          const nextStageStars = { ...prev.stageStars };
          let highestStage = prev.highestStage;
          let highestClearedStage = prev.highestClearedStage;
          let totalBossesDefeated = prev.totalBossesDefeated;
          let dailyChallenges = prev.dailyChallenges;
          let unlockedBalls = prev.unlockedBalls;
          let claimedRescueStages = prev.claimedRescueStages ?? [];
          let endlessBestWave = prev.endlessBestWave ?? 0;

          if (summary.isEndless) {
            endlessBestWave = Math.max(endlessBestWave, summary.endlessWave ?? 1);
          } else if (summary.victory) {
            nextStageStars[summary.stage] = Math.max(
              nextStageStars[summary.stage] ?? 0,
              summary.stars
            );
            highestStage = Math.min(TOTAL_STAGES, Math.max(prev.highestStage, summary.stage + 1));
            highestClearedStage = Math.min(
              TOTAL_STAGES,
              Math.max(prev.highestClearedStage, summary.stage)
            );
            if (summary.bossDefeated && !wasCleared) {
              totalBossesDefeated += 1;
            }
            if (summary.rescuedOrbId && !claimedRescueStages.includes(summary.stage)) {
              claimedRescueStages = [...claimedRescueStages, summary.stage];
              if (!unlockedBalls.includes(summary.rescuedOrbId)) {
                const rescuedId = summary.rescuedOrbId;
                unlockedBalls = [...unlockedBalls, rescuedId];
                window.setTimeout(() => {
                  soundEngine.play('victory');
                  showToast(`Orb Rescued: ${BALL_SKINS[rescuedId].name} Joined Your Armory!`);
                }, 0);
              }
            }
            dailyChallenges = prev.dailyChallenges.map((ch) =>
              ch.metric === 'stages_cleared'
                ? { ...ch, progress: Math.min(ch.target, ch.progress + 1) }
                : ch
            );
          }

          // Award +1 random power for the next play after each completed round
          const nextPowerStock = { ...prev.powerStock };
          if (summary.grantedPower) {
            nextPowerStock[summary.grantedPower] = Math.min(
              99,
              (nextPowerStock[summary.grantedPower] ?? 0) + 1
            );
          }

          const updated: SaveDataV1 = {
            ...prev,
            coins: prev.coins + summary.baseCoinsEarned,
            highestStage,
            highestClearedStage,
            stageStars: nextStageStars,
            totalBossesDefeated,
            dailyChallenges,
            powerStock: nextPowerStock,
            unlockedBalls,
            claimedRescueStages,
            endlessBestWave,
          };
          const evalRes = evaluateMilestoneUnlocks(updated);
          if (evalRes.newlyUnlocked.length > 0) {
            const first = evalRes.newlyUnlocked[0];
            window.setTimeout(() => {
              soundEngine.play('victory');
              showToast(`New Orb Unlocked: ${BALL_SKINS[first].name}!`);
            }, 0);
          } else if (evalRes.newlyUnlockedTrails.length > 0) {
            const firstTrail = evalRes.newlyUnlockedTrails[0];
            window.setTimeout(() => {
              soundEngine.play('victory');
              showToast(`New Trail Unlocked: ${TRAIL_STYLES_META[firstTrail].name}!`);
            }, 0);
          }
          return {
            ...updated,
            unlockedBalls: evalRes.unlockedBalls,
            unlockedTrails: evalRes.unlockedTrails,
          };
        });
      },
    });

    engineRef.current = engine;
    const s = saveRef.current;
    engine.setLoadout(
      s.selectedBall,
      s.ballLevels[s.selectedBall] ?? 1,
      s.selectedTrail,
      s.powerLevels,
      s.reducedMotion,
      s.unlockedBalls
    );
    engine.setThrowMode(s.throwMode, false);
    engine.setHardMode(Boolean(s.hardMode));

    if (canvasRef.current) {
      engine.attachCanvas(canvasRef.current);
      engine.startStage(s.currentStage, s.unlockedBalls, {
        claimedMysteryCoinStages: s.claimedMysteryCoinStages,
        claimedRescueStages: s.claimedRescueStages,
      });
    }

    const onResize = () => {
      engine.resizeCanvas();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        engine.pause();
      }
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      engine.detachCanvas();
    };
  }, [advanceChallengeMetric, showToast, updateSave]);

  // Keep engine loadout synchronized with orb, trail, throw mode, and upgrades
  useEffect(() => {
    engineRef.current?.setLoadout(
      save.selectedBall,
      save.ballLevels[save.selectedBall] ?? 1,
      save.selectedTrail,
      save.powerLevels,
      save.reducedMotion,
      save.unlockedBalls
    );
    engineRef.current?.setThrowMode(save.throwMode, false);
    engineRef.current?.setHardMode(Boolean(save.hardMode));
  }, [
    save.selectedBall,
    save.selectedTrail,
    save.ballLevels,
    save.powerLevels,
    save.reducedMotion,
    save.throwMode,
    save.unlockedBalls,
    save.hardMode,
  ]);

  // Sync debug options (always disabled in release APK)
  useEffect(() => {
    engineRef.current?.setDebugOptions(IS_RELEASE_APK ? { ...debug, enabled: false } : debug);
  }, [debug]);

  // Keyboard shortcuts for desktop ergonomics (1-4 powers, Space pause, Escape closes modals)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (restockPower) {
          setRestockPower(null);
          return;
        }
      }
      if (activeTab !== 'play' || pendingAd || runSummary || restockPower) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (hud.turnPhase === 'PAUSED') engineRef.current?.resume();
        else engineRef.current?.pause();
      } else if (e.key === '1') {
        handleUsePower('black_hole');
      } else if (e.key === '2') {
        handleUsePower('lightning');
      } else if (e.key === '3') {
        handleUsePower('nova_bomb');
      } else if (e.key === '4') {
        handleUsePower('fireball');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Switch between real User Mode (locked progression) and Dev Sandbox Mode
  const handleSwitchPlayMode = (nextMode: PlayMode) => {
    if (IS_RELEASE_APK || nextMode === playMode) return;
    soundEngine.unlock();
    soundEngine.play('purchase_ok');
    persistPlayMode(nextMode);
    playModeRef.current = nextMode;
    setPlayMode(nextMode);

    const targetSave = nextMode === 'dev' ? devSaveRef.current : userSaveRef.current;
    saveRef.current = targetSave;
    setRunSummary(null);
    setChestOpened(false);
    setRestockPower(null);
    setPendingAd(null);

    engineRef.current?.setLoadout(
      targetSave.selectedBall,
      targetSave.ballLevels[targetSave.selectedBall] ?? 1,
      targetSave.selectedTrail,
      targetSave.powerLevels,
      targetSave.reducedMotion,
      targetSave.unlockedBalls
    );
    engineRef.current?.setThrowMode(targetSave.throwMode, false);
    engineRef.current?.setHardMode(Boolean(targetSave.hardMode));
    engineRef.current?.startStage(targetSave.currentStage, targetSave.unlockedBalls, {
      claimedMysteryCoinStages: targetSave.claimedMysteryCoinStages,
      claimedRescueStages: targetSave.claimedRescueStages,
    });

    showToast(
      nextMode === 'dev'
        ? 'Dev Mode · 300 stages, 48 orbs & 98 trails unlocked'
        : 'User Mode · Real locked progression active'
    );
  };

  // Switch navigation tab safely without destroying current board run
  const handleSelectTab = (tab: ScreenTab) => {
    soundEngine.unlock();
    if (tab !== 'play' && activeTab === 'play') {
      if (hud.turnPhase === 'LAUNCHING' || hud.turnPhase === 'VOLLEY') {
        engineRef.current?.pause();
      }
    }
    setActiveTab(tab);
  };

  // Active Power-Up activation with instant Restock Modal (Watch Ad or Buy) when empty
  const handleUsePower = (powerId: PowerUpId) => {
    soundEngine.unlock();
    const stock = saveRef.current.powerStock[powerId] ?? 0;
    if (stock <= 0) {
      soundEngine.play('purchase_fail');
      if (hudRef.current.turnPhase === 'LAUNCHING' || hudRef.current.turnPhase === 'VOLLEY') {
        engineRef.current?.pause();
      }
      setRestockPower(powerId);
      return;
    }
    const activated = engineRef.current?.activatePowerUp(powerId);
    if (activated) {
      updateSave((prev) => ({
        ...prev,
        powerStock: {
          ...prev.powerStock,
          [powerId]: Math.max(0, (prev.powerStock[powerId] ?? 0) - 1),
        },
      }));
    }
  };

  // Orb & Trail handlers — strictly block orb swaps once any orb has been fired this turn
  const handleSelectBall = (id: BallSkinId) => {
    soundEngine.unlock();
    if (!hudRef.current.canChangeOrb) {
      soundEngine.play('purchase_fail');
      showToast('Wait for all orbs to return before switching');
      return;
    }
    if (!saveRef.current.unlockedBalls.includes(id)) {
      soundEngine.play('purchase_fail');
      showToast(`${BALL_SKINS[id].name} is locked · ${BALL_SKINS[id].unlockLabel}`);
      return;
    }
    soundEngine.play('purchase_ok');
    updateSave((prev) => ({
      ...prev,
      selectedBall: id,
    }));
    showToast(`${BALL_SKINS[id].name} equipped`);
  };

  const handleUnlockBallWithCoins = (id: BallSkinId) => {
    soundEngine.unlock();
    const cfg = BALL_SKINS[id];
    if (saveRef.current.unlockedBalls.includes(id)) return;
    if (cfg.unlockCondition.type !== 'coins') return;
    const cost = cfg.unlockCondition.cost;
    if (saveRef.current.coins < cost) {
      soundEngine.play('purchase_fail');
      showToast(`Need ${cost.toLocaleString()} G Coins to unlock ${cfg.name}`);
      return;
    }
    const canSwapNow = hudRef.current.canChangeOrb;
    soundEngine.play('victory');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      unlockedBalls: [...prev.unlockedBalls, id],
      selectedBall: canSwapNow ? id : prev.selectedBall,
    }));
    showToast(
      canSwapNow
        ? `Unlocked & Equipped: ${cfg.name}`
        : `Unlocked ${cfg.name} · Ready after orbs return`
    );
  };

  const handleSelectTrail = (id: TrailStyleId) => {
    soundEngine.unlock();
    if (!saveRef.current.unlockedTrails.includes(id)) {
      soundEngine.play('purchase_fail');
      showToast(`${TRAIL_STYLES_META[id].name} is locked · ${getTrailUnlockSpec(id).unlockLabel}`);
      return;
    }
    soundEngine.play('purchase_ok');
    updateSave((prev) => ({ ...prev, selectedTrail: id, customTrailLocked: true }));
    showToast(`${TRAIL_STYLES_META[id].name} trail equipped`);
  };

  const handleUnlockTrailWithCoins = (id: TrailStyleId) => {
    soundEngine.unlock();
    const cfg = TRAIL_STYLES_META[id];
    if (saveRef.current.unlockedTrails.includes(id)) return;
    const spec = getTrailUnlockSpec(id);
    if (spec.unlockCondition.type !== 'coins') return;
    const cost = spec.unlockCondition.cost;
    if (saveRef.current.coins < cost) {
      soundEngine.play('purchase_fail');
      showToast(`Need ${cost.toLocaleString()} G Coins to unlock ${cfg.name}`);
      return;
    }
    soundEngine.play('victory');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      unlockedTrails: [...prev.unlockedTrails, id],
      selectedTrail: id,
      customTrailLocked: true,
    }));
    showToast(`Unlocked & Equipped: ${cfg.name} Trail`);
  };

  const handleSelectThrowMode = (nextMode: ThrowMode) => {
    soundEngine.unlock();
    if (save.throwMode === nextMode) return;
    updateSave((prev) => ({ ...prev, throwMode: nextMode }));
    engineRef.current?.setThrowMode(nextMode, true);
  };

  const handleToggleHardMode = () => {
    soundEngine.unlock();
    const nextHard = !Boolean(saveRef.current.hardMode);
    soundEngine.play('purchase_ok');
    updateSave((prev) => ({ ...prev, hardMode: nextHard }));
    engineRef.current?.setHardMode(nextHard);
    showToast(nextHard ? 'Hard Mode · Brick numbers hidden' : 'Normal Mode · Brick numbers shown');
  };

  const handleToggleEndless = () => {
    soundEngine.unlock();
    soundEngine.play('purchase_ok');
    setRunSummary(null);
    setChestOpened(false);
    setRestockPower(null);
    setActiveTab('play');
    if (hudRef.current.isEndless) {
      const stageToLoad = saveRef.current.currentStage;
      engineRef.current?.startStage(stageToLoad, saveRef.current.unlockedBalls, {
        claimedMysteryCoinStages: saveRef.current.claimedMysteryCoinStages,
        claimedRescueStages: saveRef.current.claimedRescueStages,
      });
      showToast(`Stage ${stageToLoad} · Campaign Mode`);
    } else {
      engineRef.current?.startEndless(saveRef.current.unlockedBalls);
      showToast('Endless Mode · Survive as many waves as you can!');
    }
  };

  const handleUpgradeBall = (id: BallSkinId) => {
    soundEngine.unlock();
    if (!save.unlockedBalls.includes(id)) return;
    const level = save.ballLevels[id] ?? 1;
    if (level >= MAX_ORB_LEVEL) return;
    const cost = BALL_SKINS[id].upgradeCosts[level - 1];
    if (cost === undefined || save.coins < cost) {
      soundEngine.play('purchase_fail');
      return;
    }
    soundEngine.play('purchase_ok');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      ballLevels: {
        ...prev.ballLevels,
        [id]: Math.min(MAX_ORB_LEVEL, level + 1),
      },
    }));
    showToast(`${BALL_SKINS[id].name} upgraded to Lv ${level + 1}`);
  };

  // Power Lab handlers (15 upgrade tiers)
  const handleUpgradePower = (id: PowerUpId) => {
    soundEngine.unlock();
    const level = save.powerLevels[id] ?? 1;
    if (level >= MAX_POWER_LEVEL) return;
    const cost = POWER_UPS[id].upgradeCosts[level - 1];
    if (cost === undefined || save.coins < cost) {
      soundEngine.play('purchase_fail');
      return;
    }
    soundEngine.play('purchase_ok');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      powerLevels: {
        ...prev.powerLevels,
        [id]: Math.min(MAX_POWER_LEVEL, level + 1),
      },
    }));
    showToast(`${POWER_UPS[id].name} upgraded to Lv ${level + 1}`);
  };

  const handleBuyPowerCharge = (id: PowerUpId, qty: number) => {
    soundEngine.unlock();
    const cfg = POWER_UPS[id];
    const cost = qty === 3 ? Math.round(cfg.chargeCostCoins * 2.5) : cfg.chargeCostCoins * qty;
    if (save.coins < cost) {
      soundEngine.play('purchase_fail');
      return;
    }
    soundEngine.play('purchase_ok');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      powerStock: {
        ...prev.powerStock,
        [id]: Math.min(99, (prev.powerStock[id] ?? 0) + qty),
      },
    }));
    showToast(`+${qty} ${cfg.name} charge${qty > 1 ? 's' : ''} added`);
  };

  // Worlds handler
  const handleLaunchStage = (stageNum: number) => {
    soundEngine.unlock();
    const clampedStage = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stageNum)));
    if (playModeRef.current !== 'dev' && clampedStage > save.highestStage) return;
    setRunSummary(null);
    setChestOpened(false);
    setRestockPower(null);
    updateSave((prev) => ({ ...prev, currentStage: clampedStage }));
    setActiveTab('play');
    engineRef.current?.startStage(clampedStage, save.unlockedBalls, {
      claimedMysteryCoinStages: save.claimedMysteryCoinStages,
      claimedRescueStages: save.claimedRescueStages,
    });
  };

  // Daily Challenge claim
  const handleClaimChallenge = (challengeId: string) => {
    soundEngine.unlock();
    const ch = save.dailyChallenges.find((c) => c.id === challengeId);
    if (!ch || ch.claimed || ch.progress < ch.target) return;
    soundEngine.play('coin');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins + ch.rewardCoins,
      dailyChallenges: prev.dailyChallenges.map((item) =>
        item.id === challengeId ? { ...item, claimed: true } : item
      ),
    }));
    showToast(`Claimed +${ch.rewardCoins} Coins`);
  };

  // Supply Crate purchase
  const handleBuySupplyCrate = (tier: 'bronze' | 'epic' | 'royal', cost: number) => {
    soundEngine.unlock();
    if (save.coins < cost) {
      soundEngine.play('purchase_fail');
      return;
    }
    soundEngine.play('victory');
    updateSave((prev) => {
      const nextStock = { ...prev.powerStock };
      if (tier === 'royal') {
        for (const p of POWER_UP_ORDER) nextStock[p] = Math.min(99, nextStock[p] + 3);
      } else {
        const grants = tier === 'epic' ? 5 : 2;
        for (let i = 0; i < grants; i++) {
          const pick = POWER_UP_ORDER[(prev.coins + i) % POWER_UP_ORDER.length];
          nextStock[pick] = Math.min(99, nextStock[pick] + 1);
        }
      }
      return {
        ...prev,
        coins: prev.coins - cost,
        powerStock: nextStock,
      };
    });
    showToast(
      tier === 'royal'
        ? 'Royal Vault opened · +3 of every power!'
        : tier === 'epic'
        ? 'Epic Chest opened · +5 power charges!'
        : 'Stage Chest opened · +2 power charges!'
    );
  };

  // Rewarded & Interstitial Ad Initiation + Verified Completion
  const handleRequestRewardedAd = (
    placement: AdPlacement,
    opts?: { targetPowerId?: PowerUpId; afterInterstitialAction?: () => void }
  ) => {
    soundEngine.unlock();

    if (placement === 'free_coins_pack') {
      const today = getTodayKey();
      const used =
        saveRef.current.freeCoinAdsDate === today
          ? saveRef.current.freeCoinAdsClaimedToday ?? 0
          : 0;
      if (used >= MAX_DAILY_FREE_COIN_ADS) {
        soundEngine.play('purchase_fail');
        showToast('Daily Bonus Coin Vault limit reached · Come back tomorrow!');
        return;
      }
    }

    if (placement === 'daily_spin') {
      const today = getTodayKey();
      if (saveRef.current.dailySpinClaimedDate === today) {
        soundEngine.play('purchase_fail');
        showToast('Daily Spin already claimed today · Come back tomorrow!');
        return;
      }
    }

    const token = `ad_${placement}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    let previewText = '+1 Black Hole Charge';

    if (placement === 'double_coins' && runSummary) {
      previewText = `+${runSummary.baseCoinsEarned.toLocaleString()} Bonus G Coins (2x Round)`;
    } else if (placement === 'revive_continue') {
      previewText = 'Clear Bottom 2 Rows & Continue Stage';
    } else if (placement === 'refill_power') {
      const pId = opts?.targetPowerId ?? 'black_hole';
      previewText = `+1 ${POWER_UPS[pId].name} Charge`;
    } else if (placement === 'free_coins_pack') {
      previewText = `+${FREE_COIN_AD_REWARD} G Coins`;
    } else if (placement === 'daily_spin') {
      previewText = '45–160 G Coins + 1 Random Power Charge';
    } else if (placement === 'unlock_ball') {
      const nextCount = saveRef.current.rewardedAdsWatched + 1;
      previewText = `Orb Unlock Progress (${nextCount} watched) + 10G`;
    } else if (placement === 'interstitial_stage_end') {
      previewText = 'Short Interstitial Break · Back to Arena in 4s';
    }

    setPendingAd({
      placement,
      token,
      previewText,
      targetPowerId: opts?.targetPowerId,
      afterInterstitialAction: opts?.afterInterstitialAction,
    });
  };

  const handleCompleteRewardedAd = (token: string) => {
    if (!pendingAd || pendingAd.token !== token) return;
    if (claimedTokensRef.current.has(token)) {
      setPendingAd(null);
      return;
    }
    claimedTokensRef.current.add(token);

    const { placement, targetPowerId, afterInterstitialAction } = pendingAd;
    setPendingAd(null);

    if (placement === 'interstitial_stage_end') {
      afterInterstitialAction?.();
      return;
    }

    soundEngine.play('coin');

    if (placement === 'revive_continue') {
      setRunSummary(null);
      setChestOpened(false);
      engineRef.current?.reviveAfterAd();
      updateSave((prev) => {
        const updated: SaveDataV1 = {
          ...prev,
          rewardedAdsWatched: prev.rewardedAdsWatched + 1,
        };
        const res = evaluateMilestoneUnlocks(updated);
        return {
          ...updated,
          unlockedBalls: res.unlockedBalls,
          unlockedTrails: res.unlockedTrails,
        };
      });
      showToast('Revived! Bottom 2 rows cleared — keep pushing!');
    } else if (placement === 'double_coins' && runSummary && !runSummary.doubleCoinsClaimed) {
      const bonus = runSummary.baseCoinsEarned;
      setRunSummary((prev) =>
        prev
          ? {
              ...prev,
              bonusCoinsEarned: prev.bonusCoinsEarned + bonus,
              doubleCoinsClaimed: true,
            }
          : null
      );
      updateSave((prev) => {
        const updated: SaveDataV1 = {
          ...prev,
          coins: prev.coins + bonus,
          rewardedAdsWatched: prev.rewardedAdsWatched + 1,
        };
        const res = evaluateMilestoneUnlocks(updated);
        window.setTimeout(() => {
          showToast(
            res.newlyUnlocked.length > 0
              ? `+${bonus}G & Unlocked ${BALL_SKINS[res.newlyUnlocked[0]].name}!`
              : `2x Bonus applied · +${bonus} G Coins`
          );
        }, 0);
        return {
          ...updated,
          unlockedBalls: res.unlockedBalls,
          unlockedTrails: res.unlockedTrails,
        };
      });
    } else if (placement === 'refill_power' && targetPowerId) {
      const cfg = POWER_UPS[targetPowerId];
      updateSave((prev) => {
        const updated: SaveDataV1 = {
          ...prev,
          rewardedAdsWatched: prev.rewardedAdsWatched + 1,
          powerStock: {
            ...prev.powerStock,
            [targetPowerId]: Math.min(99, (prev.powerStock[targetPowerId] ?? 0) + 1),
          },
        };
        const res = evaluateMilestoneUnlocks(updated);
        window.setTimeout(() => {
          showToast(
            res.newlyUnlocked.length > 0
              ? `+1 ${cfg.name} & Unlocked ${BALL_SKINS[res.newlyUnlocked[0]].name}!`
              : `+1 ${cfg.name} Charge claimed!`
          );
        }, 0);
        return {
          ...updated,
          unlockedBalls: res.unlockedBalls,
          unlockedTrails: res.unlockedTrails,
        };
      });
    } else if (placement === 'free_black_hole') {
      updateSave((prev) => {
        const updated: SaveDataV1 = {
          ...prev,
          rewardedAdsWatched: prev.rewardedAdsWatched + 1,
          powerStock: {
            ...prev.powerStock,
            black_hole: Math.min(99, (prev.powerStock.black_hole ?? 0) + 1),
          },
        };
        const res = evaluateMilestoneUnlocks(updated);
        window.setTimeout(() => {
          showToast(
            res.newlyUnlocked.length > 0
              ? `+1 Black Hole & Unlocked ${BALL_SKINS[res.newlyUnlocked[0]].name}!`
              : '+1 Black Hole Charge claimed'
          );
        }, 0);
        return {
          ...updated,
          unlockedBalls: res.unlockedBalls,
          unlockedTrails: res.unlockedTrails,
        };
      });
    } else if (placement === 'free_coins_pack') {
      const today = getTodayKey();
      updateSave((prev) => {
        const used = prev.freeCoinAdsDate === today ? prev.freeCoinAdsClaimedToday ?? 0 : 0;
        const updated: SaveDataV1 = {
          ...prev,
          coins: prev.coins + FREE_COIN_AD_REWARD,
          rewardedAdsWatched: prev.rewardedAdsWatched + 1,
          freeCoinAdsDate: today,
          freeCoinAdsClaimedToday: used + 1,
        };
        const res = evaluateMilestoneUnlocks(updated);
        window.setTimeout(() => {
          showToast(
            res.newlyUnlocked.length > 0
              ? `+${FREE_COIN_AD_REWARD}G & Unlocked ${BALL_SKINS[res.newlyUnlocked[0]].name}!`
              : `Vault Drop: +${FREE_COIN_AD_REWARD} G Coins`
          );
        }, 0);
        return {
          ...updated,
          unlockedBalls: res.unlockedBalls,
          unlockedTrails: res.unlockedTrails,
        };
      });
    } else if (placement === 'unlock_ball') {
      updateSave((prev) => {
        const updated: SaveDataV1 = {
          ...prev,
          coins: prev.coins + 10,
          rewardedAdsWatched: prev.rewardedAdsWatched + 1,
        };
        const res = evaluateMilestoneUnlocks(updated);
        window.setTimeout(() => {
          if (res.newlyUnlocked.length > 0) {
            soundEngine.play('victory');
            showToast(`Unlocked ${BALL_SKINS[res.newlyUnlocked[0]].name}!`);
          } else {
            showToast(`Rewarded Ads Watched: ${updated.rewardedAdsWatched} (+10G)`);
          }
        }, 0);
        return {
          ...updated,
          unlockedBalls: res.unlockedBalls,
          unlockedTrails: res.unlockedTrails,
        };
      });
    } else if (placement === 'daily_spin') {
      const today = getTodayKey();
      if (saveRef.current.dailySpinClaimedDate === today) {
        showToast('Daily Spin already claimed today');
        return;
      }
      const prizes = [45, 65, 90, 120, 160];
      const coinPrize = prizes[Math.floor(Math.random() * prizes.length)];
      const powerPrize = POWER_UP_ORDER[Math.floor(Math.random() * POWER_UP_ORDER.length)];
      updateSave((prev) => {
        if (prev.dailySpinClaimedDate === today) return prev;
        const updated: SaveDataV1 = {
          ...prev,
          coins: prev.coins + coinPrize,
          rewardedAdsWatched: prev.rewardedAdsWatched + 1,
          dailySpinClaimedDate: today,
          powerStock: {
            ...prev.powerStock,
            [powerPrize]: Math.min(99, (prev.powerStock[powerPrize] ?? 0) + 1),
          },
        };
        const res = evaluateMilestoneUnlocks(updated);
        window.setTimeout(() => {
          showToast(
            res.newlyUnlocked.length > 0
              ? `Daily Spin + Unlocked ${BALL_SKINS[res.newlyUnlocked[0]].name}!`
              : `Daily Spin: +${coinPrize} Coins & +1 ${POWER_UPS[powerPrize].name}`
          );
        }, 0);
        return {
          ...updated,
          unlockedBalls: res.unlockedBalls,
          unlockedTrails: res.unlockedTrails,
        };
      });
    }
  };

  // Victory Chest open handler
  const handleOpenVictoryChest = () => {
    if (!runSummary || !runSummary.chestTier || runSummary.chestRewardCoins <= 0 || chestOpened) {
      return;
    }
    const chestToken = `chest_${runSummary.rewardClaimId}`;
    if (claimedTokensRef.current.has(chestToken)) return;
    claimedTokensRef.current.add(chestToken);

    setChestOpened(true);
    soundEngine.play('coin');
    updateSave((prev) => ({
      ...prev,
      coins: prev.coins + runSummary.chestRewardCoins,
    }));
    showToast(`Chest reward: +${runSummary.chestRewardCoins} Coins`);
  };

  // Stage transition helpers with frequency-capped interstitial ad break
  const executeRestartStage = () => {
    const restartEndless = Boolean(hudRef.current.isEndless || runSummary?.isEndless);
    setRunSummary(null);
    setChestOpened(false);
    setRestockPower(null);
    if (restartEndless) {
      engineRef.current?.startEndless(saveRef.current.unlockedBalls);
      return;
    }
    engineRef.current?.startStage(hudRef.current.stage, saveRef.current.unlockedBalls, {
      claimedMysteryCoinStages: saveRef.current.claimedMysteryCoinStages,
      claimedRescueStages: saveRef.current.claimedRescueStages,
    });
  };

  const executeNextStage = () => {
    const nextStage = Math.min(TOTAL_STAGES, hudRef.current.stage + 1);
    setRunSummary(null);
    setChestOpened(false);
    setRestockPower(null);
    updateSave((prev) => ({
      ...prev,
      currentStage: nextStage,
      highestStage: Math.min(TOTAL_STAGES, Math.max(prev.highestStage, nextStage)),
    }));
    engineRef.current?.startStage(nextStage, saveRef.current.unlockedBalls, {
      claimedMysteryCoinStages: saveRef.current.claimedMysteryCoinStages,
      claimedRescueStages: saveRef.current.claimedRescueStages,
    });
  };

  const handleRestartStage = () => {
    if (runSummary && adManager.shouldShowInterstitialAfterRound(runSummary.stage, playMode)) {
      handleRequestRewardedAd('interstitial_stage_end', {
        afterInterstitialAction: executeRestartStage,
      });
      return;
    }
    executeRestartStage();
  };

  const handleNextStage = () => {
    if (runSummary && adManager.shouldShowInterstitialAfterRound(runSummary.stage, playMode)) {
      handleRequestRewardedAd('interstitial_stage_end', {
        afterInterstitialAction: executeNextStage,
      });
      return;
    }
    executeNextStage();
  };

  const handleResetSave = () => {
    if (playMode === 'dev') {
      const freshDev = createDevSave(userSaveRef.current);
      setDevSave(freshDev);
      setRunSummary(null);
      setChestOpened(false);
      engineRef.current?.startStage(1, freshDev.unlockedBalls, {
        claimedMysteryCoinStages: freshDev.claimedMysteryCoinStages,
        claimedRescueStages: freshDev.claimedRescueStages,
      });
      showToast('Dev sandbox reset to Stage 1');
      return;
    }
    const fresh = resetSave();
    setUserSave(fresh);
    setRunSummary(null);
    setChestOpened(false);
    engineRef.current?.startStage(1, fresh.unlockedBalls, {
      claimedMysteryCoinStages: fresh.claimedMysteryCoinStages,
      claimedRescueStages: fresh.claimedRescueStages,
    });
    showToast('Progress reset to Stage 1 with 3 starter orbs & 3 starter trails');
  };

  const currentWorld = useMemo(() => getWorldForStage(hud.stage), [hud.stage]);
  const unclaimedDailyCount = save.dailyChallenges.filter(
    (c) => c.progress >= c.target && !c.claimed
  ).length;

  const navItems: Array<{ id: ScreenTab; label: string; icon: typeof Gamepad2 }> = [
    { id: 'play', label: 'Arena', icon: Gamepad2 },
    { id: 'armory', label: 'Armory', icon: Swords },
    { id: 'worlds', label: 'Worlds', icon: Globe2 },
    { id: 'power_lab', label: 'Power Lab', icon: FlaskConical },
  ];

  const isInFlight = hud.turnPhase === 'LAUNCHING' || hud.turnPhase === 'VOLLEY';

  return (
    <div className="h-dvh w-full bg-black text-[#F1F3F9] flex flex-col overflow-hidden m-0 p-0">
      {/* Compact Flush Top Bar */}
      <header className="shrink-0 h-9 px-1.5 sm:px-3 lg:px-4 border-b border-white/10 bg-[#0B0C10] flex items-center justify-between gap-1 sm:gap-3">
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 min-w-0">
          <button
            type="button"
            onClick={() => handleSelectTab('play')}
            className="font-display text-[11px] sm:text-sm font-extrabold tracking-tight text-[#F1F3F9] whitespace-nowrap shrink-0 flex items-center gap-0.5 sm:gap-1"
          >
            <span className="text-[#D4AF37]">VOLLEY</span>
            <span className="hidden xs:inline sm:inline">BREAKER</span>
          </button>

          {/* Normal / Hard Difficulty Toggle (Hard hides brick numbers) */}
          <div
            role="group"
            aria-label="Difficulty Mode"
            className="inline-flex items-center rounded-md bg-black border border-white/12 p-0.5 shrink-0"
          >
            <button
              type="button"
              onClick={() => {
                if (save.hardMode) handleToggleHardMode();
              }}
              title="Normal Mode · Show brick numbers"
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-colors ${
                !save.hardMode
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/50'
                  : 'text-[#98A0B3] hover:text-white border border-transparent'
              }`}
            >
              NORMAL
            </button>
            <button
              type="button"
              onClick={() => {
                if (!save.hardMode) handleToggleHardMode();
              }}
              title="Hard Mode · Hide numbers on bricks"
              className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition-colors ${
                save.hardMode
                  ? 'bg-rose-500/28 text-rose-200 border border-rose-400/60'
                  : 'text-[#98A0B3] hover:text-white border border-transparent'
              }`}
            >
              HARD
            </button>
          </div>

          {/* Endless Mode Toggle */}
          <button
            type="button"
            onClick={handleToggleEndless}
            title={
              hud.isEndless
                ? 'Return to 300-Stage Campaign'
                : 'Play Endless Mode (long-play infinite waves)'
            }
            className={`vb-press h-[22px] px-1.5 rounded-md text-[9px] font-bold inline-flex items-center gap-0.5 border transition-colors shrink-0 ${
              hud.isEndless
                ? 'bg-fuchsia-500/25 text-fuchsia-200 border-fuchsia-400/65'
                : 'bg-[#181B24] text-[#CBD5E1] border-white/12 hover:border-fuchsia-400/50 hover:text-white'
            }`}
          >
            <InfinityIcon className="w-3 h-3 shrink-0" />
            <span>ENDLESS</span>
          </button>

          {/* USER / DEV Mode Toggle (hidden in APK builds) */}
          {!IS_RELEASE_APK && (
            <div
              role="group"
              aria-label="Play Mode Switch"
              className="hidden sm:inline-flex items-center rounded-md bg-[#0D0E12] border border-white/12 p-0.5 shrink-0"
            >
              <button
                type="button"
                onClick={() => handleSwitchPlayMode('user')}
                title="Play as User (Stage 1, 3 starter orbs & trails, real progression)"
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold inline-flex items-center gap-0.5 transition-colors ${
                  playMode === 'user'
                    ? 'bg-[#D4AF37] text-[#0D0E12]'
                    : 'text-[#98A0B3] hover:text-white'
                }`}
              >
                <User className="w-2.5 h-2.5" />
                <span>USER</span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchPlayMode('dev')}
                title="Play as Dev (All 300 stages, 48 orbs, 98 trails, 999k coins & ad tester)"
                className={`px-1.5 py-0.5 rounded text-[9px] font-bold inline-flex items-center gap-0.5 transition-colors ${
                  playMode === 'dev'
                    ? 'bg-emerald-400 text-[#07140E]'
                    : 'text-[#98A0B3] hover:text-white'
                }`}
              >
                <Wrench className="w-2.5 h-2.5" />
                <span>DEV</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!IS_RELEASE_APK && (
            <>
              <a
                href="/volley-breaker-game.zip"
                download="volley-breaker-game.zip"
                title="Download full game source ZIP"
                className="vb-press inline-flex h-7 px-2 rounded-md bg-[#20232B] border border-[#D4AF37]/40 hover:border-[#D4AF37] items-center gap-1 text-[10px] font-semibold text-[#F3D97C] whitespace-nowrap shrink-0"
              >
                <Download className="w-3 h-3" />
                <span>ZIP</span>
              </a>
              <a
                href="/build-android-apk.yml"
                download="build-android-apk.yml"
                title="Download GitHub Actions Android APK workflow YML"
                className="vb-press hidden lg:inline-flex h-7 px-2 rounded-md bg-[#20232B] border border-[#34D399]/45 hover:border-[#34D399] items-center gap-1 text-[10px] font-semibold text-[#6EE7B7] whitespace-nowrap shrink-0"
              >
                <Download className="w-3 h-3" />
                <span>YML</span>
              </a>
            </>
          )}
          <CoinCounter value={save.coins} reducedMotion={save.reducedMotion} />
          {activeTab === 'play' && (
            <button
              type="button"
              onClick={() =>
                hud.turnPhase === 'PAUSED'
                  ? engineRef.current?.resume()
                  : engineRef.current?.pause()
              }
              aria-label={hud.turnPhase === 'PAUSED' ? 'Resume game' : 'Pause game'}
              className="vb-press w-7 h-7 rounded-md bg-[#20232B] border border-white/10 hover:border-[#D4AF37]/50 flex items-center justify-center text-[#F1F3F9]"
            >
              {hud.turnPhase === 'PAUSED' ? (
                <Play className="w-3.5 h-3.5 fill-current text-[#D4AF37]" />
              ) : (
                <Pause className="w-3.5 h-3.5" />
              )}
            </button>
          )}
          {/* Icon-only Shop button on top-bar right (no text label) */}
          <button
            type="button"
            onClick={() => handleSelectTab(activeTab === 'shop' ? 'play' : 'shop')}
            aria-label="Shop"
            className={`vb-press relative w-7 h-7 rounded-md border flex items-center justify-center transition-colors shrink-0 ${
              activeTab === 'shop'
                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3D97C]'
                : 'bg-[#20232B] border-white/10 hover:border-[#D4AF37]/50 text-[#F1F3F9]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {unclaimedDailyCount > 0 && (
              <span className="pointer-events-none absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#D4AF37] ring-2 ring-[#12141A]" />
            )}
          </button>
        </div>
      </header>

      {/* Slim Dev Sandbox Control Strip (never rendered in APK) */}
      {!IS_RELEASE_APK && playMode === 'dev' && (
        <div className="shrink-0 bg-[#0A1F18] border-b border-emerald-400/30 px-2.5 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-mono-num font-bold text-emerald-300">DEV SANDBOX</span>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = parseInt(devStageInput, 10);
                if (!Number.isNaN(parsed)) {
                  handleLaunchStage(parsed);
                }
              }}
              className="inline-flex items-center gap-1"
            >
              <label htmlFor="dev-stage-jump" className="text-[#98A0B3]">
                Stage
              </label>
              <input
                id="dev-stage-jump"
                type="number"
                min={1}
                max={TOTAL_STAGES}
                value={devStageInput}
                onChange={(e) => setDevStageInput(e.target.value)}
                className="w-14 h-6 px-1.5 rounded bg-[#0D0E12] border border-emerald-400/35 text-xs font-mono-num text-[#F1F3F9] focus:outline-none focus:border-emerald-300"
              />
              <button
                type="submit"
                className="vb-press h-6 px-2 rounded bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 font-semibold hover:bg-emerald-500/30"
              >
                Go
              </button>
            </form>

            {activeTab === 'play' && (
              <button
                type="button"
                onClick={() => engineRef.current?.devInstantWin()}
                className="vb-press h-6 px-2 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#FEF08A] font-semibold inline-flex items-center gap-1 hover:bg-[#D4AF37]/30"
              >
                <Trophy className="w-3 h-3" />
                <span>Win</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                handleRequestRewardedAd('interstitial_stage_end', {
                  afterInterstitialAction: () => showToast('Interstitial ad test complete'),
                })
              }
              className="vb-press h-6 px-2 rounded bg-sky-500/20 border border-sky-400/45 text-sky-200 font-semibold inline-flex items-center gap-1 hover:bg-sky-500/30"
            >
              <Tv className="w-3 h-3" />
              <span>Test Ad</span>
            </button>
          </div>

          <div className="font-mono-num text-[10px] text-emerald-200/85 flex items-center gap-2.5">
            <span>Rewarded: {adMetrics.rewardedCompleted}</span>
            <span>Interstitial: {adMetrics.interstitialShown}</span>
            <span>Banner: {adMetrics.bannerImpressions}</span>
            <span className="text-[#F3D97C] font-bold">
              Est Rev: ${adMetrics.estimatedRevenueUsd.toFixed(3)}
            </span>
          </div>
        </div>
      )}

      {/* Main Content Body */}
      <main className="relative flex-1 min-h-0 flex overflow-hidden">
        {/* Arena View — Full Edge-to-Edge Gameplay */}
        <div
          className={`w-full h-full flex flex-col min-h-0 px-0 py-0 ${
            activeTab === 'play' ? 'flex' : 'hidden'
          }`}
        >
          <section className="h-full min-h-0 w-full flex flex-col justify-between">
            {/* Compact Arena HUD Bar */}
            <div className="w-full shrink-0 bg-[#0A0B0F] border-b border-white/10 px-2 sm:px-3.5 py-1 flex items-center justify-between gap-1.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[11px] sm:text-xs font-mono-num text-[#F1F3F9] whitespace-nowrap">
                  {hud.isEndless ? (
                    <>
                      <span className="font-bold text-fuchsia-300">
                        ∞ W{hud.endlessWave ?? 1}
                      </span>
                      <span className="text-white/25" aria-hidden="true">·</span>
                      <span className="text-[#98A0B3]">
                        BEST{' '}
                        <strong className="text-[#F1F3F9]">
                          {Math.max(save.endlessBestWave ?? 0, hud.endlessWave ?? 1)}
                        </strong>
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="font-bold text-[#D4AF37]">
                        S{hud.stage}/{TOTAL_STAGES}
                      </span>
                      <span className="hidden sm:inline text-white/25" aria-hidden="true">·</span>
                      <span className="hidden sm:inline truncate text-[#B6BECE]">{currentWorld.name}</span>
                    </>
                  )}
                  <span className="hidden md:inline text-white/25" aria-hidden="true">·</span>
                  <span className="hidden md:inline text-[#98A0B3]">
                    Score <strong className="text-[#F1F3F9]">{hud.score.toLocaleString()}</strong>
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-mono-num text-[#98A0B3]">
                  <span>T{hud.turnNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span>{hud.bricksRemaining}B</span>
                  {hud.throwMode !== 'mega' && hud.ballsToThrow > 0 && isInFlight && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#34D399] font-bold">
                        {hud.ballsToThrow}/{hud.ballCount}
                      </span>
                    </>
                  )}
                  {hud.combo >= 3 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#F3D97C] font-bold">{hud.combo}x</span>
                    </>
                  )}
                </div>
              </div>

              {/* 3-Way Throw Mode (1-by-1 | Trail | Mega) + Speed (1x/1.5x/2x) + Recall/Stats */}
              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <div
                  role="group"
                  aria-label="Throw mode"
                  className="inline-flex items-center rounded-lg bg-[#0D0E12] border border-white/12 p-0.5 shrink-0"
                >
                  <button
                    type="button"
                    onClick={() => handleSelectThrowMode('single')}
                    title="1-by-1 Mode · Launch each orb manually"
                    className={`vb-press h-[28px] px-1.5 sm:px-2 rounded-md text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      save.throwMode === 'single'
                        ? 'bg-[#D4AF37]/25 text-[#FEF08A] border border-[#D4AF37]/65'
                        : 'text-[#98A0B3] hover:text-white border border-transparent'
                    }`}
                  >
                    <Crosshair className="w-3 h-3 shrink-0" />
                    <span>1x1</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectThrowMode('trail')}
                    title="Trail Mode · Aim once to fire all orbs one behind another"
                    className={`vb-press h-[28px] px-1.5 sm:px-2 rounded-md text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      save.throwMode === 'trail'
                        ? 'bg-sky-500/25 text-sky-200 border border-sky-400/70'
                        : 'text-[#98A0B3] hover:text-white border border-transparent'
                    }`}
                  >
                    <Wind className="w-3 h-3 shrink-0" />
                    <span>Trail</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectThrowMode('mega')}
                    title="Mega Mode · Combine all orbs into 1 giant piercing orb (double-tap to split)"
                    className={`vb-press h-[28px] px-1.5 sm:px-2 rounded-md text-[10px] sm:text-xs font-bold inline-flex items-center gap-1 whitespace-nowrap transition-colors ${
                      save.throwMode === 'mega'
                        ? 'bg-orange-500/28 text-orange-200 border border-orange-400/75'
                        : 'text-[#98A0B3] hover:text-white border border-transparent'
                    }`}
                  >
                    <Flame className="w-3 h-3 shrink-0" />
                    <span>Mega</span>
                  </button>
                </div>

                {/* Persistent 1x / 1.5x / 2x Speed Cycle */}
                <button
                  type="button"
                  onClick={() => engineRef.current?.cycleSpeedMultiplier()}
                  title={`Game Speed ${hud.speedMultiplier}x · Tap to cycle 1x / 1.5x / 2x`}
                  className={`vb-press h-[30px] px-1.5 sm:px-2 rounded-lg text-[10px] sm:text-xs font-mono-num font-bold inline-flex items-center gap-0.5 sm:gap-1 border whitespace-nowrap ${
                    hud.speedMultiplier === 2
                      ? 'bg-[#D4AF37] text-[#0D0E12] border-[#D4AF37]'
                      : hud.speedMultiplier === 1.5
                      ? 'bg-amber-400/22 text-[#FEF08A] border-amber-300/65'
                      : 'bg-[#20232B] text-[#F1F3F9] border-white/10 hover:border-[#D4AF37]/45'
                  }`}
                >
                  <FastForward className="w-3 h-3 shrink-0" />
                  <span>{hud.speedMultiplier}x</span>
                </button>

                {isInFlight ? (
                  <button
                    type="button"
                    onClick={() => engineRef.current?.recallVolley()}
                    title="Recall orbs back to launcher"
                    className="vb-press h-[30px] px-2 rounded-lg bg-[#20232B] border border-white/10 hover:border-[#D4AF37]/50 text-[11px] sm:text-xs font-semibold text-[#F1F3F9] inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <ChevronsDown className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Recall</span>
                  </button>
                ) : (
                  <div className="text-right font-mono-num pl-0.5 leading-tight">
                    <div className="text-[11px] font-bold text-[#F3D97C] inline-flex items-center gap-0.5">
                      <CoinIcon size={12} />
                      <span>+{hud.stageCoins}</span>
                    </div>
                    <div className="text-[10px] text-[#98A0B3]">
                      x{hud.ballCount}
                      {hud.nextTurnExtraBalls > 0 ? ` (+${hud.nextTurnExtraBalls})` : ''}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Sleek Boss HP & Shield Visual Bars (zero junk text) */}
            {hud.bossMaxHp > 0 && (
              <div className="w-full shrink-0 bg-black border-b border-white/10 px-3 sm:px-4 py-1.5 space-y-1">
                <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden flex">
                  <div
                    className={`h-full transition-all duration-150 ${
                      hud.bossPhase === 2
                        ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                        : 'bg-gradient-to-r from-rose-600 to-rose-400'
                    }`}
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.bossHp / hud.bossMaxHp) * 100))}%`,
                    }}
                  />
                </div>
                {hud.bossShield > 0 && (
                  <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-150"
                      style={{
                        width: `${Math.max(
                          0,
                          Math.min(100, (hud.bossShield / Math.max(1, hud.bossMaxShield)) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Full Edge-to-Edge Pitch-Black Canvas Viewport */}
            <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-black">
              <canvas
                ref={canvasRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  engineRef.current?.handlePointerDown(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  engineRef.current?.handlePointerMove(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                  engineRef.current?.handlePointerUp(e.clientX, e.clientY);
                }}
                onPointerCancel={() => {
                  engineRef.current?.handlePointerCancel();
                }}
                className="block w-full h-full touch-none cursor-crosshair select-none"
              />

              {hud.turnNumber === 1 &&
                hud.stage === 1 &&
                hud.ballsToThrow > 0 &&
                hud.turnPhase !== 'PAUSED' && (
                  <div className="pointer-events-none absolute top-3 inset-x-4 text-center">
                    <span className="inline-block rounded-md bg-[#0D0E12]/82 border border-white/10 px-2.5 py-1 text-[11px] font-medium text-[#E2E8F0]">
                      {save.throwMode === 'single'
                        ? `Drag to aim & release (${hud.ballsToThrow} left) · Switch to Trail or Mega anytime`
                        : save.throwMode === 'trail'
                        ? `Trail x${hud.ballsToThrow} ready · Aim once to fire all orbs in a stream`
                        : `Mega x${hud.ballsToThrow} ready · Double-tap mid-flight to split`}
                    </span>
                  </div>
                )}

              {!assetsReady && (
                <div className="absolute inset-0 bg-[#0D0E12] flex items-center justify-center text-xs font-mono-num text-[#98A0B3]">
                  Initializing Orbs...
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Non-Arena Screens */}
        {activeTab !== 'play' && (
          <div className="w-full h-full overflow-y-auto vb-scroll px-4 sm:px-6 py-5">
            <div className="w-full max-w-4xl mx-auto">
              {activeTab === 'armory' && (
                <ArmoryPanel
                  save={save}
                  canChangeOrb={hud.canChangeOrb}
                  onSelectBall={handleSelectBall}
                  onSelectTrail={handleSelectTrail}
                  onUpgradeBall={handleUpgradeBall}
                  onUnlockBallWithCoins={handleUnlockBallWithCoins}
                  onUnlockTrailWithCoins={handleUnlockTrailWithCoins}
                  onWatchUnlockAd={() => handleRequestRewardedAd('unlock_ball')}
                />
              )}
              {activeTab === 'worlds' && (
                <WorldsPanel
                  save={save}
                  activeStage={hud.stage}
                  playMode={playMode}
                  onLaunchStage={handleLaunchStage}
                />
              )}
              {activeTab === 'power_lab' && (
                <PowerLabPanel
                  save={save}
                  onUpgradePower={handleUpgradePower}
                  onBuyPowerCharge={handleBuyPowerCharge}
                  onWatchAdForPower={(id) =>
                    handleRequestRewardedAd('refill_power', { targetPowerId: id })
                  }
                />
              )}
              {activeTab === 'shop' && (
                <ShopPanel
                  save={save}
                  onClaimChallenge={handleClaimChallenge}
                  onRequestRewardedAd={(placement) => handleRequestRewardedAd(placement)}
                  onBuySupplyCrate={handleBuySupplyCrate}
                />
              )}
            </div>
          </div>
        )}
      </main>

      {/* Single Unified Bottom Bar: [Power] [Arena | Armory | Worlds | Power Lab] [Orb Swap] */}
      <nav
        aria-label="Primary navigation"
        className="relative z-30 shrink-0 h-14 bg-[#12141A] border-t border-white/10 px-2 flex items-center justify-between gap-1.5"
      >
        {/* Far Left: Power Stack Toggle */}
        <div className="shrink-0 flex items-center">
          <PowerStackToggle
            powerStock={save.powerStock}
            fireballArmed={hud.fireballArmed}
            activeBlackHole={hud.activeBlackHole}
            disabledGlobal={
              activeTab !== 'play' ||
              hud.turnPhase === 'PAUSED' ||
              hud.turnPhase === 'VICTORY' ||
              hud.turnPhase === 'GAME_OVER' ||
              hud.turnPhase === 'ROW_DESCENDING'
            }
            forceClose={activeTab !== 'play'}
            onUsePower={handleUsePower}
          />
        </div>

        {/* Center Tabs: Arena | Armory | Worlds | Power Lab */}
        <div className="flex-1 min-w-0 grid grid-cols-4 h-full">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`vb-press relative flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[11px] font-medium transition-colors ${
                  active ? 'text-[#D4AF37]' : 'text-[#98A0B3] hover:text-[#F1F3F9]'
                }`}
              >
                <Icon className="w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0" />
                <span className="whitespace-nowrap leading-none">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Far Right: Orb Swap Toggle */}
        <div className="shrink-0 flex items-center">
          <QuickOrbSwitcher
            align="right"
            selectedBall={save.selectedBall}
            unlockedBalls={save.unlockedBalls}
            onSelectBall={handleSelectBall}
            locked={!hud.canChangeOrb}
          />
        </div>
      </nav>

      {/* AdMob-ready 320x50 Banner Slot fixed at the very bottom across ALL tabs */}
      <AdBannerSlot playMode={playMode} />

      {/* Non-blocking feedback toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-28 md:bottom-16 left-1/2 -translate-x-1/2 z-50">
          <div className="vb-screen-enter rounded-lg bg-[#20232B] border border-[#D4AF37]/45 px-4 py-2 text-xs font-semibold text-[#FEF9C3] shadow-xl whitespace-nowrap">
            {toast}
          </div>
        </div>
      )}

      {/* Out-of-Power Restock Modal */}
      {restockPower && (
        <PowerRestockModal
          powerId={restockPower}
          coins={save.coins}
          onWatchAd={() => {
            const pId = restockPower;
            setRestockPower(null);
            handleRequestRewardedAd('refill_power', { targetPowerId: pId });
          }}
          onBuyOne={() => {
            const pId = restockPower;
            handleBuyPowerCharge(pId, 1);
            setRestockPower(null);
          }}
          onOpenPowerLab={() => {
            setRestockPower(null);
            handleSelectTab('power_lab');
          }}
          onClose={() => setRestockPower(null)}
        />
      )}

      {/* Pause Modal */}
      {activeTab === 'play' && hud.turnPhase === 'PAUSED' && !runSummary && !restockPower && (
        <PauseModal
          stage={hud.stage}
          save={save}
          debug={debug}
          showDebugOption={!IS_RELEASE_APK}
          onResume={() => engineRef.current?.resume()}
          onRestart={handleRestartStage}
          onToggleMute={() =>
            updateSave((prev) => ({ ...prev, soundMuted: !prev.soundMuted }))
          }
          onChangeVolume={(vol) =>
            updateSave((prev) => ({ ...prev, soundVolume: vol, soundMuted: vol <= 0.01 }))
          }
          onToggleReducedMotion={() =>
            updateSave((prev) => ({ ...prev, reducedMotion: !prev.reducedMotion }))
          }
          onToggleDebug={() => {
            if (!IS_RELEASE_APK) {
              setDebug((d) => ({ ...d, enabled: !d.enabled }));
            }
          }}
          onResetSave={handleResetSave}
        />
      )}

      {/* Victory / Game Over Modal */}
      {runSummary && (
        <ResultModal
          summary={runSummary}
          onNextStage={handleNextStage}
          onReplay={handleRestartStage}
          onClaimDoubleCoins={() => handleRequestRewardedAd('double_coins')}
          onWatchRevive={() => handleRequestRewardedAd('revive_continue')}
          onOpenChest={handleOpenVictoryChest}
          chestOpened={chestOpened}
        />
      )}

      {/* Rewarded & Interstitial Ad Mediation Modal */}
      {pendingAd && (
        <RewardedAdModal
          placement={pendingAd.placement}
          rewardPreviewText={pendingAd.previewText}
          token={pendingAd.token}
          playMode={playMode}
          onComplete={handleCompleteRewardedAd}
          onCancel={() => {
            setPendingAd(null);
            showToast('Ad closed early · No reward granted');
          }}
        />
      )}
    </div>
  );
}
