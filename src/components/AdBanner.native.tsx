import { useEffect, useRef, useState } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { AD_UNITS, adsLib, CHILD_SAFE_REQUEST, initAds, isAdsInitialized } from '../services/ads';

/** Approximate anchored adaptive banner height for the device width so reserved slots never jump. */
function estimatedBannerHeight(width: number): number {
  const clamped = Math.max(320, Math.min(width, 468));
  return Math.max(52, Math.round((clamped * 50) / 320));
}

/**
 * Child-safe anchored adaptive banner ad.
 * Waits for AdMob SDK initialization (so child-directed flags are always applied first),
 * passes full window width explicitly for New Architecture/Fabric reliability, and
 * auto-retries on transient network failures.
 */
export function AdBanner({ style, reserveSpace = false }: {
  style?: StyleProp<ViewStyle>;
  /** Keeps a fixed slot height while loading/retrying so boards like JigsawBoard never shift. */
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

  if (!adsLib || !AD_UNITS.banner) return null;

  const slotHeight = loadedHeight ?? estimatedBannerHeight(width);
  const minHeight = reserveSpace ? slotHeight : loadedHeight ?? 0;

  if (!sdkReady || (failed && !reserveSpace)) {
    return reserveSpace ? <View style={[styles.wrap, { minHeight }, style]} /> : null;
  }

  const { BannerAd, BannerAdSize } = adsLib;
  const bannerWidth = Math.max(320, Math.floor(width));

  return (
    <View style={[styles.wrap, { minHeight }, style]}>
      {!failed ? (
        <BannerAd
          key={`${AD_UNITS.banner}-${attempt}`}
          unitId={AD_UNITS.banner}
          size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
          width={bannerWidth}
          requestOptions={CHILD_SAFE_REQUEST}
          onAdLoaded={(dims) => {
            setFailed(false);
            if (dims?.height && dims.height > 0) setLoadedHeight(dims.height);
          }}
          onAdFailedToLoad={(error) => {
            console.warn('[Ads] banner failed:', error);
            setFailed(true);
            const delay = attempt < 2 ? 6000 : 18_000;
            if (retryTimer.current) clearTimeout(retryTimer.current);
            retryTimer.current = setTimeout(() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }, delay);
          }}
        />
      ) : null}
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
