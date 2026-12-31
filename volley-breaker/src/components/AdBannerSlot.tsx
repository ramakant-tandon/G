import { useEffect } from 'react';
import { AD_UNIT_CONFIG, adManager } from '../game/adManager';
import type { PlayMode } from '../game/types';

interface AdBannerSlotProps {
  playMode: PlayMode;
}

/**
 * Standard 320x50 AdMob-ready Banner Slot mounted cleanly beneath the Arena dock.
 * Reserves native safe-height for @capacitor-community/admob Android APK builds
 * and records impressions in adManager every 45s.
 */
export function AdBannerSlot({ playMode }: AdBannerSlotProps) {
  useEffect(() => {
    adManager.recordBannerImpression();
    const timer = window.setInterval(() => {
      adManager.recordBannerImpression();
    }, 45_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      className="w-full shrink-0 h-[44px] bg-[#0B0D12] border-t border-white/8 px-3 flex items-center justify-center"
      aria-label="Ad Banner Slot"
    >
      <div className="w-full max-w-[360px] h-[34px] rounded-md bg-[#141720] border border-white/8 px-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-1.5 py-0.5 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/45 text-[9px] font-mono-num font-bold text-[#F3D97C] shrink-0">
            AD
          </span>
          <span className="text-[11px] text-[#98A0B3] truncate">
            {playMode === 'dev'
              ? `AdMob Banner · ${AD_UNIT_CONFIG.bannerUnitId.slice(-10)}`
              : 'Sponsored Partner Slot · Volley Breaker'}
          </span>
        </div>
        <span className="text-[10px] font-mono-num text-[#64748B] shrink-0">320×50</span>
      </div>
    </div>
  );
}
