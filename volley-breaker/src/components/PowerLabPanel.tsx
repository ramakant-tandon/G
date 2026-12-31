import { PlaySquare, Plus, Sparkles } from 'lucide-react';
import { MAX_POWER_LEVEL, POWER_UP_ORDER, POWER_UPS } from '../game/config';
import type { PowerUpId, SaveDataV1 } from '../game/types';
import { CoinIcon, PowerIcon } from './GameIcons';

interface PowerLabPanelProps {
  save: SaveDataV1;
  onUpgradePower: (id: PowerUpId) => void;
  onBuyPowerCharge: (id: PowerUpId, qty: number) => void;
  onWatchAdForPower: (id: PowerUpId) => void;
}

export function PowerLabPanel({
  save,
  onUpgradePower,
  onBuyPowerCharge,
  onWatchAdForPower,
}: PowerLabPanelProps) {
  return (
    <div className="vb-screen-enter flex flex-col gap-5 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/8 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F3F9]">
            Power Lab
          </h2>
          <p className="mt-1 text-sm text-[#98A0B3]">
            Upgrade powers across {MAX_POWER_LEVEL} levels, buy charges, or watch an ad for +1 free.
          </p>
        </div>
        <div className="text-xs font-mono-num text-[#98A0B3]">
          Lv 1–{MAX_POWER_LEVEL} · +1 Random Power Each Round
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {POWER_UP_ORDER.map((id) => {
          const cfg = POWER_UPS[id];
          const level = save.powerLevels[id] ?? 1;
          const stock = save.powerStock[id] ?? 0;
          const isMax = level >= MAX_POWER_LEVEL;
          const upgradeCost = !isMax ? cfg.upgradeCosts[level - 1] : 0;
          const canUpgrade = !isMax && save.coins >= upgradeCost;
          const canBuyOne = save.coins >= cfg.chargeCostCoins;
          const bundleCost = Math.round(cfg.chargeCostCoins * 2.5);
          const canBuyThree = save.coins >= bundleCost;
          const levelPct = Math.round((level / MAX_POWER_LEVEL) * 100);

          return (
            <div
              key={id}
              className="rounded-xl bg-[#17191F] border border-white/8 p-4 flex flex-col justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                <div className="w-15 h-15 shrink-0 rounded-xl bg-[#0D0E12] border border-white/8 flex items-center justify-center">
                  <PowerIcon id={id} size={42} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base font-bold text-[#F1F3F9]">
                      {cfg.name}
                    </h3>
                    <span
                      className={`font-mono-num text-xs whitespace-nowrap shrink-0 font-bold ${
                        stock === 0 ? 'text-rose-400' : 'text-[#F3D97C]'
                      }`}
                    >
                      Stock x{stock}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#98A0B3]">
                    {cfg.description}
                  </p>
                </div>
              </div>

              {/* 15-Level Upgrade Telemetry */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono-num">
                  <span className="text-[#D4AF37] font-bold">
                    Lv {level} / {MAX_POWER_LEVEL}
                  </span>
                  <span className="text-[#B6BECE]">{cfg.statSummaryByLevel(level)}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#FEF08A] transition-all duration-200"
                    style={{ width: `${levelPct}%` }}
                  />
                </div>
                {!isMax && (
                  <p className="text-[11px] font-mono-num text-[#7E879B]">
                    Next Lv {level + 1}: {cfg.statSummaryByLevel(level + 1)}
                  </p>
                )}
              </div>

              {/* Upgrade + Coin Restock + Rewarded Ad Refill */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => onUpgradePower(id)}
                  disabled={isMax || !canUpgrade}
                  className={`vb-press w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap ${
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
                      <span>Max Level Reached</span>
                    </>
                  ) : (
                    <>
                      <span>Upgrade to Lv {level + 1}</span>
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <CoinIcon size={13} />
                        {upgradeCost.toLocaleString()}
                      </span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onWatchAdForPower(id)}
                    className="vb-press min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 border bg-emerald-500/15 border-emerald-400/45 text-emerald-300 hover:bg-emerald-500/25 whitespace-nowrap"
                  >
                    <PlaySquare className="w-3.5 h-3.5 shrink-0" />
                    <span>+1 Free</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onBuyPowerCharge(id, 1)}
                    disabled={!canBuyOne}
                    className={`vb-press min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 border whitespace-nowrap ${
                      canBuyOne
                        ? 'bg-[#20232B] border-white/10 text-[#F1F3F9] hover:border-white/25'
                        : 'bg-[#121419] border-white/5 text-[#525866] cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-3 h-3 shrink-0" />
                    <span>1x</span>
                    <span className="font-mono-num text-[#F3D97C]">{cfg.chargeCostCoins}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onBuyPowerCharge(id, 3)}
                    disabled={!canBuyThree}
                    className={`vb-press min-h-[38px] px-2 py-1.5 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 border whitespace-nowrap ${
                      canBuyThree
                        ? 'bg-[#20232B] border-[#D4AF37]/35 text-[#F1F3F9] hover:border-[#D4AF37]'
                        : 'bg-[#121419] border-white/5 text-[#525866] cursor-not-allowed'
                    }`}
                  >
                    <Plus className="w-3 h-3 text-[#D4AF37] shrink-0" />
                    <span>3x</span>
                    <span className="font-mono-num text-[#F3D97C]">{bundleCost}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
