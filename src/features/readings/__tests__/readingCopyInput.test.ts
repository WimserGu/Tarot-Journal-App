import { describe, expect, it } from 'vitest';

import { tarotCards } from '../../../domain/tarotCards';
import type { DrawSession } from '../../draw/drawTypes';
import {
  buildAIPromptText,
  buildPlainCopyText,
} from '../../draw/copyReadingPrompt';

import { buildSavedReadingCopyInput } from '../readingCopyInput';
import type { ReadingDetail } from '../readingRepository';

function detail(spreadId: string | null = 'three-cards'): ReadingDetail {
  const now = '2026-07-20T12:00:00.000Z';
  const orientations = [
    ['upright', null],
    ['reversed', 'left'],
    ['reversed', 'right'],
  ] as const;
  return {
    reading: {
      id: 'reading-1',
      user_id: 'user-1',
      topic_id: 'topic-1',
      question_template_id: null,
      question_tag_id: null,
      question_text_snapshot: '这组三张牌共同表达什么？',
      spread_id: spreadId,
      reading_at: now,
      reading_timezone: 'Africa/Nairobi',
      interpretation: null,
      reality_feedback: null,
      status: 'completed',
      is_favorite: false,
      created_at: now,
      updated_at: now,
    },
    topic: {
      id: 'topic-1',
      user_id: 'user-1',
      title: '测试议题',
      description: null,
      icon: 'sparkles',
      is_pinned: false,
      archived_at: null,
      created_at: now,
      updated_at: now,
    },
    question_template: null,
    question_tag: null,
    question_text: '这组三张牌共同表达什么？',
    cards: orientations.map(([orientation, reversalVariant], index) => ({
      reading_card: {
        id: `reading-card-${index + 1}`,
        user_id: 'user-1',
        reading_id: 'reading-1',
        tarot_card_id: index,
        position_order: index + 1,
        position_name: `Card ${index + 1}`,
        spreadPositionId:
          spreadId === 'three-cards'
            ? `three-cards.${['past', 'present', 'future'][index]}`
            : `open.card.${index + 1}`,
        orientation,
        reversalVariant,
        source: 'drawn',
        drawSessionId: 'session-1',
        interpretation: null,
        created_at: now,
        updated_at: now,
      },
      tarot_card: tarotCards[index]!,
    })),
  };
}

function sourceSession(reversalMode: DrawSession['configuration']['reversalMode']): DrawSession {
  return {
    id: 'session-1',
    userId: 'user-1',
    createdAt: '2026-07-20T12:00:00.000Z',
    updatedAt: '2026-07-20T12:00:00.000Z',
    spreadId: 'three-cards',
    status: 'saved',
    linkedReadingId: 'reading-1',
    configuration: {
      cardCount: 3,
      spreadId: 'three-cards',
      spreadPositionIds: [],
      reversalMode,
      reversedProbability: 0.5,
      rightProbabilityWhenReversed: 0.5,
      questionText: '这组三张牌共同表达什么？',
    },
    cards: [],
  };
}

describe('saved Reading copy input', () => {
  it('reuses saved cards, positions, directions, and source reversal mode', () => {
    const input = buildSavedReadingCopyInput(detail(), sourceSession('dual'));

    expect(input.orientationMode).toBe('dual');
    expect(input.spreadType).toBe('three-card');
    expect(input.cards.map((card) => card.order)).toEqual([1, 2, 3]);
    expect(input.cards.map((card) => card.positionName)).toEqual(['过去', '现在', '未来']);

    const plain = buildPlainCopyText(input);
    const ai = buildAIPromptText(input);
    expect(plain).toContain('左旋逆位');
    expect(plain).toContain('右旋逆位');
    expect(ai).toContain('【正逆位规则】');
    expect(ai).toContain('双逆位体系');
  });

  it('does not expose generated Card labels as free-spread positions', () => {
    const input = buildSavedReadingCopyInput(detail('open'), sourceSession('standard'));

    expect(input.spreadType).toBe('free');
    expect(input.cards.every((card) => card.positionName === null)).toBe(true);
    expect(buildPlainCopyText(input)).not.toContain('Card 1：');
  });

  it('falls back conservatively when an old saved Reading has no source session', () => {
    const upright = detail(null);
    upright.cards = upright.cards.map((item) => ({
      ...item,
      reading_card: {
        ...item.reading_card,
        orientation: 'upright',
        reversalVariant: null,
        drawSessionId: null,
      },
    }));

    expect(buildSavedReadingCopyInput(upright, null).orientationMode).toBe('disabled');
  });

  it('keeps an empty open-spread draft renderable while copy remains unavailable', () => {
    const empty = detail('open');
    empty.cards = [];

    expect(buildSavedReadingCopyInput(empty, null)).toMatchObject({
      spreadType: 'free',
      cards: [],
    });
  });
});
