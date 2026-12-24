import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { AD_UNITS, adsLib, CHILD_SAFE_REQUEST, initAds, isAdsInitialized } from '../services/ads';

const bannerHeightCache = new Map<number, number>();

/** Conservative anchored adaptive banner height for the device width so reserved slots never jump upward. */
export function estimatedBannerHeight(width: number): number {
  const clamped = Math.max(320, Math.min(width, 468));
  return Math.max(60, Math.round((clamped * 50) / 300));
}

export function resolveBannerSlotHeight(width: number, measuredHeight?: number | null): number {
  const baseline = estimatedBannerHeight(width);
  const bannerWidth = Math.max(320, Math.floor(width));
  const candidate = measuredHeight && measuredHeight > 0 ? measuredHeight : bannerHeightCache.get(bannerWidth);
  return candidate ? Math.max(baseline, Math.ceil(candidate)) : baseline;
}

function BannerRetryWatcher({ onForegroundRetry }: { onForegroundRetry: () => void }) {
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') onForegroundRetry();
    });
    return () => sub.remove();
  }, [onForegroundRetry]);
  return null;
}

/**
 * Child-safe anchored adaptive banner ad.
 * Waits for AdMob SDK initialization (so child-directed flags are always applied first),
 * passes full window width explicitly for New Architecture/Fabric reliability,
 * auto-retries on transient network failures, and keeps the bottom slot height reserved
 * even when no ad can be displayed (offline, no-fill, or missing native ads module).
 */
export function AdBanner({ style, reserveSpace = true }: {
  style?: StyleProp<ViewStyle>;
  /** Keeps a fixed slot height when no ad is shown so screens never jump or collapse. */
  reserveSpace?: boolean;
} = {}) {
  const { width } = useWindowDimensions();
  const [sdkReady, setSdkReady] = useState(isAdsInitialized);
  const [failed, setFailed] = useState(false);
  const [loadedHeight, setLoadedHeight] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (sdkReady) return;
    let mounted = true;
    void initAds().then(() => {
      if (mounted) setSdkReady(true);
    });
    return () => {
      mounted = false;
    };
  }, [sdkReady]);

  useEffect(() => {
    return () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, []);

  const retryNow = useCallback(() => {
    if (retryTimer.current) {
      clearTimeout(retryTimer.current);
      retryTimer.current = null;
    }
    setFailed(false);
    setAttempt((n) => n + 1);
  }, []);

  const bannerWidth = Math.max(320, Math.floor(width));
  const slotHeight = resolveBannerSlotHeight(width, loadedHeight);
  const slotStyle = reserveSpace ? { height: slotHeight, minHeight: slotHeight } : { minHeight: loadedHeight ?? 0 };

  if (!adsLib || !AD_UNITS.banner) {
    return reserveSpace ? <View testID="ad-banner-slot" style={[styles.wrap, slotStyle, style]} /> : null;
  }

  if (!sdkReady || (failed && !reserveSpace)) {
    return (
      <>
        {failed ? <BannerRetryWatcher onForegroundRetry={retryNow} /> : null}
        {reserveSpace ? <View testID="ad-banner-slot" style={[styles.wrap, slotStyle, style]} /> : null}
      </>
    );
  }

  const { BannerAd, BannerAdSize } = adsLib;

  return (
    <View testID="ad-banner-slot" style={[styles.wrap, slotStyle, style]}>
      {!failed ? (
        <BannerAd
          key={`${AD_UNITS.banner}-${attempt}`}
          unitId={AD_UNITS.banner}
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          width={bannerWidth}
          requestOptions={CHILD_SAFE_REQUEST}
          onAdLoaded={(dims) => {
            setFailed(false);
            if (dims?.height && dims.height > 0) {
              const stableHeight = Math.max(estimatedBannerHeight(width), Math.ceil(dims.height));
              bannerHeightCache.set(bannerWidth, stableHeight);
              setLoadedHeight(stableHeight);
            }
          }}
          onAdFailedToLoad={(error) => {
            console.warn('[Ads] banner failed:', error);
            setFailed(true);
            const delay = attempt < 2 ? 6000 : 18_000;
            if (retryTimer.current) clearTimeout(retryTimer.current);
            retryTimer.current = setTimeout(() => {
              retryNow();
            }, delay);
          }}
        />
      ) : (
        <BannerRetryWatcher onForegroundRetry={retryNow} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: '100%',
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
