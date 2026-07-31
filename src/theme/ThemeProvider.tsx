import { createContext, type PropsWithChildren, useEffect, useMemo, useState } from 'react';

import { DEFAULT_APP_THEME_PREFERENCE, resolveThemePreference } from './themeRegistry';
import { themePreferenceStore } from './themePreference';
import type { AppTheme, AppThemeId, AppThemePreference } from './types';

type ThemeContextValue = {
  theme: AppTheme;
  themeId: AppThemeId;
  themePreference: AppThemePreference;
  setThemePreference(themePreference: AppThemePreference): Promise<void>;
};

export const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: PropsWithChildren) {
  const [themePreference, setThemePreferenceState] =
    useState<AppThemePreference>(DEFAULT_APP_THEME_PREFERENCE);

  useEffect(() => {
    let active = true;
    void themePreferenceStore.load().then((stored) => {
      if (active) setThemePreferenceState(stored);
    });
    return () => {
      active = false;
    };
  }, []);

  const theme = useMemo(() => resolveThemePreference(themePreference), [themePreference]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      themeId: theme.id,
      themePreference,
      async setThemePreference(nextThemePreference) {
        setThemePreferenceState(nextThemePreference);
        await themePreferenceStore.save(nextThemePreference);
      },
    }),
    [theme, themePreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
