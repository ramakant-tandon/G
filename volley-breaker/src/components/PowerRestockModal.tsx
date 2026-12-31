import { FlaskConical, PlaySquare, X } from 'lucide-react';
import { POWER_UPS } from '../game/config';
import type { PowerUpId } from '../game/types';
import { CoinIcon, PowerIcon } from './GameIcons';

interface PowerRestockModalProps {
  powerId: PowerUpId;
  coins: number;
  onWatchAd: () => void;
  onBuyOne: () => void;
  onOpenPowerLab: () => void;
  onClose: () => void;
}

/**
 * Shown when the player taps an empty (0x) power-up in the Arena dock:
 * offers instant Rewarded Ad (+1 Free) or Coin Purchase / Power Lab.
 */
export function PowerRestockModal({
  powerId,
  coins,
  onWatchAd,
  onBuyOne,
  onOpenPowerLab,
  onClose,
}: PowerRestockModalProps) {
  const cfg = POWER_UPS[powerId];
  const canAfford = coins >= cfg.chargeCostCoins;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="vb-screen-enter w-full max-w-xs rounded-2xl bg-[#17191F] border border-white/12 p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#0D0E12] border border-white/10 flex items-center justify-center shrink-0">
              <PowerIcon id={powerId} size={34} />
            </div>
            <div>
              <p className="text-[11px] font-mono-num text-rose-400 font-semibold">Out of Charges</p>
              <h3 className="font-display text-base font-bold text-[#F1F3F9]">{cfg.name}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="vb-press w-8 h-8 rounded-lg bg-[#20232B] text-[#98A0B3] hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onWatchAd}
            className="vb-press w-full min-h-[44px] px-4 py-2 rounded-lg bg-emerald-500 text-[#07140E] hover:bg-emerald-400 text-xs font-extrabold inline-flex items-center justify-center gap-2"
          >
            <PlaySquare className="w-4 h-4" />
            <span>Watch Ad · Get +1 Free Charge</span>
          </button>

          <button
            type="button"
            disabled={!canAfford}
            onClick={onBuyOne}
            className={`vb-press w-full min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 border ${
              canAfford
                ? 'bg-[#D4AF37] text-[#0D0E12] border-[#D4AF37] hover:bg-[#E2BF4E]'
                : 'bg-white/5 text-[#6B7280] border-white/8 cursor-not-allowed'
            }`}
          >
            <span>Buy 1 Charge</span>
            <CoinIcon size={13} />
            <span className="font-mono-num">{cfg.chargeCostCoins.toLocaleString()}</span>
          </button>

          <button
            type="button"
            onClick={onOpenPowerLab}
            className="vb-press w-full min-h-[38px] px-4 py-1.5 rounded-lg bg-[#20232B] border border-white/10 text-xs font-semibold text-[#CBD5E1] hover:border-[#D4AF37]/45 inline-flex items-center justify-center gap-1.5"
          >
            <FlaskConical className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Open Power Lab</span>
          </button>
        </div>
      </div>
    </div>
  );
}
