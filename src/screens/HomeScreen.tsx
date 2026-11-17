import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { AdBanner } from '../components/AdBanner';
import { AppLogo } from '../components/AppLogo';
import { SetCard } from '../components/SetCard';
import { Chip, ProgressBar, Screen, Tap, Txt } from '../components/ui';
import { configFor } from '../config/ageGroups';
import { dateKey, QUEST_GOAL, useActiveProfile } from '../context/useAppStore';
import { avatarEmoji } from '../data/avatars';
import { countStars, firstOpenPuzzle, getPuzzle, HOME_SETS, puzzleIcon, setEnabled, type SetId } from '../data/puzzles';
import { useT } from '../hooks/useT';
import { withName } from '../i18n/strings';
import type { BrowseProps } from '../navigation/types';
import { colors, radii, shadow, spacing } from '../theme/colors';

export function HomeScreen({ navigation }: BrowseProps<'HomeMain'>) {
  const t = useT();
  const profile = useActiveProfile();
  const { solved, curriculum } = profile;
  const mode = configFor(profile.ageGroup);

  const sets = HOME_SETS.filter((id) => setEnabled(id, curriculum));
  // An unfinished puzzle comes first, so the child picks up exactly where they stopped.
  const next = profile.session
    ? getPuzzle(profile.session.current_level)
    : sets.map((id) => firstOpenPuzzle(id, solved)).find(Boolean);

  const today = profile.today.date === dateKey() ? profile.today : null;
  const questCount = Math.min(today?.solved ?? 0, QUEST_GOAL);

  const open = (id: SetId) => {
    if (id === 'alphabet') navigation.navigate('AlphabetLevels');
    else if (id === 'numbers') navigation.navigate('Numbers');
    else navigation.navigate('PuzzleSet', { setId: id });
  };

  return (
    <Screen edges={['top', 'left', 'right']}>
      <View style={styles.topRow}>
        <AppLogo height={30} />
        <View style={styles.stats}>
          <View style={[styles.stat, { backgroundColor: colors.sunshineSoft }]} accessibilityLabel={`${countStars(solved)} stars`}>
            <Text style={styles.statEmoji}>⭐</Text><Txt weight="black" size={15}>{countStars(solved)}</Txt>
          </View>
          <View style={[styles.stat, { backgroundColor: colors.candyPinkSoft }]} accessibilityLabel={`${profile.streak} day streak`}>
            <Text style={styles.statEmoji}>🔥</Text><Txt weight="black" size={15}>{profile.streak}</Txt>
          </View>
        </View>
      </View>

      <View style={styles.profile}>
        <View style={styles.avatar}><Text style={styles.avatarEmoji}>{avatarEmoji(profile.avatarId)}</Text></View>
        <View style={{ flex: 1 }}>
          <Txt testID="hello" weight="black" size={22} numberOfLines={1} adjustsFontSizeToFit>{withName(t('hello'), profile.name)}</Txt>
          <Txt size={14} color={colors.textMuted} numberOfLines={1} adjustsFontSizeToFit>{withName(t('letsLearn'), profile.name)}</Txt>
          <Chip label={`${mode.emoji} ${t(`mode.${mode.mode}`)}`} bg={colors.mintSoft} />
        </View>
      </View>

      {next ? (
        <Tap testID="resume" accessibilityLabel={`${t('resumeJourney')}: ${next.title}`} onPress={() => navigation.navigate('PuzzleGameplay', { puzzleId: next.id })}>
          <LinearGradient colors={[colors.skyBlueSoft, colors.lavenderSoft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.heroArt}><Text style={styles.heroEmoji}>{puzzleIcon(next)}</Text></View>
            <View style={{ flex: 1 }}>
              <Txt weight="bold" size={14} color={colors.textDark}>{t('resumeJourney')}</Txt>
              <Txt weight="black" size={22} color={colors.textDark} numberOfLines={1} adjustsFontSizeToFit>{next.title}</Txt>
            </View>
            <View style={styles.playCircle}><Feather name="play" size={28} color={colors.textDark} /></View>
          </LinearGradient>
        </Tap>
      ) : null}

      <Txt weight="black" size={20}>{t('pickPuzzle')}</Txt>
      <View style={styles.grid}>
        {sets.map((id) => <SetCard key={id} id={id} solved={solved} onPress={() => open(id)} />)}
      </View>

      <View style={styles.quest}>
        <Text style={{ fontSize: 32 }}>🎁</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt weight="black" size={17}>{t('dailyQuest')}</Txt>
          <Txt size={13} color={colors.textMuted}>
            {today?.questClaimed ? t('questDone') : `${t('questText')} (${questCount}/${QUEST_GOAL}) · ${t('questReward')}`}
          </Txt>
          <ProgressBar value={questCount / QUEST_GOAL} color={colors.sunshineDark} track={colors.white} />
        </View>
      </View>

      <Tap
        testID="more-puzzles"
        accessibilityLabel={t('morePuzzles')}
        onPress={() => navigation.navigate('MainTabs', { screen: 'Puzzles', params: { screen: 'PuzzlesMain' } })}
      >
        <LinearGradient colors={[colors.candyPink, colors.sunshine]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.more}>
          <Text style={{ fontSize: 30 }}>🧩</Text>
          <View style={{ flex: 1 }}>
            <Txt weight="black" size={20}>{t('morePuzzles')}</Txt>
            <Txt size={13} color={colors.textDark}>{t('morePuzzlesSub')}</Txt>
          </View>
          <View style={styles.arrow}><Feather name="arrow-right" size={26} color={colors.textDark} /></View>
        </LinearGradient>
      </Tap>

      <AdBanner />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stats: { flexDirection: 'row', gap: spacing.xs },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, borderRadius: radii.full, minHeight: 36 },
  statEmoji: { fontSize: 14 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: { width: 58, height: 58, borderRadius: radii.full, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...shadow },
  avatarEmoji: { fontSize: 32, lineHeight: 42 },
  hero: { borderRadius: radii.xl, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 104 },
  heroArt: { width: 64, height: 64, borderRadius: radii.md, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  heroEmoji: { fontSize: 36, lineHeight: 46 },
  playCircle: { width: 56, height: 56, borderRadius: radii.full, backgroundColor: colors.sunshine, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  quest: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.sunshineSoft,
    borderRadius: radii.lg, padding: spacing.lg,
  },
  more: { borderRadius: radii.lg, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 88 },
  arrow: { width: 48, height: 48, borderRadius: radii.full, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
