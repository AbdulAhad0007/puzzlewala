import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg from 'react-native-svg';
import { AdBanner } from '../components/AdBanner';
import { Confetti } from '../components/Confetti';
import { PuzzleArt } from '../components/PuzzleArt';
import { BigButton, Chip, RoundButton, SafeFrame, Tap, Txt } from '../components/ui';
import { useActiveProfile, useAppStore } from '../context/useAppStore';
import { areAllLevelsCompleted, BADGES, getPuzzle, nextPuzzleInSet, type Puzzle } from '../data/puzzles';
import { useT } from '../hooks/useT';
import { strings, withName } from '../i18n/strings';
import type { RootProps } from '../navigation/types';
import { showInterstitialAd } from '../services/ads';
import { SoundService } from '../services/SoundService';
import { colors, radii, shadow, spacing } from '../theme/colors';

const STAR_START_MS = 350;
const STAR_GAP_MS = 320;

function PopStar({ index, filled }: { index: number; filled: boolean }) {
  const scale = useSharedValue(0);
  useEffect(() => {
    const delay = STAR_START_MS + index * STAR_GAP_MS;
    scale.value = withDelay(delay, withSequence(withTiming(1.35, { duration: 180 }), withSpring(1, { damping: 8 })));
    if (!filled) return;
    const timer = setTimeout(() => SoundService.play('star'), delay);
    return () => clearTimeout(timer);
  }, [index, filled, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <Text style={[styles.star, !filled && { opacity: 0.2 }]}>⭐</Text>
    </Animated.View>
  );
}

function sayItLine(puzzle: Puzzle) {
  return puzzle.phonic ? `${puzzle.title}! ${puzzle.phonic}` : `${puzzle.title}!`;
}

export function PuzzleCompletionScreen({ navigation, route }: RootProps<'PuzzleCompletion'>) {
  const t = useT();
  const { puzzleId, stars, coins, badgeId } = route.params;
  const puzzle = getPuzzle(puzzleId);
  const next = nextPuzzleInSet(puzzleId);
  const hindi = useAppStore((s) => s.language) === 'hi';
  const badge = BADGES.find((b) => b.id === badgeId);
  const { name } = useActiveProfile();
  const adPromiseRef = useRef<Promise<boolean> | null>(null);
  const [busy, setBusy] = useState(false);

  const ensurePostLevelAd = useCallback(() => {
    if (!adPromiseRef.current) {
      adPromiseRef.current = showInterstitialAd({ badgeUnlocked: Boolean(badgeId) });
    }
    return adPromiseRef.current;
  }, [badgeId]);

  useEffect(() => {
    SoundService.play('victory');
    SoundService.haptic('success');
    const greatJobLine = strings[puzzle.lang === 'hi-IN' ? 'hi' : 'en'].greatJob;
    SoundService.instruct(`${withName(greatJobLine, name)} ${puzzle.speak}`, puzzle.lang);
    return () => SoundService.stopSpeaking();
    // Celebrate once on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // When a new badge is unlocked, show the ad after a brief delay so the child sees the badge celebration.
  useEffect(() => {
    if (!badgeId) return;
    const timer = setTimeout(() => {
      void ensurePostLevelAd();
    }, 3500);
    return () => clearTimeout(timer);
  }, [badgeId, ensurePostLevelAd]);

  const leaveWith = useCallback(async (navigateAction: () => void) => {
    if (busy) return;
    setBusy(true);
    try {
      await ensurePostLevelAd();
    } finally {
      navigateAction();
    }
  }, [busy, ensurePostLevelAd]);

  const goBackSafely = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('MainTabs');
  }, [navigation]);

  // Intercept hardware back to show ad after level completion.
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      void leaveWith(goBackSafely);
      return true;
    });
    return () => handler.remove();
  }, [goBackSafely, leaveWith]);

  const handleBack = () => void leaveWith(goBackSafely);
  const handleNext = () => void leaveWith(() => {
    const latest = useAppStore.getState();
    const active = latest.activeProfileId ? latest.profiles[latest.activeProfileId] : undefined;
    if (active && areAllLevelsCompleted(active.solved, active.curriculum, active.ageGroup)) {
      navigation.replace('GrandCelebration', { completedGroup: active.ageGroup ?? '4-5' });
      return;
    }
    if (next) navigation.replace('PuzzleGameplay', { puzzleId: next.id });
    else goBackSafely();
  });
  const handlePlayAgain = () => void leaveWith(() => {
    navigation.replace('PuzzleGameplay', { puzzleId, fresh: true });
  });

  return (
    <SafeFrame style={styles.screen}>
      <View style={styles.topBar}>
        <RoundButton icon="arrow-left" label="Back" onPress={handleBack} testID="completion-back" />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Txt weight="black" size={32} style={styles.center}>{t('amazing')}</Txt>
        <Txt testID="great-job" weight="bold" size={17} color={colors.textMuted} style={styles.center}>
          {withName(t('youCompleted'), name)}
        </Txt>
        <View style={styles.stars}>
          {[0, 1, 2].map((i) => <PopStar key={i} index={i} filled={i < stars} />)}
        </View>
        <View style={styles.art}>
          <Svg width={192} height={192}><PuzzleArt puzzle={puzzle} w={192} h={192} gradientId="done-art" /></Svg>
        </View>
        <Tap
          testID="say-it"
          sound={false}
          accessibilityLabel={`Say ${puzzle.title}`}
          onPress={() => SoundService.pronounce(puzzle.speak, puzzle.lang)}
          style={styles.say}
        >
          <Feather name="volume-2" size={24} color={colors.textDark} />
          <Txt weight="black" size={18} style={{ flex: 1, textAlign: 'center' }}>{sayItLine(puzzle)}</Txt>
          <View style={{ width: 24 }} />
        </Tap>
        <View style={styles.rewards}>
          <Chip label={`🪙 +${coins} ${t('coinsBanked')}`} bg={colors.sunshineSoft} />
          {badge ? <Chip label={`${badge.emoji} ${t('badgeUnlocked')}: ${hindi ? badge.nameHi : badge.name}`} bg={colors.lavenderSoft} /> : null}
        </View>
        <BigButton
          label={next ? t('nextPuzzle') : t('backToLevels')}
          height={68}
          size={21}
          style={styles.cta}
          loading={busy}
          onPress={handleNext}
        />
        <BigButton
          label={t('playAgain')}
          variant="blue"
          style={styles.cta}
          disabled={busy}
          onPress={handlePlayAgain}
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
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, paddingTop: spacing.xs,
    zIndex: 20, elevation: 6,
  },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg, paddingTop: spacing.xs, gap: spacing.md },
  center: { textAlign: 'center' },
  stars: { flexDirection: 'row', gap: spacing.sm },
  star: { fontSize: 50, lineHeight: 64 },
  art: { borderRadius: radii.xl, overflow: 'hidden', borderWidth: 5, borderColor: colors.white, ...shadow },
  say: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.skyBlueSoft,
    borderRadius: radii.full, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs,
    minHeight: 54, width: '100%', maxWidth: 420,
    borderWidth: 1.5, borderColor: 'rgba(37, 119, 176, 0.16)',
  },
  rewards: { gap: spacing.sm, alignItems: 'center' },
  cta: { width: '100%', maxWidth: 420 },
  banner: { marginTop: 4 },
});
