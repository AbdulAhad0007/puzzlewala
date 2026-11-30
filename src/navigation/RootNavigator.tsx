import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ChildProfileScreen } from '../screens/onboarding/ChildProfileScreen';
import { ProfileCreatedScreen } from '../screens/onboarding/ProfileCreatedScreen';
import { GrandCelebrationScreen } from '../screens/GrandCelebrationScreen';
import { PuzzleCompletionScreen } from '../screens/PuzzleCompletionScreen';
import { PuzzleGameplayScreen } from '../screens/PuzzleGameplayScreen';
import { SplashScreen } from '../screens/SplashScreen';
import { MainTabs } from './MainTabs';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="Splash" component={SplashScreen} options={{ animation: 'fade' }} />
      <Stack.Screen name="ChildProfile" component={ChildProfileScreen} />
      <Stack.Screen name="ProfileCreated" component={ProfileCreatedScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="MainTabs" component={MainTabs} options={{ animation: 'fade' }} />
      {/* Swiping back would fight with dragging pieces. */}
      <Stack.Screen name="PuzzleGameplay" component={PuzzleGameplayScreen} options={{ gestureEnabled: false }} />
      <Stack.Screen name="PuzzleCompletion" component={PuzzleCompletionScreen} options={{ animation: 'fade', gestureEnabled: false }} />
      <Stack.Screen name="GrandCelebration" component={GrandCelebrationScreen} options={{ animation: 'fade', gestureEnabled: false }} />
    </Stack.Navigator>
  );
}
