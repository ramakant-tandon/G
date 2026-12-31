import { useState } from 'react';
import {
  ArrowRight,
  Bug,
  HeartPulse,
  Play,
  PlaySquare,
  RotateCcw,
  Star,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BALL_SKINS, POWER_UPS, TOTAL_STAGES, WORLDS } from '../game/config';
import type { DebugOptions, RunSummary, SaveDataV1 } from '../game/types';
import { ChestIcon, CoinIcon, PowerIcon } from './GameIcons';
import { OrbPreviewCanvas } from './OrbCanvasPreview';

interface PauseModalProps {
  stage: number;
  save: SaveDataV1;
  debug: DebugOptions;
  onResume: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onChangeVolume: (vol: number) => void;
  onToggleReducedMotion: () => void;
  onToggleDebug: () => void;
  onResetSave: () => void;
  showDebugOption?: boolean;
}

export function PauseModal({
  stage,
  save,
  debug,
  onResume,
  onRestart,
  onToggleMute,
  onChangeVolume,
  onToggleReducedMotion,
  onToggleDebug,
  onResetSave,
  showDebugOption = true,
}: PauseModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="vb-screen-enter w-full max-w-sm rounded-2xl bg-[#17191F] border border-white/12 p-5 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/8 pb-3">
          <div>
            <p className="text-xs font-mono-num text-[#D4AF37]">Stage {stage}</p>
            <h3 className="font-display text-xl font-bold text-[#F1F3F9]">Game Paused</h3>
          </div>
          <button
            type="button"
            onClick={onResume}
            className="vb-press min-h-[40px] px-4 py-2 rounded-lg bg-[#D4AF37] text-[#0D0E12] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Resume</span>
          </button>
        </div>

        {/* Audio & Accessibility Settings */}
        <div className="space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-[#F1F3F9]">Sound Effects</span>
            <button
              type="button"
              onClick={onToggleMute}
              className="vb-press min-h-[36px] px-3 py-1.5 rounded-lg bg-[#20232B] border border-white/10 text-xs font-medium text-[#F1F3F9] inline-flex items-center gap-1.5"
            >
              {save.soundMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-[#98A0B3]" />
                  <span>Muted</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>On</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <label htmlFor="vb-vol" className="text-xs text-[#98A0B3] w-16">
              Volume
            </label>
            <input
              id="vb-vol"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={save.soundVolume}
              onChange={(e) => onChangeVolume(parseFloat(e.target.value))}
              className="flex-1 accent-[#D4AF37]"
            />
            <span className="text-xs font-mono-num text-[#B6BECE] w-9 text-right">
              {Math.round(save.soundVolume * 100)}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-sm text-[#F1F3F9]">Reduced Motion</span>
            <button
              type="button"
              onClick={onToggleReducedMotion}
              className={`vb-press min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border ${
                save.reducedMotion
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#F3D97C]'
                  : 'bg-[#20232B] border-white/10 text-[#98A0B3]'
              }`}
            >
              {save.reducedMotion ? 'Enabled' : 'Off'}
            </button>
          </div>

          {showDebugOption && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-[#98A0B3] inline-flex items-center gap-1.5">
                <Bug className="w-3.5 h-3.5" />
                <span>Physics Debug Overlay</span>
              </span>
              <button
                type="button"
                onClick={onToggleDebug}
                className={`vb-press min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold border ${
                  debug.enabled
                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                    : 'bg-[#20232B] border-white/10 text-[#98A0B3]'
                }`}
              >
                {debug.enabled ? 'Visible' : 'Hidden'}
              </button>
            </div>
          )}
        </div>

        {/* Stage & Save Actions */}
        <div className="space-y-2.5 pt-2 border-t border-white/8">
          <button
            type="button"
            onClick={onRestart}
            className="vb-press w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#20232B] border border-white/10 text-sm font-semibold text-[#F1F3F9] hover:border-white/25 inline-flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Stage {stage}</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="vb-press w-full min-h-[38px] px-4 py-2 rounded-lg text-xs font-medium text-[#98A0B3] hover:text-rose-300 inline-flex items-center justify-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Reset Saved Progress</span>
            </button>
          ) : (
            <div className="rounded-lg bg-rose-950/40 border border-rose-500/35 p-3 space-y-2">
              <p className="text-xs text-rose-200 text-center">
                Reset stages, coins, orb &amp; trail unlocks, and all upgrades?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="vb-press min-h-[36px] rounded-md bg-[#20232B] text-xs font-semibold text-[#F1F3F9]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    onResetSave();
                  }}
                  className="vb-press min-h-[36px] rounded-md bg-rose-600 text-xs font-semibold text-white"
                >
                  Confirm Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ResultModalProps {
  summary: RunSummary;
  onNextStage: () => void;
  onReplay: () => void;
  onClaimDoubleCoins: () => void;
  onWatchRevive: () => void;
  onOpenChest: () => void;
  chestOpened: boolean;
}

export function ResultModal({
  summary,
  onNextStage,
  onReplay,
  onClaimDoubleCoins,
  onWatchRevive,
  onOpenChest,
  chestOpened,
}: ResultModalProps) {
  const world = WORLDS[summary.worldId];
  const totalCoins =
    summary.baseCoinsEarned +
    summary.bonusCoinsEarned +
    (chestOpened ? summary.chestRewardCoins : 0);
  const grantedPowerCfg = summary.grantedPower ? POWER_UPS[summary.grantedPower] : null;
  const isFinalStage = summary.stage >= TOTAL_STAGES;

  return (
    <div className="fixed inset-0 z-40 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="vb-screen-enter w-full max-w-sm rounded-2xl bg-[#17191F] border border-white/12 p-6 text-center space-y-4 shadow-2xl max-h-[92dvh] overflow-y-auto vb-scroll">
        <div>
          <p className="text-xs font-mono-num text-[#98A0B3]">
            {summary.isEndless
              ? `ENDLESS MODE · Wave ${summary.endlessWave ?? 1}`
              : `${world.name} · Stage ${summary.stage} / ${TOTAL_STAGES}`}
          </p>
          <h3 className="mt-1 font-display text-2xl font-extrabold text-[#F1F3F9]">
            {summary.isEndless
              ? 'Endless Run Complete'
              : summary.victory
              ? isFinalStage
                ? '300 Stages Conquered!'
                : summary.bossDefeated
                ? 'Boss Defeated'
                : 'Stage Cleared'
              : 'Grid Breached'}
          </h3>
        </div>

        {/* Victory Stars */}
        {summary.victory && (
          <div className="flex items-center justify-center gap-3 py-1">
            {[1, 2, 3].map((idx) => {
              const earned = idx <= summary.stars;
              return (
                <div
                  key={idx}
                  className="vb-star-pop"
                  style={{ animationDelay: `${(idx - 1) * 150}ms` }}
                >
                  <Star
                    className={`w-10 h-10 ${
                      earned
                        ? 'fill-[#D4AF37] text-[#FEF08A] drop-shadow-[0_0_12px_rgba(212,175,55,0.45)]'
                        : 'text-white/15'
                    }`}
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Boss / Milestone Chest Reveal */}
        {summary.victory && summary.chestTier && (
          <div className="rounded-xl bg-[#0D0E12] border border-[#D4AF37]/30 p-3 flex flex-col items-center gap-2">
            <ChestIcon tier={summary.chestTier} open={chestOpened} size={66} />
            {!chestOpened ? (
              <button
                type="button"
                onClick={onOpenChest}
                className="vb-press min-h-[36px] px-4 py-1.5 rounded-lg bg-[#D4AF37] text-[#0D0E12] text-xs font-bold"
              >
                Open Reward Chest
              </button>
            ) : (
              <p className="text-xs font-mono-num text-[#F3D97C] font-semibold">
                Chest Opened · +{summary.chestRewardCoins} Coins Granted
              </p>
            )}
          </div>
        )}

        {/* Rescued Orb Unlocked Banner */}
        {summary.victory && summary.rescuedOrbId && (
          <div className="rounded-xl bg-[#1A170D] border border-[#D4AF37]/50 px-3.5 py-2.5 flex items-center gap-3 text-left">
            <div className="shrink-0 rounded-lg overflow-hidden bg-[#090A0F] border border-[#D4AF37]/40">
              <OrbPreviewCanvas orbId={summary.rescuedOrbId} size={44} />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-wider font-bold text-[#FACC15]">
                Orb Rescued · Unlocked Permanently
              </div>
              <div className="text-sm font-display font-bold text-[#F1F3F9] truncate">
                {BALL_SKINS[summary.rescuedOrbId].name}
              </div>
            </div>
          </div>
        )}

        {/* Free Random Power Granted For Next Round */}
        {grantedPowerCfg && summary.grantedPower && (
          <div className="rounded-xl bg-emerald-950/35 border border-emerald-400/35 px-3.5 py-2.5 flex items-center justify-between gap-2 text-left">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#0D0E12] border border-emerald-400/30 flex items-center justify-center shrink-0">
                <PowerIcon id={summary.grantedPower} size={24} />
              </div>
              <div className="min-w-0">
                <div className="text-[10px] uppercase tracking-wider font-bold text-emerald-300">
                  Next Round Bonus
                </div>
                <div className="text-xs font-semibold text-[#F1F3F9] truncate">
                  +1 {grantedPowerCfg.name} Charge
                </div>
              </div>
            </div>
            <span className="text-xs font-mono-num font-bold text-emerald-300 shrink-0">+1</span>
          </div>
        )}

        {/* Run Telemetry Breakdown */}
        <div className="grid grid-cols-3 gap-2 rounded-xl bg-[#0D0E12] border border-white/8 p-3 text-center">
          <div>
            <div className="text-[11px] text-[#98A0B3]">
              {summary.isEndless ? 'Wave' : 'Turns'}
            </div>
            <div className="mt-0.5 font-mono-num text-sm font-bold text-[#F1F3F9]">
              {summary.isEndless ? (summary.endlessWave ?? 1) : summary.turnsUsed}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#98A0B3]">Bricks</div>
            <div className="mt-0.5 font-mono-num text-sm font-bold text-[#F1F3F9]">
              {summary.bricksBroken}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#98A0B3]">Max Combo</div>
            <div className="mt-0.5 font-mono-num text-sm font-bold text-[#F1F3F9]">
              {summary.maxCombo}
            </div>
          </div>
        </div>

        {/* Coins Earned */}
        <div className="flex items-center justify-between rounded-xl bg-[#20232B] px-4 py-3 border border-white/8">
          <span className="text-xs font-medium text-[#B6BECE]">Confirmed Reward</span>
          <span className="inline-flex items-center gap-1.5 font-mono-num text-base font-bold text-[#F3D97C]">
            <CoinIcon size={18} />
            +{totalCoins.toLocaleString()}
          </span>
        </div>

        {/* High-Converting Rewarded Ad Revive on Game Over */}
        {!summary.victory && summary.reviveAvailable && (
          <button
            type="button"
            onClick={onWatchRevive}
            className="vb-press w-full min-h-[44px] px-4 py-2 rounded-lg bg-emerald-500 text-[#07140E] hover:bg-emerald-400 text-xs font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <HeartPulse className="w-4 h-4" />
            <span>Watch Ad · Revive &amp; Clear Bottom 2 Rows</span>
          </button>
        )}

        {/* Optional Rewarded Ad 2x Coins */}
        {!summary.doubleCoinsClaimed && summary.baseCoinsEarned > 0 && (
          <button
            type="button"
            onClick={onClaimDoubleCoins}
            className="vb-press w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#20232B] border border-[#D4AF37]/45 text-xs font-semibold text-[#F3D97C] hover:border-[#D4AF37] inline-flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <PlaySquare className="w-4 h-4" />
            <span>Watch Ad · 2x Coins (+{summary.baseCoinsEarned}G)</span>
          </button>
        )}

        {/* Primary Actions */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onReplay}
            className="vb-press min-h-[44px] px-4 py-2.5 rounded-lg bg-[#20232B] border border-white/10 text-sm font-semibold text-[#F1F3F9] hover:border-white/25 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <RotateCcw className="w-4 h-4" />
            <span>
              {summary.isEndless ? 'Retry Endless' : summary.victory ? 'Replay' : 'Retry Stage'}
            </span>
          </button>

          {summary.victory && !isFinalStage && !summary.isEndless ? (
            <button
              type="button"
              onClick={onNextStage}
              className="vb-press min-h-[44px] px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0D0E12] text-sm font-bold hover:bg-[#E2BF4E] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>Stage {summary.stage + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onReplay}
              className="vb-press min-h-[44px] px-4 py-2.5 rounded-lg bg-[#D4AF37] text-[#0D0E12] text-sm font-bold hover:bg-[#E2BF4E] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{summary.isEndless ? 'Play Endless' : 'Play Again'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
