import { Feather } from '@expo/vector-icons';
import { useRef, type ReactNode } from 'react';
import {
  ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View,
  type Insets, type PressableProps, type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SoundService } from '../services/SoundService';
import { colors, fonts, MIN_TOUCH, radii, shadow, spacing } from '../theme/colors';

type Weight = keyof typeof fonts;
type Edge = 'top' | 'left' | 'right' | 'bottom';

const DEVANAGARI_RE = /[\u0900-\u097F]/;

function hasDevanagari(node: ReactNode): boolean {
  if (typeof node === 'string') return DEVANAGARI_RE.test(node);
  if (Array.isArray(node)) return node.some(hasDevanagari);
  return false;
}

const FONT_WEIGHTS: Record<Weight, TextStyle['fontWeight']> = {
  regular: '400',
  medium: '600',
  bold: '700',
  black: '800',
};

export function Txt({ weight = 'medium', size = 16, color = colors.textDark, style, children, ...rest }:
  TextProps & { weight?: Weight; size?: number; color?: string }) {
  // Baloo 2 only ships Latin glyphs; letting Android fall back cleanly with native fontWeight avoids
  // truncated/mismeasured Devanagari runs (e.g. inside flex pills).
  const isHindi = hasDevanagari(children);
  const base: TextStyle = isHindi
    ? { fontWeight: FONT_WEIGHTS[weight], fontSize: size, color, lineHeight: size * 1.48 }
    : { fontFamily: fonts[weight], fontSize: size, color, lineHeight: size * 1.45 };
  return <Text maxFontSizeMultiplier={1.3} {...rest} style={[base, style]}>{children}</Text>;
}

/**
 * Synchronous safe-area wrapper using cached insets from SafeAreaProvider.
 * Avoids the 1-2 frame downward layout jump caused by native SafeAreaView measuring asynchronously
 * when pushing a new screen on Android edge-to-edge.
 */
export function SafeFrame({ children, edges = ['top', 'left', 'right', 'bottom'], style }: {
  children: ReactNode; edges?: readonly Edge[]; style?: StyleProp<ViewStyle>;
}) {
  const insets = useSafeAreaInsets();
  const edgePad: ViewStyle = {
    paddingTop: edges.includes('top') ? insets.top : 0,
    paddingBottom: edges.includes('bottom') ? insets.bottom : 0,
    paddingLeft: edges.includes('left') ? insets.left : 0,
    paddingRight: edges.includes('right') ? insets.right : 0,
  };
  return <View style={[styles.screen, edgePad, style]}>{children}</View>;
}

/** A press that always gives sound and touch feedback, with generous hit retention for small fingers. */
export function Tap({ onPress, style, sound = true, hitSlop, disabled, children, ...rest }:
  Omit<PressableProps, 'style' | 'children'> & {
    style?: StyleProp<ViewStyle>; sound?: boolean; hitSlop?: number | Insets; children: ReactNode;
  }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={hitSlop}
      pressRetentionOffset={{ top: 20, bottom: 20, left: 20, right: 20 }}
      {...rest}
      onPress={(e) => {
        if (disabled) return;
        if (sound) SoundService.play('tap');
        SoundService.haptic();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        style,
        disabled && { opacity: 0.6 },
        pressed && !disabled && { opacity: 0.86, transform: [{ scale: 0.97 }] },
      ]}
    >
      {children}
    </Pressable>
  );
}

const DOUBLE_TAP_MS = 800;

const VARIANTS = {
  yellow: { bg: colors.sunshine, edge: colors.sunshineDark, text: colors.textDark },
  blue: { bg: colors.skyBlue, edge: colors.skyBlueDark, text: colors.textDark },
  pink: { bg: colors.candyPink, edge: colors.candyPinkDark, text: colors.textDark },
  white: { bg: colors.white, edge: colors.locked, text: colors.textDark },
} as const;

export function BigButton({
  label, variant = 'yellow', onPress, style, height = 64, size = 20, testID, loading = false, disabled = false,
}: {
  label: string; variant?: keyof typeof VARIANTS; onPress: () => void;
  style?: StyleProp<ViewStyle>; height?: number; size?: number; testID?: string; loading?: boolean; disabled?: boolean;
}) {
  const v = VARIANTS[variant];
  const lastPress = useRef(0);
  const isDisabled = disabled || loading;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      pressRetentionOffset={{ top: 20, bottom: 20, left: 20, right: 20 }}
      onPress={() => {
        if (isDisabled) return;
        // A second tap from an excited finger must not open the next screen twice.
        const now = Date.now();
        if (now - lastPress.current < DOUBLE_TAP_MS) return;
        lastPress.current = now;
        SoundService.play('tap');
        SoundService.haptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.big,
        { backgroundColor: v.bg, borderBottomColor: v.edge, minHeight: height },
        variant === 'white' && styles.bigWhite,
        pressed && !isDisabled && styles.bigPressed,
        isDisabled && { opacity: 0.7 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={v.text} />
      ) : (
        <Txt weight="black" size={size} color={v.text} numberOfLines={1} adjustsFontSizeToFit style={{ textAlign: 'center' }}>
          {label}
        </Txt>
      )}
    </Pressable>
  );
}

export function RoundButton({
  icon, onPress, label, bg = colors.white, color = colors.textDark, size = MIN_TOUCH, testID,
}: {
  icon: keyof typeof Feather.glyphMap; onPress: () => void; label: string; bg?: string; color?: string; size?: number; testID?: string;
}) {
  return (
    <Tap
      testID={testID}
      onPress={onPress}
      hitSlop={14}
      accessibilityLabel={label}
      style={[
        styles.round,
        { width: size, height: size, backgroundColor: bg },
        bg === colors.white ? styles.roundLight : styles.roundTinted,
      ]}
    >
      <Feather name={icon} size={Math.round(size * 0.46)} color={color} />
    </Tap>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ProgressBar({ value, color = colors.mintDark, track = colors.backgroundAlt }: {
  value: number; color?: string; track?: string;
}) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <View
      style={[styles.track, { backgroundColor: track }]}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: percent }}
    >
      <View style={[styles.fill, { width: `${percent}%`, backgroundColor: color }]} />
    </View>
  );
}

export function Stars({ count, size = 16 }: { count: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }} accessibilityLabel={`${count} of 3 stars`}>
      {[1, 2, 3].map((i) => (
        <Text key={i} style={{ fontSize: size, opacity: i <= count ? 1 : 0.22 }}>⭐</Text>
      ))}
    </View>
  );
}

export function Chip({ label, bg, color = colors.textDark }: { label: string; bg: string; color?: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Txt weight="bold" size={14} color={color}>{label}</Txt>
    </View>
  );
}

export function ToggleRow({ label, sub, icon, value, onChange }: {
  label: string; sub?: string; icon?: keyof typeof Feather.glyphMap; value: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <View style={styles.toggle}>
      {icon ? (
        <View style={styles.toggleIcon}><Feather name={icon} size={22} color={colors.skyBlueDark} /></View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Txt weight="bold" size={17}>{label}</Txt>
        {sub ? <Txt size={13} color={colors.textMuted}>{sub}</Txt> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={(v) => {
          SoundService.play('tap');
          SoundService.haptic();
          onChange(v);
        }}
        trackColor={{ true: colors.mintDark, false: colors.locked }}
        thumbColor={colors.white}
      />
    </View>
  );
}

/** A row of mutually exclusive choices. Used for language, age, play limit and profile. */
export function Segmented<T extends string | number>({ options, value, onChange }: {
  options: { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <View style={styles.segments} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Tap
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            style={[styles.segment, on && styles.segmentOn]}
          >
            <Txt weight="bold" size={15} color={on ? colors.textDark : colors.textMuted} numberOfLines={1}>{o.label}</Txt>
          </Tap>
        );
      })}
    </View>
  );
}

/** Standard screen frame with optional sticky header and pinned bottom footer. */
export function Screen({
  children, scroll = true, footerSpace = 0, edges = ['top', 'left', 'right', 'bottom'], header, footer,
}: {
  children: ReactNode; scroll?: boolean; footerSpace?: number; edges?: readonly Edge[]; header?: ReactNode; footer?: ReactNode;
}) {
  return (
    <SafeFrame edges={edges}>
      {header ? <View style={styles.stickyHeader}>{header}</View> : null}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            styles.scroll,
            header ? styles.scrollAfterHeader : null,
            { paddingBottom: spacing.xl + footerSpace },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{children}</View>
      )}
      {footer}
    </SafeFrame>
  );
}

export function Header({ title, sub, onBack }: { title: string; sub?: string; onBack?: () => void }) {
  return (
    <View style={styles.header}>
      {onBack ? <RoundButton icon="arrow-left" label="Back" onPress={onBack} testID="header-back" /> : null}
      <View style={{ flex: 1 }}>
        <Txt weight="black" size={26} numberOfLines={1} adjustsFontSizeToFit>{title}</Txt>
        {sub ? <Txt size={15} color={colors.textMuted} numberOfLines={1}>{sub}</Txt> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  big: {
    borderRadius: radii.lg, borderBottomWidth: 5, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: spacing.xl, paddingVertical: spacing.sm, ...shadow,
  },
  bigWhite: {
    borderWidth: 1.5, borderColor: colors.locked,
  },
  bigPressed: {
    opacity: 0.92,
    transform: [{ translateY: 2 }],
  },
  round: {
    borderRadius: radii.full, alignItems: 'center', justifyContent: 'center', ...shadow,
  },
  roundLight: {
    borderWidth: 1.5, borderColor: 'rgba(37, 119, 176, 0.12)', borderBottomWidth: 3, borderBottomColor: colors.locked,
  },
  roundTinted: {
    borderBottomWidth: 3, borderBottomColor: 'rgba(30, 42, 59, 0.16)',
  },
  card: {
    backgroundColor: colors.card, borderRadius: radii.lg, padding: spacing.lg,
    borderWidth: 1, borderColor: 'rgba(37, 119, 176, 0.08)', ...shadow,
  },
  track: { height: 12, borderRadius: radii.full, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radii.full },
  chip: { paddingHorizontal: spacing.md, paddingVertical: 3, borderRadius: radii.full, alignSelf: 'flex-start' },
  toggle: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH + 8, gap: spacing.md },
  toggleIcon: {
    width: 44, height: 44, borderRadius: radii.md, backgroundColor: colors.skyBlueSoft, alignItems: 'center', justifyContent: 'center',
  },
  segments: { flexDirection: 'row', gap: spacing.sm, backgroundColor: colors.backgroundAlt, borderRadius: radii.lg, padding: spacing.xs },
  segment: {
    flex: 1, minHeight: MIN_TOUCH, borderRadius: radii.md + 4, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs,
  },
  segmentOn: { backgroundColor: colors.sunshine, ...shadow },
  screen: { flex: 1, backgroundColor: colors.background },
  stickyHeader: {
    paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm,
    backgroundColor: colors.background, zIndex: 20, elevation: 4,
    borderBottomWidth: 1, borderBottomColor: 'rgba(37, 119, 176, 0.08)',
  },
  scroll: { padding: spacing.lg, gap: spacing.lg },
  scrollAfterHeader: { paddingTop: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
