import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AdBanner } from '../components/AdBanner';
import { JigsawBoard } from '../components/JigsawBoard';
import { Mascot } from '../components/Mascot';
import { RoundButton, SafeFrame, Tap, Txt } from '../components/ui';
import { configFor, easyBoardFor, type GameMode } from '../config/ageGroups';
import { useActiveProfile, useAppStore } from '../context/useAppStore';
import { getPuzzle } from '../data/puzzles';
import { useT } from '../hooks/useT';
import { withName } from '../i18n/strings';
import type { RootProps } from '../navigation/types';
import { preloadInterstitial } from '../services/ads';
import { levelNumberOf } from '../services/levelContent';
import { SoundService } from '../services/SoundService';
import { colors, radii, shadow, spacing } from '../theme/colors';
import { randomBoard, starsForMisses } from '../utils/jigsaw';
import { EasyPuzzleScreen } from './EasyPuzzleScreen';
import { ListenLearnScreen } from './ListenLearnScreen';

const CLUE_MS = 3000;

/**
 * One route for every level. The child's age group picks the game:
 *  2–4 → Watch & Learn, 4–5 → Easy Puzzles + bottom picture reveal, 5–7 → full jigsaw.
 */
export function PuzzleGameplayScreen(props: RootProps<'PuzzleGameplay'>) {
  const ageGroup = useActiveProfile().ageGroup;
  // Fixed for the life of this screen, so editing a profile can't swap games mid-level.
  const [mode] = useState<GameMode>(() => configFor(ageGroup).mode);
  if (mode === 'listen_and_learn') return <ListenLearnScreen {...props} />;
  if (mode === 'easy_puzzle') return <EasyPuzzleScreen {...props} />;
  return <JigsawGameplay {...props} mode={mode} />;
}

function JigsawGameplay({ navigation, route, mode }: RootProps<'PuzzleGameplay'> & { mode: Exclude<GameMode, 'listen_and_learn'> }) {
  const t = useT();
  const easy = mode === 'easy_puzzle';
  const cfg = configFor(profileAgeFor(mode));
  const { puzzleId } = route.params;
  const puzzle = getPuzzle(puzzleId);
  const profile = useActiveProfile();
  const language = useAppStore((s) => s.language);
  const completePuzzle = useAppStore((s) => s.completePuzzle);
  const savePuzzleSession = useAppStore((s) => s.savePuzzleSession);
  const voiceLang = language === 'hi' ? 'hi-IN' : 'en-IN';

  // Worked out once per puzzle: settings or new saves mustn't rearrange a board in progress.
  const [start] = useState(() => {
    const saved = profile.session;
    if (saved?.current_level === puzzleId && !route.params.fresh) {
      return {
        grid: { cols: saved.cols, rows: saved.rows },
        placed: saved.placed_piece_ids,
        misses: saved.misses,
      };
    }
    // Ages 4–5 get a few big pieces from the progression table; 5–7 keep the original board.
    const board = easy ? easyBoardFor(levelNumberOf(puzzle)) : randomBoard();
    return { grid: board.grid, placed: board.prefilled, misses: 0 };
  });

  const [progress, setProgress] = useState(0);
  const dragHint = easy ? t('easyHint') : t('hintDrag');
  const [message, setMessage] = useState(dragHint);
  const [showClue, setShowClue] = useState(false);
  const clueTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    preloadInterstitial();
    SoundService.instruct(puzzle.speak, puzzle.lang);
    return () => {
      SoundService.stopSpeaking();
      if (clueTimer.current) clearTimeout(clueTimer.current);
    };
    // Speak once when the puzzle opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzleId]);

  const handleBack = useCallback(() => {
    SoundService.stopSpeaking();
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('MainTabs');
  }, [navigation]);

  const giveClue = useCallback(() => {
    setShowClue(true);
    setMessage(t('hintShown'));
    SoundService.pronounce(t('hintShown'), voiceLang);
    if (clueTimer.current) clearTimeout(clueTimer.current);
    clueTimer.current = setTimeout(() => {
      setShowClue(false);
      setMessage(dragHint);
    }, CLUE_MS);
  }, [t, voiceLang, dragHint]);

  const onProgress = useCallback((placed: number[], total: number, misses: number) => {
    setProgress(placed.length / total);
    // Nothing to save until the child has done something, or once the puzzle is finished.
    if (placed.length <= start.placed.length || placed.length === total) return;
    savePuzzleSession({
      current_category: puzzle.setId,
      current_level: puzzleId,
      placed_piece_ids: placed,
      remaining_piece_ids: Array.from({ length: total }, (_, i) => i).filter((i) => !placed.includes(i)),
      puzzle_progress: placed.length / total,
      current_score: starsForMisses(misses),
      misses,
      cols: start.grid.cols,
      rows: start.grid.rows,
    });
  }, [puzzle.setId, puzzleId, savePuzzleSession, start]);

  const onMiss = useCallback(() => {
    // Younger children get the picture shown straight away after a miss: a hint, never a penalty.
    if (easy) giveClue();
    else setMessage(withName(t('tryAgainNudge'), profile.name));
  }, [easy, giveClue, t, profile.name]);

  const onComplete = useCallback((misses: number) => {
    const result = completePuzzle(puzzleId, starsForMisses(misses));
    navigation.replace('PuzzleCompletion', {
      puzzleId, stars: result.stars, coins: result.coins, badgeId: result.newBadgeId,
    });
  }, [completePuzzle, navigation, puzzleId]);

  const earned = Math.floor(progress * 3 + 1e-6);

  return (
    <SafeFrame style={styles.screen}>
      <View style={styles.top}>
        <RoundButton icon="arrow-left" label="Back" onPress={handleBack} testID="gameplay-back" />
        <View style={styles.titlePill}>
          <Mascot size={38} />
          <View style={{ flex: 1 }}>
            <Txt weight="black" size={18} numberOfLines={1} adjustsFontSizeToFit>{puzzle.title}</Txt>
            <View style={styles.stars} accessibilityLabel={`${earned} of 3 stars so far`}>
              {[1, 2, 3].map((i) => (
                <Text key={i} style={{ fontSize: 13, lineHeight: 16, opacity: i <= earned ? 1 : 0.22 }}>⭐</Text>
              ))}
            </View>
          </View>
        </View>
        <RoundButton
          icon="volume-2"
          label={`Say ${puzzle.title}`}
          bg={colors.sunshine}
          onPress={() => SoundService.pronounce(puzzle.speak, puzzle.lang)}
        />
      </View>
      <JigsawBoard
        key={`${puzzleId}-${start.grid.cols}x${start.grid.rows}`}
        puzzle={puzzle}
        grid={start.grid}
        prefilled={start.placed}
        initialMisses={start.misses}
        snapThreshold={easy ? cfg.snapThreshold : undefined}
        ghostOpacity={easy ? cfg.ghostOpacity : undefined}
        showClue={showClue}
        onProgress={onProgress}
        onMiss={onMiss}
        onComplete={onComplete}
        hint={(
          <Tap testID="hint" sound={false} onPress={giveClue} accessibilityLabel={`Clue. ${message}`} style={styles.hint}>
            <Mascot size={48} />
            <Txt weight="bold" size={15} style={{ flex: 1 }} numberOfLines={2}>{message}</Txt>
            <View style={styles.bulb}><Text style={{ fontSize: 22 }}>💡</Text></View>
          </Tap>
        )}
      />
      <AdBanner reserveSpace style={styles.banner} />
    </SafeFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.backgroundAlt },
  top: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    paddingHorizontal: spacing.md, paddingVertical: spacing.xs,
    zIndex: 20, elevation: 6,
  },
  titlePill: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    backgroundColor: colors.card, borderRadius: radii.full, paddingHorizontal: spacing.md, paddingVertical: 6,
    borderWidth: 1, borderColor: 'rgba(37, 119, 176, 0.1)', ...shadow,
  },
  stars: { flexDirection: 'row', gap: 2 },
  hint: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.card, borderRadius: radii.lg,
    paddingHorizontal: spacing.md, minHeight: 64,
    borderWidth: 1.5, borderColor: 'rgba(37, 119, 176, 0.1)', ...shadow,
  },
  bulb: {
    width: 40, height: 40, borderRadius: radii.full, backgroundColor: colors.sunshineSoft,
    alignItems: 'center', justifyContent: 'center',
  },
  banner: { marginTop: 4 },
});

const profileAgeFor = (mode: Exclude<GameMode, 'listen_and_learn'>) => (mode === 'easy_puzzle' ? '4-5' : '5-7');
