import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { ageGroupConfig } from '../config/ageGroups';
import { AVATARS } from '../data/avatars';
import { useT } from '../hooks/useT';
import { colors, fonts, MIN_TOUCH, radii, spacing } from '../theme/colors';
import type { StringKey } from '../i18n/strings';
import { AGE_GROUPS, type AgeGroup, type ChildProfileInput, type Gender } from '../types/profile';
import { BigButton, Card, Segmented, Tap, Txt } from './ui';

const NICKNAME_MAX = 30;

/** Look and words for each age card. Gameplay itself comes from config/ageGroups.ts. */
const AGE_CARDS: Record<AgeGroup, { title: StringKey; sub: StringKey; bg: string; edge: string }> = {
  '2-4': { title: 'mode.listen_and_learn', sub: 'modeSub.listen_and_learn', bg: colors.mintSoft, edge: colors.mint },
  '4-5': { title: 'mode.easy_puzzle', sub: 'modeSub.easy_puzzle', bg: colors.sunshineSoft, edge: colors.sunshine },
  '5-7': { title: 'mode.advanced_puzzle', sub: 'modeSub.advanced_puzzle', bg: colors.lavenderSoft, edge: colors.lavender },
};

/** Three big, colourful cards: age, emoji and what the child will play. */
function AgePicker({ value, onChange }: { value: AgeGroup | ''; onChange: (v: AgeGroup) => void }) {
  const t = useT();
  return (
    <View style={styles.ages} accessibilityRole="radiogroup">
      {AGE_GROUPS.map((group) => {
        const on = group === value;
        const card = AGE_CARDS[group];
        const label = `${t('ages')} ${group.replace('-', '–')}`;
        return (
          <Tap
            key={group}
            testID={`age-${group}`}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`${label}, ${t(card.title)}`}
            onPress={() => onChange(group)}
            style={[styles.age, { backgroundColor: card.bg, borderColor: on ? colors.sunshineDark : card.bg }, on && styles.ageOn]}
          >
            <View style={[styles.ageEmoji, { backgroundColor: card.edge }]}>
              <Text style={styles.ageEmojiText}>{ageGroupConfig[group].emoji}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight="black" size={20}>{label}</Txt>
              <Txt weight="bold" size={15}>{t(card.title)}</Txt>
              <Txt size={13} color={colors.textMuted}>{t(card.sub)}</Txt>
            </View>
            <View style={[styles.radio, on && styles.radioOn]}>
              {on ? <Feather name="check" size={18} color={colors.white} /> : null}
            </View>
          </Tap>
        );
      })}
    </View>
  );
}

/** Asks for the least we need: a nickname and an age group. Everything else is optional. */
export function ChildProfileForm({ initial, submitLabel, onSubmit }: {
  initial?: ChildProfileInput;
  submitLabel: string;
  onSubmit: (input: ChildProfileInput) => Promise<void>;
}) {
  const t = useT();
  const [nickname, setNickname] = useState(initial?.nickname ?? '');
  const [ageGroup, setAgeGroup] = useState<AgeGroup | ''>(initial?.ageGroup ?? '');
  const [gender, setGender] = useState<Gender | ''>(initial?.gender ?? '');
  const [avatarId, setAvatarId] = useState<string | null>(initial?.avatarId ?? null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const trimmed = nickname.trim();
    if (!trimmed) return setError(t('nicknameRequired'));
    if (!ageGroup) return setError(t('ageRequired'));
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ nickname: trimmed, ageGroup, gender: gender || null, avatarId });
    } catch {
      setError(t('saveFailed'));
      setSaving(false);
    }
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Card style={{ gap: spacing.sm }}>
        <Txt weight="black" size={18}>{t('nickname')}</Txt>
        <TextInput
          testID="nickname"
          value={nickname}
          onChangeText={(v) => { setNickname(v); setError(null); }}
          maxLength={NICKNAME_MAX}
          placeholder={t('nicknamePlaceholder')}
          placeholderTextColor={colors.lockedText}
          accessibilityLabel={t('nickname')}
          autoCorrect={false}
          style={styles.input}
        />
        <Txt size={13} color={colors.textMuted}>{t('nicknameHelp')}</Txt>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Txt weight="black" size={18}>{t('ageGroup')}</Txt>
        <AgePicker value={ageGroup} onChange={(v) => { setAgeGroup(v); setError(null); }} />
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Txt weight="black" size={18}>{t('chooseAvatar')}</Txt>
        <View style={styles.avatars}>
          {AVATARS.map((a) => {
            const on = a.id === avatarId;
            return (
              <Tap
                key={a.id}
                testID={`avatar-${a.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                accessibilityLabel={a.id}
                onPress={() => setAvatarId(on ? null : a.id)}
                style={[styles.avatar, on && styles.avatarOn]}
              >
                <Text style={styles.avatarEmoji}>{a.emoji}</Text>
              </Tap>
            );
          })}
        </View>
      </Card>

      <Card style={{ gap: spacing.sm }}>
        <Txt weight="black" size={18}>{t('genderOptional')}</Txt>
        <Segmented<Gender | ''>
          options={[
            { value: '', label: t('skip') },
            { value: 'girl', label: t('girl') },
            { value: 'boy', label: t('boy') },
            { value: 'other', label: t('otherGender') },
          ]}
          value={gender}
          onChange={setGender}
        />
      </Card>

      {error ? <Txt testID="form-error" weight="bold" size={15} color={colors.candyPinkDark} style={styles.center}>{error}</Txt> : null}
      <BigButton testID="profile-submit" label={submitLabel} height={68} loading={saving} onPress={() => { if (!saving) void submit(); }} />
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: MIN_TOUCH, borderRadius: radii.md, backgroundColor: colors.backgroundAlt, paddingHorizontal: spacing.lg,
    fontFamily: fonts.bold, fontSize: 20, color: colors.textDark,
  },
  avatars: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.sm },
  avatar: {
    width: '23%', aspectRatio: 1, minHeight: MIN_TOUCH, borderRadius: radii.md, backgroundColor: colors.backgroundAlt,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarOn: { backgroundColor: colors.sunshine, borderWidth: 3, borderColor: colors.sunshineDark },
  avatarEmoji: { fontSize: 34, lineHeight: 44 },
  center: { textAlign: 'center' },
  ages: { gap: spacing.sm },
  age: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radii.lg, borderWidth: 3,
    padding: spacing.md, minHeight: 88,
  },
  ageOn: { transform: [{ scale: 1.02 }] },
  ageEmoji: { width: 56, height: 56, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
  ageEmojiText: { fontSize: 30, lineHeight: 40 },
  radio: {
    width: 32, height: 32, borderRadius: radii.full, borderWidth: 3, borderColor: colors.locked,
    backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center',
  },
  radioOn: { backgroundColor: colors.mintDark, borderColor: colors.mintDark },
});
