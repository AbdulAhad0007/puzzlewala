/** The three learning age groups. Each one has its own game mode, see config/ageGroups.ts. */
export type AgeGroup = '2-4' | '4-5' | '5-7';
export type Gender = 'girl' | 'boy' | 'other';

export const AGE_GROUPS: readonly AgeGroup[] = ['2-4', '4-5', '5-7'];

/**
 * Profiles saved before the three-group update used '3-4' and '5-6'. They are read as the
 * closest new group, so existing children keep their progress and get a valid mode.
 */
const LEGACY_AGE_GROUPS: Record<string, AgeGroup> = { '3-4': '2-4', '5-6': '5-7' };

export function normalizeAgeGroup(raw: string | null | undefined): AgeGroup | null {
  if (!raw) return null;
  if ((AGE_GROUPS as readonly string[]).includes(raw)) return raw as AgeGroup;
  return LEGACY_AGE_GROUPS[raw] ?? null;
}

export interface ChildProfileRecord {
  id: string;
  displayId: string;
  nickname: string;
  gender: Gender | null;
  dateOfBirth: string | null;
  ageGroup: AgeGroup | null;
  avatarId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChildProfileInput {
  nickname: string;
  gender: Gender | null;
  ageGroup: AgeGroup;
  avatarId: string | null;
}
