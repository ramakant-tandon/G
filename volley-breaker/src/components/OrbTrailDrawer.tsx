import { useMemo, useState } from 'react';
import { Check, Lock, PlaySquare, X } from 'lucide-react';
import {
  getConditionProgressText,
  getUnlockProgressText,
} from '../game/ballRegistry';
import {
  BALL_SKIN_ORDER,
  BALL_SKINS,
  ORB_CATEGORY_META,
  TRAIL_CATEGORY_META,
  TRAIL_STYLE_ORDER,
  TRAIL_STYLES_META,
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

interface OrbTrailDrawerProps {
  save: SaveDataV1;
  initialTab: 'orbs' | 'trails';
  canChangeOrb: boolean;
  onSelectBall: (id: BallSkinId) => void;
  onSelectTrail: (id: TrailStyleId) => void;
  onUnlockBallWithCoins: (id: BallSkinId) => void;
  onUnlockTrailWithCoins: (id: TrailStyleId) => void;
  onWatchUnlockAd: () => void;
  onClose: () => void;
}

/**
 * Quick-Style Drawer for Orbs & Trails:
 * - Respects mid-flight orb swap lock.
 * - Supports unlocking orbs and trails with coins or stage clears.
 */
export function OrbTrailDrawer({
  save,
  initialTab,
  canChangeOrb,
  onSelectBall,
  onSelectTrail,
  onUnlockBallWithCoins,
  onUnlockTrailWithCoins,
  onWatchUnlockAd,
  onClose,
}: OrbTrailDrawerProps) {
  const [tab, setTab] = useState<'orbs' | 'trails'>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<OrbCategory | 'all'>('all');
  const [trailFilter, setTrailFilter] = useState<TrailCategory | 'all'>('all');
  const [hoveredTrail, setHoveredTrail] = useState<TrailStyleId | null>(null);
  const [inspectedBall, setInspectedBall] = useState<BallSkinId>(save.selectedBall);
  const [inspectedTrail, setInspectedTrail] = useState<TrailStyleId>(save.selectedTrail);

  const inspectedCfg = BALL_SKINS[inspectedBall];
  const isInspectedUnlocked = save.unlockedBalls.includes(inspectedBall);
  const isInspectedEquipped = save.selectedBall === inspectedBall;

  const inspectedTrailCfg = TRAIL_STYLES_META[inspectedTrail];
  const inspectedTrailSpec = getTrailUnlockSpec(inspectedTrail);
  const isInspectedTrailUnlocked = save.unlockedTrails.includes(inspectedTrail);
  const isInspectedTrailEquipped = save.selectedTrail === inspectedTrail;

  const activeTrailCfg = TRAIL_STYLES_META[save.selectedTrail];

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

  const previewOrbId = tab === 'orbs' ? inspectedBall : save.selectedBall;
  const previewTrailId = tab === 'trails' ? inspectedTrail : save.selectedTrail;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="vb-screen-enter w-full sm:max-w-2xl max-h-[90dvh] rounded-t-2xl sm:rounded-2xl bg-[#14161D] border border-white/10 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-4 py-3 border-b border-white/8 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-[#F1F3F9]">
              Orbs &amp; Trails
            </h2>
            <p className="text-xs text-[#98A0B3] truncate">
              <span className="text-[#F3D97C]">{BALL_SKINS[save.selectedBall].name}</span> ·{' '}
              {activeTrailCfg.name}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="px-2.5 py-1 rounded-lg bg-[#20232B] border border-white/10 text-xs font-mono-num font-bold text-[#F3D97C] inline-flex items-center gap-1.5">
              <CoinIcon size={14} />
              <span>{save.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close style drawer"
              className="vb-press w-9 h-9 rounded-lg bg-[#20232B] border border-white/10 hover:border-white/25 flex items-center justify-center text-[#F1F3F9]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Loadout Preview Strip */}
        <div className="shrink-0 px-4 py-3 bg-[#101218] border-b border-white/8 space-y-2.5">
          <div className="flex items-center gap-3">
            <div className="shrink-0 rounded-xl overflow-hidden bg-[#090A0F] border border-white/10">
              <OrbPreviewCanvas orbId={previewOrbId} size={58} animate={true} />
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-bold text-[#F1F3F9] truncate">
                  {tab === 'orbs' ? inspectedCfg.name : inspectedTrailCfg.name}
                </span>
                {tab === 'orbs' && !isInspectedUnlocked && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-400/30 rounded px-1.5 py-0.5">
                    <Lock className="w-2.5 h-2.5" />
                    Locked
                  </span>
                )}
                {tab === 'trails' && !isInspectedTrailUnlocked && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-300 bg-amber-500/15 border border-amber-400/30 rounded px-1.5 py-0.5">
                    <Lock className="w-2.5 h-2.5" />
                    Locked
                  </span>
                )}
              </div>
              <div className="rounded-lg overflow-hidden border border-white/8 bg-[#07090F]">
                <TrailPreviewCanvas
                  styleId={previewTrailId}
                  orbId={previewOrbId}
                  width={360}
                  height={38}
                  animate={true}
                />
              </div>
            </div>
          </div>

          {/* Action Row */}
          {tab === 'orbs' ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#98A0B3]">
                {!canChangeOrb
                  ? 'Wait for active orbs to return to switch'
                  : isInspectedUnlocked
                  ? inspectedCfg.oneByOneDescription
                  : getUnlockProgressText(inspectedCfg, save)}
              </span>

              <div className="flex items-center gap-2">
                {isInspectedUnlocked ? (
                  <button
                    type="button"
                    disabled={isInspectedEquipped || !canChangeOrb}
                    onClick={() => onSelectBall(inspectedBall)}
                    className={`vb-press px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                      isInspectedEquipped
                        ? 'bg-[#D4AF37]/15 text-[#F3D97C] border border-[#D4AF37]/40 cursor-default'
                        : !canChangeOrb
                        ? 'bg-white/6 text-[#6B7280] cursor-not-allowed'
                        : 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                    }`}
                  >
                    {isInspectedEquipped && <Check className="w-3.5 h-3.5" />}
                    <span>
                      {isInspectedEquipped ? 'Equipped' : !canChangeOrb ? 'In Flight' : 'Equip Orb'}
                    </span>
                  </button>
                ) : inspectedCfg.unlockCondition.type === 'coins' ? (
                  <button
                    type="button"
                    disabled={save.coins < inspectedCfg.unlockCondition.cost}
                    onClick={() => onUnlockBallWithCoins(inspectedBall)}
                    className={`vb-press px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                      save.coins >= inspectedCfg.unlockCondition.cost
                        ? 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                        : 'bg-white/8 text-[#6B7280] cursor-not-allowed'
                    }`}
                  >
                    <span>Unlock</span>
                    <CoinIcon size={13} />
                    <span className="font-mono-num">
                      {inspectedCfg.unlockCondition.cost.toLocaleString()}
                    </span>
                  </button>
                ) : inspectedCfg.unlockCondition.type === 'ads' ? (
                  <button
                    type="button"
                    onClick={onWatchUnlockAd}
                    className="vb-press px-3 py-1.5 rounded-lg bg-[#D4AF37] text-[#0D0E12] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#E2BF4E]"
                  >
                    <PlaySquare className="w-3.5 h-3.5" />
                    <span>
                      Watch Ad ({Math.min(save.rewardedAdsWatched, inspectedCfg.unlockCondition.count)}/
                      {inspectedCfg.unlockCondition.count})
                    </span>
                  </button>
                ) : (
                  <span className="text-[11px] font-mono-num text-[#98A0B3]">
                    {inspectedCfg.unlockLabel}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-[#98A0B3]">
                {isInspectedTrailUnlocked
                  ? inspectedTrailCfg.description
                  : getConditionProgressText(inspectedTrailSpec.unlockCondition, save)}
              </span>

              <div className="flex items-center gap-2">
                {isInspectedTrailUnlocked ? (
                  <button
                    type="button"
                    disabled={isInspectedTrailEquipped}
                    onClick={() => onSelectTrail(inspectedTrail)}
                    className={`vb-press px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 ${
                      isInspectedTrailEquipped
                        ? 'bg-[#D4AF37]/15 text-[#F3D97C] border border-[#D4AF37]/40 cursor-default'
                        : 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                    }`}
                  >
                    {isInspectedTrailEquipped && <Check className="w-3.5 h-3.5" />}
                    <span>{isInspectedTrailEquipped ? 'Equipped' : 'Equip Trail'}</span>
                  </button>
                ) : inspectedTrailSpec.unlockCondition.type === 'coins' ? (
                  <button
                    type="button"
                    disabled={save.coins < inspectedTrailSpec.unlockCondition.cost}
                    onClick={() => onUnlockTrailWithCoins(inspectedTrail)}
                    className={`vb-press px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 ${
                      save.coins >= inspectedTrailSpec.unlockCondition.cost
                        ? 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                        : 'bg-white/8 text-[#6B7280] cursor-not-allowed'
                    }`}
                  >
                    <span>Unlock</span>
                    <CoinIcon size={13} />
                    <span className="font-mono-num">
                      {inspectedTrailSpec.unlockCondition.cost.toLocaleString()}
                    </span>
                  </button>
                ) : (
                  <span className="text-[11px] font-mono-num text-[#98A0B3]">
                    {inspectedTrailSpec.unlockLabel}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sub-tab Switcher */}
        <div className="shrink-0 px-4 pt-2.5 pb-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('orbs')}
            className={`vb-press flex-1 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors ${
              tab === 'orbs'
                ? 'bg-[#D4AF37]/15 text-[#F3D97C] border-[#D4AF37]/50'
                : 'bg-[#1A1D26] text-[#98A0B3] border-white/8 hover:text-[#F1F3F9]'
            }`}
          >
            Orbs ({save.unlockedBalls.length}/{BALL_SKIN_ORDER.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('trails')}
            className={`vb-press flex-1 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors ${
              tab === 'trails'
                ? 'bg-[#D4AF37]/15 text-[#F3D97C] border-[#D4AF37]/50'
                : 'bg-[#1A1D26] text-[#98A0B3] border-white/8 hover:text-[#F1F3F9]'
            }`}
          >
            Trails ({save.unlockedTrails.length}/{TRAIL_STYLE_ORDER.length})
          </button>
        </div>

        {/* Scrollable Picker Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto vb-scroll px-4 pb-4 pt-1 space-y-3">
          {tab === 'orbs' ? (
            <>
              <div className="flex flex-wrap items-center gap-1.5">
                {ORB_CATEGORY_META.map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`vb-press px-2 py-1 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 ${
                        active
                          ? 'bg-[#212531] text-[#F1F3F9] border-[#D4AF37]/65'
                          : 'bg-[#171921] text-[#98A0B3] border-white/8 hover:text-[#F1F3F9]'
                      }`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filteredOrbs.map((id) => {
                  const cfg = BALL_SKINS[id];
                  const unlocked = save.unlockedBalls.includes(id);
                  const equipped = save.selectedBall === id;
                  const inspecting = inspectedBall === id;

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setInspectedBall(id);
                        if (unlocked && !equipped && canChangeOrb) {
                          onSelectBall(id);
                        }
                      }}
                      className={`vb-press rounded-xl p-2.5 text-left border transition-colors flex flex-col items-center gap-2 ${
                        inspecting
                          ? 'bg-[#212531] border-[#D4AF37]'
                          : equipped
                          ? 'bg-[#20232D] border-[#D4AF37]/60'
                          : unlocked
                          ? 'bg-[#171921] border-white/10 hover:border-white/25'
                          : 'bg-[#13151C] border-white/6 hover:border-amber-400/35 opacity-85'
                      }`}
                    >
                      <div className="relative rounded-lg overflow-hidden bg-[#090A0F] border border-white/8">
                        <div className={unlocked ? '' : 'opacity-65'}>
                          <OrbPreviewCanvas orbId={id} size={60} animate={true} />
                        </div>
                        {equipped && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#D4AF37] text-[#0D0E12] flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                        {!unlocked && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#0D0E12]/90 border border-amber-400/40 text-amber-300 flex items-center justify-center">
                            <Lock className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="w-full text-center">
                        <div className="font-display text-xs font-bold text-[#F1F3F9] truncate">
                          {cfg.name}
                        </div>
                        <div
                          className={`text-[10px] truncate ${
                            unlocked ? 'text-[#D4AF37]' : 'text-[#98A0B3]'
                          }`}
                        >
                          {unlocked ? cfg.megaTitle : cfg.unlockLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                {TRAIL_CATEGORY_META.map((cat) => {
                  const active = trailFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setTrailFilter(cat.id)}
                      className={`vb-press px-2 py-1 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 ${
                        active
                          ? 'bg-[#212531] text-[#F1F3F9] border-[#D4AF37]/65'
                          : 'bg-[#171921] text-[#98A0B3] border-white/8 hover:text-[#F1F3F9]'
                      }`}
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredTrails.map((id) => {
                  const cfg = TRAIL_STYLES_META[id];
                  const unlocked = save.unlockedTrails.includes(id);
                  const spec = getTrailUnlockSpec(id);
                  const active = save.selectedTrail === id;
                  const inspecting = inspectedTrail === id;
                  const hovering = hoveredTrail === id;

                  return (
                    <button
                      key={id}
                      type="button"
                      onMouseEnter={() => setHoveredTrail(id)}
                      onMouseLeave={() => setHoveredTrail((cur) => (cur === id ? null : cur))}
                      onClick={() => {
                        setInspectedTrail(id);
                        if (unlocked) {
                          onSelectTrail(id);
                        }
                      }}
                      className={`vb-press rounded-xl p-2.5 text-left border transition-colors space-y-2 ${
                        inspecting
                          ? 'bg-[#212531] border-[#D4AF37]'
                          : active
                          ? 'bg-[#20232D] border-[#D4AF37]/70'
                          : unlocked
                          ? 'bg-[#171921] border-white/8 hover:border-white/20'
                          : 'bg-[#13151C] border-white/6 hover:border-amber-400/35 opacity-85'
                      }`}
                    >
                      <div className="relative rounded-lg overflow-hidden border border-white/8 bg-[#07090F]">
                        <div className={unlocked ? '' : 'opacity-65'}>
                          <TrailPreviewCanvas
                            styleId={id}
                            width={220}
                            height={44}
                            animate={active || hovering}
                          />
                        </div>
                        {!unlocked && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[#0D0E12]/90 border border-amber-400/40 text-amber-300 flex items-center justify-center">
                            <Lock className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-display text-xs font-bold text-[#F1F3F9] truncate">
                            {cfg.name}
                          </div>
                          <div
                            className="text-[10px] truncate"
                            style={{ color: unlocked ? cfg.accentColor : '#98A0B3' }}
                          >
                            {unlocked ? cfg.category : spec.unlockLabel}
                          </div>
                        </div>
                        {active ? (
                          <span className="shrink-0 w-5 h-5 rounded-full bg-[#D4AF37] text-[#0D0E12] flex items-center justify-center">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        ) : unlocked ? (
                          <span className="text-[11px] font-medium text-[#98A0B3] shrink-0">
                            Equip
                          </span>
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
