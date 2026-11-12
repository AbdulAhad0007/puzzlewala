import { Feather } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AdBanner } from '../components/AdBanner';
import { Tap, Txt } from '../components/ui';
import { useAppStore } from '../context/useAppStore';
import { useT } from '../hooks/useT';
import type { RootProps } from '../navigation/types';
import { SoundService } from '../services/SoundService';
import { colors, radii, shadow, spacing } from '../theme/colors';

/** The one start screen: logo, and a Play button below it. */
export function SplashScreen({ navigation }: RootProps<'Splash'>) {
  const t = useT();
  const hasProfile = useAppStore((s) => s.activeProfileId !== null);
  const { width, height } = useWindowDimensions();
  const logoSize = Math.min(width - spacing.xl * 2, height * 0.5, 360);
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(1.08, { duration: 700 }), -1, true);
  }, [pulse]);
  const pulsing = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));

  const play = () => {
    SoundService.unlock();
    if (hasProfile) navigation.replace('MainTabs');
    else navigation.replace('ChildProfile', { mode: 'create' });
  };

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.center}>
        <Image
          source={require('../../assets/splash-logo.png')}
          style={{ width: logoSize, height: logoSize }}
          resizeMode="contain"
          accessibilityLabel={`PuzzleWala. ${t('tagline')}`}
        />
        <Animated.View entering={FadeInUp.duration(400)} style={[styles.playWrap, { marginTop: -logoSize * 0.16 }]}>
          <Animated.View style={pulsing}>
            <Tap testID="splash-play" accessibilityLabel={t('play')} onPress={play} style={styles.play}>
              <Feather name="play" size={44} color={colors.textDark} style={{ marginLeft: 6 }} />
            </Tap>
          </Animated.View>
          <Txt weight="black" size={22}>{t('play')}</Txt>
        </Animated.View>
      </View>
      <AdBanner />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // White, to continue seamlessly from the system splash screen.
  screen: { flex: 1, backgroundColor: colors.white },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  playWrap: { alignItems: 'center', gap: spacing.xs },
  play: {
    width: 104, height: 104, borderRadius: radii.full, backgroundColor: colors.sunshine, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 6, borderBottomColor: colors.sunshineDark, ...shadow,
  },
});
