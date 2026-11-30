import { Platform } from 'react-native';

export interface SpeechVoiceInfo {
  identifier: string;
  language: string;
  quality?: string;
}

export const APP_SPEECH_RATE = 0.84;
export const APP_SPEECH_PITCH = 1.05;

// Warm Indian female voice identifiers on Google Android TTS (ena/enc/ene, hia/hic/hie) and iOS (Lekha/Veena/Isha).
const PREFERRED_INDIAN_FEMALE = /\b(lekha|veena|isha|ananya|neerja|aditi|kajal|raveena|priya)\b|-(ena|enc|ene|hia|hic|hie)-/i;
const MALE_VOICE_HINT = /\b(rishi|prabhat|madhur|neil)\b|-(end|enf|hid|hif)-/i;

export function normalizeLangTag(lang: string): string {
  return lang.replace(/_/g, '-').toLowerCase();
}

function variantSlot(identifier: string): string | null {
  const m = identifier.toLowerCase().match(/-(?:en|hi)([a-f])(?:-|$)/);
  return m ? m[1] : null;
}

function scoreVoice(v: SpeechVoiceInfo, want: string, wantPrimary: string, preferredSlot: string | null): number {
  const vLang = normalizeLangTag(v.language || '');
  const [vPrimary, vRegion = ''] = vLang.split('-');
  if (vPrimary !== wantPrimary) return -1;

  const id = v.identifier || '';
  let score = 1;
  if (vLang === want) score += 20;
  else if (vRegion === 'in') score += 16;
  if (!id.toLowerCase().includes('network')) score += 6;
  if (v.quality === 'Enhanced') score += 4;
  if (PREFERRED_INDIAN_FEMALE.test(id)) score += 6;
  else if (MALE_VOICE_HINT.test(id)) score -= 4;
  if (preferredSlot && variantSlot(id) === preferredSlot) score += 8;
  return score;
}

/**
 * Deterministically picks the best matching Indian voice for `language` regardless of Android's
 * unordered Set<Voice> order, keeping English (`en-IN`) and Hindi (`hi-IN`) on the same warm
 * Indian persona everywhere.
 */
export function pickVoiceForLanguage(language: string, voices: SpeechVoiceInfo[]): string | undefined {
  if (!voices || voices.length === 0) return undefined;
  const want = normalizeLangTag(language);
  const wantPrimary = want.split('-')[0];
  const sorted = [...voices].sort((a, b) => (a.identifier || '').localeCompare(b.identifier || ''));

  // If picking Hindi (or English), try to align speaker variant letter (a/c/e) with the paired Indian voice.
  const counterpartLang = wantPrimary === 'hi' ? 'en-in' : 'hi-in';
  const counterpartPrimary = counterpartLang.split('-')[0];
  let bestCounterpartId: string | undefined;
  let bestCounterpartScore = -1;
  for (const v of sorted) {
    const s = scoreVoice(v, counterpartLang, counterpartPrimary, null);
    if (s > bestCounterpartScore) {
      bestCounterpartScore = s;
      bestCounterpartId = v.identifier;
    }
  }
  const preferredSlot = bestCounterpartId ? variantSlot(bestCounterpartId) : null;

  let bestId: string | undefined;
  let bestScore = -1;
  for (const v of sorted) {
    const s = scoreVoice(v, want, wantPrimary, preferredSlot);
    if (s > bestScore) {
      bestScore = s;
      bestId = v.identifier;
    }
  }
  return bestId;
}

/**
 * expo-speech's Android SpeechModule calls `Locale.Builder().setLanguage(it)` which throws
 * `IllformedLocaleException` on hyphenated tags like `'hi-IN'` and silently falls back to the
 * device default (English). Pass the primary ISO-639 code `'hi'` / `'en'` on Android while
 * pinning the matching regional voice identifier from `getAvailableVoicesAsync()`.
 */
export function nativeLanguageFor(language: string, os: string = Platform.OS): string {
  if (os === 'android') {
    return normalizeLangTag(language).split('-')[0];
  }
  return language;
}
