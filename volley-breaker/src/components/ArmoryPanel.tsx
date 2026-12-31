import { useMemo, useState } from 'react';
import { Check, Lock, PlaySquare, Sparkles } from 'lucide-react';
import {
  getConditionProgressText,
  getUnlockProgressText,
} from '../game/ballRegistry';
import {
  BALL_SKIN_ORDER,
  BALL_SKINS,
  MAX_ORB_LEVEL,
  ORB_CATEGORY_META,
  TRAIL_CATEGORY_META,
  TRAIL_STYLE_ORDER,
  TRAIL_STYLES_META,
  getBallDamage,
  getBallSpeed,
  getTrailUnlockSpec,
} from '../game/config';
import type {
  BallSkinId,
  OrbCategory,
  SaveDataV1,
  TrailCategory,
  TrailStyleId,
} from '../game/types';
import { CoinIcon } from './GameIcons';
import { OrbPreviewCanvas, TrailPreviewCanvas } from './OrbCanvasPreview';

interface ArmoryPanelProps {
  save: SaveDataV1;
  canChangeOrb: boolean;
  onSelectBall: (id: BallSkinId) => void;
  onSelectTrail: (id: TrailStyleId) => void;
  onUpgradeBall: (id: BallSkinId) => void;
  onUnlockBallWithCoins: (id: BallSkinId) => void;
  onUnlockTrailWithCoins: (id: TrailStyleId) => void;
  onWatchUnlockAd: () => void;
}

export function ArmoryPanel({
  save,
  canChangeOrb,
  onSelectBall,
  onSelectTrail,
  onUpgradeBall,
  onUnlockBallWithCoins,
  onUnlockTrailWithCoins,
  onWatchUnlockAd,
}: ArmoryPanelProps) {
  const [section, setSection] = useState<'orbs' | 'trails'>('orbs');
  const [categoryFilter, setCategoryFilter] = useState<OrbCategory | 'all'>('all');
  const [trailFilter, setTrailFilter] = useState<TrailCategory | 'all'>('all');
  const [hoveredTrail, setHoveredTrail] = useState<TrailStyleId | null>(null);

  const selectedCfg = BALL_SKINS[save.selectedBall];
  const selectedLv = save.ballLevels[save.selectedBall] ?? 1;
  const selectedTrailCfg = TRAIL_STYLES_META[save.selectedTrail];

  const filteredOrbs = useMemo(
    () =>
      categoryFilter === 'all'
        ? BALL_SKIN_ORDER
        : BALL_SKIN_ORDER.filter((id) => BALL_SKINS[id].category === categoryFilter),
    [categoryFilter]
  );

  const filteredTrails = useMemo(
    () =>
      trailFilter === 'all'
        ? TRAIL_STYLE_ORDER
        : TRAIL_STYLE_ORDER.filter((id) => TRAIL_STYLES_META[id].category === trailFilter),
    [trailFilter]
  );

  return (
    <div className="vb-screen-enter flex flex-col gap-5 pb-6">
      {/* Header Summary */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/8 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F3F9]">
            Orb &amp; Trail Armory
          </h2>
          <p className="mt-1 text-sm text-[#98A0B3]">
            Rescue orbs in special stages, watch ads, or unlock with coins. Upgrade orbs up to Lv {MAX_ORB_LEVEL}.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono-num">
          <span className="text-[#D4AF37]">
            {save.unlockedBalls.length}/{BALL_SKIN_ORDER.length} Orbs
          </span>
          <span className="text-white/25">·</span>
          <span className="text-[#98A0B3]">
            {save.unlockedTrails.length}/{TRAIL_STYLE_ORDER.length} Trails
          </span>
        </div>
      </div>

      {/* Live Equipped Orb + 1-by-1 vs Mega Synergy Spotlight */}
      <div className="rounded-xl bg-[#17191F] border border-[#D4AF37]/35 p-4 space-y-3.5">
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="shrink-0 rounded-xl overflow-hidden bg-[#090A0F] border border-white/10">
            <OrbPreviewCanvas orbId={selectedCfg.id} size={80} />
          </div>
          <div className="flex-1 min-w-0 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-[#D4AF37] font-medium">
              <span>Equipped Loadout</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                Lv {selectedLv} / {MAX_ORB_LEVEL}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                DMG {getBallDamage(selectedCfg.id, selectedLv)} · SPD{' '}
                {Math.round(getBallSpeed(selectedCfg.id, selectedLv))}
              </span>
            </div>
            <h3 className="mt-0.5 font-display text-lg font-bold text-[#F1F3F9]">
              {selectedCfg.name}{' '}
              <span className="text-sm font-medium text-[#98A0B3]">
                with {selectedTrailCfg.name}
              </span>
            </h3>
            <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2 text-left text-xs">
              <div className="rounded-lg bg-[#101218] border border-white/8 p-2">
                <div className="font-semibold text-[#F3D97C]">
                  1-by-1 · {selectedCfg.oneByOneTitle}
                </div>
                <p className="mt-0.5 text-[#B6BECE]">{selectedCfg.oneByOneDescription}</p>
              </div>
              <div className="rounded-lg bg-[#181316] border border-orange-400/25 p-2">
                <div className="font-semibold text-orange-300">
                  Mega Ball · {selectedCfg.megaTitle}
                </div>
                <p className="mt-0.5 text-[#B6BECE]">{selectedCfg.megaDescription}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setSection('orbs')}
          className={`vb-press flex-1 min-h-[42px] rounded-xl text-sm font-semibold border transition-colors ${
            section === 'orbs'
              ? 'bg-[#D4AF37]/15 text-[#F3D97C] border-[#D4AF37]/50'
              : 'bg-[#17191F] text-[#98A0B3] border-white/8 hover:text-[#F1F3F9]'
          }`}
        >
          Orbs ({save.unlockedBalls.length}/{BALL_SKIN_ORDER.length})
        </button>
        <button
          type="button"
          onClick={() => setSection('trails')}
          className={`vb-press flex-1 min-h-[42px] rounded-xl text-sm font-semibold border transition-colors ${
            section === 'trails'
              ? 'bg-[#D4AF37]/15 text-[#F3D97C] border-[#D4AF37]/50'
              : 'bg-[#17191F] text-[#98A0B3] border-white/8 hover:text-[#F1F3F9]'
          }`}
        >
          Trails ({save.unlockedTrails.length}/{TRAIL_STYLE_ORDER.length})
        </button>
      </div>

      {section === 'orbs' ? (
        <div className="space-y-3.5">
          {/* Category Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {ORB_CATEGORY_META.map((cat) => {
              const active = categoryFilter === cat.id;
              const count =
                cat.id === 'all'
                  ? BALL_SKIN_ORDER.length
                  : BALL_SKIN_ORDER.filter((id) => BALL_SKINS[id].category === cat.id).length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`vb-press px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#20232B] text-[#F1F3F9] border-[#D4AF37]/65'
                      : 'bg-[#14161D] text-[#98A0B3] border-white/8 hover:text-[#F1F3F9]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span>
                    {cat.id === 'all' ? cat.label : `${cat.label} (${count})`}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredOrbs.map((id) => {
              const cfg = BALL_SKINS[id];
              const isUnlocked = save.unlockedBalls.includes(id);
              const isSelected = save.selectedBall === id;
              const level = save.ballLevels[id] ?? 1;
              const isMax = level >= MAX_ORB_LEVEL;
              const upgradeCost = !isMax ? cfg.upgradeCosts[level - 1] : 0;
              const canUpgrade = isUnlocked && !isMax && save.coins >= upgradeCost;

              return (
                <div
                  key={id}
                  className={`rounded-xl p-4 flex flex-col justify-between gap-3.5 transition-colors border ${
                    isSelected
                      ? 'bg-[#20232B] border-[#D4AF37]/60'
                      : isUnlocked
                      ? 'bg-[#17191F] border-white/8 hover:border-white/15'
                      : 'bg-[#13151C] border-white/6 opacity-90'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="relative shrink-0 rounded-xl overflow-hidden bg-[#090A0F] border border-white/8">
                      <div className={isUnlocked ? '' : 'opacity-65'}>
                        <OrbPreviewCanvas orbId={id} size={64} />
                      </div>
                      {!isUnlocked && (
                        <span className="absolute top-1 right-1 w-5 h-5 rounded-full bg-[#0D0E12]/90 border border-amber-400/40 text-amber-300 flex items-center justify-center">
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-bold text-[#F1F3F9] truncate">
                          {cfg.name}
                        </h4>
                        {isUnlocked ? (
                          <span className="text-xs font-mono-num text-[#D4AF37] shrink-0">
                            Lv {level}/{MAX_ORB_LEVEL}
                          </span>
                        ) : (
                          <span className="text-[11px] font-mono-num text-amber-300 shrink-0">
                            Locked
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[#B6BECE]">
                        <span className="font-semibold text-[#F3D97C]">1-by-1:</span>{' '}
                        {cfg.oneByOneDescription}
                      </p>
                      <p className="mt-1 text-[11px] leading-snug text-[#98A0B3]">
                        <span className="font-semibold text-orange-300">Mega:</span>{' '}
                        {cfg.megaDescription}
                      </p>
                    </div>
                  </div>

                  {/* Level Bar or Unlock Progress */}
                  {isUnlocked ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-mono-num text-[#98A0B3]">
                        <span>
                          DMG <strong className="text-[#F1F3F9]">{getBallDamage(id, level)}</strong>
                        </span>
                        <span>
                          SPD{' '}
                          <strong className="text-[#F1F3F9]">
                            {Math.round(getBallSpeed(id, level))}
                          </strong>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#FEF08A] transition-all duration-200"
                          style={{ width: `${Math.round((level / MAX_ORB_LEVEL) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg bg-[#0D0E12] border border-white/8 px-3 py-2 text-xs text-[#B6BECE] flex items-center justify-between gap-2">
                      <span className="truncate">{getUnlockProgressText(cfg, save)}</span>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-0.5">
                    {isUnlocked ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onSelectBall(id)}
                          disabled={isSelected || !canChangeOrb}
                          className={`vb-press flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                            isSelected
                              ? 'bg-[#D4AF37]/15 text-[#F3D97C] border border-[#D4AF37]/40 cursor-default'
                              : !canChangeOrb
                              ? 'bg-white/6 text-[#6B7280] border border-white/8 cursor-not-allowed'
                              : 'bg-[#20232B] text-[#F1F3F9] border border-white/10 hover:border-white/25'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                          <span>
                            {isSelected ? 'Equipped' : !canChangeOrb ? 'In Flight' : 'Equip'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onUpgradeBall(id)}
                          disabled={isMax || !canUpgrade}
                          className={`vb-press flex-1 min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                            isMax
                              ? 'bg-white/5 text-[#98A0B3] cursor-default'
                              : canUpgrade
                              ? 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                              : 'bg-white/6 text-[#6B7280] cursor-not-allowed'
                          }`}
                        >
                          {isMax ? (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                              <span>Max Lv {MAX_ORB_LEVEL}</span>
                            </>
                          ) : (
                            <>
                              <span>Lv {level + 1}</span>
                              <span className="inline-flex items-center gap-1 font-mono-num">
                                <CoinIcon size={13} />
                                {upgradeCost.toLocaleString()}
                              </span>
                            </>
                          )}
                        </button>
                      </>
                    ) : cfg.unlockCondition.type === 'coins' ? (
                      <button
                        type="button"
                        disabled={save.coins < cfg.unlockCondition.cost}
                        onClick={() => onUnlockBallWithCoins(id)}
                        className={`vb-press w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                          save.coins >= cfg.unlockCondition.cost
                            ? 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                            : 'bg-white/6 text-[#6B7280] cursor-not-allowed'
                        }`}
                      >
                        <span>Unlock Orb</span>
                        <CoinIcon size={13} />
                        <span className="font-mono-num">
                          {cfg.unlockCondition.cost.toLocaleString()}
                        </span>
                      </button>
                    ) : cfg.unlockCondition.type === 'ads' ? (
                      <button
                        type="button"
                        onClick={onWatchUnlockAd}
                        className="vb-press w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E] text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <PlaySquare className="w-3.5 h-3.5" />
                        <span>
                          Watch Ad ({Math.min(save.rewardedAdsWatched, cfg.unlockCondition.count)}/
                          {cfg.unlockCondition.count})
                        </span>
                      </button>
                    ) : (
                      <div className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white/5 border border-white/8 text-xs font-medium text-[#98A0B3] flex items-center justify-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-amber-300" />
                        <span>{cfg.unlockLabel}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Trail Category Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            {TRAIL_CATEGORY_META.map((cat) => {
              const active = trailFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setTrailFilter(cat.id)}
                  className={`vb-press px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#20232B] text-[#F1F3F9] border-[#D4AF37]/65'
                      : 'bg-[#14161D] text-[#98A0B3] border-white/8 hover:text-[#F1F3F9]'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredTrails.map((id) => {
              const cfg = TRAIL_STYLES_META[id];
              const isUnlocked = save.unlockedTrails.includes(id);
              const unlockSpec = getTrailUnlockSpec(id);
              const isSelected = save.selectedTrail === id;
              const isHovered = hoveredTrail === id;

              return (
                <div
                  key={id}
                  onMouseEnter={() => setHoveredTrail(id)}
                  onMouseLeave={() => setHoveredTrail((cur) => (cur === id ? null : cur))}
                  className={`rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors border ${
                    isSelected
                      ? 'bg-[#20232B] border-[#D4AF37]/60'
                      : isUnlocked
                      ? 'bg-[#17191F] border-white/8 hover:border-white/15'
                      : 'bg-[#13151C] border-white/6 opacity-90'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="relative rounded-lg overflow-hidden border border-white/8 bg-[#07090F]">
                      <div className={isUnlocked ? '' : 'opacity-65'}>
                        <TrailPreviewCanvas
                          styleId={id}
                          width={340}
                          height={54}
                          animate={isSelected || isHovered}
                        />
                      </div>
                      {!isUnlocked && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#0D0E12]/90 border border-amber-400/40 text-amber-300 flex items-center justify-center">
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-bold text-[#F1F3F9] truncate">
                          {cfg.name}
                        </h4>
                        <span
                          className="text-[11px] font-medium capitalize shrink-0"
                          style={{ color: cfg.accentColor }}
                        >
                          {cfg.category}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#98A0B3]">
                        {cfg.description}
                      </p>
                    </div>
                  </div>

                  {isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => onSelectTrail(id)}
                      disabled={isSelected}
                      className={`vb-press w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        isSelected
                          ? 'bg-[#D4AF37]/15 text-[#F3D97C] border border-[#D4AF37]/40 cursor-default'
                          : 'bg-[#20232B] text-[#F1F3F9] border border-white/10 hover:border-white/25'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                      <span>{isSelected ? 'Equipped Trail' : 'Equip Trail'}</span>
                    </button>
                  ) : unlockSpec.unlockCondition.type === 'coins' ? (
                    <button
                      type="button"
                      disabled={save.coins < unlockSpec.unlockCondition.cost}
                      onClick={() => onUnlockTrailWithCoins(id)}
                      className={`vb-press w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                        save.coins >= unlockSpec.unlockCondition.cost
                          ? 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                          : 'bg-white/6 text-[#6B7280] cursor-not-allowed'
                      }`}
                    >
                      <span>Unlock Trail</span>
                      <CoinIcon size={13} />
                      <span className="font-mono-num">
                        {unlockSpec.unlockCondition.cost.toLocaleString()}
                      </span>
                    </button>
                  ) : (
                    <div className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white/5 border border-white/8 text-xs font-medium text-[#98A0B3] flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-300" />
                      <span>{getConditionProgressText(unlockSpec.unlockCondition, save)}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
