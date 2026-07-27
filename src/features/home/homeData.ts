import type {
  CardOrientation,
  ReversalVariant,
  QuestionTemplate,
  Reading,
  ReadingCard,
  TarotCard,
  Topic,
} from '../../domain/types';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

export type HomeTopicIcon = 'book' | 'briefcase' | 'document' | 'heart';

export type LastCardSummary = {
  card_key: string;
  name_en: string;
  name_zh: string;
  orientation: CardOrientation;
  reversalVariant: ReversalVariant;
  tarot_card_id: number;
};

export type TodayQuestionSummary = {
  question_template: QuestionTemplate;
  topic: Topic;
  last_reading_at: string | null;
  last_cards: LastCardSummary[];
  is_completed_today: boolean;
};

export type TopicSummary = {
  topic: Topic;
  icon: HomeTopicIcon;
  record_count: number;
};

export type RecentReadingSummary = {
  cards: LastCardSummary[];
  is_today: boolean;
  question_text: string;
  reading: Reading;
  topic: Topic | null;
};

export type HomeData = {
  greeting: string;
  recent_reading: RecentReadingSummary | null;
  today_questions: TodayQuestionSummary[];
  topics: TopicSummary[];
};

export type HomeDataInput = {
  language?: AppLanguage;
  now: Date;
  time_zone: string;
  topics: readonly Topic[];
  question_templates: readonly QuestionTemplate[];
  readings: readonly Reading[];
  reading_cards: readonly Pick<
    ReadingCard,
    'orientation' | 'position_order' | 'reading_id' | 'reversalVariant' | 'tarot_card_id'
  >[];
  tarot_cards: readonly TarotCard[];
};

export function homeDateKey(value: Date | string, timeZone: string): string {
  const date = typeof value === 'string' ? new Date(value) : value;

  if (Number.isNaN(date.getTime())) {
    throw new RangeError('Expected a valid date.');
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  if (!year || !month || !day) {
    throw new RangeError('Unable to format a calendar date.');
  }

  return `${year}-${month}-${day}`;
}

function calendarDaysBetween(from: Date, to: Date, timeZone: string): number {
  const fromDate = Date.parse(`${homeDateKey(from, timeZone)}T00:00:00.000Z`);
  const toDate = Date.parse(`${homeDateKey(to, timeZone)}T00:00:00.000Z`);

  return Math.floor((toDate - fromDate) / 86_400_000);
}

function getLatestCompletedReading(
  questionTemplateId: string,
  readings: readonly Reading[],
): Reading | undefined {
  return readings
    .filter(
      (reading) =>
        reading.status === 'completed' && reading.question_template_id === questionTemplateId,
    )
    .sort((first, second) => Date.parse(second.reading_at) - Date.parse(first.reading_at))[0];
}

function getLastCardSummaries(
  reading: Reading | undefined,
  readingCards: HomeDataInput['reading_cards'],
  tarotCards: readonly TarotCard[],
): LastCardSummary[] {
  if (!reading) {
    return [];
  }

  return readingCards
    .filter((card) => card.reading_id === reading.id && card.tarot_card_id !== null)
    .sort((first, second) => first.position_order - second.position_order)
    .flatMap((readingCard) => {
      const tarotCard = tarotCards.find((card) => card.id === readingCard.tarot_card_id);
      return tarotCard
        ? [
            {
              card_key: tarotCard.card_key,
              name_en: tarotCard.name_en,
              name_zh: tarotCard.name_zh,
              orientation: readingCard.orientation,
              reversalVariant: readingCard.reversalVariant,
              tarot_card_id: tarotCard.id,
            },
          ]
        : [];
    });
}

export function buildHomeReadingSummary(
  reading: Reading,
  input: HomeDataInput,
): RecentReadingSummary {
  const language = input.language ?? 'zh-CN';
  const focusCopy = language === 'en' ? en.home.focus : zhCN.home.focus;
  const activeTopicById = new Map(
    input.topics
      .filter((topic) => topic.archived_at === null)
      .map((topic) => [topic.id, topic]),
  );
  const template = reading.question_template_id
    ? input.question_templates.find(
        (candidate) => candidate.id === reading.question_template_id,
      )
    : null;
  return {
    cards: getLastCardSummaries(reading, input.reading_cards, input.tarot_cards),
    is_today:
      homeDateKey(reading.reading_at, input.time_zone) ===
      homeDateKey(input.now, input.time_zone),
    question_text:
      reading.question_text_snapshot ?? template?.question_text ?? focusCopy.unnamedQuestion,
    reading,
    topic: reading.topic_id ? (activeTopicById.get(reading.topic_id) ?? null) : null,
  };
}

function isQuestionDueToday(
  template: QuestionTemplate,
  latestReading: Reading | undefined,
  now: Date,
  timeZone: string,
): boolean {
  if (template.frequency === 'as_needed') {
    return false;
  }

  if (!latestReading) {
    return true;
  }

  const completedToday =
    homeDateKey(latestReading.reading_at, timeZone) === homeDateKey(now, timeZone);

  if (completedToday || template.frequency === 'daily') {
    return true;
  }

  return calendarDaysBetween(new Date(latestReading.reading_at), now, timeZone) >= 7;
}

function getTopicIcon(topic: Topic): HomeTopicIcon {
  if (topic.title.includes('论文')) {
    return 'document';
  }

  if (topic.title.includes('关系')) {
    return 'heart';
  }

  if (topic.title.includes('事业')) {
    return 'briefcase';
  }

  return 'book';
}

export function getTimeGreeting(now: Date, language: AppLanguage = 'zh-CN'): string {
  const greetings = language === 'en' ? en.home.greetings : zhCN.home.greetings;
  const hour = now.getHours();

  if (hour < 12) {
    return greetings.morning;
  }

  if (hour < 18) {
    return greetings.afternoon;
  }

  return greetings.evening;
}

export function formatHomeDate(
  value: Date | string,
  timeZone: string,
  language: AppLanguage = 'zh-CN',
): string {
  const date = typeof value === 'string' ? new Date(value) : value;

  return new Intl.DateTimeFormat(language, {
    timeZone,
    month: 'long',
    day: 'numeric',
  }).format(date);
}

export function buildHomeData({
  language = 'zh-CN',
  now,
  time_zone,
  topics,
  question_templates,
  readings,
  reading_cards,
  tarot_cards,
}: HomeDataInput): HomeData {
  const activeTopics = topics.filter((topic) => topic.archived_at === null);
  const activeTopicById = new Map(activeTopics.map((topic) => [topic.id, topic]));

  const todayQuestions = question_templates
    .filter((template) => template.is_active)
    .flatMap((template) => {
      const topic = activeTopicById.get(template.topic_id);
      const latestReading = getLatestCompletedReading(template.id, readings);

      if (!topic || !isQuestionDueToday(template, latestReading, now, time_zone)) {
        return [];
      }

      return [
        {
          question_template: template,
          topic,
          last_reading_at: latestReading?.reading_at ?? null,
          last_cards: getLastCardSummaries(latestReading, reading_cards, tarot_cards),
          is_completed_today:
            latestReading !== undefined &&
            homeDateKey(latestReading.reading_at, time_zone) ===
            homeDateKey(now, time_zone),
        },
      ];
    })
    .sort((first, second) => {
      if (first.question_template.is_pinned !== second.question_template.is_pinned) {
        return first.question_template.is_pinned ? -1 : 1;
      }

      return first.question_template.question_text.localeCompare(
        second.question_template.question_text,
        'zh-CN',
      );
    });

  const topicSummaries = activeTopics
    .map((topic) => ({
      topic,
      icon: getTopicIcon(topic),
      record_count: readings.filter(
        (reading) => reading.status === 'completed' && reading.topic_id === topic.id,
      ).length,
    }))
    .sort(
      (first, second) => Date.parse(second.topic.updated_at) - Date.parse(first.topic.updated_at),
    );

  const latestCompletedReading = [...readings]
    .filter((reading) => reading.status === 'completed')
    .sort((first, second) => Date.parse(second.reading_at) - Date.parse(first.reading_at))[0];
  const recentReading = latestCompletedReading
    ? buildHomeReadingSummary(latestCompletedReading, {
        now,
        time_zone,
        topics,
        question_templates,
        readings,
        reading_cards,
        tarot_cards,
      })
    : null;

  return {
    greeting: getTimeGreeting(now, language),
    recent_reading: recentReading,
    today_questions: todayQuestions,
    topics: topicSummaries,
  };
}
