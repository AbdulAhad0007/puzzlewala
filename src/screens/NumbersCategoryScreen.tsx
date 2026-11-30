import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { LevelTile } from '../components/LevelTile';
import { Header, Screen, Tap, Txt } from '../components/ui';
import { useActiveProfile } from '../context/useAppStore';
import { firstOpenPuzzle, levelState, NUMBER_RANGES, numberPuzzles, solvedCount } from '../data/puzzles';
import { useT } from '../hooks/useT';
import type { BrowseProps } from '../navigation/types';
import { colors, MIN_TOUCH, radii, shadow, spacing } from '../theme/colors';
import { numberToWords } from '../utils/numberWords';

/** Opens on the range holding the child's next level, so 1000 levels never mean scrolling. */
function startingRange(solved: Record<string, number>) {
  const next = firstOpenPuzzle('numbers', solved);
  const n = next ? Number(next.short) : 1;
  return NUMBER_RANGES.find((r) => n >= r.from && n <= r.to)?.key ?? NUMBER_RANGES[0].key;
}

export function NumbersCategoryScreen({ navigation }: BrowseProps<'Numbers'>) {
  const t = useT();
  const { id: profileId, solved, ageGroup } = useActiveProfile();
  const isToddler = ageGroup === '2-4';
  const [selection, setSelection] = useState<{ profileId: string; key: string }>(() => ({
    profileId,
    key: startingRange(solved),
  }));
  const rangeKey = selection.profileId === profileId ? selection.key : startingRange(solved);

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('HomeMain');
  };

  const range = NUMBER_RANGES.find((r) => r.key === rangeKey) ?? NUMBER_RANGES[0];
  const puzzles = numberPuzzles.slice(range.from - 1, range.to);

  return (
    <Screen
      edges={['top', 'left', 'right']}
      header={(
        <Header
          title={t('numberTitle')}
          sub={`${solvedCount('numbers', solved)}/${numberPuzzles.length} ${t('solved')}`}
          onBack={goBack}
        />
      )}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ranges} accessibilityRole="radiogroup">
        {NUMBER_RANGES.map((r) => {
          const on = r.key === rangeKey;
          return (
            <Tap
              key={r.key}
              testID={`range-${r.key}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={r.key}
              onPress={() => setSelection({ profileId, key: r.key })}
              style={[styles.range, on && styles.rangeOn]}
            >
              <Txt weight={on ? 'black' : 'bold'} size={15} color={on ? colors.textDark : colors.textMuted}>{r.key.replace('-', '–')}</Txt>
            </Tap>
          );
        })}
      </ScrollView>
      <View style={styles.grid}>
        {puzzles.map((p) => (
          <LevelTile
            key={p.id}
            puzzle={p}
            state={levelState(p, solved)}
            stars={solved[p.id] ?? 0}
            iconOverride={isToddler ? p.short : undefined}
            caption={isToddler ? numberToWords(Number(p.short)) : p.title}
            style={styles.tile}
            onPlay={() => navigation.navigate('PuzzleGameplay', { puzzleId: p.id })}
          />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  ranges: { gap: spacing.sm, paddingVertical: spacing.xs },
  range: {
    minHeight: MIN_TOUCH - 8, minWidth: 76, paddingHorizontal: spacing.md, borderRadius: radii.full,
    backgroundColor: colors.backgroundAlt, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'transparent',
  },
  rangeOn: { backgroundColor: colors.sunshine, borderColor: colors.sunshineDark, ...shadow },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  tile: { width: '48.5%' },
});
