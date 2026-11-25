import type { StyleProp, ViewStyle } from 'react-native';

// No ads on the web build. Phones use AdBanner.native.tsx.
export function AdBanner(_props?: { style?: StyleProp<ViewStyle>; reserveSpace?: boolean }) {
  return null;
}
