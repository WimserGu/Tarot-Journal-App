import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import zhCN from './locales/zh-CN.json';
import {
  type AppLanguage,
  applyLanguagePreference,
  type LanguagePreferenceStore,
  readPreferredLanguage,
} from './languagePreference';

export const resources = {
  'zh-CN': { translation: zhCN },
  en: { translation: en },
} as const;

const i18n = createInstance();
let initialization: Promise<void> | null = null;

export function initializeI18n(): Promise<void> {
  if (initialization) return initialization;
  initialization = (async () => {
    const { getLocales } = await import('expo-localization');
    const deviceLanguages = getLocales().map((locale) => locale.languageTag);
    const language = await readPreferredLanguage(deviceLanguages);
    await i18n.use(initReactI18next).init({
      fallbackLng: 'en',
      interpolation: { escapeValue: false },
      lng: language,
      resources,
      returnNull: false,
    });
  })();
  return initialization;
}

export async function changeAppLanguage(
  language: AppLanguage,
  store?: LanguagePreferenceStore,
): Promise<boolean> {
  return applyLanguagePreference(language, (nextLanguage) => i18n.changeLanguage(nextLanguage), store);
}

export default i18n;
