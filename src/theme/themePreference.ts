import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_APP_THEME_PREFERENCE, normalizeAppThemePreference } from './themeRegistry';
import type { AppThemePreference } from './types';

const THEME_PREFERENCE_KEY = 'tarot-journal:app-theme';

export interface ThemePreferenceStore {
  load(): Promise<AppThemePreference>;
  save(themePreference: AppThemePreference): Promise<void>;
}

export const themePreferenceStore: ThemePreferenceStore = {
  async load() {
    const stored = await AsyncStorage.getItem(THEME_PREFERENCE_KEY);
    return normalizeAppThemePreference(stored) ?? DEFAULT_APP_THEME_PREFERENCE;
  },
  async save(themePreference) {
    await AsyncStorage.setItem(THEME_PREFERENCE_KEY, themePreference);
  },
};
