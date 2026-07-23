import type {
  QuestionTemplate,
  QuestionTemplatePosition,
  QuestionTag,
  Reading,
  ReadingCard,
  TarotCard,
  Topic,
} from '../domain/types';
import type { DrawSession } from '../features/draw/drawTypes';
import type {
  CustomSpreadPosition,
  CustomSpreadRecord,
} from '../features/customSpreads/customSpreadTypes';

export type JournalData = {
  topics: readonly Topic[];
  question_templates: readonly QuestionTemplate[];
  question_template_positions: readonly QuestionTemplatePosition[];
  question_tags?: readonly QuestionTag[];
  readings: readonly Reading[];
  reading_cards: readonly ReadingCard[];
  reading_follow_ups: readonly import('../domain/types').ReadingFollowUp[];
  draw_sessions?: readonly DrawSession[];
  custom_spreads?: readonly CustomSpreadRecord[];
  custom_spread_positions?: readonly CustomSpreadPosition[];
  tarot_cards: readonly TarotCard[];
};

export type MutableJournalData = {
  topics: Topic[];
  question_templates: QuestionTemplate[];
  question_template_positions: QuestionTemplatePosition[];
  question_tags: QuestionTag[];
  readings: Reading[];
  reading_cards: ReadingCard[];
  reading_follow_ups: import('../domain/types').ReadingFollowUp[];
  draw_sessions: DrawSession[];
  custom_spreads: CustomSpreadRecord[];
  custom_spread_positions: CustomSpreadPosition[];
  tarot_cards: TarotCard[];
};
