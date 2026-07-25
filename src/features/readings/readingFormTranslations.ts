import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

export type ReadingFormValidationTranslations =
  typeof en.readingForm.validation;

const validationTranslations: Record<
  AppLanguage,
  ReadingFormValidationTranslations
> = {
  'zh-CN': zhCN.readingForm.validation,
  en: en.readingForm.validation,
};

export function getReadingFormValidationTranslations(
  language: AppLanguage = 'zh-CN',
): ReadingFormValidationTranslations {
  return validationTranslations[language];
}

export function formatReadingFormValidation(
  template: string,
  values: Record<string, string | number>,
): string {
  return Object.entries(values).reduce(
    (result, [key, value]) =>
      result.replace(`{{${key}}}`, String(value)),
    template,
  );
}
