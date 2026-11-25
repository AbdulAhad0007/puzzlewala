import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { useT } from '../hooks/useT';
import { adBlockCheckEnabled, detectAdBlock, type AdBlockStatus } from '../services/adBlockDetector';
import { colors, radii, spacing } from '../theme/colors';
import { Mascot } from './Mascot';
import { BigButton, Txt } from './ui';

/** While blocked, check again this often, so turning the blocker off unlocks the app by itself. */
const RECHECK_BLOCKED_MS = 6000;

const supported = Platform.OS !== 'web' && adBlockCheckEnabled;

/**
 * Runs the ad-block check at launch and whenever the app comes back to the foreground.
 * `checked` turns true after the first result, so the app can keep its splash up until then.
 */
export function useAdBlockStatus() {
  const [status, setStatus] = useState<AdBlockStatus>(supported ? 'unknown' : 'clear');
  const [checked, setChecked] = useState(!supported);
  const [checking, setChecking] = useState(false);
  const running = useRef(false);

  // State changes only after the network answers, never synchronously inside an effect.
  const runCheck = useCallback(() => {
    if (!supported || running.current) return;
    running.current = true;
    detectAdBlock()
      .catch((): AdBlockStatus => 'unknown')
      .then((result) => {
        setStatus(result);
        setChecked(true);
      })
      .finally(() => {
        running.current = false;
        setChecking(false);
      });
  }, []);

  /** The Try Again button: shows "Checking…" while it runs. */
  const check = useCallback(() => {
    if (!supported) return;
    setChecking(true);
    runCheck();
  }, [runCheck]);

  useEffect(() => {
    if (!supported) return;
    runCheck();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') runCheck();
    });
    return () => sub.remove();
  }, [runCheck]);

  useEffect(() => {
    if (status !== 'blocked') return;
    const timer = setInterval(runCheck, RECHECK_BLOCKED_MS);
    return () => clearInterval(timer);
  }, [status, runCheck]);

  return { blocked: status === 'blocked', checked, checking, check };
}

function openNetworkSettings() {
  // Private DNS and VPN live under the network settings on Android.
  if (Platform.OS === 'android') {
    Linking.sendIntent('android.settings.WIRELESS_SETTINGS').catch(() => Linking.openSettings().catch(() => undefined));
  } else {
    Linking.openSettings().catch(() => undefined);
  }
}

/** Covers the whole app while an ad blocker is on. Disappears on its own once it is off. */
export function AdBlockOverlay({ checking, onRetry }: { checking: boolean; onRetry: () => void }) {
  const t = useT();

  // The back button must not be a way around the screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  return (
    <View style={styles.cover} testID="adblock-overlay" accessibilityViewIsModal>
      <View style={styles.card}>
        <Mascot size={96} />
        <Text style={styles.icon}>🚫</Text>
        <Txt weight="black" size={26} style={styles.center}>{t('adBlockTitle')}</Txt>
        <Txt size={16} color={colors.textMuted} style={styles.center}>{t('adBlockBody')}</Txt>
        <BigButton
          testID="adblock-retry"
          label={checking ? t('adBlockChecking') : t('adBlockRetry')}
          height={60}
          size={18}
          disabled={checking}
          style={styles.button}
          onPress={onRetry}
        />
        <BigButton label={t('adBlockSettings')} variant="white" height={56} size={16} style={styles.button} onPress={openNetworkSettings} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {
    ...StyleSheet.absoluteFill, backgroundColor: colors.candyPinkSoft, alignItems: 'center', justifyContent: 'center',
    padding: spacing.xl, zIndex: 2000, elevation: 2000,
  },
  card: {
    backgroundColor: colors.card, borderRadius: radii.xl, padding: spacing.xl, alignItems: 'center', gap: spacing.md,
    width: '100%', maxWidth: 420,
  },
  icon: { fontSize: 40, lineHeight: 52, marginTop: -spacing.md },
  center: { textAlign: 'center' },
  button: { alignSelf: 'stretch' },
});
