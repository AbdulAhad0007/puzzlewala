type AdsLib = typeof import('react-native-google-mobile-ads');

/**
 * AdMob is native code, so it only exists in a development or store build, not in Expo Go.
 * The library throws as soon as it is imported without it, so the import is guarded.
 */
let loaded: AdsLib | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  loaded = require('react-native-google-mobile-ads') as AdsLib;
} catch (error) {
  console.warn('[Ads] AdMob native module unavailable:', error);
}

export const adsLib = loaded;
export const adsAvailable = adsLib !== null;

/**
 * Ad unit ids. Real ids come from EXPO_PUBLIC_ADMOB_* in .env (see .env.example).
 * Without them, and always in development, Google's test ads are used: they never earn,
 * and they never get the AdMob account flagged for clicking your own ads.
 */
const real = (id: string | undefined) => (!__DEV__ && id ? id : undefined);

export const AD_UNITS = {
  banner: real(process.env.EXPO_PUBLIC_ADMOB_BANNER_ID) ?? adsLib?.TestIds.ADAPTIVE_BANNER ?? '',
  interstitial: real(process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID) ?? adsLib?.TestIds.INTERSTITIAL ?? '',
};

/**
 * PuzzleWala is made for children, so every ad request is child-directed: no personalised ads,
 * no tracking, and only content rated G. Google Play's Families policy requires this.
 */
export const CHILD_SAFE_REQUEST = { requestNonPersonalizedAdsOnly: true } as const;

let started: Promise<unknown> | null = null;
let interstitialAdInstance: any = null;
let interstitialReady = false;

function setupInterstitial() {
  if (!adsLib || !AD_UNITS.interstitial) return;
  const { InterstitialAd, AdEventType } = adsLib;
  try {
    interstitialAdInstance = InterstitialAd.createForAdRequest(AD_UNITS.interstitial, CHILD_SAFE_REQUEST);
    interstitialAdInstance.addAdEventListener(AdEventType.LOADED, () => {
      interstitialReady = true;
    });
    interstitialAdInstance.addAdEventListener(AdEventType.CLOSED, () => {
      interstitialReady = false;
      interstitialAdInstance?.load();
    });
    interstitialAdInstance.addAdEventListener(AdEventType.ERROR, (error: unknown) => {
      console.warn('[Ads] interstitial failed:', error);
      interstitialReady = false;
      // No fill or no network: try again a little later, so one failure doesn't end ads for the session.
      setTimeout(() => interstitialAdInstance?.load(), 60_000);
    });
    interstitialAdInstance.load();
  } catch (e) {
    console.warn('Could not setup interstitial ad:', e);
  }
}

export function initAds() {
  if (!adsLib) return Promise.resolve();
  const { default: mobileAds, MaxAdContentRating } = adsLib;
  started ??= mobileAds()
    .setRequestConfiguration({
      maxAdContentRating: MaxAdContentRating.G,
      tagForChildDirectedTreatment: true,
      tagForUnderAgeOfConsent: true,
    })
    .then(() => mobileAds().initialize())
    .then(() => {
      console.log('[Ads] started. banner:', AD_UNITS.banner, 'interstitial:', AD_UNITS.interstitial);
      setupInterstitial();
    })
    .catch((e) => console.warn('[Ads] could not start:', e));
  return started;
}

let solveCounter = 0;
// Show interstitial once every 3 puzzle completions to keep learning engaging and non-intrusive
const INTERSTITIAL_EVERY_N = 3;

export function maybeShowInterstitial() {
  solveCounter++;
  if (solveCounter % INTERSTITIAL_EVERY_N === 0 && interstitialReady && interstitialAdInstance) {
    try {
      interstitialAdInstance.show();
    } catch (e) {
      console.warn('Could not display interstitial ad:', e);
    }
  }
}
