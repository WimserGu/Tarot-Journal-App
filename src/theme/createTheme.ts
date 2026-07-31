import type { AppTheme, ThemeColors } from './types';

type SemanticColorInput = {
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
};

const SHARED_THEME_METRICS = {
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 },
  radii: { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 },
  borders: { hairline: 1, regular: 1.5 },
  opacity: { disabled: 0.45, pressed: 0.84, decoration: 0.16 },
  motion: { fast: 180, normal: 240, slow: 320, pressedScale: 0.98 },
  cards: {
    compact: { width: 74, height: 128 },
    standard: { width: 82, height: 142 },
    hero: { width: 240, height: 414 },
  },
  typography: {
    display: 32,
    pageTitle: 27,
    sectionTitle: 20,
    cardTitle: 17,
    body: 16,
    caption: 13,
    headingLetterSpacing: 0.6,
  },
} as const;

function withCompatibilityColors(input: SemanticColorInput, starColor: string): ThemeColors {
  return {
    ...input,
    background: input.appBackground,
    backgroundSecondary: input.appBackgroundSecondary,
    backgroundDeep: input.appBackground,
    backgroundMid: input.appBackgroundSecondary,
    backgroundSoft: input.surfaceMuted,
    primary: input.accent,
    primarySoft: input.accentSoft,
    moonlight: input.textInverse,
    warm: input.accentSecondary,
    glass: input.surface,
    glassElevated: input.surfaceElevated,
    glassSubtle: input.surfaceMuted,
    glassBorder: input.borderStrong,
    danger: input.error,
    icon: input.textPrimary,
    star: starColor,
    cardUpright: input.uprightIndicator,
    cardReversed: input.standardReversedIndicator,
    cardLeftReversed: input.leftReversedIndicator,
    cardRightReversed: input.rightReversedIndicator,
    spreadPosition: input.spreadPositionBackground,
  };
}

export function createAppTheme(
  theme: Omit<
    AppTheme,
    | 'colors'
    | 'spacing'
    | 'radii'
    | 'borders'
    | 'opacity'
    | 'motion'
    | 'cards'
    | 'typography'
    | 'icons'
    | 'status'
    | 'gradients'
  > & {
    colors: SemanticColorInput;
    decorativeStyle: AppTheme['decorativeStyle'];
    icons?: AppTheme['icons'];
    status?: AppTheme['status'];
    gradients?: Partial<AppTheme['gradients']>;
    typography?: Partial<AppTheme['typography']>;
  },
): AppTheme {
  const colors = withCompatibilityColors(theme.colors, theme.decorativeStyle.starColor);

  return {
    ...theme,
    colors,
    spacing: SHARED_THEME_METRICS.spacing,
    radii: SHARED_THEME_METRICS.radii,
    borders: SHARED_THEME_METRICS.borders,
    gradients: {
      ...theme.gradients,
      screen: theme.effects.backgroundGradient,
      primary: [colors.accentSoft, colors.accent],
      glow: [theme.decorativeStyle.glowColor, 'rgba(255, 255, 255, 0)'],
    },
    opacity: SHARED_THEME_METRICS.opacity,
    motion: SHARED_THEME_METRICS.motion,
    cards: SHARED_THEME_METRICS.cards,
    typography: {
      ...SHARED_THEME_METRICS.typography,
      ...theme.typography,
    },
    icons: theme.icons ?? {
      primary: colors.icon,
      secondary: colors.textMuted,
      danger: colors.error,
    },
    status: theme.status ?? {
      draft: colors.warning,
      completed: colors.success,
      pending: colors.accentSoft,
    },
  };
}
