import type { CompositeScreenProps, NavigatorScreenParams } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { SetId } from '../data/puzzles';
import type { AgeGroup } from '../types/profile';

/** Screens reachable inside the Home and Puzzles tabs, so the bottom bar stays visible on them. */
export type BrowseStackParamList = {
  HomeMain: undefined;
  PuzzlesMain: undefined;
  AlphabetLevels: undefined;
  Numbers: undefined;
  PuzzleSet: { setId: SetId };
};

export type TabParamList = {
  Home: NavigatorScreenParams<BrowseStackParamList> | undefined;
  Puzzles: NavigatorScreenParams<BrowseStackParamList> | undefined;
  Badges: undefined;
  Parents: undefined;
};

export type RootStackParamList = {
  Splash: undefined;
  ChildProfile: { mode: 'create' | 'edit'; childId?: string };
  ProfileCreated: { childId: string };
  MainTabs: NavigatorScreenParams<TabParamList> | undefined;
  /** `fresh` ignores any saved session for this puzzle (Play Again). */
  PuzzleGameplay: { puzzleId: string; fresh?: boolean };
  PuzzleCompletion: { puzzleId: string; stars: number; coins: number; badgeId?: string };
  GrandCelebration: { completedGroup: AgeGroup };
};

export type RootProps<T extends keyof RootStackParamList> = NativeStackScreenProps<RootStackParamList, T>;

export type BrowseProps<T extends keyof BrowseStackParamList> = CompositeScreenProps<
  NativeStackScreenProps<BrowseStackParamList, T>,
  NativeStackScreenProps<RootStackParamList>
>;

declare global {
  namespace ReactNavigation {
    interface RootParamList extends RootStackParamList, Omit<BrowseStackParamList, 'HomeMain' | 'PuzzlesMain'> {}
  }
}
