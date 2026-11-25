import { Feather } from '@expo/vector-icons';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { StackActions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StyleSheet, View } from 'react-native';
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
  return (
    <View style={styles.dock}>
      {/* One persistent anchored banner above the tab bar keeps ads visible on every browse page without scroll or reload flicker. */}
      <AdBanner reserveSpace style={styles.banner} />
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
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
              <View style={[styles.pill, on && { backgroundColor: tab.soft }]}>
                <Feather name={tab.icon} size={24} color={on ? tab.tint : colors.lockedText} />
              </View>
              <Txt weight={on ? 'black' : 'bold'} size={12} color={on ? tab.tint : colors.lockedText} numberOfLines={1}>
                {t(tab.label)}
              </Txt>
            </Tap>
          );
        })}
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
    flexDirection: 'row', backgroundColor: colors.card, paddingTop: 6, paddingHorizontal: 8,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 54 },
  pill: { width: 60, height: 34, borderRadius: radii.full, alignItems: 'center', justifyContent: 'center' },
});
