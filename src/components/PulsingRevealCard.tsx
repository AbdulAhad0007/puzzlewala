import { memo, useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming,
} from 'react-native-reanimated';
import type { Puzzle, SetId } from '../data/puzzles';
import { colors, fonts, radii, shadow, spacing } from '../theme/colors';
import { ShapeGraphic } from './ShapeGraphic';
import { Tap } from './ui';

export const PICTURE_WORD_SETS = new Set<SetId>([
  'animals', 'vehicles', 'fruits', 'vegetables', 'birds', 'sea', 'shapes', 'colors',
]);

export const LEARN_ACCENTS = [
  { ink: colors.skyBlueDark, soft: colors.skyBlueSoft, ring: colors.skyBlue },
  { ink: colors.candyPinkDark, soft: colors.candyPinkSoft, ring: colors.candyPink },
  { ink: colors.mintDark, soft: colors.mintSoft, ring: colors.mint },
  { ink: colors.lavenderDark, soft: colors.lavenderSoft, ring: colors.lavender },
] as const;

export function pickLearnAccent(puzzle: Puzzle) {
  let hash = 0;
  for (let i = 0; i < puzzle.id.length; i++) hash = (hash * 31 + puzzle.id.charCodeAt(i)) >>> 0;
  return LEARN_ACCENTS[hash % LEARN_ACCENTS.length];
}

function RevealVisual({
  puzzle,
  numberWord,
  maxSize,
  cardMaxW,
  ink,
  soft,
}: {
  puzzle: Puzzle;
  numberWord?: string;
  maxSize: number;
  cardMaxW: number;
  ink: string;
  soft: string;
}) {
  if (numberWord) {
    const len = numberWord.length;
    const fontSize = len <= 6 ? Math.min(44, maxSize * 0.28) : len <= 13 ? Math.min(34, maxSize * 0.22) : Math.min(24, maxSize * 0.16);
    const boxW = Math.min(cardMaxW - 44, Math.max(Math.round(maxSize * 1.18), 240));
    const boxH = Math.round(maxSize * 0.84);
    return (
      <View style={[styles.numberWordCard, { width: boxW, minHeight: boxH, backgroundColor: soft, borderColor: ink }]}>
        <Text
          style={[styles.numberWordText, { fontSize, lineHeight: Math.round(fontSize * 1.24), color: ink }]}
          allowFontScaling={false}
          numberOfLines={3}
        >
          {numberWord}
        </Text>
      </View>
    );
  }

  if (puzzle.presentation === 'number') {
    const numeral = puzzle.glyph ?? puzzle.title;
    const size = numeral.length >= 4 ? Math.min(52, maxSize * 0.28) : Math.min(66, maxSize * 0.36);
    return (
      <View style={[styles.numeralMedal, { width: maxSize, height: maxSize, backgroundColor: soft, borderColor: ink }]}>
        <Text style={[styles.numeralText, { fontSize: size, color: ink }]} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit>
          {numeral}
        </Text>
      </View>
    );
  }

  if (puzzle.shapeKind) {
    return (
      <View style={[styles.emojiCircle, { width: maxSize, height: maxSize, backgroundColor: soft }]}>
        <ShapeGraphic kind={puzzle.shapeKind} fill={puzzle.hex ?? ink} size={Math.round(maxSize * 0.72)} />
      </View>
    );
  }

  if (puzzle.hex) {
    return (
      <View style={[styles.colorSwatch, { width: maxSize, height: maxSize, backgroundColor: puzzle.hex }]}>
        <View style={styles.colorShine} />
        <View style={styles.colorEmojiBadge}>
          <Text style={{ fontSize: Math.round(maxSize * 0.22) }} allowFontScaling={false}>{puzzle.emoji}</Text>
        </View>
      </View>
    );
  }

  const count = Math.max(1, puzzle.emojiCount || 1);
  if (count === 1) {
    return (
      <View style={[styles.emojiCircle, { width: maxSize, height: maxSize, backgroundColor: soft }]}>
        <Text style={{ fontSize: Math.round(maxSize * 0.56), lineHeight: Math.round(maxSize * 0.68) }} allowFontScaling={false}>
          {puzzle.emoji}
        </Text>
      </View>
    );
  }

  const cols = count <= 2 ? 2 : count <= 6 ? 3 : count <= 12 ? 4 : count <= 20 ? 5 : 6;
  const rows = Math.ceil(count / cols);
  const cellSize = Math.floor(Math.min((maxSize * 1.15) / cols, (maxSize * 0.88) / rows));
  const emojiSize = Math.max(18, Math.min(44, Math.floor(cellSize * 0.74)));

  return (
    <View style={[styles.gridWrap, { maxWidth: Math.min(maxSize * 1.35, cols * (emojiSize + 10)), backgroundColor: soft }]}>
      {Array.from({ length: count }, (_, idx) => (
        <Text
          key={idx}
          style={{ fontSize: emojiSize, lineHeight: Math.round(emojiSize * 1.18), marginHorizontal: 2, marginVertical: 1 }}
          allowFontScaling={false}
        >
          {puzzle.emoji}
        </Text>
      ))}
    </View>
  );
}

/**
 * Shared animated picture/word stage that zooms in and out smoothly in place.
 * Used in both 2-4 Watch & Learn and 4-5 post-puzzle reveal.
 */
export const PulsingRevealCard = memo(function PulsingRevealCard({
  puzzle,
  numberWord,
  artSize,
  cardMaxW,
  accent,
  immediate = false,
  onPress,
}: {
  puzzle: Puzzle;
  numberWord?: string;
  artSize: number;
  cardMaxW: number;
  accent: { ink: string; soft: string; ring: string };
  immediate?: boolean;
  onPress: () => void;
}) {
  const appear = useSharedValue(immediate ? 1 : 0);
  const zoom = useSharedValue(1);
  const blink = useSharedValue(1);

  useEffect(() => {
    if (!immediate) {
      appear.value = withTiming(1, { duration: 240, easing: Easing.out(Easing.back(1.4)) });
    }
    zoom.value = withRepeat(
      withSequence(
        withTiming(1.14, { duration: 640, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.88, { duration: 640, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
    blink.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 640, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.76, { duration: 640, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [appear, zoom, blink, immediate]);

  const pulseStyle = useAnimatedStyle(() => ({
    opacity: appear.value * blink.value,
    transform: [{ scale: appear.value * zoom.value }],
  }));

  const haloStyle = useAnimatedStyle(() => ({
    opacity: appear.value * (0.2 + (blink.value - 0.76) * 1.4),
    transform: [{ scale: 0.94 + (zoom.value - 0.88) * 0.38 }],
  }));

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.haloRing, { width: artSize + 24, height: artSize + 24, borderColor: accent.ring }, haloStyle]}
      />
      <Tap
        sound={false}
        onPress={onPress}
        accessibilityLabel={puzzle.speak}
        testID="bouncing-picture"
        style={styles.pictureTap}
      >
        <Animated.View style={[styles.pictureCenter, pulseStyle]}>
          <RevealVisual
            puzzle={puzzle}
            numberWord={numberWord}
            maxSize={artSize}
            cardMaxW={cardMaxW}
            ink={accent.ink}
            soft={accent.soft}
          />
        </Animated.View>
      </Tap>
    </>
  );
});

const styles = StyleSheet.create({
  haloRing: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 5,
    borderStyle: 'dashed',
  },
  pictureTap: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pictureCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiCircle: {
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    padding: spacing.sm,
  },
  numeralMedal: {
    borderRadius: 999,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  numeralText: {
    fontFamily: fonts.black,
    textAlign: 'center',
  },
  colorSwatch: {
    borderRadius: 999,
    borderWidth: 5,
    borderColor: 'rgba(30, 42, 59, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow,
  },
  colorShine: {
    position: 'absolute',
    top: '18%',
    left: '22%',
    width: '26%',
    height: '18%',
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.36)',
    transform: [{ rotate: '-25deg' }],
  },
  colorEmojiBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    backgroundColor: colors.white,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderWidth: 2,
    borderColor: 'rgba(30, 42, 59, 0.12)',
    ...shadow,
  },
  numberWordCard: {
    borderRadius: radii.xl,
    borderWidth: 3,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberWordText: {
    fontFamily: fonts.black,
    textAlign: 'center',
  },
});
