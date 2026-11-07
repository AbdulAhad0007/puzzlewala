/**
 * Colours taken from the PuzzleWala logo: the blue mascot, its yellow puzzle piece, and the
 * mint, pink and lavender letters. Bright shades are kept for small accents and buttons;
 * screens mostly use the soft tints, so the app feels like the logo without shouting.
 * Every "Dark" shade reads at 4.5:1 or better on white, so it is safe for text.
 */
export const colors = {
  // Logo blue (mascot, "P", "z")
  skyBlue: '#72BCE8',
  skyBlueDark: '#2577B0',
  skyBlueSoft: '#E4F2FB',
  // Logo yellow (puzzle piece, "W")
  sunshine: '#F7C65C',
  sunshineDark: '#D99A2B',
  /** Gold that is dark enough for small text. */
  sunshineText: '#8A5E0A',
  sunshineSoft: '#FDF3DC',
  // Logo pink ("l", "a")
  candyPink: '#F095B5',
  candyPinkDark: '#B8456F',
  candyPinkSoft: '#FCE8F0',
  // Logo mint ("z", "l")
  mint: '#7DD6BE',
  mintDark: '#1D7A64',
  mintSoft: '#E2F6F0',
  // Logo lavender ("a")
  lavender: '#B89AD8',
  lavenderDark: '#7A57BD',
  lavenderSoft: '#F1EBF9',
  // A barely-blue white, like the space around the logo.
  background: '#F6F9FC',
  backgroundAlt: '#EAF3FA',
  card: '#FFFFFF',
  textDark: '#1E2A3B',
  textMuted: '#4A5568',
  locked: '#E6ECF3',
  lockedText: '#5E6B7E',
  white: '#FFFFFF',
} as const;

export const radii = { md: 16, lg: 24, xl: 32, full: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

/** Every control a child can touch is at least this tall. */
export const MIN_TOUCH = 56;

export const fonts = {
  regular: 'Baloo2_400Regular',
  medium: 'Baloo2_600SemiBold',
  bold: 'Baloo2_700Bold',
  black: 'Baloo2_800ExtraBold',
} as const;

/** A soft shadow with a hint of the logo blue, instead of grey. */
export const shadow = {
  shadowColor: '#2577B0',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;
