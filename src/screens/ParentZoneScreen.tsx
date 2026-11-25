import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Linking, Modal, StyleSheet, Text, View } from 'react-native';
import {
  isDeviceLockAvailable, isLockAllowed, removeLockPermission, requestLockPermission,
} from '../../modules/device-lock';
import { BigButton, Card, Header, Screen, Segmented, Tap, ToggleRow, Txt } from '../components/ui';
import { dateKey, useActiveProfile, useAppStore, type Language, type PlayLimit } from '../context/useAppStore';
import { configFor } from '../config/ageGroups';
import { avatarEmoji } from '../data/avatars';
import { countStars } from '../data/puzzles';
import { LEGAL_PAGES } from '../constants/gameConfig';
import { useT } from '../hooks/useT';
import {
  cancelReminders, hasNotificationPermission, requestNotificationPermission, rescheduleReminders,
} from '../services/notifications';
import { PLAY_LIMIT_CHOICES } from '../types/game';
import { colors, MIN_TOUCH, radii, spacing } from '../theme/colors';

type Limit = Exclude<PlayLimit, 'none'>;
const DEFAULT_LIMIT: Limit = 30;
const limitLabel = (m: Limit) => (m === 60 ? '1h' : `${m}m`);

function Section({ icon, title, children }: { icon: keyof typeof Feather.glyphMap; title: string; children: ReactNode }) {
  return (
    <Card style={{ gap: spacing.xs }}>
      <View style={styles.sectionHead}>
        <View style={styles.sectionIcon}><Feather name={icon} size={18} color={colors.lavenderDark} /></View>
        <Txt weight="black" size={18}>{title}</Txt>
      </View>
      {children}
    </Card>
  );
}

function ConfirmDialog({ visible, title, body, confirmLabel, onCancel, onConfirm, confirmTestID }: {
  visible: boolean; title: string; body: string; confirmLabel: string;
  onCancel: () => void; onConfirm: () => void; confirmTestID: string;
}) {
  const t = useT();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <Txt weight="black" size={24}>{title}</Txt>
          <Txt size={16} color={colors.textMuted}>{body}</Txt>
          <BigButton label={t('cancel')} variant="white" height={MIN_TOUCH} size={17} onPress={onCancel} />
          <BigButton testID={confirmTestID} label={confirmLabel} variant="pink" height={MIN_TOUCH} size={17} onPress={onConfirm} />
        </View>
      </View>
    </Modal>
  );
}

/** Settings for grown-ups. Opens straight from the Parents tab. */
export function ParentZoneScreen() {
  const t = useT();
  const navigation = useNavigation();
  const profile = useActiveProfile();
  const store = useAppStore();
  const [confirm, setConfirm] = useState<'reset' | 'delete' | null>(null);
  const [lockAllowed, setLockAllowed] = useState(isLockAllowed);
  const [notifyAllowed, setNotifyAllowed] = useState(true);
  // Remembers the last limit chosen, so switching the limit off and on again restores it.
  const [lastLimit, setLastLimit] = useState<Limit>(store.playLimit === 'none' ? DEFAULT_LIMIT : store.playLimit);

  // Android's consent screens are separate, so re-check when the parent comes back from them.
  useEffect(() => {
    const check = () => {
      setLockAllowed(isLockAllowed());
      hasNotificationPermission().then(setNotifyAllowed).catch(() => undefined);
    };
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, []);

  const toggleReminders = async (on: boolean) => {
    store.setReminders(on);
    if (!on) {
      await cancelReminders();
      return;
    }
    const granted = await requestNotificationPermission();
    setNotifyAllowed(granted);
    if (granted) await rescheduleReminders();
  };

  const { solved, curriculum } = profile;
  const minutesToday = profile.today.date === dateKey() ? Math.floor(profile.today.seconds / 60) : 0;
  const limitOn = store.playLimit !== 'none';
  const profiles = Object.values(store.profiles);

  return (
    <Screen edges={['top', 'left', 'right']} header={<Header title={t('parentZone')} sub={t('parentZoneSub')} />}>

      <Card style={styles.childCard}>
        <View style={styles.childRow}>
          <View style={styles.childAvatar}><Text style={styles.childEmoji}>{avatarEmoji(profile.avatarId)}</Text></View>
          <View style={{ flex: 1 }}>
            <Txt weight="black" size={21} numberOfLines={1}>{profile.name}</Txt>
            <Txt size={14} color={colors.textMuted}>
              {profile.ageGroup
                ? `${t('ageGroup')}: ${profile.ageGroup.replace('-', '–')} · ${t(`mode.${configFor(profile.ageGroup).mode}`)}`
                : t(`mode.${configFor(profile.ageGroup).mode}`)}
            </Txt>
          </View>
          <Tap
            testID="edit-child"
            accessibilityLabel={t('editChild')}
            onPress={() => navigation.navigate('ChildProfile', { mode: 'edit', childId: profile.id })}
            style={styles.iconBtn}
          >
            <Feather name="edit-2" size={20} color={colors.textDark} />
          </Tap>
        </View>
        {profiles.length > 1 ? (
          <Segmented
            options={profiles.map((p) => ({ value: p.id, label: p.name }))}
            value={store.activeProfileId ?? ''}
            onChange={store.switchProfile}
          />
        ) : null}
        <View style={styles.stats}>
          {[
            { label: t('statsDone'), value: String(Object.keys(solved).length), bg: colors.skyBlueSoft },
            { label: t('statsStars'), value: String(countStars(solved)), bg: colors.sunshineSoft },
            { label: t('statsToday'), value: `${minutesToday}m`, bg: colors.mintSoft },
          ].map((s) => (
            <View key={s.label} style={[styles.stat, { backgroundColor: s.bg }]}>
              <Txt weight="black" size={20} numberOfLines={1} adjustsFontSizeToFit>{s.value}</Txt>
              <Txt size={12} color={colors.textMuted} style={{ textAlign: 'center' }} numberOfLines={1} adjustsFontSizeToFit>{s.label}</Txt>
            </View>
          ))}
        </View>
        <BigButton
          testID="add-child"
          label={`+ ${t('addChild')}`}
          variant="white"
          height={MIN_TOUCH}
          size={16}
          onPress={() => navigation.navigate('ChildProfile', { mode: 'create' })}
        />
      </Card>

      <Section icon="clock" title={t('dailyLimit')}>
        <ToggleRow
          label={limitOn ? t('limitOn') : t('limitOff')}
          value={limitOn}
          onChange={(on) => store.setPref({ playLimit: on ? lastLimit : 'none' })}
        />
        {limitOn ? (
          <>
            <Segmented<Limit>
              options={PLAY_LIMIT_CHOICES.map((m) => ({ value: m, label: limitLabel(m) }))}
              value={store.playLimit as Limit}
              onChange={(playLimit) => {
                setLastLimit(playLimit);
                store.setPref({ playLimit });
              }}
            />
            {isDeviceLockAvailable ? (
              <ToggleRow
                label={t('lockPhone')}
                value={lockAllowed}
                onChange={(on) => {
                  if (on) requestLockPermission(t('lockPhoneSub'));
                  else {
                    removeLockPermission();
                    setLockAllowed(false);
                  }
                }}
              />
            ) : null}
          </>
        ) : null}
      </Section>

      <Section icon="bell" title={t('reminders')}>
        <ToggleRow
          label={t('reminders')}
          sub={t('remindersSub')}
          value={store.reminders}
          onChange={(on) => { toggleReminders(on).catch(() => undefined); }}
        />
        {store.reminders && !notifyAllowed ? (
          <Tap testID="open-settings" accessibilityLabel={t('remindersBlocked')} onPress={() => { void Linking.openSettings(); }} style={styles.blocked}>
            <Feather name="alert-circle" size={18} color={colors.candyPinkDark} />
            <Txt size={13} color={colors.candyPinkDark} style={{ flex: 1 }}>{t('remindersBlocked')}</Txt>
          </Tap>
        ) : null}
      </Section>

      <Section icon="volume-2" title={t('soundAndLanguage')}>
        <Segmented<Language>
          options={[{ value: 'en', label: 'English' }, { value: 'hi', label: 'हिंदी' }]}
          value={store.language}
          onChange={(language) => store.setPref({ language })}
        />
        <ToggleRow label={t('soundEffects')} value={store.sfx} onChange={(sfx) => store.setPref({ sfx })} />
        <ToggleRow label={t('backgroundMusic')} value={store.music} onChange={(music) => store.setPref({ music })} />
        <ToggleRow label={t('voiceInstructions')} value={store.voice} onChange={(voice) => store.setPref({ voice })} />
      </Section>

      <Section icon="book-open" title={t('curriculum')}>
        <ToggleRow label={t('hindiAksharmala')} value={curriculum.hindi} onChange={(v) => store.setCurriculum({ hindi: v })} />
        <ToggleRow label={t('englishPhonics')} value={curriculum.phonics} onChange={(v) => store.setCurriculum({ phonics: v })} />
        <ToggleRow label={t('numberCounting')} value={curriculum.counting} onChange={(v) => store.setCurriculum({ counting: v })} />
      </Section>

      {isDeviceLockAvailable ? (
        <Section icon="shield" title={t('childSafety')}>
          <ToggleRow label={t('pinApp')} sub={t('pinAppSub')} value={store.pinned} onChange={(pinned) => store.setPref({ pinned })} />
          <ToggleRow label={t('fullscreen')} sub={t('fullscreenSub')} value={store.fullscreen} onChange={(fullscreen) => store.setPref({ fullscreen })} />
        </Section>
      ) : null}

      <View style={styles.danger}>
        <Tap testID="reset" accessibilityLabel={t('reset')} onPress={() => setConfirm('reset')} style={styles.dangerBtn}>
          <Feather name="rotate-ccw" size={18} color={colors.candyPinkDark} />
          <Txt weight="bold" size={15} color={colors.candyPinkDark}>{t('reset')}</Txt>
        </Tap>
        <Tap testID="delete-child" accessibilityLabel={t('deleteChild')} onPress={() => setConfirm('delete')} style={styles.dangerBtn}>
          <Feather name="trash-2" size={18} color={colors.candyPinkDark} />
          <Txt weight="bold" size={15} color={colors.candyPinkDark}>{t('deleteChild')}</Txt>
        </Tap>
      </View>

      <View style={styles.legal}>
        {([
          ['privacy', 'privacyPolicy', 'shield'],
          ['terms', 'termsOfUse', 'file-text'],
          ['childSafety', 'childSafetyPage', 'heart'],
          ['deleteData', 'deleteMyData', 'trash'],
        ] as const).map(([page, label, icon]) => (
          <Tap
            key={page}
            testID={`legal-${page}`}
            accessibilityRole="link"
            accessibilityLabel={t(label)}
            onPress={() => { Linking.openURL(LEGAL_PAGES[page]).catch(() => undefined); }}
            style={styles.legalRow}
          >
            <Feather name={icon} size={18} color={colors.textMuted} />
            <Txt weight="bold" size={15} color={colors.textMuted} style={{ flex: 1 }}>{t(label)}</Txt>
            <Feather name="external-link" size={16} color={colors.textMuted} />
          </Tap>
        ))}
      </View>

      <ConfirmDialog
        visible={confirm === 'reset'}
        title={t('resetConfirm')}
        body={`${profile.name}: ${t('resetBody')}`}
        confirmLabel={t('resetYes')}
        confirmTestID="reset-yes"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          store.resetProgress();
          setConfirm(null);
        }}
      />
      <ConfirmDialog
        visible={confirm === 'delete'}
        title={t('deleteConfirm')}
        body={`${profile.name}: ${t('deleteBody')}`}
        confirmLabel={t('deleteYes')}
        confirmTestID="delete-yes"
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          setConfirm(null);
          void store.deleteChild(profile.id).then(() => {
            if (Object.keys(useAppStore.getState().profiles).length === 0) {
              navigation.reset({ index: 0, routes: [{ name: 'ChildProfile', params: { mode: 'create' } }] });
            }
          });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  sectionIcon: {
    width: 34, height: 34, borderRadius: radii.full, backgroundColor: colors.lavenderSoft, alignItems: 'center', justifyContent: 'center',
  },
  childCard: { gap: spacing.md },
  childRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  childAvatar: {
    width: 64, height: 64, borderRadius: radii.full, backgroundColor: colors.sunshineSoft, alignItems: 'center', justifyContent: 'center',
  },
  childEmoji: { fontSize: 36, lineHeight: 46 },
  iconBtn: {
    width: 48, height: 48, borderRadius: radii.full, backgroundColor: colors.backgroundAlt, alignItems: 'center', justifyContent: 'center',
  },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, borderRadius: radii.md, padding: spacing.sm, alignItems: 'center', justifyContent: 'center', minHeight: 70 },
  danger: { gap: spacing.sm },
  legal: { backgroundColor: colors.card, borderRadius: radii.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
  legalRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52 },
  blocked: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.candyPinkSoft,
    borderRadius: radii.md, padding: spacing.md,
  },
  dangerBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, minHeight: MIN_TOUCH,
    borderRadius: radii.lg, borderWidth: 2, borderColor: colors.candyPinkSoft, backgroundColor: colors.white,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(30,42,59,0.5)', alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  dialog: { width: '100%', maxWidth: 380, backgroundColor: colors.card, borderRadius: radii.xl, padding: spacing.xl, gap: spacing.md },
});
