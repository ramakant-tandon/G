import { CheckCircle2, Coins, Gift, PlaySquare, Sparkles } from 'lucide-react';
import { FREE_COIN_AD_REWARD, MAX_DAILY_FREE_COIN_ADS } from '../game/adManager';
import { getTodayKey } from '../game/persistence';
import type { AdPlacement, SaveDataV1 } from '../game/types';
import { ChestIcon, CoinIcon, PowerIcon } from './GameIcons';

interface ShopPanelProps {
  save: SaveDataV1;
  onClaimChallenge: (challengeId: string) => void;
  onRequestRewardedAd: (placement: AdPlacement) => void;
  onBuySupplyCrate: (tier: 'bronze' | 'epic' | 'royal', cost: number) => void;
}

export function ShopPanel({
  save,
  onClaimChallenge,
  onRequestRewardedAd,
  onBuySupplyCrate,
}: ShopPanelProps) {
  const today = getTodayKey();
  const dailySpinClaimed = save.dailySpinClaimedDate === today;
  const freeCoinsUsedToday =
    save.freeCoinAdsDate === today ? save.freeCoinAdsClaimedToday ?? 0 : 0;
  const freeCoinAdsRemaining = Math.max(0, MAX_DAILY_FREE_COIN_ADS - freeCoinsUsedToday);

  return (
    <div className="vb-screen-enter flex flex-col gap-6 pb-6">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/8 pb-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F3F9]">
            Shop &amp; Daily Ops
          </h2>
          <p className="mt-1 text-sm text-[#98A0B3]">
            Complete daily missions, watch rewarded video drops for bonus coins &amp; powers, or unlock supply chests.
          </p>
        </div>
        <div className="text-xs font-mono-num text-[#98A0B3]">
          Resets Daily · {today}
        </div>
      </div>

      {/* Daily Challenges */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#F1F3F9]">
            Daily Challenges
          </h3>
          <span className="text-xs font-mono-num text-[#98A0B3]">
            {save.dailyChallenges.filter((c) => c.claimed).length} / {save.dailyChallenges.length} Claimed
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {save.dailyChallenges.map((ch) => {
            const pct = Math.min(100, Math.round((ch.progress / ch.target) * 100));
            const ready = ch.progress >= ch.target && !ch.claimed;

            return (
              <div
                key={ch.id}
                className="rounded-xl bg-[#17191F] border border-white/8 p-4 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-semibold text-[#F1F3F9]">{ch.title}</h4>
                    <span className="inline-flex items-center gap-1 font-mono-num text-xs text-[#F3D97C] whitespace-nowrap shrink-0">
                      <CoinIcon size={13} />
                      +{ch.rewardCoins}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#98A0B3]">{ch.description}</p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[#98A0B3]">
                    <span>Progress</span>
                    <span>
                      {Math.min(ch.progress, ch.target)} / {ch.target}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#D4AF37] transition-all duration-200"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!ready}
                  onClick={() => onClaimChallenge(ch.id)}
                  className={`vb-press min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    ch.claimed
                      ? 'bg-emerald-500/12 text-emerald-300 border border-emerald-500/25 cursor-default'
                      : ready
                      ? 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                      : 'bg-white/6 text-[#6B7280] cursor-not-allowed'
                  }`}
                >
                  {ch.claimed ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Claimed</span>
                    </>
                  ) : ready ? (
                    <>
                      <Gift className="w-3.5 h-3.5" />
                      <span>Claim {ch.rewardCoins} Coins</span>
                    </>
                  ) : (
                    <span>In Progress</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rewarded Ad Supply Drops */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-bold text-[#F1F3F9]">
            Rewarded Video Supply Drops
          </h3>
          <span className="text-xs text-[#98A0B3]">
            Watch short rewarded ads to earn extra coins &amp; tactical charges
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl bg-[#17191F] border border-white/8 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#0D0E12] border border-white/8 flex items-center justify-center shrink-0">
                <Coins className="w-5 h-5 text-[#F3D97C]" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-[#F1F3F9]">Bonus Coin Vault</h4>
                <p className="text-xs text-[#98A0B3]">
                  +{FREE_COIN_AD_REWARD}G per ad ({freeCoinAdsRemaining}/{MAX_DAILY_FREE_COIN_ADS} left today)
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={freeCoinAdsRemaining <= 0}
              onClick={() => onRequestRewardedAd('free_coins_pack')}
              className={`vb-press w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                freeCoinAdsRemaining > 0
                  ? 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
                  : 'bg-white/5 text-[#6B7280] cursor-not-allowed'
              }`}
            >
              <PlaySquare className="w-3.5 h-3.5" />
              <span>{freeCoinAdsRemaining > 0 ? `Watch (+${FREE_COIN_AD_REWARD}G)` : 'Daily Limit'}</span>
            </button>
          </div>

          <div className="rounded-xl bg-[#17191F] border border-white/8 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#0D0E12] border border-white/8 flex items-center justify-center shrink-0">
                <PowerIcon id="black_hole" size={32} />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-[#F1F3F9]">Free Void Charge</h4>
                <p className="text-xs text-[#98A0B3]">
                  Watch an ad to claim +1 Black Hole power charge.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onRequestRewardedAd('free_black_hole')}
              className="vb-press w-full min-h-[40px] px-3 py-2 rounded-lg bg-[#20232B] border border-[#D4AF37]/40 text-xs font-semibold text-[#F3D97C] hover:border-[#D4AF37] inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <PlaySquare className="w-3.5 h-3.5" />
              <span>Watch (+1 Void)</span>
            </button>
          </div>

          <div className="rounded-xl bg-[#17191F] border border-white/8 p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#0D0E12] border border-white/8 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-[#D4AF37]" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-[#F1F3F9]">Daily Spin Vault</h4>
                <p className="text-xs text-[#98A0B3]">
                  Win 45–160G + 1 random power once per day.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={dailySpinClaimed}
              onClick={() => onRequestRewardedAd('daily_spin')}
              className={`vb-press w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                dailySpinClaimed
                  ? 'bg-white/5 text-[#6B7280] cursor-not-allowed'
                  : 'bg-[#D4AF37] text-[#0D0E12] hover:bg-[#E2BF4E]'
              }`}
            >
              <PlaySquare className="w-3.5 h-3.5" />
              <span>{dailySpinClaimed ? 'Claimed Today' : 'Watch & Spin'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Supply Chests */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-bold text-[#F1F3F9]">
          Ordnance Supply Chests
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(
            [
              {
                tier: 'bronze' as const,
                name: 'Stage Chest',
                desc: '+2 Random Power Charges',
                cost: 360,
              },
              {
                tier: 'epic' as const,
                name: 'Epic Chest',
                desc: '+5 Mixed Power Charges',
                cost: 820,
              },
              {
                tier: 'royal' as const,
                name: 'Royal Vault',
                desc: '+3 of Every Active Power',
                cost: 1650,
              },
            ] as const
          ).map((chest) => {
            const canBuy = save.coins >= chest.cost;
            return (
              <div
                key={chest.tier}
                className="rounded-xl bg-[#17191F] border border-white/8 p-4 flex flex-col items-center text-center gap-3"
              >
                <ChestIcon tier={chest.tier} open={false} size={64} />
                <div>
                  <h4 className="font-display text-sm font-bold text-[#F1F3F9]">{chest.name}</h4>
                  <p className="mt-0.5 text-xs text-[#98A0B3]">{chest.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => onBuySupplyCrate(chest.tier, chest.cost)}
                  className={`vb-press w-full min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    canBuy
                      ? 'bg-[#20232B] border border-[#D4AF37]/40 text-[#F3D97C] hover:border-[#D4AF37]'
                      : 'bg-white/5 text-[#6B7280] cursor-not-allowed'
                  }`}
                >
                  <CoinIcon size={13} />
                  <span className="font-mono-num">{chest.cost.toLocaleString()}</span>
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
