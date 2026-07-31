import { cosmicOracleTheme } from './themes/cosmicOracle';
import { celestialMinimalTheme } from './themes/celestialMinimal';
import { lunarMysticTheme } from './themes/lunarMystic';
import { natureWisdomTheme } from './themes/natureWisdom';
import { neonArcanaTheme } from './themes/neonArcana';
import { APP_THEME_IDS, type AppTheme, type AppThemeId, type AppThemePreference } from './types';

export const LEGACY_LUNAR_THEME_IDS = ['midnight-tarot', 'moonlight'] as const;
export const DEFAULT_APP_THEME_ID: AppThemeId = 'lunar-mystic';
export const DEFAULT_APP_THEME_PREFERENCE: AppThemePreference = DEFAULT_APP_THEME_ID;

const themes: Readonly<Record<AppThemeId, AppTheme>> = {
  'cosmic-oracle': cosmicOracleTheme,
  'lunar-mystic': lunarMysticTheme,
  'celestial-minimal': celestialMinimalTheme,
  'nature-wisdom': natureWisdomTheme,
  'neon-arcana': neonArcanaTheme,
};

export function isAppThemeId(value: unknown): value is AppThemeId {
  return typeof value === 'string' && APP_THEME_IDS.includes(value as AppThemeId);
}

export function normalizeAppThemePreference(value: unknown): AppThemePreference | null {
  if (isAppThemeId(value)) return value;
  if (typeof value === 'string' && LEGACY_LUNAR_THEME_IDS.includes(value as (typeof LEGACY_LUNAR_THEME_IDS)[number])) {
    return 'lunar-mystic';
  }
  return null;
}

export function isAppThemePreference(value: unknown): value is AppThemePreference {
  return normalizeAppThemePreference(value) !== null;
}

export function resolveAppTheme(id: AppThemeId = DEFAULT_APP_THEME_ID): AppTheme {
  return themes[id] ?? themes[DEFAULT_APP_THEME_ID];
}

export function registeredAppThemes(): readonly AppTheme[] {
  return APP_THEME_IDS.map((id) => themes[id]);
}

export function resolveThemePreference(preference: AppThemePreference): AppTheme {
  return resolveAppTheme(preference);
}
