import type { StatisticsFilter } from './statisticsTypes';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

export const INSIGHTS_VIEWS = [
  { id: 'overview', label: '概览' },
  { id: 'cards', label: '单牌' },
  { id: 'trends', label: '趋势' },
] as const;

export type InsightsView = (typeof INSIGHTS_VIEWS)[number]['id'];
export type InsightsDatePreset = 'all' | 'today' | '7days' | '30days' | 'custom';

export function filterInsightCardChoices<
  T extends { tarotCard: { name_zh: string; name_en: string } },
>(cards: readonly T[], query: string): T[] {
  const normalizedQuery = query.trim().toLocaleLowerCase('zh-CN');
  if (normalizedQuery.length === 0) return [...cards];
  return cards.filter(
    ({ tarotCard }) =>
      tarotCard.name_zh.toLocaleLowerCase('zh-CN').includes(normalizedQuery) ||
      tarotCard.name_en.toLocaleLowerCase().includes(normalizedQuery),
  );
}

function localDate(value: Date): string {
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function applyInsightsDatePreset(
  filter: StatisticsFilter,
  preset: InsightsDatePreset,
  now: Date,
): StatisticsFilter {
  if (preset === 'all') return { ...filter, dateFrom: undefined, dateTo: undefined };
  if (preset === 'custom') return filter;
  if (preset === 'today') {
    const today = localDate(now);
    return { ...filter, dateFrom: today, dateTo: today };
  }
  const days = preset === '7days' ? 6 : 29;
  const start = new Date(now);
  start.setHours(12, 0, 0, 0);
  start.setDate(start.getDate() - days);
  return { ...filter, dateFrom: localDate(start), dateTo: localDate(now) };
}

export function insightsFilterSummary(
  filter: StatisticsFilter,
  topicTitle: string | undefined,
  questionTagLabel?: string,
  language: AppLanguage = 'zh-CN',
): string {
  const copy = language === 'en' ? en.insights.filters : zhCN.insights.filters;
  const topic = topicTitle ?? copy.allTopics;
  const questionTag =
    filter.questionTagId === undefined
      ? copy.allQuestionTags
      : (questionTagLabel ??
        (filter.questionTagId === null ? copy.uncategorized : copy.selectedQuestionTag));
  const range =
    filter.dateFrom || filter.dateTo
      ? `${filter.dateFrom ?? copy.unbounded} ${copy.rangeSeparator} ${
          filter.dateTo ?? copy.unbounded
        }`
      : copy.allTime;
  return `${topic} · ${questionTag} · ${range} · ${
    filter.includeDrafts ? copy.includeDrafts : copy.excludeDrafts
  }`;
}
