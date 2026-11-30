import { AppState, Platform } from 'react-native';
import { SoundService } from './SoundService';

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

let started: Promise<void> | null = null;
let adsInitialized = !adsLib;
let interstitialAdInstance: any = null;
let interstitialReady = false;
let interstitialLoading = false;
let activeShowPromise: Promise<boolean> | null = null;
let closeResolvers: (() => void)[] = [];

function pauseAudioForAd() {
  SoundService.stopSpeaking();
  SoundService.setForeground(false);
}

function resumeAudioAfterAd() {
  SoundService.setForeground(true);
}

function notifyAdClosed() {
  resumeAudioAfterAd();
  const list = closeResolvers;
  closeResolvers = [];
  list.forEach((cb) => {
    try {
      cb();
    } catch {}
  });
}

export function isAdsInitialized(): boolean {
  return adsInitialized;
}

export function isInterstitialReady(): boolean {
  return interstitialReady;
}

const STALE_LOAD_MS = 25_000;
let lastLoadStartedAt = 0;
let errorRetryTimer: ReturnType<typeof setTimeout> | null = null;
let loadWatchdogTimer: ReturnType<typeof setTimeout> | null = null;
let consecutiveErrors = 0;
let interstitialUnsubs: (() => void)[] = [];
let appStateWatched = false;

function ensureAppStatePreloadWatcher() {
  if (appStateWatched) return;
  if (typeof AppState?.addEventListener !== 'function') return;
  appStateWatched = true;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      preloadInterstitial();
    }
  });
}

function clearInterstitialTimers() {
  if (errorRetryTimer) {
    clearTimeout(errorRetryTimer);
    errorRetryTimer = null;
  }
  if (loadWatchdogTimer) {
    clearTimeout(loadWatchdogTimer);
    loadWatchdogTimer = null;
  }
}

function resetInterstitialInstance() {
  clearInterstitialTimers();
  for (const unsub of interstitialUnsubs) {
    try {
      unsub();
    } catch {
      // Ignore cleanup errors on already-disposed native ad instances.
    }
  }
  interstitialUnsubs = [];
  const instance = interstitialAdInstance as { removeAllListeners?: () => void } | null;
  try {
    instance?.removeAllListeners?.();
  } catch {
    // Ignore listener teardown errors on stale instances.
  }
  interstitialAdInstance = null;
  interstitialReady = false;
  interstitialLoading = false;
  lastLoadStartedAt = 0;
}

function scheduleInterstitialPreload(delayMs: number) {
  if (errorRetryTimer) clearTimeout(errorRetryTimer);
  errorRetryTimer = setTimeout(() => {
    errorRetryTimer = null;
    preloadInterstitial();
  }, delayMs);
}

function ensureInterstitialInstance() {
  if (!adsLib || !AD_UNITS.interstitial || interstitialAdInstance) return;
  const { InterstitialAd, AdEventType } = adsLib;
  try {
    interstitialAdInstance = InterstitialAd.createForAdRequest(AD_UNITS.interstitial, CHILD_SAFE_REQUEST);

    interstitialUnsubs.push(
      interstitialAdInstance.addAdEventListener(AdEventType.LOADED, () => {
        console.log('[Ads] Interstitial loaded and ready');
        clearInterstitialTimers();
        consecutiveErrors = 0;
        interstitialReady = true;
        interstitialLoading = false;
      }),
    );

    interstitialAdInstance.addAdEventListener(AdEventType.OPENED, () => {
      pauseAudioForAd();
    });

    interstitialUnsubs.push(
      interstitialAdInstance.addAdEventListener(AdEventType.CLOSED, () => {
        console.log('[Ads] Interstitial closed');
        clearInterstitialTimers();
        consecutiveErrors = 0;
        interstitialReady = false;
        interstitialLoading = false;
        notifyAdClosed();
        // Preload next interstitial right away so it is ready for the next level.
        scheduleInterstitialPreload(100);
      }),
    );

    interstitialUnsubs.push(
      interstitialAdInstance.addAdEventListener(AdEventType.ERROR, (error: unknown) => {
        console.warn('[Ads] Interstitial failed:', error);
        consecutiveErrors += 1;
        notifyAdClosed();
        resetInterstitialInstance();
        const backoffMs = consecutiveErrors >= 3 ? 20_000 : consecutiveErrors === 2 ? 12_000 : 6_000;
        scheduleInterstitialPreload(backoffMs);
      }),
    );
  } catch (e) {
    console.warn('[Ads] Could not create interstitial instance:', e);
    interstitialAdInstance = null;
  }
}

export function preloadInterstitial() {
  if (!adsLib || !AD_UNITS.interstitial) return;
  ensureAppStatePreloadWatcher();
  if (!adsInitialized) {
    void initAds();
    return;
  }
  if (interstitialLoading && lastLoadStartedAt > 0 && Date.now() - lastLoadStartedAt >= STALE_LOAD_MS) {
    resetInterstitialInstance();
  }
  ensureInterstitialInstance();
  if (!interstitialAdInstance || interstitialReady || interstitialLoading) return;

  try {
    clearInterstitialTimers();
    interstitialLoading = true;
    lastLoadStartedAt = Date.now();
    loadWatchdogTimer = setTimeout(() => {
      if (interstitialLoading && !interstitialReady) {
        console.warn('[Ads] Interstitial load stalled; recreating instance');
        resetInterstitialInstance();
        preloadInterstitial();
      }
    }, STALE_LOAD_MS);
    interstitialAdInstance.load();
  } catch (e) {
    console.warn('[Ads] Could not preload interstitial:', e);
    clearInterstitialTimers();
    interstitialLoading = false;
  }
}

export function initAds(): Promise<void> {
  if (!adsLib) {
    adsInitialized = true;
    return Promise.resolve();
  }
  const { default: mobileAds, MaxAdContentRating } = adsLib;
  started ??= mobileAds()
    .setRequestConfiguration({
      maxAdContentRating: MaxAdContentRating.G,
      tagForChildDirectedTreatment: true,
      tagForUnderAgeOfConsent: true,
    })
    .then(() => mobileAds().initialize())
    .then(() => {
      adsInitialized = true;
      console.log('[Ads] initialized. banner:', AD_UNITS.banner, 'interstitial:', AD_UNITS.interstitial);
      preloadInterstitial();
    })
    .catch((e) => {
      adsInitialized = true;
      console.warn('[Ads] initialization failed:', e);
    });
  return started;
}

function presentLoadedInterstitial(): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const safetyTimer = setTimeout(() => {
      resumeAudioAfterAd();
      resolve(true);
    }, 30_000);

    closeResolvers.push(() => {
      clearTimeout(safetyTimer);
      resolve(true);
    });

    interstitialReady = false;
    pauseAudioForAd();
    interstitialAdInstance.show().catch((e: unknown) => {
      console.warn('[Ads] Could not show interstitial ad:', e);
      clearTimeout(safetyTimer);
      notifyAdClosed();
      resetInterstitialInstance();
      scheduleInterstitialPreload(300);
      resolve(false);
    });
  });
}

/**
 * Shows an interstitial ad. Mandatory after every level and when a new badge is unlocked.
 * Deduplicates concurrent callers and resolves only after the ad is dismissed (or times out safely).
 */
export function showInterstitialAd(_options?: { badgeUnlocked?: boolean }): Promise<boolean> {
  if (!adsLib || !AD_UNITS.interstitial) {
    return Promise.resolve(false);
  }
  if (activeShowPromise) {
    return activeShowPromise;
  }

  const run = (async (): Promise<boolean> => {
    await initAds();
    if (interstitialLoading && lastLoadStartedAt > 0 && Date.now() - lastLoadStartedAt >= STALE_LOAD_MS) {
      resetInterstitialInstance();
    }
    ensureInterstitialInstance();
    if (!interstitialAdInstance) return false;

    if (interstitialReady) {
      return presentLoadedInterstitial();
    }

    // Wait briefly if an ad is currently loading so it still gets a chance to show.
    const { AdEventType } = adsLib;
    return new Promise<boolean>((resolve) => {
      let settled = false;
      let unsubLoaded: (() => void) | undefined;
      let unsubError: (() => void) | undefined;

      const cleanup = () => {
        if (timer) clearTimeout(timer);
        if (unsubLoaded) unsubLoaded();
        if (unsubError) unsubError();
      };

      const finish = (shown: boolean) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(shown);
      };

      const timer = setTimeout(() => {
        console.log('[Ads] Interstitial wait timed out');
        if (interstitialLoading && lastLoadStartedAt > 0 && Date.now() - lastLoadStartedAt >= STALE_LOAD_MS) {
          resetInterstitialInstance();
          scheduleInterstitialPreload(250);
        }
        finish(false);
      }, 5000);

      unsubLoaded = interstitialAdInstance.addAdEventListener(AdEventType.LOADED, () => {
        if (settled) return;
        settled = true;
        cleanup();
        void presentLoadedInterstitial().then(resolve);
      });

      unsubError = interstitialAdInstance.addAdEventListener(AdEventType.ERROR, () => {
        finish(false);
      });

      preloadInterstitial();
    });
  })().finally(() => {
    activeShowPromise = null;
  });

  activeShowPromise = run;
  return run;
}

/**
 * Backward compatibility wrapper.
 */
export function maybeShowInterstitial(options?: { badgeUnlocked?: boolean }): Promise<boolean> {
  return showInterstitialAd(options);
}
