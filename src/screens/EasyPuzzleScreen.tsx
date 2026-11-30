import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg from 'react-native-svg';
import { AdBanner } from '../components/AdBanner';
import { Confetti } from '../components/Confetti';
import { JigsawBoard } from '../components/JigsawBoard';
import { Mascot } from '../components/Mascot';
import { pickLearnAccent, PICTURE_WORD_SETS, PulsingRevealCard } from '../components/PulsingRevealCard';
import { PuzzleArt } from '../components/PuzzleArt';
import { BigButton, Chip, RoundButton, SafeFrame, Stars, Tap, Txt } from '../components/ui';
import { configFor, easyBoardFor } from '../config/ageGroups';
import { useActiveProfile, useAppStore, type CompletionResult } from '../context/useAppStore';
import { areAllLevelsCompleted, BADGES, getPuzzle, nextPuzzleInSet } from '../data/puzzles';
import { useT } from '../hooks/useT';
import type { RootProps } from '../navigation/types';
import { preloadInterstitial, showInterstitialAd } from '../services/ads';
import { levelNumberOf } from '../services/levelContent';
import { SoundService } from '../services/SoundService';
import { colors, radii, shadow, spacing } from '../theme/colors';
import { starsForMisses } from '../utils/jigsaw';
import { spellAndSpeak } from '../utils/numberWords';

const CLUE_MS = 3000;

export function EasyPuzzleScreen({ navigation, route }: RootProps<'PuzzleGameplay'>) {
  return <EasyPuzzleSession key={route.params.puzzleId} navigation={navigation} route={route} />;
}

function EasyPuzzleSession({ navigation, route }: RootProps<'PuzzleGameplay'>) {
  const { puzzleId, fresh } = route.params;
  const t = useT();
  const { width, height } = useWindowDimensions();
  const cfg = configFor('4-5');
  const puzzle = getPuzzle(puzzleId);
  const next = nextPuzzleInSet(puzzleId);
  const profile = useActiveProfile();
  const language = useAppStore((s) => s.language);
  const hindi = language === 'hi';
  const completePuzzle = useAppStore((s) => s.completePuzzle);
  const savePuzzleSession = useAppStore((s) => s.savePuzzleSession);

  const accent = useMemo(() => pickLearnAccent(puzzle), [puzzle]);
  const isPictureWordSet = PICTURE_WORD_SETS.has(puzzle.setId);
  const revealSpeech = isPictureWordSet ? spellAndSpeak(puzzle.title) : puzzle.speak;

  const [start] = useState(() => {
    const saved = profile.session;
    if (saved?.current_level === puzzleId && !fresh) {
      return {
        grid: { cols: saved.cols, rows: saved.rows },
        placed: saved.placed_piece_ids,
        misses: saved.misses,
      };
    }
    const board = easyBoardFor(levelNumberOf(puzzle));
    return { grid: board.grid, placed: board.prefilled, misses: 0 };
  });

  const [progress, setProgress] = useState(0);
  const dragHint = t('easyHint');
  const [message, setMessage] = useState(dragHint);
  const [showClue, setShowClue] = useState(false);
  const [outcome, setOutcome] = useState<CompletionResult | null>(null);
  const [busy, setBusy] = useState(false);

  const clueTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaving = useRef(false);
  const adPromiseRef = useRef<Promise<boolean> | null>(null);

  useEffect(() => {
    preloadInterstitial();
    SoundService.instruct(puzzle.speak, puzzle.lang);
    return () => {
      leaving.current = true;
      SoundService.stopSpeaking();
      if (clueTimer.current) clearTimeout(clueTimer.current);
    };
    // Speak once when opening the puzzle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [puzzleId]);

  const ensurePostLevelAd = useCallback(() => {
    if (!adPromiseRef.current) {
      adPromiseRef.current = showInterstitialAd({ badgeUnlocked: Boolean(outcome?.newBadgeId) }).catch(() => false);
    }
    return adPromiseRef.current;
  }, [outcome?.newBadgeId]);

  const handleSpeak = useCallback(() => {
    const line = outcome ? revealSpeech : puzzle.speak;
    SoundService.pronounce(line, puzzle.lang);
  }, [outcome, revealSpeech, puzzle.speak, puzzle.lang]);

  const handleBack = useCallback(async () => {
    if (busy) return;
    leaving.current = true;
    SoundService.stopSpeaking();
    if (outcome) {
      setBusy(true);
      try {
        await ensurePostLevelAd();
      } catch {
        // Never strand the child on a completed level if an ad fails to display.
      }
    }
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('MainTabs');
  }, [busy, ensurePostLevelAd, navigation, outcome]);

  useEffect(() => {
    if (!outcome) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      void handleBack();
      return true;
    });
    return () => sub.remove();
  }, [handleBack, outcome]);

  const giveClue = useCallback(() => {
    setShowClue(true);
    setMessage(t('hintShown'));
    SoundService.pronounce(t('hintShown'), hindi ? 'hi-IN' : 'en-IN');
    if (clueTimer.current) clearTimeout(clueTimer.current);
    clueTimer.current = setTimeout(() => {
      setShowClue(false);
      setMessage(dragHint);
    }, CLUE_MS);
  }, [t, hindi, dragHint]);

  const onProgress = useCallback((placed: number[], total: number, misses: number) => {
    setProgress(placed.length / total);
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
    giveClue();
  }, [giveClue]);

  const onComplete = useCallback((misses: number) => {
    if (leaving.current || outcome) return;
    const res = completePuzzle(puzzleId, starsForMisses(misses));
    setOutcome(res);
    SoundService.play('victory');
    SoundService.haptic('success');
    SoundService.pronounce(revealSpeech, puzzle.lang);
  }, [completePuzzle, outcome, puzzleId, puzzle.lang, revealSpeech]);

  const handleNext = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    leaving.current = true;
    SoundService.stopSpeaking();

    try {
      await ensurePostLevelAd();
    } catch {
      // Never strand the child on a level if an ad fails to display.
    }

    const latest = useAppStore.getState();
    const latestProfile = latest.activeProfileId ? latest.profiles[latest.activeProfileId] : undefined;
    if (latestProfile && areAllLevelsCompleted(latestProfile.solved, latestProfile.curriculum, latestProfile.ageGroup)) {
      navigation.replace('GrandCelebration', { completedGroup: latestProfile.ageGroup ?? '4-5' });
      return;
    }

    if (next) navigation.replace('PuzzleGameplay', { puzzleId: next.id });
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('MainTabs');
  }, [busy, ensurePostLevelAd, navigation, next]);

  const earned = outcome ? outcome.stars : Math.floor(progress * 3 + 1e-6);
  const badge = outcome?.newBadgeId ? BADGES.find((b) => b.id === outcome.newBadgeId) : undefined;

  const cardMaxW = Math.min(420, width - spacing.lg * 2);
  const bodyBudget = Math.max(360, height - 220);
  const boardThumb = Math.min(182, Math.max(126, Math.floor(bodyBudget * 0.34)));
  const revealBoxH = Math.min(200, Math.max(138, Math.floor(bodyBudget * 0.36)));
  const artSize = Math.min(revealBoxH - 22, 152);

  return (
    <SafeFrame style={styles.screen}>
      <View style={styles.top}>
        <RoundButton icon="arrow-left" label="Back" onPress={handleBack} testID="gameplay-back" />
        <View style={styles.titlePill}>
          <Mascot size={36} />
          <View style={{ flex: 1 }}>
            <Txt weight="black" size={17} numberOfLines={1}>{puzzle.title}</Txt>
            <View style={styles.stars} accessibilityLabel={`${earned} of 3 stars`}>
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
          onPress={handleSpeak}
          testID="easy-say-it"
        />
      </View>

      {outcome ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.doneContent} showsVerticalScrollIndicator={false} bounces={false}>
          {/* Top: Completed puzzle board (e.g. "B" over Ball backdrop) */}
          <View style={[styles.completedBoard, { borderColor: accent.ring }]}>
            <Svg width={boardThumb} height={boardThumb}>
              <PuzzleArt puzzle={puzzle} w={boardThumb} h={boardThumb} prominentGlyph gradientId="easy-done-board" />
            </Svg>
          </View>

          {/* Spoken title pill + rewards */}
          <Tap
            sound={false}
            onPress={handleSpeak}
            style={[styles.speakPill, { width: cardMaxW, backgroundColor: accent.soft, borderColor: accent.ring }]}
            testID="easy-speak-pill"
          >
            <Feather name="volume-2" size={20} color={accent.ink} />
            <Txt weight="black" size={20} color={accent.ink} style={{ flex: 1, textAlign: 'center' }}>
              {puzzle.title}
            </Txt>
            <View style={{ width: 20 }} />
          </Tap>

          {/* Below: The solved shape / image zooming in & out automatically */}
          <View style={[styles.revealStage, { width: cardMaxW, height: revealBoxH, borderColor: accent.ring }]}>
            <PulsingRevealCard
              puzzle={puzzle}
              artSize={artSize}
              cardMaxW={cardMaxW}
              accent={accent}
              onPress={handleSpeak}
            />
          </View>

          <View style={styles.rewardsRow}>
            <Stars count={outcome.stars} size={22} />
            <Chip label={`🪙 +${outcome.coins}`} bg={colors.sunshineSoft} color={colors.sunshineText} />
            {badge ? (
              <Chip
                label={`${badge.emoji} ${hindi ? badge.nameHi : badge.name}`}
                bg={colors.lavenderSoft}
                color={colors.lavenderDark}
              />
            ) : null}
          </View>

          <BigButton
            label={next ? t('nextLevel') : t('backToLevels')}
            variant="yellow"
            height={62}
            size={21}
            loading={busy}
            disabled={busy}
            onPress={handleNext}
            style={styles.nextBtn}
            testID="easy-next-button"
          />
        </ScrollView>
      ) : (
        <JigsawBoard
          key={`${puzzleId}-${start.grid.cols}x${start.grid.rows}`}
          puzzle={puzzle}
          grid={start.grid}
          prefilled={start.placed}
          initialMisses={start.misses}
          snapThreshold={cfg.snapThreshold}
          ghostOpacity={cfg.ghostOpacity}
          prominentGlyph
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
      )}

      <AdBanner reserveSpace style={styles.banner} />
      {outcome ? <Confetti /> : null}
    </SafeFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.backgroundAlt },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    zIndex: 20,
    elevation: 6,
  },
  titlePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(37, 119, 176, 0.1)',
    ...shadow,
  },
  stars: { flexDirection: 'row', gap: 2 },
  hint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    minHeight: 64,
    borderWidth: 1.5,
    borderColor: 'rgba(37, 119, 176, 0.1)',
    ...shadow,
  },
  bulb: {
    width: 40,
    height: 40,
    borderRadius: radii.full,
    backgroundColor: colors.sunshineSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    gap: spacing.sm,
  },
  completedBoard: {
    borderRadius: radii.lg,
    overflow: 'hidden',
    borderWidth: 4,
    backgroundColor: colors.white,
    ...shadow,
  },
  speakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    borderWidth: 2,
    ...shadow,
  },
  revealStage: {
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadow,
  },
  rewardsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  nextBtn: {
    width: '100%',
    maxWidth: 420,
  },
  banner: {
    marginTop: 4,
  },
});
