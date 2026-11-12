import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AD_UNITS, adsLib, CHILD_SAFE_REQUEST } from '../services/ads';

/**
 * Child-safe adaptive banner ad. Mandatory across browsing and gameplay pages.
 * Adapts width to screen size, rated G, with non-personalized ad requests for family safety.
 */
export function AdBanner({ style }: { style?: StyleProp<ViewStyle> } = {}) {
  const [failed, setFailed] = useState(false);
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
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', marginVertical: 8 } });
