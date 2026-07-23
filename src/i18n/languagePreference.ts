import AsyncStorage from '@react-native-async-storage/async-storage';

export const LANGUAGE_STORAGE_KEY = '@tarot-journal/preferences/language';
export const SUPPORTED_LANGUAGES = ['zh-CN', 'en'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export type LanguagePreferenceStore = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;

export function normalizeLanguage(language: string | null | undefined): AppLanguage | null {
  if (!language) return null;
  const normalized = language.toLowerCase();
  if (normalized === 'zh-cn' || normalized === 'zh' || normalized.startsWith('zh-hans')) {
    return 'zh-CN';
  }
  if (normalized === 'en' || normalized.startsWith('en-')) return 'en';
  return null;
}

export function resolvePreferredLanguage(
  savedLanguage: string | null,
  deviceLanguageTags: readonly string[],
): AppLanguage {
  const saved = normalizeLanguage(savedLanguage);
  if (saved) return saved;
  for (const languageTag of deviceLanguageTags) {
    const deviceLanguage = normalizeLanguage(languageTag);
    if (deviceLanguage) return deviceLanguage;
  }
  return 'en';
}

export async function readPreferredLanguage(
  deviceLanguageTags: readonly string[],
  store: LanguagePreferenceStore = AsyncStorage,
): Promise<AppLanguage> {
  let savedLanguage: string | null = null;
  try {
    savedLanguage = await store.getItem(LANGUAGE_STORAGE_KEY);
  } catch {
    // A storage failure should not prevent the app from starting.
  }
  return resolvePreferredLanguage(savedLanguage, deviceLanguageTags);
}

export async function persistLanguage(
  language: AppLanguage,
  store: LanguagePreferenceStore = AsyncStorage,
): Promise<boolean> {
  try {
    await store.setItem(LANGUAGE_STORAGE_KEY, language);
    return true;
  } catch {
    return false;
  }
}

export async function applyLanguagePreference(
  language: AppLanguage,
  changeLanguage: (language: AppLanguage) => Promise<unknown>,
  store: LanguagePreferenceStore = AsyncStorage,
): Promise<boolean> {
  await changeLanguage(language);
  return persistLanguage(language, store);
}
