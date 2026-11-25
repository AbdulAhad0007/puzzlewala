import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, ZoomIn,
} from 'react-native-reanimated';
import { AdBanner } from '../components/AdBanner';
import { Confetti } from '../components/Confetti';
import { Mascot } from '../components/Mascot';
import { Chip, RoundButton, SafeFrame, Tap, Txt } from '../components/ui';
import { listenStars } from '../config/ageGroups';
import { useActiveProfile, useAppStore } from '../context/useAppStore';
import { BADGES, getPuzzle, nextPuzzleInSet } from '../data/puzzles';
import { useT } from '../hooks/useT';
import type { RootProps } from '../navigation/types';
import { preloadInterstitial, showInterstitialAd } from '../services/ads';
import { buildLevelContent, type AnswerOption } from '../services/levelContent';
import { SoundService } from '../services/SoundService';
import { colors, radii, shadow, spacing } from '../theme/colors';

/** Long enough to enjoy the celebration and hear the word again, short enough to keep momentum. */
const CELEBRATE_MS = 2800;
/** After this many wrong taps, the right picture gently pulses as a hint. */
const HINT_AFTER_TRIES = 2;
const SPEAK_DELAY_MS = 350;

/** Draws the option: one big picture, a counting group, or a numeral for number-only levels. */
function OptionArt({ option, size }: { option: AnswerOption; size: number }) {
  if (option.numeral) {
    const fontSize = Math.min(size * 0.62, (size * 1.5) / Math.max(1, option.numeral.length));
    return <Text style={[styles.numeral, { fontSize, lineHeight: fontSize * 1.2 }]}>{option.numeral}</Text>;
  }
  if (!option.emoji) return <Text style={{ fontSize: size * 0.5 }}>❓</Text>;
  if (option.count <= 1) return <Text style={{ fontSize: size * 0.56, lineHeight: size * 0.72 }}>{option.emoji}</Text>;
  const perRow = Math.ceil(Math.sqrt(option.count));
  const emojiSize = Math.floor((size * 0.86) / (perRow + 0.4));
  return (
    <View style={[styles.countGrid, { width: size * 0.92 }]} accessibilityLabel={`${option.count} ${option.emoji}`}>
      {Array.from({ length: option.count }, (_, i) => (
        <Text key={i} style={{ fontSize: emojiSize * 0.8, lineHeight: emojiSize, width: emojiSize, textAlign: 'center' }}>
          {option.emoji}
        </Text>
      ))}
    </View>
  );
}

function OptionCard({ option, size, state, hint, onPress }: {
  option: AnswerOption; size: number; state: 'idle' | 'wrong' | 'right'; hint: boolean; onPress: () => void;
}) {
  const shake = useSharedValue(0);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (state === 'wrong') {
      shake.value = withSequence(
        withTiming(-12, { duration: 60 }), withTiming(12, { duration: 60 }),
        withTiming(-8, { duration: 60 }), withTiming(0, { duration: 60 }),
      );
    }
    if (state === 'right') pulse.value = withSequence(withTiming(1.12, { duration: 160 }), withSpring(1.04));
    // After a couple of wrong taps the right picture gently pulses, as a hint.
    else if (hint && state === 'idle') pulse.value = withRepeat(withTiming(1.06, { duration: 550 }), -1, true);
    else pulse.value = withTiming(1);
  }, [state, hint, shake, pulse]);

  const animated = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }, { scale: pulse.value }] }));

  return (
    <Animated.View style={animated}>
      <Tap
        testID={`option-${option.puzzleId}`}
        sound={false}
        accessibilityLabel={option.label}
        onPress={onPress}
        style={[
          styles.option,
          { width: size, minHeight: size + 64 },
          state === 'right' && styles.optionRight,
          state === 'wrong' && styles.optionWrong,
        ]}
      >
        <View style={[styles.optionArt, { height: size - 16 }]}>
          <OptionArt option={option} size={size - 16} />
        </View>
        <Txt weight="black" size={22} numberOfLines={1} adjustsFontSizeToFit style={styles.center}>{option.label}</Txt>
        {state === 'right' ? (
          <View style={styles.tick}><Feather name="check" size={22} color={colors.white} /></View>
        ) : null}
      </Tap>
    </Animated.View>
  );
}

/**
 * Ages 2–4. Hear a word, tap the matching picture. No dragging, no losing: a wrong tap just
 * wiggles and plays the word again. A right tap celebrates, banks the reward, and moves on.
 */
export function ListenLearnScreen({ navigation, route }: RootProps<'PuzzleGameplay'>) {
  const t = useT();
  const { puzzleId } = route.params;
  const puzzle = getPuzzle(puzzleId);
  const { name } = useActiveProfile();
  const hindi = useAppStore((s) => s.language) === 'hi';
  const completePuzzle = useAppStore((s) => s.completePuzzle);
  const { width } = useWindowDimensions();

  // Worked out once, so a re-render never reshuffles the pictures under a child's finger.
  const [content] = useState(() => buildLevelContent(puzzle, '2-4'));
  const [wrongTries, setWrongTries] = useState(0);
  const [lastWrong, setLastWrong] = useState<string | null>(null);
  const [result, setResult] = useState<{ coins: number; badgeId?: string } | null>(null);
  const [message, setMessage] = useState(content.presentation === 'number' ? t('listenNumberTap') : t('listenTap'));
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const leaving = useRef(false);

  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };
  const say = useCallback(() => SoundService.pronounce(content.audio.text, content.audio.lang), [content]);

  useEffect(() => {
    preloadInterstitial();
    // The audio is the game, so it plays even when spoken instructions are switched off.
    const timer = setTimeout(say, SPEAK_DELAY_MS);
    const pending = timers.current;
    return () => {
      clearTimeout(timer);
      pending.forEach(clearTimeout);
      SoundService.stopSpeaking();
    };
  }, [say]);

  const handleBack = useCallback(() => {
    leaving.current = true;
    timers.current.forEach(clearTimeout);
    SoundService.stopSpeaking();
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('MainTabs');
  }, [navigation]);

  const goNext = useCallback(async (badgeId?: string) => {
    if (leaving.current) return;
    leaving.current = true;
    // An ad after every level, as in every age group.
    await showInterstitialAd({ badgeUnlocked: Boolean(badgeId) });
    const next = nextPuzzleInSet(puzzleId);
    if (next) navigation.replace('PuzzleGameplay', { puzzleId: next.id });
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('MainTabs');
  }, [navigation, puzzleId]);

  const choose = (option: AnswerOption) => {
    if (result || leaving.current) return;
    if (!option.correct) {
      setWrongTries((n) => n + 1);
      setLastWrong(option.puzzleId);
      setMessage(t('listenRetry'));
      SoundService.play('oops');
      SoundService.haptic();
      SoundService.pronounce(`${t('listenRetrySpeak')} ${content.audio.text}`, hindi ? 'hi-IN' : content.audio.lang);
      later(() => setLastWrong(null), 700);
      return;
    }
    const outcome = completePuzzle(puzzleId, listenStars(wrongTries));
    setResult({ coins: outcome.coins, badgeId: outcome.newBadgeId });
    setMessage(t('listenCorrect'));
    SoundService.play('chime');
    SoundService.play('victory');
    SoundService.haptic('success');
    SoundService.pronounce(`${hindi ? 'शाबाश' : 'Yay'}, ${name}! ${content.audio.text}`, content.audio.lang);
    later(() => { void goNext(outcome.newBadgeId); }, CELEBRATE_MS + (outcome.newBadgeId ? 1200 : 0));
  };

  const cardSize = Math.min((width - spacing.lg * 2 - spacing.md) / 2, 220);
  const badge = BADGES.find((b) => b.id === result?.badgeId);

  return (
    <SafeFrame style={styles.screen}>
      <View style={styles.top}>
        <RoundButton icon="arrow-left" label="Back" onPress={handleBack} testID="listen-back" />
        <View style={styles.headerPill}>
          <Mascot size={36} />
          <View style={{ flex: 1 }}>
            <Txt weight="black" size={17} numberOfLines={1}>{t('mode.listen_and_learn')}</Txt>
            <Txt size={12} color={colors.textMuted}>{`#${content.levelNumber}`}</Txt>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <Tap testID="listen-again" sound={false} onPress={say} accessibilityLabel={t('listenAgain')} style={styles.prompt}>
          <View style={styles.speaker}><Feather name="volume-2" size={32} color={colors.textDark} /></View>
          <View style={{ flex: 1 }}>
            <Txt weight="black" size={24} numberOfLines={2} adjustsFontSizeToFit>{content.question}</Txt>
            <Txt weight="bold" size={14} color={colors.skyBlueDark}>{t('listenAgain')} 🔁</Txt>
          </View>
        </Tap>

        <Txt testID="listen-message" weight="bold" size={18} style={styles.center}>{message}</Txt>

        <View style={styles.options}>
          {content.answerOptions.map((o) => (
            <OptionCard
              key={o.puzzleId}
              option={o}
              size={cardSize}
              state={result && o.correct ? 'right' : lastWrong === o.puzzleId ? 'wrong' : 'idle'}
              hint={wrongTries >= HINT_AFTER_TRIES && o.correct}
              onPress={() => choose(o)}
            />
          ))}
        </View>

        {/* Reserved height prevents option cards from jumping upwards when the celebration pops in. */}
        <View style={styles.rewardSlot}>
          {result ? (
            <Animated.View entering={ZoomIn.springify()} style={styles.reward}>
              <Text style={styles.bigStar}>🌟</Text>
              <Chip label={`🪙 +${result.coins} ${t('coinsBanked')}`} bg={colors.sunshineSoft} />
              {badge ? <Chip label={`${badge.emoji} ${t('badgeUnlocked')}: ${hindi ? badge.nameHi : badge.name}`} bg={colors.lavenderSoft} /> : null}
            </Animated.View>
          ) : null}
        </View>
      </View>

      <AdBanner reserveSpace style={styles.banner} />
      {result ? <Confetti /> : null}
    </SafeFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.mintSoft },
  top: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    zIndex: 20, elevation: 6,
  },
  headerPill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.card, borderRadius: radii.full, paddingHorizontal: spacing.md, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(29, 122, 100, 0.12)', ...shadow,
  },
  body: { flex: 1, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md, justifyContent: 'center' },
  prompt: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.card,
    borderRadius: radii.xl, padding: spacing.lg, minHeight: 92,
    borderWidth: 2, borderColor: 'rgba(37, 119, 176, 0.12)', ...shadow,
  },
  speaker: {
    width: 60, height: 60, borderRadius: radii.full, backgroundColor: colors.sunshine, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 4, borderBottomColor: colors.sunshineDark,
  },
  options: { flexDirection: 'row', justifyContent: 'center', gap: spacing.md },
  option: {
    backgroundColor: colors.card, borderRadius: radii.xl, padding: spacing.sm, alignItems: 'center', justifyContent: 'center',
    borderWidth: 4, borderColor: colors.white, borderBottomWidth: 6, borderBottomColor: colors.locked, ...shadow,
  },
  optionRight: { borderColor: colors.mintDark, borderBottomColor: colors.mintDark, backgroundColor: colors.mintSoft },
  optionWrong: { borderColor: colors.candyPink, borderBottomColor: colors.candyPinkDark },
  optionArt: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  countGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  numeral: { fontWeight: '800', color: colors.textDark, textAlign: 'center' },
  tick: {
    position: 'absolute', top: 8, right: 8, width: 36, height: 36, borderRadius: radii.full, backgroundColor: colors.mintDark,
    alignItems: 'center', justifyContent: 'center',
  },
  rewardSlot: { minHeight: 112, alignItems: 'center', justifyContent: 'center' },
  reward: { alignItems: 'center', gap: spacing.xs },
  bigStar: { fontSize: 56, lineHeight: 70 },
  center: { textAlign: 'center' },
  banner: { marginTop: 4 },
});
