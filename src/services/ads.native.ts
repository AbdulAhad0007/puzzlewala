import { Platform } from 'react-native';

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
 * In development, Google's official test ad units are used so test impressions never flag the account.
 * On iOS, if no dedicated iOS unit id is supplied, Google's official iOS test units are used.
 */
const real = (id: string | undefined) => (!__DEV__ && id ? id : undefined);

const isIOS = Platform.OS === 'ios';
const rawBannerId = isIOS
  ? process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_ID ?? process.env.EXPO_PUBLIC_ADMOB_BANNER_ID
  : process.env.EXPO_PUBLIC_ADMOB_BANNER_ID;

const rawInterstitialId = isIOS
  ? process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL_ID ?? process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID
  : process.env.EXPO_PUBLIC_ADMOB_INTERSTITIAL_ID;

export const AD_UNITS = {
  banner: real(rawBannerId) ?? adsLib?.TestIds.ADAPTIVE_BANNER ?? '',
  interstitial:
    real(rawInterstitialId) ??
    adsLib?.TestIds.INTERSTITIAL_VIDEO ??
    adsLib?.TestIds.INTERSTITIAL ??
    '',
};

/**
 * PuzzleWala is made for children, so every ad request is child-directed: no personalised ads,
 * no tracking, and only content rated G. Google Play's Families policy requires this.
 */
export const CHILD_SAFE_REQUEST = { requestNonPersonalizedAdsOnly: true } as const;

let started: Promise<unknown> | null = null;
let interstitialAdInstance: any = null;
let interstitialReady = false;
let interstitialLoading = false;
let closeResolvers: (() => void)[] = [];

function notifyAdClosed() {
  const list = closeResolvers;
  closeResolvers = [];
  list.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

export function isInterstitialReady(): boolean {
  return interstitialReady;
}

export function preloadInterstitial() {
  if (!adsLib || !AD_UNITS.interstitial) return;
  if (interstitialReady || interstitialLoading) return;

  const { InterstitialAd, AdEventType } = adsLib;
  try {
    interstitialLoading = true;
    if (!interstitialAdInstance) {
      interstitialAdInstance = InterstitialAd.createForAdRequest(AD_UNITS.interstitial, CHILD_SAFE_REQUEST);

      interstitialAdInstance.addAdEventListener(AdEventType.LOADED, () => {
        console.log('[Ads] Interstitial loaded and ready');
        interstitialReady = true;
        interstitialLoading = false;
      });

      interstitialAdInstance.addAdEventListener(AdEventType.CLOSED, () => {
        console.log('[Ads] Interstitial closed');
        interstitialReady = false;
        interstitialLoading = false;
        notifyAdClosed();
        // Preload next interstitial immediately so it is ready for the next level
        setTimeout(() => preloadInterstitial(), 500);
      });

      interstitialAdInstance.addAdEventListener(AdEventType.ERROR, (error: unknown) => {
        console.warn('[Ads] Interstitial failed:', error);
        interstitialReady = false;
        interstitialLoading = false;
        notifyAdClosed();
        // Retry loading after a short delay
        setTimeout(() => preloadInterstitial(), 15_000);
      });
    }

    interstitialAdInstance.load();
  } catch (e) {
    console.warn('[Ads] Could not preload interstitial:', e);
    interstitialLoading = false;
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
      console.log('[Ads] initialized. banner:', AD_UNITS.banner, 'interstitial:', AD_UNITS.interstitial);
      preloadInterstitial();
    })
    .catch((e) => console.warn('[Ads] initialization failed:', e));
  return started;
}

/**
 * Shows an interstitial ad. Mandatory after every level and when a new badge is unlocked.
 * Resolves when the ad is closed by the user, or safely falls back if the ad is not ready / failed.
 */
export async function showInterstitialAd(_options?: { badgeUnlocked?: boolean }): Promise<boolean> {
  if (!adsLib) {
    return false;
  }

  if (!interstitialAdInstance) {
    preloadInterstitial();
  }

  if (!interstitialAdInstance) {
    return false;
  }

  // If already loaded in memory:
  if (interstitialReady) {
    return new Promise<boolean>((resolve) => {
      const safetyTimer = setTimeout(() => {
        resolve(true);
      }, 30_000);

      closeResolvers.push(() => {
        clearTimeout(safetyTimer);
        resolve(true);
      });

      interstitialReady = false;
      interstitialAdInstance.show().catch((e: unknown) => {
        console.warn('[Ads] Could not show interstitial ad:', e);
        clearTimeout(safetyTimer);
        interstitialReady = false;
        notifyAdClosed();
        resolve(false);
      });
    });
  }

  // If not ready yet, wait up to 3 seconds for load event
  return new Promise<boolean>((resolve) => {
    let resolved = false;
    const { AdEventType } = adsLib;

    let unsubLoaded: (() => void) | undefined;
    let unsubError: (() => void) | undefined;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (unsubLoaded) unsubLoaded();
      if (unsubError) unsubError();
    };

    const done = (result: boolean) => {
      if (resolved) return;
      resolved = true;
      cleanup();
      resolve(result);
    };

    const timer = setTimeout(() => {
      console.log('[Ads] Interstitial wait timed out');
      done(false);
    }, 3000);

    unsubLoaded = interstitialAdInstance.addAdEventListener(AdEventType.LOADED, () => {
      cleanup();
      interstitialReady = false;
      const safetyTimer = setTimeout(() => {
        resolve(true);
      }, 30_000);

      closeResolvers.push(() => {
        clearTimeout(safetyTimer);
        resolve(true);
      });

      interstitialAdInstance.show().catch((e: unknown) => {
        console.warn('[Ads] Could not show freshly loaded interstitial:', e);
        clearTimeout(safetyTimer);
        notifyAdClosed();
        resolve(false);
      });
    });

    unsubError = interstitialAdInstance.addAdEventListener(AdEventType.ERROR, () => {
      done(false);
    });

    preloadInterstitial();
  });
}

/**
 * Backward compatibility wrapper.
 */
export function maybeShowInterstitial(options?: { badgeUnlocked?: boolean }): Promise<boolean> {
  return showInterstitialAd(options);
}
