import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import { AppLogo } from '../components/AppLogo';
import { SetCard } from '../components/SetCard';
import { Chip, ProgressBar, Screen, Tap, Txt } from '../components/ui';
import { configFor } from '../config/ageGroups';
import { dateKey, QUEST_GOAL, useActiveProfile } from '../context/useAppStore';
import { avatarEmoji } from '../data/avatars';
import {
  areAllLevelsCompleted, countStars, firstOpenPuzzle, getPuzzle, HOME_SETS, MORE_SETS, puzzleIcon, setEnabled,
  type Puzzle, type SetId,
} from '../data/puzzles';
import { useT } from '../hooks/useT';
import { withName } from '../i18n/strings';
import type { BrowseProps } from '../navigation/types';
import { colors, radii, shadow, spacing } from '../theme/colors';
import { numberToWords } from '../utils/numberWords';

export function HomeScreen({ navigation }: BrowseProps<'HomeMain'>) {
  const t = useT();
  const profile = useActiveProfile();
  const { solved, curriculum } = profile;
  const mode = configFor(profile.ageGroup);

  const sets = HOME_SETS.filter((id) => setEnabled(id, curriculum, profile.ageGroup));
  const extraSets = MORE_SETS.filter((id) => setEnabled(id, curriculum, profile.ageGroup));

  let sessionPuzzle: Puzzle | undefined;
  if (profile.session) {
    try {
      const candidate = getPuzzle(profile.session.current_level);
      if (setEnabled(candidate.setId, curriculum, profile.ageGroup)) sessionPuzzle = candidate;
    } catch {
      sessionPuzzle = undefined;
    }
  }

  // An unfinished puzzle comes first; otherwise pick the next open puzzle across Home then More sets.
  const next = sessionPuzzle
    ?? sets.map((id) => firstOpenPuzzle(id, solved)).find(Boolean)
    ?? extraSets.map((id) => firstOpenPuzzle(id, solved)).find(Boolean);

  const today = profile.today.date === dateKey() ? profile.today : null;
  const questCount = Math.min(today?.solved ?? 0, QUEST_GOAL);

  const allMastered = areAllLevelsCompleted(solved, curriculum, profile.ageGroup);

  const open = (id: SetId) => {
    if (id === 'alphabet') navigation.navigate('AlphabetLevels');
    else if (id === 'numbers') navigation.navigate('Numbers');
    else navigation.navigate('PuzzleSet', { setId: id });
  };

  return (
    <Screen edges={['top', 'left', 'right']}>
      <View style={styles.topRow}>
        <AppLogo height={28} />
        <View style={styles.stats}>
          <View style={[styles.stat, { backgroundColor: colors.sunshineSoft }]} accessibilityLabel={`${profile.coins} coins`}>
            <Text style={styles.statEmoji}>🪙</Text><Txt weight="black" size={14}>{profile.coins}</Txt>
          </View>
          <View style={[styles.stat, { backgroundColor: colors.skyBlueSoft }]} accessibilityLabel={`${countStars(solved)} stars`}>
            <Text style={styles.statEmoji}>⭐</Text><Txt weight="black" size={14}>{countStars(solved)}</Txt>
          </View>
          <View style={[styles.stat, { backgroundColor: colors.candyPinkSoft }]} accessibilityLabel={`${profile.streak} day streak`}>
            <Text style={styles.statEmoji}>🔥</Text><Txt weight="black" size={14}>{profile.streak}</Txt>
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

      {allMastered ? (
        <Tap
          testID="graduate-banner"
          accessibilityLabel={t('allLevelsMastered')}
          onPress={() => navigation.navigate('GrandCelebration', { completedGroup: profile.ageGroup ?? '2-4' })}
        >
          <LinearGradient colors={[colors.sunshineSoft, colors.candyPinkSoft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
            <View style={styles.heroArt}><Text style={styles.heroEmoji}>🏆</Text></View>
            <View style={{ flex: 1 }}>
              <Txt weight="black" size={18} color={colors.textDark}>{t('grandTitle')}</Txt>
              <Txt weight="bold" size={14} color={colors.candyPinkDark}>{t('allLevelsMastered')}</Txt>
            </View>
            <View style={styles.playCircle}><Feather name="arrow-right" size={26} color={colors.textDark} /></View>
          </LinearGradient>
        </Tap>
      ) : null}

      {next ? (() => {
        const isToddlerNumber = profile.ageGroup === '2-4' && next.setId === 'numbers';
        const heroTitle = isToddlerNumber ? numberToWords(Number(next.short)) : next.title;
        const heroVisual = isToddlerNumber ? next.short : puzzleIcon(next);
        return (
          <Tap testID="resume" accessibilityLabel={`${t('resumeJourney')}: ${heroTitle}`} onPress={() => navigation.navigate('PuzzleGameplay', { puzzleId: next.id })}>
            <LinearGradient colors={[colors.skyBlueSoft, colors.lavenderSoft]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
              <View style={styles.heroArt}>
                <Text style={[styles.heroEmoji, isToddlerNumber && { fontSize: 24 }]}>{heroVisual}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="bold" size={14} color={colors.textDark}>{t('resumeJourney')}</Txt>
                <Txt weight="black" size={22} color={colors.textDark} numberOfLines={1} adjustsFontSizeToFit>{heroTitle}</Txt>
              </View>
              <View style={styles.playCircle}><Feather name="play" size={26} color={colors.textDark} style={{ marginLeft: 3 }} /></View>
            </LinearGradient>
          </Tap>
        );
      })() : null}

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
          <View style={styles.arrow}><Feather name="arrow-right" size={24} color={colors.textDark} /></View>
        </LinearGradient>
      </Tap>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  stats: { flexDirection: 'row', gap: 6, flexShrink: 1 },
  stat: {
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, borderRadius: radii.full, minHeight: 34,
    borderWidth: 1, borderColor: 'rgba(30, 42, 59, 0.06)',
  },
  statEmoji: { fontSize: 13 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 58, height: 58, borderRadius: radii.full, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: colors.sunshineSoft, ...shadow,
  },
  avatarEmoji: { fontSize: 32, lineHeight: 42 },
  hero: {
    borderRadius: radii.xl, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 104,
    borderWidth: 1.5, borderColor: 'rgba(37, 119, 176, 0.14)', borderBottomWidth: 4, borderBottomColor: colors.skyBlue, ...shadow,
  },
  heroArt: { width: 64, height: 64, borderRadius: radii.md, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', ...shadow },
  heroEmoji: { fontSize: 36, lineHeight: 46 },
  playCircle: {
    width: 54, height: 54, borderRadius: radii.full, backgroundColor: colors.sunshine, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 3, borderBottomColor: colors.sunshineDark,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  quest: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.sunshineSoft,
    borderRadius: radii.lg, padding: spacing.lg, borderWidth: 1, borderColor: 'rgba(217, 154, 43, 0.22)',
  },
  more: {
    borderRadius: radii.lg, padding: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 88,
    borderBottomWidth: 4, borderBottomColor: colors.sunshineDark, ...shadow,
  },
  arrow: { width: 46, height: 46, borderRadius: radii.full, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
});
