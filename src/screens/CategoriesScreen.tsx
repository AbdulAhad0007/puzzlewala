import { StyleSheet, View } from 'react-native';
import { AdBanner } from '../components/AdBanner';
import { SetCard } from '../components/SetCard';
import { Header, Screen } from '../components/ui';
import { useActiveProfile } from '../context/useAppStore';
import { MORE_SETS, setEnabled } from '../data/puzzles';
import { useT } from '../hooks/useT';
import type { BrowseProps } from '../navigation/types';
import { spacing } from '../theme/colors';

/** The sets that aren't on Home. Home links here with "More Puzzles". */
export function CategoriesScreen({ navigation }: BrowseProps<'PuzzlesMain'>) {
  const t = useT();
  const { solved, curriculum } = useActiveProfile();
  const sets = MORE_SETS.filter((id) => setEnabled(id, curriculum));

  return (
    <Screen edges={['top', 'left', 'right']}>
      <Header title={t('morePuzzles')} sub={t('toyBoxSub')} />
      <View style={styles.grid}>
        {sets.map((id) => (
          <SetCard key={id} id={id} solved={solved} onPress={() => navigation.navigate('PuzzleSet', { setId: id })} />
        ))}
      </View>
      <AdBanner />
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
});
