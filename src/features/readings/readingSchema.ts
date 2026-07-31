import { z } from 'zod';

import type { CardEntrySource, ReadingStatus, ReversalVariant, UUID } from '../../domain/types';
import { RECORD_TEXT_MAX_LENGTH } from '../../domain/recordText';
import { customSpreadSnapshotSchema } from '../customSpreads/customSpreadSchema';
import type { AppLanguage } from '../../i18n/languagePreference';

import type { CreateReadingInput, ReadingCardInput } from './readingRepository';
import {
  formatReadingFormValidation,
  getReadingFormValidationTranslations,
} from './readingFormTranslations';

export type ReadingQuestionMode = 'template' | 'temporary';

export type ReadingCardFormValue = {
  tarot_card_id: number | null;
  position_name: string;
  orientation: 'upright' | 'reversed';
  reversalVariant?: ReversalVariant;
  source?: CardEntrySource;
  drawSessionId?: UUID | null;
  spreadPositionId?: string | null;
  interpretation?: string;
};

function isValidLocalDate(value: string): boolean {
  const matches = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!matches) {
    return false;
  }

  const year = Number(matches[1]);
  const month = Number(matches[2]);
  const day = Number(matches[3]);
  const date = new Date(year, month - 1, day);

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function isValidLocalTime(value: string): boolean {
  const matches = /^(\d{2}):(\d{2})$/.exec(value);

  if (!matches) {
    return false;
  }

  const hour = Number(matches[1]);
  const minute = Number(matches[2]);

  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

export function createReadingCardFormSchema(
  language: AppLanguage = 'zh-CN',
) {
  const messages = getReadingFormValidationTranslations(language);
  return z.object({
    tarot_card_id: z.number().int().min(0).max(77).nullable(),
    position_name: z.string().trim().max(120, messages.positionTooLong),
    orientation: z.enum(['upright', 'reversed']),
    reversalVariant: z.enum(['left', 'right']).nullable().optional(),
    source: z.enum(['drawn', 'manual']).optional(),
    drawSessionId: z.string().nullable().optional(),
    spreadPositionId: z.string().nullable().optional(),
    interpretation: z
      .string()
      .trim()
      .max(
        RECORD_TEXT_MAX_LENGTH,
        formatReadingFormValidation(messages.cardInterpretationTooLong, {
          max: RECORD_TEXT_MAX_LENGTH,
        }),
      )
      .optional(),
  })
  .superRefine((value, context) => {
    if (value.orientation === 'upright' && value.reversalVariant !== null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: messages.uprightVariant,
        path: ['reversalVariant'],
      });
    }
    if ((value.source ?? 'manual') === 'manual' && (value.drawSessionId ?? null) !== null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: messages.manualSession,
        path: ['drawSessionId'],
      });
    }
  });
}

export const readingCardFormSchema = createReadingCardFormSchema();

export function createReadingFormSchema(
  language: AppLanguage = 'zh-CN',
) {
  const messages = getReadingFormValidationTranslations(language);
  return z.object({
    spread_id: z.string().trim().nullable(),
    custom_spread_id: z.string().trim().nullable().optional(),
    custom_spread_snapshot: customSpreadSnapshotSchema.nullable().optional(),
    topic_id: z.string().trim().min(1, messages.chooseTopic),
    question_mode: z.enum(['template', 'temporary']),
    question_template_id: z.string().trim().nullable(),
    question_tag_ids: z.array(z.string().trim().min(1)).optional(),
    /** @deprecated Kept so persisted draft form values from older releases still parse. */
    question_tag_id: z.string().trim().nullable(),
    temporary_question: z.string().trim().max(1000, messages.questionTooLong),
    reading_date: z.string().refine(isValidLocalDate, messages.invalidDate),
    reading_time: z.string().refine(isValidLocalTime, messages.invalidTime),
    cards: z.array(createReadingCardFormSchema(language)),
    interpretation: z
      .string()
      .trim()
      .max(
        RECORD_TEXT_MAX_LENGTH,
        formatReadingFormValidation(messages.overallTooLong, {
          max: RECORD_TEXT_MAX_LENGTH,
        }),
      ),
  })
  .superRefine((value, context) => {
    if (value.question_mode === 'template' && value.question_template_id === null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: messages.chooseQuestionMode,
        path: ['question_template_id'],
      });
    }

    if (value.question_mode === 'temporary' && value.temporary_question.length === 0) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: messages.enterQuestion,
        path: ['temporary_question'],
      });
    }
  });
}

export const readingFormSchema = createReadingFormSchema();

export type ReadingFormValues = z.infer<typeof readingFormSchema>;

export function createEmptyReadingCard(): ReadingCardFormValue {
  return {
    tarot_card_id: null,
    position_name: '',
    orientation: 'upright',
    reversalVariant: null,
    source: 'manual',
    drawSessionId: null,
    spreadPositionId: 'open.card.1',
    interpretation: '',
  };
}

export function getMeaningfulReadingCards(
  cards: readonly ReadingCardFormValue[],
): ReadingCardFormValue[] {
  return cards.filter(
    (card) => card.tarot_card_id !== null || card.position_name.trim().length > 0,
  );
}

export function getCompletedCardsError(
  cards: readonly ReadingCardFormValue[],
  language: AppLanguage = 'zh-CN',
): string | null {
  const messages = getReadingFormValidationTranslations(language);
  const meaningfulCards = getMeaningfulReadingCards(cards);

  if (meaningfulCards.length === 0) {
    return messages.needsCard;
  }

  if (meaningfulCards.some((card) => card.tarot_card_id === null)) {
    return messages.chooseEveryCard;
  }

  return null;
}

function toIsoDateTime(date: string, time: string): string {
  const localDateTime = new Date(`${date}T${time}:00`);

  if (Number.isNaN(localDateTime.getTime())) {
    throw new RangeError('记录日期或时间无效。');
  }

  return localDateTime.toISOString();
}

export function toReadingCreateInput(
  values: ReadingFormValues,
  status: ReadingStatus,
  timeZone: string,
): CreateReadingInput {
  const cards = getMeaningfulReadingCards(values.cards).map<ReadingCardInput>((card, index) => ({
    tarot_card_id: card.tarot_card_id,
    position_name: card.position_name.trim() || null,
    orientation: card.orientation,
    reversalVariant: card.reversalVariant ?? null,
    source: card.source ?? 'manual',
    drawSessionId: card.drawSessionId ?? null,
    spreadPositionId: card.spreadPositionId ?? null,
    interpretation: card.interpretation?.trim() || null,
    position_order: index + 1,
  }));

  return {
    spread_id: values.spread_id,
    custom_spread_id: values.custom_spread_id ?? null,
    custom_spread_snapshot: values.custom_spread_snapshot ?? null,
    topic_id: values.topic_id,
    question_template_id: values.question_mode === 'template' ? values.question_template_id : null,
    question_tag_ids: values.question_tag_ids ??
      (values.question_tag_id ? [values.question_tag_id] : []),
    question_tag_id: (values.question_tag_ids ?? [])[0] ?? values.question_tag_id,
    temporary_question:
      values.question_mode === 'temporary' ? values.temporary_question.trim() || null : null,
    reading_at: toIsoDateTime(values.reading_date, values.reading_time),
    reading_timezone: timeZone,
    interpretation: values.interpretation.trim() || null,
    status,
    cards,
  };
}

export function getDateTimeFields(
  now: Date,
  timeZone: string,
): {
  reading_date: string;
  reading_time: string;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => {
    return parts.find((candidate) => candidate.type === type)?.value;
  };
  const year = part('year');
  const month = part('month');
  const day = part('day');
  const hour = part('hour');
  const minute = part('minute');

  if (!year || !month || !day || !hour || !minute) {
    throw new RangeError('无法格式化当前日期和时间。');
  }

  return {
    reading_date: `${year}-${month}-${day}`,
    reading_time: `${hour}:${minute}`,
  };
}
