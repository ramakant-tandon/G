import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, FastForward, PlaySquare, X } from 'lucide-react';
import { AD_PLACEMENT_META, AD_UNIT_CONFIG, adManager } from '../game/adManager';
import type { AdPlacement, PlayMode } from '../game/types';

interface RewardedAdModalProps {
  placement: AdPlacement;
  rewardPreviewText: string;
  token: string;
  playMode: PlayMode;
  onComplete: (token: string) => void;
  onCancel: () => void;
}

/**
 * Unified Ad Mediation Player (Rewarded Video + Interstitial):
 * - Rewarded ads require explicit start & full watch before granting reward
 * - Interstitial ads auto-run a short countdown then unlock Continue
 * - Dev Mode includes an instant-complete shortcut to test flows rapidly
 * - Records verified impressions & estimated revenue in adManager
 */
export function RewardedAdModal({
  placement,
  rewardPreviewText,
  token,
  playMode,
  onComplete,
  onCancel,
}: RewardedAdModalProps) {
  const meta = AD_PLACEMENT_META[placement];
  const isInterstitial = meta.format === 'interstitial';
  const hasNative = adManager.hasNativeAdMob();
  const [stage, setStage] = useState<'preview' | 'playing' | 'native_loading' | 'completed'>(
    isInterstitial ? (hasNative ? 'native_loading' : 'playing') : 'preview'
  );
  const [remainingSec, setRemainingSec] = useState(meta.durationSec);
  const [nativeError, setNativeError] = useState<string | null>(null);
  const completedRef = useRef(false);

  const handleConfirmClaim = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    adManager.recordAdCompleted(placement);
    onComplete(token);
  };

  useEffect(() => {
    if (stage !== 'native_loading') return;
    let active = true;
    const run = async () => {
      const ok = isInterstitial
        ? await adManager.showNativeInterstitialAd()
        : await adManager.showNativeRewardedAd();
      if (!active) return;
      if (ok) {
        if (completedRef.current) return;
        completedRef.current = true;
        adManager.recordAdCompleted(placement);
        onComplete(token);
      } else if (isInterstitial) {
        // Interstitial unavailable -> let player continue without blocking
        onComplete(token);
      } else {
        setNativeError('Ad did not complete. No reward granted.');
        setStage('preview');
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [stage, isInterstitial, placement, token, onComplete]);

  useEffect(() => {
    if (stage !== 'playing') return;
    const interval = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          setStage('completed');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage]);

  const unitId = isInterstitial
    ? AD_UNIT_CONFIG.interstitialUnitId
    : AD_UNIT_CONFIG.rewardedUnitId;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="vb-screen-enter w-full max-w-sm rounded-2xl bg-[#17191F] border border-white/12 p-5 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-mono-num text-[#98A0B3]">
              {isInterstitial ? 'Interstitial Ad · AdMob' : 'Rewarded Video · AdMob'}
            </p>
            <h3 className="mt-0.5 font-display text-lg font-bold text-[#F1F3F9]">
              {meta.title}
            </h3>
          </div>
          {!isInterstitial && stage !== 'native_loading' && (
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close"
              className="vb-press w-8 h-8 rounded-lg bg-[#20232B] text-[#98A0B3] hover:text-white flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="rounded-xl bg-[#0D0E12] border border-white/8 p-4 text-center space-y-1.5">
          <p className="text-xs text-[#98A0B3]">
            {isInterstitial ? 'Supports Free-to-Play Development' : 'Reward on Full Completion'}
          </p>
          <p className="font-display text-base font-bold text-[#F3D97C]">{rewardPreviewText}</p>
          {playMode === 'dev' && (
            <p className="text-[10px] font-mono-num text-[#64748B] truncate pt-1">
              Unit: {unitId} · Est. eCPM ${meta.estimatedEcpmUsd.toFixed(2)}
            </p>
          )}
        </div>

        {nativeError && (
          <p className="text-xs text-rose-300 text-center">{nativeError}</p>
        )}

        {stage === 'native_loading' && (
          <div className="rounded-xl bg-[#12151C] border border-[#D4AF37]/25 p-5 text-center space-y-2">
            <p className="font-display text-sm font-bold text-[#F3D97C]">Loading Ad...</p>
            <p className="text-xs text-[#98A0B3]">
              {isInterstitial
                ? 'Preparing sponsored break'
                : 'Complete the full video to claim your reward'}
            </p>
          </div>
        )}

        {stage === 'preview' && !isInterstitial && (
          <div className="space-y-2.5">
            <p className="text-xs text-[#98A0B3] leading-relaxed">
              Watch the full rewarded ad to claim your reward. Closing early grants no reward.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="vb-press min-h-[42px] rounded-lg bg-[#20232B] border border-white/10 text-xs font-semibold text-[#F1F3F9]"
              >
                No Thanks
              </button>
              <button
                type="button"
                onClick={() => {
                  setNativeError(null);
                  if (hasNative) {
                    setStage('native_loading');
                  } else {
                    setRemainingSec(meta.durationSec);
                    setStage('playing');
                  }
                }}
                className="vb-press min-h-[42px] rounded-lg bg-[#D4AF37] text-[#0D0E12] text-xs font-bold inline-flex items-center justify-center gap-1.5"
              >
                <PlaySquare className="w-3.5 h-3.5" />
                <span>{hasNative ? 'Watch Ad' : `Watch (${meta.durationSec}s)`}</span>
              </button>
            </div>
          </div>
        )}

        {stage === 'playing' && (
          <div className="space-y-3">
            <div className="rounded-xl bg-[#12151C] border border-[#D4AF37]/25 p-5 text-center space-y-2">
              <p className="font-mono-num text-3xl font-bold text-[#F3D97C]">{remainingSec}s</p>
              <p className="text-xs text-[#98A0B3]">
                {isInterstitial
                  ? 'Ad break in progress · Continue unlocks shortly'
                  : 'Rewarded video playing · Stay to unlock reward'}
              </p>
              <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden mt-2">
                <div
                  className="h-full bg-[#D4AF37] transition-all duration-1000 linear"
                  style={{
                    width: `${Math.round(
                      ((meta.durationSec - remainingSec) / Math.max(1, meta.durationSec)) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>

            {playMode === 'dev' && (
              <button
                type="button"
                onClick={() => setStage('completed')}
                className="vb-press w-full min-h-[38px] rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-xs font-bold text-emerald-300 inline-flex items-center justify-center gap-1.5"
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>Dev Skip Wait → Complete</span>
              </button>
            )}

            {!isInterstitial && (
              <button
                type="button"
                onClick={onCancel}
                className="vb-press w-full min-h-[36px] rounded-lg bg-[#20232B] text-xs font-medium text-[#98A0B3] hover:text-rose-300"
              >
                Close Early (No Reward)
              </button>
            )}
          </div>
        )}

        {stage === 'completed' && (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2 text-emerald-300 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              <span>{isInterstitial ? 'Ad Break Complete' : 'Reward Unlocked'}</span>
            </div>
            <button
              type="button"
              onClick={handleConfirmClaim}
              className="vb-press w-full min-h-[44px] rounded-lg bg-[#D4AF37] text-[#0D0E12] text-sm font-bold hover:bg-[#E2BF4E]"
            >
              {isInterstitial ? 'Continue to Arena' : 'Claim Reward'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
