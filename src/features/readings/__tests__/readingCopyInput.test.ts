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
    question_tags: [],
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

  it('localizes built-in card, spread, and position presentation in English', () => {
    const input = buildSavedReadingCopyInput(
      detail(),
      sourceSession('dual'),
      'en',
    );

    expect(input.language).toBe('en');
    expect(input.spreadName).toBe('Three Card Spread');
    expect(input.cards.map((card) => card.cardName)).toEqual([
      tarotCards[0]!.name_en,
      tarotCards[1]!.name_en,
      tarotCards[2]!.name_en,
    ]);
    expect(input.cards.map((card) => card.positionName)).toEqual([
      'Past',
      'Present',
      'Future',
    ]);
    expect(buildPlainCopyText(input)).toContain('Left-rotation reversal');
  });

  it('preserves a legacy saved position instead of inferring one by card order', () => {
    const legacy = detail();
    legacy.cards[0]!.reading_card.spreadPositionId = null;
    legacy.cards[0]!.reading_card.position_name = 'Original saved position';

    const input = buildSavedReadingCopyInput(legacy, null, 'en');

    expect(input.cards[0]!.positionName).toBe('Original saved position');
  });

  it('uses a localized generic position when legacy position data is absent', () => {
    const legacy = detail();
    legacy.cards[0]!.reading_card.spreadPositionId = null;
    legacy.cards[0]!.reading_card.position_name = null;

    const input = buildSavedReadingCopyInput(legacy, null, 'en');

    expect(input.cards[0]!.positionName).toBe('Position 1');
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

  it('uses the immutable custom snapshot after the source template is unavailable', () => {
    const custom = detail(null);
    custom.reading.custom_spread_id = null;
    custom.reading.interpretation = '整组牌呈现先停顿、后推进。';
    custom.reading.custom_spread_snapshot = {
      sourceSpreadId: 'deleted-spread', name: '关系路径', description: '观察关系发展',
      cardCount: 3, reversalMode: 'dual', deckMode: 'full',
      positions: custom.cards.map((item, index) => ({
        sourcePositionId: item.reading_card.spreadPositionId!, positionIndex: index + 1,
        title: `牌位 ${index + 1}`, description: `含义 ${index + 1}`,
        normalizedX: 0.2 + index * 0.3, normalizedY: 0.5,
        orientation: index === 1 ? 'landscape' : 'portrait', zIndex: index + 1,
      })),
    };
    custom.cards[0]!.reading_card.interpretation = '第一张的记录';

    const input = buildSavedReadingCopyInput(custom, null);
    expect(input).toMatchObject({
      spreadType: 'custom', spreadName: '关系路径', spreadDescription: '观察关系发展',
      orientationMode: 'dual', overallInterpretation: '整组牌呈现先停顿、后推进。',
    });
    expect(input.cards[0]).toMatchObject({
      positionName: '牌位 1', positionDescription: '含义 1', interpretation: '第一张的记录',
    });
    expect(buildPlainCopyText(input)).toContain('牌阵：关系路径');
    expect(buildPlainCopyText(input)).toContain('解读：第一张的记录');
    expect(buildAIPromptText(input)).toContain('牌阵原始说明：观察关系发展');
    expect(buildAIPromptText(input)).toContain('牌位说明：\n1. 牌位 1：含义 1');

    const englishInput = buildSavedReadingCopyInput(custom, null, 'en');
    expect(englishInput.spreadName).toBe('关系路径');
    expect(englishInput.spreadDescription).toBe('观察关系发展');
    expect(englishInput.cards[0]).toMatchObject({
      positionName: '牌位 1',
      positionDescription: '含义 1',
      interpretation: '第一张的记录',
    });
  });
});
