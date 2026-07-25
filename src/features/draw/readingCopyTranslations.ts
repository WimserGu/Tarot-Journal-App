import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

export type ReadingCopyTranslations = typeof en.copyReading.templates;
export type ReadingCopyFeedback = typeof en.copyReading.feedback;

const translations: Record<AppLanguage, ReadingCopyTranslations> = {
  'zh-CN': zhCN.copyReading.templates,
  en: en.copyReading.templates,
};

const feedback: Record<AppLanguage, ReadingCopyFeedback> = {
  'zh-CN': zhCN.copyReading.feedback,
  en: en.copyReading.feedback,
};

export function getReadingCopyTranslations(
  language: AppLanguage = 'zh-CN',
): ReadingCopyTranslations {
  return translations[language];
}

export function getReadingCopyFeedback(
  language: AppLanguage = 'zh-CN',
): ReadingCopyFeedback {
  return feedback[language];
}

export function formatReadingCopyOrder(template: string, order: number): string {
  return template.replace('{{order}}', String(order));
}

export function formatReadingCopyHeading(
  translations: ReadingCopyTranslations,
  heading: string,
): string {
  return `${translations.format.headingOpen}${heading}${translations.format.headingClose}`;
}
