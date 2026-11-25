import {
  Baloo2_400Regular, Baloo2_600SemiBold, Baloo2_700Bold, Baloo2_800ExtraBold, useFonts,
} from '@expo-google-fonts/baloo-2';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import * as NativeSplash from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { AdBlockOverlay, useAdBlockStatus } from './src/components/AdBlockGate';
import { PlayLimitOverlay } from './src/components/PlayLimitOverlay';
import { Txt } from './src/components/ui';
import { useAppStore } from './src/context/useAppStore';
import { useKioskMode } from './src/hooks/useKioskMode';
import { useReminders } from './src/hooks/useReminders';
import { usePlaytimeTracker } from './src/hooks/usePlaytime';
import { RootNavigator } from './src/navigation/RootNavigator';
import { initAds } from './src/services/ads';
import { colors } from './src/theme/colors';

// The system splash stays up until the app is ready, so the child sees one start screen, not two.
NativeSplash.preventAutoHideAsync().catch(() => undefined);
NativeSplash.setOptions({ duration: 300, fade: true });

const navTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.background } };

/** Loads saved device state, then local profiles. Runs once. */
function useAppLoaded() {
  const loaded = useAppStore((s) => s.loaded);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const boot = () => {
      useAppStore.getState().bootstrap().catch((e) => {
        console.error('Could not open local storage:', e);
        setFailed(true);
      });
    };
    if (useAppStore.persist.hasHydrated()) boot();
    else return useAppStore.persist.onFinishHydration(boot);
  }, []);
  return { loaded, failed };
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    Baloo2_400Regular, Baloo2_600SemiBold, Baloo2_700Bold, Baloo2_800ExtraBold,
  });
  const { loaded, failed } = useAppLoaded();
  usePlaytimeTracker();
  useKioskMode();
  useReminders(loaded);
  // Check in background so a slow network probe never stalls the splash screen for 5 seconds.
  const adBlock = useAdBlockStatus();

  // A font failure falls back to system fonts rather than leaving the child on a blank screen.
  const ready = (fontsLoaded || fontError) && loaded;

  useEffect(() => {
    if (ready || failed) NativeSplash.hide();
  }, [ready, failed]);

  // Child-directed settings are applied before the first ad is ever requested.
  useEffect(() => {
    void initAds();
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="dark" />
        {ready ? (
          <View style={styles.root}>
            <NavigationContainer theme={navTheme}>
              <RootNavigator />
            </NavigationContainer>
            <PlayLimitOverlay />
            {adBlock.blocked ? <AdBlockOverlay checking={adBlock.checking} onRetry={adBlock.check} /> : null}
          </View>
        ) : failed ? (
          <View style={styles.message}>
            <Txt weight="bold" size={18} style={{ textAlign: 'center' }}>
              Something went wrong opening the game. Please close it and try again.
            </Txt>
          </View>
        ) : (
          // Hidden behind the system splash while loading.
          <View style={styles.root} />
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  message: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
