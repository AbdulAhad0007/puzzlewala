import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import { AdBanner } from '../components/AdBanner';
import { Confetti } from '../components/Confetti';
import { Mascot } from '../components/Mascot';
import { BigButton, Chip, RoundButton, SafeFrame, Tap, Txt } from '../components/ui';
import { configFor } from '../config/ageGroups';
import { useActiveProfile, useAppStore } from '../context/useAppStore';
import { countStars, firstStarterPuzzle } from '../data/puzzles';
import { useT } from '../hooks/useT';
import { withName } from '../i18n/strings';
import type { RootProps } from '../navigation/types';
import { preloadInterstitial } from '../services/ads';
import { SoundService } from '../services/SoundService';
import { colors, radii, shadow, spacing } from '../theme/colors';
import { nextAgeGroupFor } from '../types/profile';

export function GrandCelebrationScreen({ navigation, route }: RootProps<'GrandCelebration'>) {
  const t = useT();
  const { completedGroup } = route.params;
  const profile = useActiveProfile();
  const language = useAppStore((s) => s.language);
  const advanceAgeGroup = useAppStore((s) => s.advanceAgeGroup);

  const nextGroup = nextAgeGroupFor(completedGroup);
  const [busy, setBusy] = useState(false);

  const trophyPulse = useSharedValue(1);
  const clapBounce = useSharedValue(1);

  const cheerNow = useCallback(() => {
    SoundService.play('applause');
    SoundService.haptic('success');
  }, []);

  useEffect(() => {
    preloadInterstitial();
    cheerNow();
    const speechTimer = setTimeout(() => {
      SoundService.instruct(
        withName(t('gradSpeech'), profile.name),
        language === 'hi' ? 'hi-IN' : 'en-IN',
      );
    }, 1100);

    trophyPulse.value = withRepeat(
      withSequence(
        withTiming(1.12, { duration: 520, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.94, { duration: 520, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    clapBounce.value = withRepeat(
      withSequence(
        withTiming(1.22, { duration: 240, easing: Easing.out(Easing.ease) }),
        withTiming(0.9, { duration: 240, easing: Easing.in(Easing.ease) }),
      ),
      -1,
      true,
    );

    return () => {
      clearTimeout(speechTimer);
      SoundService.stopSpeaking();
    };
  }, [cheerNow, language, profile.name, t, trophyPulse, clapBounce]);

  const trophyStyle = useAnimatedStyle(() => ({ transform: [{ scale: trophyPulse.value }] }));
  const clapStyle = useAnimatedStyle(() => ({ transform: [{ scale: clapBounce.value }] }));

  const goHome = useCallback(() => {
    SoundService.stopSpeaking();
    navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
  }, [navigation]);

  const handleNextAgeGroup = useCallback(async () => {
    if (busy) return;
    SoundService.stopSpeaking();
    if (!nextGroup) {
      navigation.navigate('ChildProfile', { mode: 'edit', childId: profile.id });
      return;
    }
    setBusy(true);
    try {
      await advanceAgeGroup(nextGroup);
      const starter = firstStarterPuzzle(profile.curriculum, nextGroup);
      if (starter) {
        navigation.reset({
          index: 1,
          routes: [
            { name: 'MainTabs' },
            { name: 'PuzzleGameplay', params: { puzzleId: starter.id } },
          ],
        });
      } else {
        navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
      }
    } finally {
      setBusy(false);
    }
  }, [advanceAgeGroup, busy, navigation, nextGroup, profile.curriculum, profile.id]);

  const nextLabel = nextGroup === '4-5'
    ? t('advanceTo45')
    : nextGroup === '5-7'
      ? t('advanceTo57')
      : t('changeAgeGroup');

  return (
    <SafeFrame style={styles.screen}>
      <View style={styles.topBar}>
        <RoundButton icon="home" label={t('backToHome')} onPress={goHome} testID="grand-home" />
        <Chip label={`${completedGroup.replace('-', '–')} ${t('ages')}`} bg={colors.sunshineSoft} color={colors.sunshineText} />
        <View style={{ width: 56 }} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.heroRow}>
          <Animated.Text style={[styles.clap, clapStyle]}>👏</Animated.Text>
          <Animated.View style={[styles.trophyCircle, trophyStyle]}>
            <Text style={styles.trophy}>🏆</Text>
          </Animated.View>
          <Animated.Text style={[styles.clap, clapStyle]}>👏</Animated.Text>
        </View>

        <Mascot size={82} />

        <Txt weight="black" size={28} color={colors.candyPinkDark} style={styles.center}>
          {t('grandTitle')}
        </Txt>
        <Txt weight="black" size={24} style={styles.center}>
          {withName(t('grandHeadline'), profile.name)}
        </Txt>
        <Txt weight="bold" size={16} color={colors.textMuted} style={styles.center}>
          {nextGroup ? t('grandBody') : t('grandTopBody')}
        </Txt>

        <View style={styles.chips}>
          <Chip label={`⭐ ${countStars(profile.solved)}`} bg={colors.skyBlueSoft} color={colors.skyBlueDark} />
          <Chip label={`👏 ${t(`mode.${configFor(completedGroup).mode}`)}`} bg={colors.mintSoft} color={colors.mintDark} />
        </View>

        <Tap
          sound={false}
          onPress={cheerNow}
          accessibilityLabel={t('replayApplause')}
          style={styles.applauseBtn}
          testID="replay-applause"
        >
          <Txt weight="black" size={17} color={colors.lavenderDark}>{t('replayApplause')}</Txt>
        </Tap>

        <BigButton
          label={nextLabel}
          variant="yellow"
          height={68}
          size={20}
          loading={busy}
          disabled={busy}
          onPress={handleNextAgeGroup}
          style={styles.cta}
          testID="advance-age-group"
        />

        <BigButton
          label={t('backToHome')}
          variant="blue"
          height={58}
          size={18}
          disabled={busy}
          onPress={goHome}
          style={styles.cta}
          testID="grand-back-home"
        />
      </ScrollView>

      <AdBanner reserveSpace style={styles.banner} />
      <Confetti />
    </SafeFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    zIndex: 20,
    elevation: 6,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  clap: { fontSize: 44, lineHeight: 56 },
  trophyCircle: {
    width: 112,
    height: 112,
    borderRadius: 56,
    backgroundColor: colors.sunshineSoft,
    borderWidth: 4,
    borderColor: colors.sunshine,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  trophy: { fontSize: 64, lineHeight: 78 },
  center: { textAlign: 'center', maxWidth: 360 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.sm },
  applauseBtn: {
    backgroundColor: colors.lavenderSoft,
    borderRadius: radii.full,
    paddingHorizontal: spacing.xl,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.lavender,
  },
  cta: { width: '100%', maxWidth: 420 },
  banner: { marginTop: 4 },
});
