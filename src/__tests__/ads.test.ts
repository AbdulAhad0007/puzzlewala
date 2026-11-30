jest.mock('../services/audioBackend', () => ({
  expoBackend: {
    init: jest.fn(async () => undefined),
    playEffect: jest.fn(),
    setMusicPlaying: jest.fn(),
    speak: jest.fn(),
    stopSpeaking: jest.fn(),
    haptic: jest.fn(),
  },
}));

type Listener = (payload?: unknown) => void;

interface MockInterstitial {
  unitId: string;
  options: unknown;
  listeners: Map<string, Set<Listener>>;
  load: jest.Mock;
  show: jest.Mock;
  removeAllListeners: jest.Mock;
  addAdEventListener: jest.Mock;
  emit: (event: string, payload?: unknown) => void;
}

function createAdsHarness() {
  const instances: MockInterstitial[] = [];
  const setRequestConfiguration = jest.fn(async () => undefined);
  const initialize = jest.fn(async () => undefined);
  const mobileAdsFn = jest.fn(() => ({ setRequestConfiguration, initialize }));

  const AdEventType = {
    LOADED: 'loaded',
    OPENED: 'opened',
    CLOSED: 'closed',
    ERROR: 'error',
  };

  const InterstitialAd = {
    createForAdRequest: jest.fn((unitId: string, options: unknown) => {
      const listeners = new Map<string, Set<Listener>>();
      const inst: MockInterstitial = {
        unitId,
        options,
        listeners,
        load: jest.fn(),
        show: jest.fn(async () => undefined),
        removeAllListeners: jest.fn(() => listeners.clear()),
        addAdEventListener: jest.fn((event: string, cb: Listener) => {
          const set = listeners.get(event) ?? new Set<Listener>();
          set.add(cb);
          listeners.set(event, set);
          return () => {
            set.delete(cb);
          };
        }),
        emit: (event: string, payload?: unknown) => {
          const set = listeners.get(event);
          if (!set) return;
          for (const cb of [...set]) cb(payload);
        },
      };
      instances.push(inst);
      return inst;
    }),
  };

  const mockModule = Object.assign(mobileAdsFn, {
    __esModule: true,
    default: mobileAdsFn,
    MaxAdContentRating: { G: 'G', PG: 'PG', T: 'T', MA: 'MA' },
    BannerAdSize: { ANCHORED_ADAPTIVE_BANNER: 'ANCHORED_ADAPTIVE_BANNER' },
    BannerAd: jest.fn(() => null),
    InterstitialAd,
    AdEventType,
    TestIds: {
      ADAPTIVE_BANNER: 'ca-app-pub-test/banner',
      INTERSTITIAL_VIDEO: 'ca-app-pub-test/interstitial-video',
      INTERSTITIAL: 'ca-app-pub-test/interstitial',
    },
  });

  return { mockModule, instances, setRequestConfiguration, initialize, InterstitialAd, AdEventType };
}

async function flushMicrotasks(rounds = 4) {
  for (let i = 0; i < rounds; i += 1) {
    await Promise.resolve();
  }
}

describe('Banner reservation height stability', () => {
  it('never shrinks below conservative floor and caches taller native measurements across screens', () => {
    let bannerMod!: typeof import('../components/AdBanner.native');
    jest.isolateModules(() => {
      const harness = createAdsHarness();
      jest.doMock('react-native-google-mobile-ads', () => harness.mockModule);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      bannerMod = require('../components/AdBanner.native') as typeof import('../components/AdBanner.native');
    });

    const { estimatedBannerHeight, resolveBannerSlotHeight } = bannerMod;
    expect(estimatedBannerHeight(320)).toBeGreaterThanOrEqual(60);
    expect(estimatedBannerHeight(360)).toBe(60);
    expect(estimatedBannerHeight(412)).toBe(69);
    expect(estimatedBannerHeight(900)).toBe(78);

    // Shorter native height does not shrink the reserved slot (prevents upward jump on next mount).
    expect(resolveBannerSlotHeight(360, 56)).toBe(60);
    // Larger measured height updates cleanly.
    expect(resolveBannerSlotHeight(360, 66)).toBe(66);
  });
});

describe('Child-safe AdMob initialization and interstitial lifecycle', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  function loadAdsWithHarness() {
    const harness = createAdsHarness();
    let ads!: typeof import('../services/ads.native');
    let SoundService!: typeof import('../services/SoundService').SoundService;
    jest.isolateModules(() => {
      jest.doMock('react-native-google-mobile-ads', () => harness.mockModule);
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      ads = require('../services/ads.native') as typeof import('../services/ads.native');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      SoundService = (require('../services/SoundService') as typeof import('../services/SoundService')).SoundService;
    });
    return { ads, harness, SoundService };
  }

  it('configures child-directed G-rated ads and preloads interstitial on init', async () => {
    jest.useFakeTimers();
    const { ads, harness } = loadAdsWithHarness();

    expect(ads.CHILD_SAFE_REQUEST).toEqual({ requestNonPersonalizedAdsOnly: true });
    await ads.initAds();

    expect(harness.setRequestConfiguration).toHaveBeenCalledWith({
      maxAdContentRating: 'G',
      tagForChildDirectedTreatment: true,
      tagForUnderAgeOfConsent: true,
    });
    expect(harness.initialize).toHaveBeenCalledTimes(1);
    expect(harness.instances).toHaveLength(1);
    expect(harness.instances[0].load).toHaveBeenCalledTimes(1);
  });

  it('shows ready interstitial, deduplicates concurrent calls, and preloads the next after close', async () => {
    jest.useFakeTimers();
    const { ads, harness, SoundService } = loadAdsWithHarness();
    const fgSpy = jest.spyOn(SoundService, 'setForeground');

    await ads.initAds();
    const first = harness.instances[0];
    first.emit(harness.AdEventType.LOADED);
    expect(ads.isInterstitialReady()).toBe(true);

    const p1 = ads.showInterstitialAd();
    const p2 = ads.showInterstitialAd({ badgeUnlocked: true });
    await flushMicrotasks();

    expect(first.show).toHaveBeenCalledTimes(1);
    expect(fgSpy).toHaveBeenCalledWith(false);

    first.emit(harness.AdEventType.CLOSED);
    await expect(Promise.all([p1, p2])).resolves.toEqual([true, true]);
    expect(fgSpy).toHaveBeenLastCalledWith(true);

    // Post-close preload runs automatically for the next level.
    await jest.advanceTimersByTimeAsync(150);
    expect(first.load).toHaveBeenCalledTimes(2);
    fgSpy.mockRestore();
  });

  it('waits briefly for an in-flight load and presents immediately once LOADED fires', async () => {
    jest.useFakeTimers();
    const { ads, harness } = loadAdsWithHarness();

    await ads.initAds();
    const inst = harness.instances[0];

    const showPromise = ads.showInterstitialAd();
    await flushMicrotasks();
    expect(inst.show).not.toHaveBeenCalled();

    // Load finishes 1.5s later while waiting.
    await jest.advanceTimersByTimeAsync(1500);
    inst.emit(harness.AdEventType.LOADED);
    await flushMicrotasks();

    expect(inst.show).toHaveBeenCalledTimes(1);
    inst.emit(harness.AdEventType.CLOSED);
    await expect(showPromise).resolves.toBe(true);
  });

  it('never hangs on wait timeout and recreates wedged instances after error or stale load', async () => {
    jest.useFakeTimers();
    const { ads, harness } = loadAdsWithHarness();

    await ads.initAds();
    const first = harness.instances[0];

    // Native ERROR disposes stale instance and creates a fresh instance on backoff retry.
    first.emit(harness.AdEventType.ERROR, new Error('network error'));
    expect(first.removeAllListeners).toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(6_000);
    expect(harness.instances).toHaveLength(2);
    const second = harness.instances[1];
    expect(second.load).toHaveBeenCalledTimes(1);

    // Simulate second instance stalling during load, triggering show wait timeout + watchdog recovery.
    const timedOut = ads.showInterstitialAd();
    await jest.advanceTimersByTimeAsync(5_000);
    await expect(timedOut).resolves.toBe(false);

    // After 25s total load stall, watchdog recreates the instance cleanly.
    await jest.advanceTimersByTimeAsync(21_000);
    expect(harness.instances.length).toBeGreaterThanOrEqual(3);
  });
});
