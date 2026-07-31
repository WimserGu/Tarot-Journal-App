import { describe, expect, it } from 'vitest';

import { lunarMysticTheme } from '../themes/lunarMystic';
import {
  DEFAULT_APP_THEME_ID,
  DEFAULT_APP_THEME_PREFERENCE,
  isAppThemeId,
  isAppThemePreference,
  normalizeAppThemePreference,
  registeredAppThemes,
  resolveAppTheme,
  resolveThemePreference,
} from '../themeRegistry';

describe('App theme registry', () => {
  it('registers the first five visual themes and defaults to Lunar Mystic', () => {
    expect(DEFAULT_APP_THEME_ID).toBe('lunar-mystic');
    expect(DEFAULT_APP_THEME_PREFERENCE).toBe('lunar-mystic');
    expect(resolveAppTheme()).toBe(lunarMysticTheme);
    expect(registeredAppThemes().map((theme) => theme.id)).toEqual([
      'cosmic-oracle',
      'lunar-mystic',
      'celestial-minimal',
      'nature-wisdom',
      'neon-arcana',
    ]);
  });

  it('defines stable semantic tokens for the default Lunar Mystic theme', () => {
    expect(lunarMysticTheme.name).toBe('Lunar Mystic');
    expect(lunarMysticTheme.colors.appBackground).toBe('#302C49');
    expect(lunarMysticTheme.colors.navigationBackground).toBeTruthy();
    expect(lunarMysticTheme.effects.backgroundTexture).toBe('lunar');
    expect(lunarMysticTheme.cards.standard).toEqual({ width: 82, height: 142 });
  });

  it('normalizes legacy stored theme ids to Lunar Mystic', () => {
    expect(normalizeAppThemePreference('midnight-tarot')).toBe('lunar-mystic');
    expect(normalizeAppThemePreference('moonlight')).toBe('lunar-mystic');
    expect(resolveThemePreference('lunar-mystic')).toBe(lunarMysticTheme);
  });

  it('validates supported theme ids and rejects unknown values', () => {
    expect(isAppThemeId('cosmic-oracle')).toBe(true);
    expect(isAppThemeId('lunar-mystic')).toBe(true);
    expect(isAppThemeId('dark-nebula')).toBe(false);
    expect(isAppThemePreference('neon-arcana')).toBe(true);
    expect(isAppThemePreference('midnight-tarot')).toBe(true);
    expect(isAppThemePreference('system')).toBe(false);
    expect(normalizeAppThemePreference('unknown-theme')).toBeNull();
  });
});
