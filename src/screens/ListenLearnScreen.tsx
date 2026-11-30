import { Feather } from '@expo/vector-icons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AdBanner } from '../components/AdBanner';
import { AutoWriteCharacter } from '../components/AutoWriteCharacter';
import { pickLearnAccent, PICTURE_WORD_SETS, PulsingRevealCard } from '../components/PulsingRevealCard';
import { BigButton, Chip, RoundButton, SafeFrame, Tap, Txt } from '../components/ui';
import { useAppStore } from '../context/useAppStore';
import { areAllLevelsCompleted, BADGES, getPuzzle, nextPuzzleInSet } from '../data/puzzles';
import { useT } from '../hooks/useT';
import type { RootProps } from '../navigation/types';
import { preloadInterstitial, showInterstitialAd } from '../services/ads';
import { SoundService } from '../services/SoundService';
import { colors, radii, shadow, spacing } from '../theme/colors';
import { numberToWords, spellAndSpeak } from '../utils/numberWords';

export function ListenLearnScreen({ navigation, route }: RootProps<'PuzzleGameplay'>) {
  return <ListenLearnSession key={route.params.puzzleId} navigation={navigation} route={route} />;
}

function ListenLearnSession({ navigation, route }: RootProps<'PuzzleGameplay'>) {
  const { puzzleId } = route.params;
  const t = useT();
  const { width, height } = useWindowDimensions();
  const puzzle = getPuzzle(puzzleId);
  const next = nextPuzzleInSet(puzzleId);
  const hindi = useAppStore((s) => s.language) === 'hi';
  const completePuzzle = useAppStore((s) => s.completePuzzle);

  const accent = useMemo(() => pickLearnAccent(puzzle), [puzzle]);
  const isHindiSet = puzzle.setId === 'hindi' || puzzle.setId === 'vyanjan';
  const isNumberSet = puzzle.setId === 'numbers';
  const isPictureWordSet = PICTURE_WORD_SETS.has(puzzle.setId);

  const writeTarget = puzzle.glyph ?? puzzle.title;
  const numberWord = isNumberSet ? numberToWords(Number(puzzle.short)) : '';
  const displayLabel = isNumberSet ? numberWord : puzzle.title;
  const fullPhrase = isNumberSet
    ? spellAndSpeak(numberWord)
    : isPictureWordSet
      ? spellAndSpeak(puzzle.title)
      : puzzle.speak;

  const [replayKey, setReplayKey] = useState(0);
  const [imageReady, setImageReady] = useState(isPictureWordSet);
  const [busy, setBusy] = useState(false);
  const [unlockedBadgeId, setUnlockedBadgeId] = useState<string | null>(null);

  const leaving = useRef(false);
  const completedRef = useRef(false);

  const startSpeech = useMemo(() => {
    if (isHindiSet) return puzzle.speak;
    if (isPictureWordSet) return fullPhrase;
    if (isNumberSet) return puzzle.short;
    return puzzle.glyph && puzzle.speak !== puzzle.glyph ? puzzle.glyph : puzzle.speak;
  }, [isHindiSet, isPictureWordSet, isNumberSet, puzzle.speak, puzzle.short, puzzle.glyph, fullPhrase]);

  useEffect(() => {
    preloadInterstitial();
    SoundService.pronounce(startSpeech, puzzle.lang);

    return () => {
      leaving.current = true;
      SoundService.stopSpeaking();
    };
  }, [startSpeech, puzzle.lang]);

  const handleWriteComplete = useCallback(() => {
    if (leaving.current) return;
    setImageReady(true);
    SoundService.play('chime');
    if (isNumberSet) {
      SoundService.pronounce(fullPhrase, puzzle.lang);
    } else if (!isHindiSet && !isPictureWordSet && puzzle.glyph && puzzle.speak !== puzzle.glyph) {
      SoundService.pronounce(fullPhrase, puzzle.lang);
    }
  }, [isNumberSet, isHindiSet, isPictureWordSet, puzzle.glyph, puzzle.speak, puzzle.lang, fullPhrase]);

  const handleReplayWrite = useCallback(() => {
    if (busy) return;
    if (!isPictureWordSet) setImageReady(false);
    setReplayKey((k) => k + 1);
    SoundService.pronounce(startSpeech, puzzle.lang);
  }, [busy, isPictureWordSet, startSpeech, puzzle.lang]);

  const handleSpeakFull = useCallback(() => {
    SoundService.pronounce(fullPhrase, puzzle.lang);
  }, [fullPhrase, puzzle.lang]);

  const handleBack = useCallback(() => {
    if (busy) return;
    leaving.current = true;
    SoundService.stopSpeaking();
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate('MainTabs');
  }, [busy, navigation]);

  const handleNext = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    leaving.current = true;
    SoundService.stopSpeaking();
    SoundService.play('star');
    SoundService.haptic('success');

    let badgeId: string | undefined;
    if (!completedRef.current) {
      completedRef.current = true;
      const outcome = completePuzzle(puzzleId, 3);
      badgeId = outcome.newBadgeId;
      if (badgeId) setUnlockedBadgeId(badgeId);
    }

    try {
      await showInterstitialAd({ badgeUnlocked: Boolean(badgeId) });
    } catch {
      // Never strand the child on a level if an ad fails to display.
    }

    const latest = useAppStore.getState();
    const latestProfile = latest.activeProfileId ? latest.profiles[latest.activeProfileId] : undefined;
    if (latestProfile && areAllLevelsCompleted(latestProfile.solved, latestProfile.curriculum, latestProfile.ageGroup)) {
      navigation.replace('GrandCelebration', { completedGroup: latestProfile.ageGroup ?? '2-4' });
      return;
    }

    if (next) {
      navigation.replace('PuzzleGameplay', { puzzleId: next.id });
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('MainTabs');
    }
  }, [busy, completePuzzle, puzzleId, next, navigation]);

  const cardMaxW = Math.min(420, width - spacing.lg * 2);
  const bodyBudget = Math.max(360, height - 220);
  const slateH = Math.min(200, Math.max(138, Math.floor(bodyBudget * 0.36)));
  const imageBoxH = Math.min(220, Math.max(146, Math.floor(bodyBudget * 0.38)));
  const artSize = Math.min(imageBoxH - 22, 168);

  const badge = unlockedBadgeId ? BADGES.find((b) => b.id === unlockedBadgeId) : undefined;

  return (
    <SafeFrame style={styles.screen}>
      <View style={styles.topBar}>
        <RoundButton icon="arrow-left" label="Back" onPress={handleBack} testID="gameplay-back" />
        <Chip label={t('mode.listen_and_learn')} bg={colors.mintSoft} color={colors.mintDark} />
        <RoundButton
          icon="volume-2"
          label={t('listenAgain')}
          bg={colors.skyBlueSoft}
          color={colors.skyBlueDark}
          onPress={handleSpeakFull}
          testID="listen-repeat"
        />
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Tap
          sound={false}
          onPress={handleReplayWrite}
          accessibilityLabel={t('replayWriting')}
          testID="autowrite-card"
        >
          <AutoWriteCharacter
            text={writeTarget}
            replayKey={replayKey}
            accentColor={accent.ink}
            height={slateH}
            maxWidth={cardMaxW}
            onComplete={handleWriteComplete}
          />
        </Tap>

        <Tap
          sound={false}
          onPress={imageReady ? handleSpeakFull : handleReplayWrite}
          style={[
            styles.wordPill,
            {
              width: cardMaxW,
              backgroundColor: imageReady ? accent.soft : colors.sunshineSoft,
              borderColor: imageReady ? accent.ring : colors.sunshine,
            },
          ]}
          testID="learn-word-pill"
        >
          <Feather
            name={imageReady ? 'volume-2' : 'edit-3'}
            size={20}
            color={imageReady ? accent.ink : colors.sunshineText}
          />
          <Txt
            key={imageReady ? `label-${puzzle.id}` : 'hint'}
            weight="black"
            size={20}
            color={imageReady ? accent.ink : colors.sunshineText}
            style={{ flex: 1, textAlign: 'center' }}
          >
            {imageReady ? displayLabel : t('watchDrawHint')}
          </Txt>
          <View style={{ width: 20 }} />
        </Tap>

        <View style={[styles.imageStage, { width: cardMaxW, height: imageBoxH, borderColor: imageReady ? accent.ring : 'rgba(114, 188, 232, 0.22)' }]}>
          {imageReady ? (
            <PulsingRevealCard
              puzzle={puzzle}
              numberWord={numberWord || undefined}
              artSize={artSize}
              cardMaxW={cardMaxW}
              accent={accent}
              immediate={isPictureWordSet}
              onPress={handleSpeakFull}
            />
          ) : (
            <View style={styles.waitingDots} pointerEvents="none">
              <Feather name="image" size={34} color="rgba(37, 119, 176, 0.22)" />
            </View>
          )}
        </View>

        {badge ? (
          <Chip
            label={`${badge.emoji} ${t('badgeUnlocked')}: ${hindi ? badge.nameHi : badge.name}`}
            bg={colors.lavenderSoft}
            color={colors.lavenderDark}
          />
        ) : null}

        <BigButton
          label={next ? t('nextLevel') : t('backToLevels')}
          variant="yellow"
          height={64}
          size={22}
          loading={busy}
          disabled={busy}
          onPress={handleNext}
          style={styles.nextBtn}
          testID="learn-next-button"
        />
      </ScrollView>

      <AdBanner reserveSpace style={styles.banner} />
    </SafeFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    zIndex: 20,
    elevation: 6,
  },
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  wordPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 50,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    borderWidth: 2,
    ...shadow,
  },
  imageStage: {
    backgroundColor: colors.card,
    borderRadius: radii.xl,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...shadow,
  },
  waitingDots: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextBtn: {
    width: '100%',
    maxWidth: 420,
  },
  banner: {
    marginTop: 4,
  },
});
