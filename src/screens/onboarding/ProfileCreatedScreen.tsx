import { Feather } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { AdBanner } from '../../components/AdBanner';
import { Confetti } from '../../components/Confetti';
import { BigButton, SafeFrame, Txt } from '../../components/ui';
import { useAppStore } from '../../context/useAppStore';
import { avatarEmoji } from '../../data/avatars';
import { useT } from '../../hooks/useT';
import { withName } from '../../i18n/strings';
import type { RootProps } from '../../navigation/types';
import { rescheduleReminders, requestNotificationPermission } from '../../services/notifications';
import { SoundService } from '../../services/SoundService';
import { colors, radii, shadow, spacing } from '../../theme/colors';

export function ProfileCreatedScreen({ navigation, route }: RootProps<'ProfileCreated'>) {
  const t = useT();
  const child = useAppStore((s) => s.profiles[route.params.childId]);
  return (
    <SafeFrame style={styles.screen}>
      <View style={styles.content}>
        <View style={styles.avatar}>
          <Text style={styles.emoji}>{avatarEmoji(child?.avatarId ?? null)}</Text>
          <View style={styles.tick}><Feather name="check" size={22} color={colors.white} /></View>
        </View>
        <Txt testID="created-title" weight="black" size={26} style={styles.center}>
          {withName(t('accountCreated'), child?.name ?? '')}
        </Txt>
        <BigButton
          testID="play-now"
          label={t('playNowCta')}
          height={72}
          size={22}
          style={styles.cta}
          onPress={() => {
            void SoundService.unlock();
            // A grown-up has just set this up, so this is the right moment to ask about reminders.
            requestNotificationPermission()
              .then((ok) => (ok ? rescheduleReminders() : undefined))
              .catch(() => undefined);
            navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
          }}
        />
      </View>
      <AdBanner reserveSpace />
      <Confetti />
    </SafeFrame>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.xl },
  avatar: {
    width: 140, height: 140, borderRadius: radii.full, backgroundColor: colors.sunshineSoft,
    alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.white, ...shadow,
  },
  emoji: { fontSize: 76, lineHeight: 96 },
  tick: {
    position: 'absolute', right: 4, bottom: 4, width: 40, height: 40, borderRadius: radii.full, backgroundColor: colors.mintDark,
    alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.white,
  },
  center: { textAlign: 'center', maxWidth: 420 },
  cta: { width: '100%', maxWidth: 420 },
});
