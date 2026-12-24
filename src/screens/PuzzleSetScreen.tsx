import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { LevelTile } from '../components/LevelTile';
import { Header, Screen, Tap, Txt } from '../components/ui';
import { useActiveProfile } from '../context/useAppStore';
import { levelState, SETS, solvedCount, type HindiSection, type Puzzle } from '../data/puzzles';
import { useT } from '../hooks/useT';
import { setKey, type StringKey } from '../i18n/strings';
import type { BrowseProps } from '../navigation/types';
import { colors, MIN_TOUCH, radii, shadow, spacing } from '../theme/colors';

type HindiFilter = 'all' | HindiSection;

const HINDI_GROUPS: { key: HindiSection; labelKey: StringKey; bg: string; ink: string }[] = [
  { key: 'swar', labelKey: 'hindiSwar', bg: colors.skyBlueSoft, ink: colors.skyBlueDark },
  { key: 'vyanjan', labelKey: 'hindiVyanjan', bg: colors.candyPinkSoft, ink: colors.candyPinkDark },
  { key: 'samyukt', labelKey: 'hindiSamyukt', bg: colors.lavenderSoft, ink: colors.lavenderDark },
];

/** Levels of one themed set: Animals, Fruits, Shapes, Colors, Word Builder or Aksharmala. */
export function PuzzleSetScreen({ navigation, route }: BrowseProps<'PuzzleSet'>) {
  const t = useT();
  const { solved } = useActiveProfile();
  const set = SETS[route.params.setId];
  const isHindi = set.id === 'hindi';
  const [hindiFilter, setHindiFilter] = useState<HindiFilter>('all');

  const goBack = () => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('HomeMain');
  };

  const renderTile = (p: Puzzle, compact = false) => (
    <LevelTile
      key={p.id}
      puzzle={p}
      state={levelState(p, solved)}
      stars={solved[p.id] ?? 0}
      caption={p.short}
      style={compact ? styles.tileCompact : styles.tile}
      onPlay={() => navigation.navigate('PuzzleGameplay', { puzzleId: p.id })}
    />
  );

  const visibleSections = isHindi
    ? HINDI_GROUPS
        .filter((g) => hindiFilter === 'all' || hindiFilter === g.key)
        .map((g) => ({
          ...g,
          items: set.puzzles.filter((p) => p.hindiGroup === g.key),
        }))
    : [];

  return (
    <Screen
      edges={['top', 'left', 'right']}
      header={(
        <Header
          title={t(setKey(set.id))}
          sub={`${solvedCount(set.id, solved)}/${set.puzzles.length} ${t('solved')}`}
          onBack={goBack}
        />
      )}
    >
      {isHindi ? (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filters}
            accessibilityRole="radiogroup"
          >
            {(
              [
                { key: 'all' as const, label: `${t('hindiAll')} (${set.puzzles.length})` },
                ...HINDI_GROUPS.map((g) => ({
                  key: g.key as HindiFilter,
                  label: `${t(g.labelKey)} (${set.puzzles.filter((p) => p.hindiGroup === g.key).length})`,
                })),
              ]
            ).map((tab) => {
              const on = tab.key === hindiFilter;
              return (
                <Tap
                  key={tab.key}
                  testID={`hindi-filter-${tab.key}`}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={tab.label}
                  onPress={() => setHindiFilter(tab.key)}
                  style={[styles.filterPill, on && styles.filterPillOn]}
                >
                  <Txt weight={on ? 'black' : 'bold'} size={14} color={on ? colors.textDark : colors.textMuted}>
                    {tab.label}
                  </Txt>
                </Tap>
              );
            })}
          </ScrollView>

          {visibleSections.map((section) => {
            const done = section.items.filter((p) => solved[p.id]).length;
            return (
              <View key={section.key} style={styles.sectionBlock}>
                <View style={[styles.sectionHead, { backgroundColor: section.bg }]}>
                  <Txt weight="black" size={17} color={section.ink}>{t(section.labelKey)}</Txt>
                  <Txt weight="bold" size={13} color={section.ink}>
                    {done}/{section.items.length}
                  </Txt>
                </View>
                <View style={styles.grid}>
                  {section.items.map((p) => renderTile(p, true))}
                </View>
              </View>
            );
          })}
        </>
      ) : (
        <View style={styles.grid}>
          {set.puzzles.map((p) => renderTile(p))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { gap: spacing.sm, paddingVertical: spacing.xs },
  filterPill: {
    minHeight: MIN_TOUCH - 8,
    paddingHorizontal: spacing.md,
    borderRadius: radii.full,
    backgroundColor: colors.backgroundAlt,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  filterPillOn: { backgroundColor: colors.sunshine, borderColor: colors.sunshineDark, ...shadow },
  sectionBlock: { gap: spacing.md },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  tile: { width: '48.5%' },
  tileCompact: { width: '31.5%' },
});
