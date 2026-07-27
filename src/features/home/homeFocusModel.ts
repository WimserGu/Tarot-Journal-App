import type { QuestionTemplate, Reading, Topic } from '../../domain/types';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';
import type { AppLanguage } from '../../i18n/languagePreference';
import {
  buildHomeReadingSummary,
  buildHomeData,
  homeDateKey,
  type HomeDataInput,
  type RecentReadingSummary,
} from './homeData';
import {
  DEFAULT_HOME_FOCUS_PREFERENCE,
  type HomeFocusPreference,
} from './homeFocusPreference';

export type HomeFocusFallbackReason =
  | 'daily-question-unavailable'
  | 'topic-unavailable'
  | 'favorite-reading-unavailable';

export type HomeFocusContent =
  | { kind: 'latest-reading'; reading: RecentReadingSummary | null }
  | {
      kind: 'daily-question';
      questionTemplate: QuestionTemplate;
      topic: Topic;
      todayReading: RecentReadingSummary | null;
    }
  | {
      kind: 'pinned-topic';
      topic: Topic;
      recordCount: number;
      latestReading: RecentReadingSummary | null;
    }
  | { kind: 'pinned-reading'; reading: RecentReadingSummary };

export type HomeFocusModel = {
  content: HomeFocusContent;
  effectivePreference: HomeFocusPreference;
  fallbackReason: HomeFocusFallbackReason | null;
};

export type HomeFocusTargetOption = {
  id: string;
  label: string;
  description: string;
};

export type HomeFocusPickerOptions = {
  dailyQuestions: HomeFocusTargetOption[];
  topics: HomeFocusTargetOption[];
  favoriteReadings: HomeFocusTargetOption[];
};

function completedReadings(input: HomeDataInput): Reading[] {
  return input.readings.filter((reading) => reading.status === 'completed');
}

function latestReading(readings: readonly Reading[]): Reading | undefined {
  return [...readings].sort(
    (first, second) => Date.parse(second.reading_at) - Date.parse(first.reading_at),
  )[0];
}

function readingSummary(
  reading: Reading | undefined,
  input: HomeDataInput,
): RecentReadingSummary | null {
  if (!reading) return null;
  return buildHomeReadingSummary(reading, input);
}

function latestModel(input: HomeDataInput): HomeFocusModel {
  return {
    content: {
      kind: 'latest-reading',
      reading: buildHomeData(input).recent_reading,
    },
    effectivePreference: DEFAULT_HOME_FOCUS_PREFERENCE,
    fallbackReason: null,
  };
}

function fallback(
  input: HomeDataInput,
  fallbackReason: HomeFocusFallbackReason,
): HomeFocusModel {
  const model = latestModel(input);
  return { ...model, fallbackReason };
}

export function resolveHomeFocusModel(
  preference: HomeFocusPreference,
  input: HomeDataInput,
): HomeFocusModel {
  if (preference.mode === 'latest-reading') return latestModel(input);

  const activeTopics = input.topics.filter((topic) => topic.archived_at === null);
  const activeTopicById = new Map(activeTopics.map((topic) => [topic.id, topic]));
  const completed = completedReadings(input);

  if (preference.mode === 'daily-question') {
    const questionTemplate = input.question_templates.find(
      (template) =>
        template.id === preference.questionTemplateId &&
        template.is_active &&
        activeTopicById.has(template.topic_id),
    );
    if (!questionTemplate) return fallback(input, 'daily-question-unavailable');
    const topic = activeTopicById.get(questionTemplate.topic_id)!;
    const todayKey = homeDateKey(input.now, input.time_zone);
    const latestToday = latestReading(
      completed.filter(
        (reading) =>
          reading.question_template_id === questionTemplate.id &&
          homeDateKey(reading.reading_at, input.time_zone) === todayKey,
      ),
    );
    return {
      content: {
        kind: 'daily-question',
        questionTemplate,
        topic,
        todayReading: readingSummary(latestToday, input),
      },
      effectivePreference: preference,
      fallbackReason: null,
    };
  }

  if (preference.mode === 'pinned-topic') {
    const topic = activeTopicById.get(preference.topicId);
    if (!topic) return fallback(input, 'topic-unavailable');
    const topicReadings = completed.filter((reading) => reading.topic_id === topic.id);
    return {
      content: {
        kind: 'pinned-topic',
        topic,
        recordCount: topicReadings.length,
        latestReading: readingSummary(latestReading(topicReadings), input),
      },
      effectivePreference: preference,
      fallbackReason: null,
    };
  }

  const reading = input.readings.find(
    (candidate) => candidate.id === preference.readingId && candidate.is_favorite,
  );
  if (!reading) return fallback(input, 'favorite-reading-unavailable');
  const summary = readingSummary(reading, input);
  return summary
    ? {
        content: { kind: 'pinned-reading', reading: summary },
        effectivePreference: preference,
        fallbackReason: null,
      }
    : fallback(input, 'favorite-reading-unavailable');
}

export function buildHomeFocusPickerOptions(
  input: HomeDataInput,
  language: AppLanguage = 'zh-CN',
): HomeFocusPickerOptions {
  const copy = language === 'en' ? en.home.focus : zhCN.home.focus;
  const activeTopics = input.topics.filter((topic) => topic.archived_at === null);
  const topicById = new Map(activeTopics.map((topic) => [topic.id, topic]));
  const templateById = new Map(input.question_templates.map((template) => [template.id, template]));
  return {
    dailyQuestions: input.question_templates
      .filter((template) => template.is_active && topicById.has(template.topic_id))
      .sort((first, second) =>
        first.question_text.localeCompare(second.question_text, 'zh-CN'),
      )
      .map((template) => ({
        id: template.id,
        label: template.question_text,
        description: topicById.get(template.topic_id)!.title,
      })),
    topics: activeTopics
      .sort((first, second) => first.title.localeCompare(second.title, 'zh-CN'))
      .map((topic) => ({
        id: topic.id,
        label: topic.title,
        description: copy.targetTopicDescription,
      })),
    favoriteReadings: [...input.readings]
      .filter((reading) => reading.is_favorite)
      .sort((first, second) => Date.parse(second.reading_at) - Date.parse(first.reading_at))
      .map((reading) => ({
        id: reading.id,
        label:
          reading.question_text_snapshot ??
          (reading.question_template_id
            ? templateById.get(reading.question_template_id)?.question_text
            : null) ??
          copy.unnamedQuestion,
        description: topicById.get(reading.topic_id ?? '')?.title ?? copy.freeRecord,
      })),
  };
}
