import { Feather } from '@expo/vector-icons';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { StackActions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  interpolateColor, useAnimatedStyle, useSharedValue, withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AdBanner } from '../components/AdBanner';
import { Tap, Txt } from '../components/ui';
import { useT } from '../hooks/useT';
import type { StringKey } from '../i18n/strings';
import { AlphabetLevelsScreen } from '../screens/AlphabetLevelsScreen';
import { BadgesScreen } from '../screens/BadgesScreen';
import { CategoriesScreen } from '../screens/CategoriesScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { NumbersCategoryScreen } from '../screens/NumbersCategoryScreen';
import { ParentZoneScreen } from '../screens/ParentZoneScreen';
import { PuzzleSetScreen } from '../screens/PuzzleSetScreen';
import { colors, radii, shadow } from '../theme/colors';
import type { BrowseStackParamList, TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<BrowseStackParamList>();

const TABS: Record<keyof TabParamList, { icon: keyof typeof Feather.glyphMap; label: StringKey; tint: string; soft: string }> = {
  Home: { icon: 'home', label: 'tabHome', tint: colors.skyBlueDark, soft: colors.skyBlueSoft },
  Puzzles: { icon: 'grid', label: 'tabPuzzles', tint: colors.candyPinkDark, soft: colors.candyPinkSoft },
  Badges: { icon: 'award', label: 'tabBadges', tint: colors.sunshineText, soft: colors.sunshineSoft },
  Parents: { icon: 'user', label: 'tabParents', tint: colors.lavenderDark, soft: colors.lavenderSoft },
};

const stackOptions = { headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: colors.background } } as const;

// Category screens live inside the tab, so the navigation bar stays on screen while browsing.
function HomeStack() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="HomeMain" component={HomeScreen} />
      <Stack.Screen name="AlphabetLevels" component={AlphabetLevelsScreen} />
      <Stack.Screen name="Numbers" component={NumbersCategoryScreen} />
      <Stack.Screen name="PuzzleSet" component={PuzzleSetScreen} />
    </Stack.Navigator>
  );
}

function PuzzlesStack() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="PuzzlesMain" component={CategoriesScreen} />
      <Stack.Screen name="PuzzleSet" component={PuzzleSetScreen} />
    </Stack.Navigator>
  );
}

function NavBar({ state, navigation }: BottomTabBarProps) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [rowWidth, setRowWidth] = useState(0);
  const tabCount = state.routes.length;
  const slotWidth = tabCount > 0 ? rowWidth / tabCount : 0;

  const activeProgress = useSharedValue(state.index);
  useEffect(() => {
    activeProgress.value = withSpring(state.index, { damping: 20, stiffness: 240, mass: 0.75 });
  }, [state.index, activeProgress]);

  const softPalette = useMemo(
    () => state.routes.map((r) => TABS[r.name as keyof TabParamList].soft),
    [state.routes],
  );
  const inputRange = useMemo(() => state.routes.map((_, i) => i), [state.routes]);

  const highlightStyle = useAnimatedStyle(() => {
    const bg = inputRange.length >= 2
      ? interpolateColor(activeProgress.value, inputRange, softPalette)
      : (softPalette[0] ?? colors.skyBlueSoft);
    return {
      opacity: slotWidth > 0 ? 1 : 0,
      width: Math.max(0, slotWidth - 8),
      backgroundColor: bg,
      transform: [{ translateX: activeProgress.value * slotWidth + 4 }],
    };
  });

  return (
    <View style={styles.dock}>
      {/* One persistent anchored banner above the tab bar keeps ads visible on every browse page without scroll or reload flicker. */}
      <AdBanner reserveSpace style={styles.banner} />
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
        <View
          style={styles.tabsRow}
          onLayout={(e) => {
            const w = e.nativeEvent.layout.width;
            setRowWidth((prev) => (prev === w ? prev : w));
          }}
        >
          <Animated.View pointerEvents="none" style={[styles.highlighter, highlightStyle]} />
          {state.routes.map((route, index) => {
            const on = state.index === index;
            const tab = TABS[route.name as keyof TabParamList];
            return (
              <Tap
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                accessibilityLabel={t(tab.label)}
                testID={`tab-${route.name}`}
                onPress={() => {
                  if (!on) navigation.navigate(route.name);
                  // Tapping the open tab again goes back to its first screen.
                  else if (route.state?.key && (route.state.index ?? 0) > 0) {
                    navigation.dispatch({ ...StackActions.popToTop(), target: route.state.key });
                  }
                }}
                style={styles.tab}
              >
                <View style={styles.pill}>
                  <Feather name={tab.icon} size={23} color={on ? tab.tint : colors.lockedText} />
                </View>
                <Txt weight={on ? 'black' : 'bold'} size={12} color={on ? tab.tint : colors.lockedText} numberOfLines={1}>
                  {t(tab.label)}
                </Txt>
              </Tap>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <NavBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tab.Screen name="Home" component={HomeStack} />
      <Tab.Screen name="Puzzles" component={PuzzlesStack} />
      <Tab.Screen name="Badges" component={BadgesScreen} />
      <Tab.Screen name="Parents" component={ParentZoneScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  dock: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderTopWidth: 1,
    borderTopColor: 'rgba(37, 119, 176, 0.08)',
    ...shadow,
  },
  banner: {
    paddingTop: 4,
    backgroundColor: colors.card,
  },
  bar: {
    backgroundColor: colors.card,
    paddingTop: 6,
    paddingHorizontal: 8,
  },
  tabsRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  highlighter: {
    position: 'absolute',
    left: 0,
    top: 2,
    bottom: 2,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(37, 119, 176, 0.1)',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 54,
    paddingVertical: 4,
    borderRadius: 20,
    overflow: 'hidden',
  },
  pill: { height: 28, alignItems: 'center', justifyContent: 'center' },
});
