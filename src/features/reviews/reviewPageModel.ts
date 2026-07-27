import type { ReviewPeriod, ReviewType } from './reviewTypes';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

export type ReviewPageState = 'loading' | 'error' | 'empty' | 'content';
export function getReviewPageState(
  loading: boolean,
  error: string | null,
  readingCount: number,
): ReviewPageState {
  if (loading) return 'loading';
  if (error) return 'error';
  return readingCount === 0 ? 'empty' : 'content';
}
export function reviewTypeLabel(type: ReviewType): string {
  return type === 'weekly' ? 'Weekly' : 'Monthly';
}
export function canSubmitReview(
  submitting: boolean,
  hasPreview: boolean,
  hasExisting: boolean,
): boolean {
  return !submitting && hasPreview && !hasExisting;
}
export function periodStatusLabel(
  period: ReviewPeriod,
  language: AppLanguage = 'zh-CN',
): string {
  const copy = language === 'en' ? en.reviews : zhCN.reviews;
  return period.isInProgress ? copy.inProgress : copy.completePeriod;
}
