import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';

// Web preview has no AdMob, so keep the same bottom slot height when reserveSpace is enabled.
export function AdBanner({ style, reserveSpace = true }: { style?: StyleProp<ViewStyle>; reserveSpace?: boolean } = {}) {
  const { width } = useWindowDimensions();
  if (!reserveSpace) return null;
  const clamped = Math.max(320, Math.min(width, 468));
  const height = Math.max(60, Math.round((clamped * 50) / 300));
  return <View testID="ad-banner-slot" style={[styles.wrap, { height, minHeight: height }, style]} />;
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
