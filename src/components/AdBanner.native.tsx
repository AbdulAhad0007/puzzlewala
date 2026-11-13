import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AD_UNITS, adsLib, CHILD_SAFE_REQUEST } from '../services/ads';

/**
 * Child-safe adaptive banner ad. Mandatory across browsing and gameplay pages.
 * Adapts width to screen size, rated G, with non-personalized ad requests for family safety.
 */
export function AdBanner({ style }: { style?: StyleProp<ViewStyle> } = {}) {
  const [failed, setFailed] = useState(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (retryTimer.current) clearTimeout(retryTimer.current);
    };
  }, []);

  if (!adsLib || !AD_UNITS.banner || failed) return null;
  const { BannerAd, BannerAdSize } = adsLib;
  return (
    <View style={[styles.wrap, style]}>
      <BannerAd
        unitId={AD_UNITS.banner}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={CHILD_SAFE_REQUEST}
        onAdLoaded={() => {
          setFailed(false);
        }}
        onAdFailedToLoad={(error) => {
          console.warn('[Ads] banner failed:', error);
          setFailed(true);
          // Retry loading after 20 seconds so a temporary network hiccup does not kill the banner permanently
          if (retryTimer.current) clearTimeout(retryTimer.current);
          retryTimer.current = setTimeout(() => {
            setFailed(false);
          }, 20_000);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', marginVertical: 8 } });
