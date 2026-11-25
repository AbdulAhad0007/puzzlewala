// The web build has no AdMob. Phones use ads.native.ts; this file mirrors its exports.
type AdsLib = typeof import('react-native-google-mobile-ads');

export const adsAvailable = false;
export const adsLib = null as AdsLib | null;
export const AD_UNITS = { banner: '', interstitial: '' };
export const CHILD_SAFE_REQUEST = { requestNonPersonalizedAdsOnly: true } as const;

export function initAds() {
  return Promise.resolve();
}

export function isAdsInitialized(): boolean {
  return true;
}

export function preloadInterstitial() {
  // no-op on web
}

export function isInterstitialReady(): boolean {
  return false;
}

export function showInterstitialAd(_options?: { badgeUnlocked?: boolean }): Promise<boolean> {
  return Promise.resolve(false);
}

export function maybeShowInterstitial(_options?: { badgeUnlocked?: boolean }): Promise<boolean> {
  return Promise.resolve(false);
}
