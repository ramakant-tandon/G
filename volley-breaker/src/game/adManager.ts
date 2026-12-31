import type { AdPlacement, PlayMode } from './types';

/**
 * Production-Ready Ad Mediation & Monetization Architecture
 * ---------------------------------------------------------
 * Drop real Google AdMob / AppLovin / Unity Ads IDs into .env (VITE_ADMOB_*)
 * when building the Android APK via Capacitor (@capacitor-community/admob).
 * Defaults to Google's official Android test Ad Unit IDs so builds are safe
 * during development and testing.
 */
export const AD_UNIT_CONFIG = {
  androidAppId:
    import.meta.env.VITE_ADMOB_APP_ID ?? 'ca-app-pub-3940256099942544~3347511713',
  bannerUnitId:
    import.meta.env.VITE_ADMOB_BANNER_ID ?? 'ca-app-pub-3940256099942544/6300978111',
  interstitialUnitId:
    import.meta.env.VITE_ADMOB_INTERSTITIAL_ID ?? 'ca-app-pub-3940256099942544/1033173712',
  rewardedUnitId:
    import.meta.env.VITE_ADMOB_REWARDED_ID ?? 'ca-app-pub-3940256099942544/5224354917',
};

export interface AdPlacementMeta {
  id: AdPlacement;
  format: 'rewarded' | 'interstitial';
  title: string;
  durationSec: number;
  estimatedEcpmUsd: number;
}

export const AD_PLACEMENT_META: Record<AdPlacement, AdPlacementMeta> = {
  revive_continue: {
    id: 'revive_continue',
    format: 'rewarded',
    title: 'Second Chance Revive',
    durationSec: 5,
    estimatedEcpmUsd: 18.5,
  },
  double_coins: {
    id: 'double_coins',
    format: 'rewarded',
    title: '2x Stage Coins Bonus',
    durationSec: 4,
    estimatedEcpmUsd: 16.0,
  },
  refill_power: {
    id: 'refill_power',
    format: 'rewarded',
    title: 'Free Tactical Power Charge',
    durationSec: 4,
    estimatedEcpmUsd: 15.2,
  },
  free_black_hole: {
    id: 'free_black_hole',
    format: 'rewarded',
    title: 'Free Black Hole Charge',
    durationSec: 4,
    estimatedEcpmUsd: 14.8,
  },
  daily_spin: {
    id: 'daily_spin',
    format: 'rewarded',
    title: 'Daily Spin Vault',
    durationSec: 5,
    estimatedEcpmUsd: 16.5,
  },
  unlock_ball: {
    id: 'unlock_ball',
    format: 'rewarded',
    title: 'Orb Unlock Progress Ad',
    durationSec: 5,
    estimatedEcpmUsd: 17.0,
  },
  free_coins_pack: {
    id: 'free_coins_pack',
    format: 'rewarded',
    title: 'Bonus Coin Vault',
    durationSec: 4,
    estimatedEcpmUsd: 14.0,
  },
  interstitial_stage_end: {
    id: 'interstitial_stage_end',
    format: 'interstitial',
    title: 'Sponsored Break',
    durationSec: 4,
    estimatedEcpmUsd: 8.4,
  },
};

export const MAX_DAILY_FREE_COIN_ADS = 5;
export const FREE_COIN_AD_REWARD = 25;

export interface AdSessionMetrics {
  bannerImpressions: number;
  interstitialShown: number;
  rewardedCompleted: number;
  estimatedRevenueUsd: number;
  roundsSinceInterstitial: number;
}

type MetricsListener = (metrics: AdSessionMetrics) => void;

class AdMonetizationManager {
  private metrics: AdSessionMetrics = {
    bannerImpressions: 0,
    interstitialShown: 0,
    rewardedCompleted: 0,
    estimatedRevenueUsd: 0,
    roundsSinceInterstitial: 0,
  };

  private lastInterstitialAtMs = 0;
  private readonly interstitialMinCooldownMs = 60_000; // 60s min gap so UX stays clean
  private readonly interstitialRoundInterval = 3; // every 3 completed rounds
  private listeners = new Set<MetricsListener>();

  public getMetrics(): AdSessionMetrics {
    return { ...this.metrics };
  }

  public subscribe(fn: MetricsListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit(): void {
    const snap = this.getMetrics();
    for (const fn of this.listeners) {
      fn(snap);
    }
  }

  /**
   * Checks if native Capacitor AdMob plugin is installed in an Android APK build.
   * Falls back seamlessly to the interactive in-app preview player in Web builds.
   */
  public hasNativeAdMob(): boolean {
    const cap = (window as unknown as { Capacitor?: { Plugins?: { AdMob?: unknown } } }).Capacitor;
    return Boolean(cap?.Plugins?.AdMob);
  }

  private getNativeAdMob(): {
    prepareRewardVideoAd?: (opts: { adId: string; isTesting?: boolean }) => Promise<unknown>;
    showRewardVideoAd?: () => Promise<{ type?: string; amount?: number } | null | undefined>;
    prepareInterstitial?: (opts: { adId: string; isTesting?: boolean }) => Promise<unknown>;
    showInterstitial?: () => Promise<unknown>;
  } | null {
    const cap = (window as unknown as {
      Capacitor?: {
        Plugins?: {
          AdMob?: {
            prepareRewardVideoAd?: (opts: { adId: string; isTesting?: boolean }) => Promise<unknown>;
            showRewardVideoAd?: () => Promise<{ type?: string; amount?: number } | null | undefined>;
            prepareInterstitial?: (opts: { adId: string; isTesting?: boolean }) => Promise<unknown>;
            showInterstitial?: () => Promise<unknown>;
          };
        };
      };
    }).Capacitor;
    return cap?.Plugins?.AdMob ?? null;
  }

  /**
   * Runs a real native Capacitor AdMob rewarded video ad.
   * Resolves true ONLY when AdMob returns a verified reward completion object.
   */
  public async showNativeRewardedAd(): Promise<boolean> {
    const admob = this.getNativeAdMob();
    if (!admob?.prepareRewardVideoAd || !admob?.showRewardVideoAd) return false;
    try {
      const isTesting = AD_UNIT_CONFIG.rewardedUnitId.includes('3940256099942544');
      await admob.prepareRewardVideoAd({
        adId: AD_UNIT_CONFIG.rewardedUnitId,
        isTesting,
      });
      const reward = await admob.showRewardVideoAd();
      return Boolean(reward && (typeof reward.amount !== 'number' || reward.amount > 0));
    } catch {
      return false;
    }
  }

  public async showNativeInterstitialAd(): Promise<boolean> {
    const admob = this.getNativeAdMob();
    if (!admob?.prepareInterstitial || !admob?.showInterstitial) return false;
    try {
      const isTesting = AD_UNIT_CONFIG.interstitialUnitId.includes('3940256099942544');
      await admob.prepareInterstitial({
        adId: AD_UNIT_CONFIG.interstitialUnitId,
        isTesting,
      });
      await admob.showInterstitial();
      return true;
    } catch {
      return false;
    }
  }

  public recordBannerImpression(): void {
    this.metrics.bannerImpressions += 1;
    // Standard mobile banner eCPM ~$1.40 -> $0.0014 per impression
    this.metrics.estimatedRevenueUsd += 0.0014;
    this.emit();
  }

  public recordAdCompleted(placement: AdPlacement): void {
    const meta = AD_PLACEMENT_META[placement];
    if (meta.format === 'interstitial') {
      this.metrics.interstitialShown += 1;
      this.metrics.roundsSinceInterstitial = 0;
      this.lastInterstitialAtMs = Date.now();
    } else {
      this.metrics.rewardedCompleted += 1;
    }
    this.metrics.estimatedRevenueUsd += meta.estimatedEcpmUsd / 1000;
    this.emit();
  }

  /**
   * Frequency-capped interstitial trigger evaluated after each stage completes.
   * Never fires on Stage 1 (protects Day-1 onboarding retention) or inside Dev Mode.
   */
  public shouldShowInterstitialAfterRound(stage: number, playMode: PlayMode): boolean {
    // Product rule: no interstitials, only banner + rewarded ads.
    const interstitialsEnabled: boolean = false;
    if (!interstitialsEnabled || playMode === 'dev') return false;
    this.metrics.roundsSinceInterstitial += 1;
    this.emit();

    if (stage <= 1) return false;
    if (this.metrics.roundsSinceInterstitial < this.interstitialRoundInterval) return false;
    const now = Date.now();
    if (now - this.lastInterstitialAtMs < this.interstitialMinCooldownMs) return false;
    return true;
  }

  public resetSessionMetrics(): void {
    this.metrics = {
      bannerImpressions: 0,
      interstitialShown: 0,
      rewardedCompleted: 0,
      estimatedRevenueUsd: 0,
      roundsSinceInterstitial: 0,
    };
    this.lastInterstitialAtMs = 0;
    this.emit();
  }
}

export const adManager = new AdMonetizationManager();
