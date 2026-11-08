import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AD_UNITS, adsLib, CHILD_SAFE_REQUEST } from '../services/ads';

/**
 * A child-safe banner. Place it on browsing screens only, never during a puzzle, where a
 * dragging finger could tap it by accident. Takes no space if no ad loads, or in Expo Go.
 */
export function AdBanner() {
  const [failed, setFailed] = useState(false);
  if (!adsLib || failed) return null;
  const { BannerAd, BannerAdSize } = adsLib;
  return (
    <View style={styles.wrap}>
      <BannerAd
        unitId={AD_UNITS.banner}
        size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
        requestOptions={CHILD_SAFE_REQUEST}
        onAdLoaded={() => console.log('[Ads] banner loaded')}
        onAdFailedToLoad={(error) => {
          console.warn('[Ads] banner failed:', error);
          setFailed(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', marginVertical: 8 } });
