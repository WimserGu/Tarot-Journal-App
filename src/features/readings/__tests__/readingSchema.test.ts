import { describe, expect, it } from 'vitest';

import {
  createEmptyReadingCard,
  createReadingFormSchema,
  getCompletedCardsError,
  readingFormSchema,
  toReadingCreateInput,
} from '../readingSchema';

describe('readingFormSchema', () => {
  it('requires text for a temporary question', () => {
    const result = readingFormSchema.safeParse({
      topic_id: 'topic-id',
      question_mode: 'temporary',
      question_template_id: null,
      question_tag_id: null,
      temporary_question: '   ',
      reading_date: '2026-07-10',
      reading_time: '08:30',
      cards: [],
      interpretation: '',
    });

    expect(result.success).toBe(false);
  });

  it('allows a draft with no cards but keeps formal-card validation separate', () => {
    expect(getCompletedCardsError([])).toBe('正式记录至少需要一张牌。');
    expect(getCompletedCardsError([createEmptyReadingCard()])).toBe('正式记录至少需要一张牌。');
  });

  it('preserves every selected question tag in the Reading input', () => {
    const input = toReadingCreateInput(
      {
        spread_id: null,
        topic_id: 'topic-id',
        question_mode: 'temporary',
        question_template_id: null,
        question_tag_ids: ['tag-1', 'tag-2'],
        question_tag_id: 'tag-1',
        temporary_question: '这次记录关注什么？',
        reading_date: '2026-07-31',
        reading_time: '12:00',
        cards: [],
        interpretation: '',
      },
      'draft',
      'Africa/Nairobi',
    );

    expect(input.question_tag_ids).toEqual(['tag-1', 'tag-2']);
    expect(input.question_tag_id).toBe('tag-1');
  });

  it('provides English form and completion validation without changing user data', () => {
    const result = createReadingFormSchema('en').safeParse({
      spread_id: null,
      topic_id: '',
      question_mode: 'temporary',
      question_template_id: null,
      question_tag_id: null,
      temporary_question: '',
      reading_date: 'invalid',
      reading_time: 'invalid',
      cards: [],
      interpretation: '',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.map((issue) => issue.message)).toEqual(
        expect.arrayContaining([
          'Choose a Topic.',
          'Enter a valid date, for example 2026-07-10.',
          'Enter a valid time, for example 08:30.',
          'Enter a one-time question.',
        ]),
      );
    }
    expect(getCompletedCardsError([], 'en')).toBe(
      'A completed record needs at least one card.',
    );
  });

  it('accepts the Fool card id 0 and rejects ids outside the canonical catalog', () => {
    const values = {
      spread_id: null,
      topic_id: 'topic-id',
      question_mode: 'temporary' as const,
      question_template_id: null,
      question_tag_id: null,
      temporary_question: '愚人提醒我关注什么？',
      reading_date: '2026-07-11',
      reading_time: '12:00',
      cards: [
        {
          tarot_card_id: 0,
          position_name: '',
          orientation: 'upright' as const,
          reversalVariant: null,
        },
      ],
      interpretation: '',
    };

    expect(readingFormSchema.safeParse(values).success).toBe(true);
    expect(
      readingFormSchema.safeParse({
        ...values,
        cards: [{ ...values.cards[0], tarot_card_id: -1 }],
      }).success,
    ).toBe(false);
    expect(
      readingFormSchema.safeParse({
        ...values,
        cards: [{ ...values.cards[0], tarot_card_id: 78 }],
      }).success,
    ).toBe(false);
  });

  it('normalizes visible card order into continuous persistence order', () => {
    const input = toReadingCreateInput(
      {
        spread_id: null,
        topic_id: 'topic-id',
        question_mode: 'temporary',
        question_template_id: null,
        question_tag_id: null,
        temporary_question: '今天应该先关注什么？',
        reading_date: '2026-07-10',
        reading_time: '08:30',
        cards: [
          { tarot_card_id: 71, position_name: '现状', orientation: 'upright' },
          { tarot_card_id: 57, position_name: '阻碍', orientation: 'reversed' },
          createEmptyReadingCard(),
        ],
        interpretation: '  先缩小范围。  ',
      },
      'completed',
      'Africa/Nairobi',
    );

    expect(input.cards).toEqual([
      {
        tarot_card_id: 71,
        position_name: '现状',
        orientation: 'upright',
        position_order: 1,
        reversalVariant: null,
        source: 'manual',
        drawSessionId: null,
        spreadPositionId: null,
        interpretation: null,
      },
      {
        tarot_card_id: 57,
        position_name: '阻碍',
        orientation: 'reversed',
        position_order: 2,
        reversalVariant: null,
        source: 'manual',
        drawSessionId: null,
        spreadPositionId: null,
        interpretation: null,
      },
    ]);
    expect(input.interpretation).toBe('先缩小范围。');
  });

  it('keeps a separate normalized interpretation for each card', () => {
    const input = toReadingCreateInput(
      {
        spread_id: null,
        topic_id: 'topic-id',
        question_mode: 'temporary',
        question_template_id: null,
        question_tag_id: null,
        temporary_question: '这张牌提醒我什么？',
        reading_date: '2026-07-15',
        reading_time: '09:30',
        cards: [
          {
            tarot_card_id: 0,
            position_name: '',
            orientation: 'upright',
            interpretation: '  允许自己重新开始。  ',
          },
        ],
        interpretation: '总体来看，需要给变化留出空间。',
      },
      'completed',
      'Africa/Nairobi',
    );

    expect(input.cards[0]?.interpretation).toBe('允许自己重新开始。');
    expect(input.interpretation).toBe('总体来看，需要给变化留出空间。');
  });

  it('rejects a reversal variant on an upright card', () => {
    const result = readingFormSchema.safeParse({
      spread_id: 'open',
      topic_id: 'topic',
      question_mode: 'temporary',
      question_template_id: null,
      question_tag_id: null,
      temporary_question: 'Question',
      reading_date: '2026-07-13',
      reading_time: '12:00',
      cards: [
        {
          tarot_card_id: 1,
          position_name: '',
          orientation: 'upright',
          reversalVariant: 'right',
          source: 'manual',
          drawSessionId: null,
        },
      ],
      interpretation: '',
    });
    expect(result.success).toBe(false);
  });

  it('accepts mixed drawn and manually added cards', () => {
    const result = readingFormSchema.safeParse({
      spread_id: 'open',
      topic_id: 'topic',
      question_mode: 'temporary',
      question_template_id: null,
      question_tag_id: null,
      temporary_question: 'Unified entry',
      reading_date: '2026-07-13',
      reading_time: '14:01',
      cards: [
        {
          tarot_card_id: 1,
          position_name: 'Current',
          orientation: 'reversed',
          reversalVariant: 'right',
          source: 'drawn',
          drawSessionId: '40000000-0000-4000-8000-000000000001',
          spreadPositionId: 'open.card.1',
        },
        {
          tarot_card_id: 2,
          position_name: 'Next',
          orientation: 'upright',
          reversalVariant: null,
          source: 'manual',
          drawSessionId: null,
          spreadPositionId: 'open.card.2',
        },
      ],
      interpretation: '',
    });

    expect(result.success).toBe(true);
  });

  it('renumbers the remaining cards after the middle card is removed', () => {
    const input = toReadingCreateInput(
      {
        spread_id: null,
        topic_id: 'topic-id',
        question_mode: 'temporary',
        question_template_id: null,
        question_tag_id: null,
        temporary_question: '删除中间一张牌后，还应关注什么？',
        reading_date: '2026-07-10',
        reading_time: '08:30',
        cards: [
          { tarot_card_id: 71, position_name: '现状', orientation: 'upright' },
          { tarot_card_id: 57, position_name: '建议', orientation: 'reversed' },
        ],
        interpretation: '',
      },
      'completed',
      'Africa/Nairobi',
    );

    expect(input.cards.map((card) => card.position_order)).toEqual([1, 2]);
    expect(input.cards.map((card) => card.tarot_card_id)).toEqual([71, 57]);
  });

  it('passes an immutable custom spread snapshot into Reading creation', () => {
    const snapshot = {
      sourceSpreadId: 'spread-1', name: '关系发展', description: '观察变化', cardCount: 1,
      reversalMode: 'dual' as const, deckMode: 'major' as const,
      positions: [{ sourcePositionId: 'position-1', positionIndex: 1, title: '现状',
        description: '关系当前状态', normalizedX: 0.5, normalizedY: 0.5,
        orientation: 'landscape' as const, zIndex: 1 }],
    };
    const result = toReadingCreateInput({
      spread_id: null,
      custom_spread_id: 'spread-1',
      custom_spread_snapshot: snapshot,
      topic_id: 'topic-id', question_mode: 'temporary', question_template_id: null,
      question_tag_id: null, temporary_question: '关系如何发展？',
      reading_date: '2026-07-21', reading_time: '12:00', interpretation: '',
      cards: [{ tarot_card_id: 0, position_name: '现状', orientation: 'upright',
        spreadPositionId: 'position-1', source: 'drawn', drawSessionId: 'session-1' }],
    }, 'completed', 'Africa/Nairobi');

    expect(result.spread_id).toBeNull();
    expect(result.custom_spread_id).toBe('spread-1');
    expect(result.custom_spread_snapshot).toEqual(snapshot);
  });
});
