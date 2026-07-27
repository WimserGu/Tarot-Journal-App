import type { ReviewPeriod } from './reviewTypes';
import type { Href } from 'expo-router';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

export function formatReviewPeriod(
  period: Pick<ReviewPeriod, 'periodStart' | 'periodEnd' | 'timezone'>,
  language: AppLanguage = 'zh-CN',
): string {
  const formatter = new Intl.DateTimeFormat(language, {
    timeZone: period.timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return `${formatter.format(Date.parse(period.periodStart))} – ${formatter.format(Date.parse(period.periodEnd) - 1)}`;
}
export function reviewDetailRoute(id: string): Href {
  return `/reviews/${id}` as Href;
}
export function signedDelta(value: number, language: AppLanguage = 'zh-CN'): string {
  const copy = language === 'en' ? en.reviews.delta : zhCN.reviews.delta;
  if (value > 0) return copy.increase.replace('{{value}}', String(value));
  if (value < 0) return copy.decrease.replace('{{value}}', String(value));
  return copy.none;
}
