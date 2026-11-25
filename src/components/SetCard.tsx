import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { SETS, solvedCount, type SetId, type SolvedMap } from '../data/puzzles';
import { useT } from '../hooks/useT';
import { setKey } from '../i18n/strings';
import { colors, radii, shadow, spacing } from '../theme/colors';
import { ProgressBar, Tap, Txt } from './ui';

/** A colourful tile for one puzzle set, used on Home and Puzzles. */
export function SetCard({ id, solved, onPress }: { id: SetId; solved: SolvedMap; onPress: () => void }) {
  const t = useT();
  const set = SETS[id];
  const done = solvedCount(id, solved);
  const total = set.puzzles.length;
  const name = t(setKey(id));
  return (
    <Tap
      testID={`set-${id}`}
      accessibilityLabel={`${name}, ${done} of ${total}`}
      onPress={onPress}
      style={[styles.card, { backgroundColor: set.soft, borderColor: `${set.color}44`, borderBottomColor: set.color }]}
    >
      <View style={styles.emojiCircle}>
        <Text style={[styles.emoji, (id === 'hindi' || id === 'vyanjan') && styles.glyph]}>{set.emoji}</Text>
      </View>
      <Txt weight="black" size={18} numberOfLines={1} adjustsFontSizeToFit style={styles.center}>{name}</Txt>
      <View style={styles.progressRow}>
        <View style={{ flex: 1 }}>
          <ProgressBar value={done / total} color={set.color} track={colors.white} />
        </View>
        <Txt weight="bold" size={12} color={colors.textMuted}>{done}/{total}</Txt>
      </View>
      <View style={[styles.go, { backgroundColor: set.color }]}>
        <Feather name="play" size={15} color={colors.white} style={{ marginLeft: 1 }} />
      </View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.5%', borderRadius: radii.lg, padding: spacing.md, paddingTop: spacing.lg, alignItems: 'center', gap: spacing.xs,
    borderWidth: 1.5, borderBottomWidth: 4, ...shadow,
  },
  emojiCircle: {
    width: 74, height: 74, borderRadius: radii.full, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  emoji: { fontSize: 40, lineHeight: 52 },
  glyph: { fontSize: 36, lineHeight: 54, fontWeight: '800', color: colors.candyPinkDark },
  center: { textAlign: 'center' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'stretch' },
  go: {
    position: 'absolute', top: 10, right: 10, width: 30, height: 30, borderRadius: radii.full,
    alignItems: 'center', justifyContent: 'center',
  },
});
