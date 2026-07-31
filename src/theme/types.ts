export const APP_THEME_IDS = [
  'cosmic-oracle',
  'lunar-mystic',
  'celestial-minimal',
  'nature-wisdom',
  'neon-arcana',
] as const;

export type AppThemeId = (typeof APP_THEME_IDS)[number];

export type AppThemePreference = AppThemeId;

export type ThemeAppearance = 'light' | 'dark';
export type ThemeStatusBarStyle = 'dark' | 'light';

export type ThemeColors = {
  appBackground: string;
  appBackgroundSecondary: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  card: string;
  cardSelected: string;
  cardPressed: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textInverse: string;

  border: string;
  borderStrong: string;
  divider: string;

  accent: string;
  accentSecondary: string;
  accentSoft: string;
  accentText: string;

  navigationBackground: string;
  navigationActive: string;
  navigationInactive: string;

  buttonPrimaryBackground: string;
  buttonPrimaryText: string;
  buttonSecondaryBackground: string;
  buttonSecondaryText: string;
  buttonDisabledBackground: string;
  buttonDisabledText: string;

  inputBackground: string;
  inputBorder: string;
  inputPlaceholder: string;

  overlay: string;
  shadow: string;

  success: string;
  warning: string;
  error: string;

  uprightIndicator: string;
  standardReversedIndicator: string;
  leftReversedIndicator: string;
  rightReversedIndicator: string;

  journalHighlight: string;
  readingHighlight: string;
  spreadPositionBackground: string;

  // Compatibility aliases for screens/components that will be migrated later.
  background: string;
  backgroundSecondary: string;
  backgroundDeep: string;
  backgroundMid: string;
  backgroundSoft: string;
  primary: string;
  primarySoft: string;
  moonlight: string;
  warm: string;
  glass: string;
  glassElevated: string;
  glassSubtle: string;
  glassBorder: string;
  danger: string;
  icon: string;
  star: string;
  cardUpright: string;
  cardReversed: string;
  cardLeftReversed: string;
  cardRightReversed: string;
  spreadPosition: string;
};

export type AppTheme = {
  id: AppThemeId;
  name: string;
  description: string;
  appearance: ThemeAppearance;
  statusBarStyle: ThemeStatusBarStyle;
  previewColors: readonly [string, string, string, string];
  colors: ThemeColors;
  typography: {
    display: number;
    pageTitle: number;
    sectionTitle: number;
    cardTitle: number;
    body: number;
    caption: number;
    displayFamily?: string;
    bodyFamily?: string;
    headingLetterSpacing: number;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
  };
  radii: {
    sm: number;
    md: number;
    lg: number;
    xl: number;
    pill: number;
  };
  borders: { hairline: number; regular: number };
  shadows: {
    panel: { color: string; opacity: number; radius: number; elevation: number };
    card: { color: string; opacity: number; radius: number; elevation: number };
  };
  gradients: {
    screen: readonly [string, string, string];
    primary: readonly [string, string];
    glow: readonly [string, string];
  };
  opacity: { disabled: number; pressed: number; decoration: number };
  motion: { fast: number; normal: number; slow: number; pressedScale: number };
  cards: {
    compact: { width: number; height: number };
    standard: { width: number; height: number };
    hero: { width: number; height: number };
  };
  icons: { primary: string; secondary: string; danger: string };
  status: { draft: string; completed: string; pending: string };
  effects: {
    backgroundTexture: 'none' | 'cosmic' | 'lunar' | 'botanical' | 'neon';
    backgroundGradient: readonly [string, string, string];
    glowIntensity: number;
    shadowIntensity: number;
    borderOpacity: number;
    decorationOpacity: number;
  };
  decorativeStyle: {
    kind: 'cosmic' | 'lunar' | 'minimal' | 'botanical' | 'neon';
    topColor: string;
    bottomColor: string;
    glowColor: string;
    mistColor: string;
    starColor: string;
    tabBarBackground: string;
    tabBarBorder: string;
  };
};
