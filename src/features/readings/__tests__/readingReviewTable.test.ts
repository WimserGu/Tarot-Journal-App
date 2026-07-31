import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { tarotCards } from '../../../domain/tarotCards';
import type { CardOrientation, ReadingCard, ReversalVariant } from '../../../domain/types';
import type { DrawSession } from '../../draw/drawTypes';

import type { ReadingDetail } from '../readingRepository';
import {
  buildReadingReviewTableState,
  cycleReadingReviewCardOrientation,
  defaultReadingReviewPlacement,
  moveReadingReviewCard,
  originalDrawSessionId,
  readingReviewArtworkRotation,
  readingReviewTableHasChanges,
  resetReadingReviewTableState,
  reversalModeForReadingReview,
  toggleReadingReviewCardInspection,
} from '../readingReviewTable';

function readingCard(
  order: number,
  orientation: CardOrientation = 'upright',
  reversalVariant: ReversalVariant = null,
): ReadingCard {
  return {
    id: `reading-card-${order}`,
    user_id: 'user-1',
    reading_id: 'reading-1',
    tarot_card_id: order - 1,
    position_order: order,
    position_name: `保存牌位 ${order}`,
    spreadPositionId: `three-cards.${['past', 'present', 'future'][order - 1]}`,
    orientation,
    reversalVariant,
    source: 'drawn',
    drawSessionId: 'draw-session-1',
    interpretation: null,
    created_at: '2026-07-19T10:00:00.000Z',
    updated_at: '2026-07-19T10:00:00.000Z',
  };
}

function detail(
  orientations: readonly [CardOrientation, ReversalVariant][] = [
    ['upright', null],
    ['reversed', 'left'],
    ['reversed', 'right'],
  ],
): ReadingDetail {
  const cards = orientations.map(([orientation, variant], index) => {
    const card = readingCard(index + 1, orientation, variant);
    return { reading_card: card, tarot_card: tarotCards[card.tarot_card_id!] ?? null };
  });
  return {
    reading: {
      id: 'reading-1',
      user_id: 'user-1',
      topic_id: 'topic-1',
      question_template_id: null,
      question_tag_id: null,
      question_text_snapshot: '这组牌之间有什么联系？',
      spread_id: 'three-cards',
      reading_at: '2026-07-19T10:00:00.000Z',
      reading_timezone: 'Africa/Nairobi',
      interpretation: null,
      reality_feedback: null,
      status: 'completed',
      is_favorite: false,
      created_at: '2026-07-19T10:00:00.000Z',
      updated_at: '2026-07-19T10:00:00.000Z',
    },
    topic: {
      id: 'topic-1',
      user_id: 'user-1',
      title: '测试议题',
      description: null,
      icon: 'sparkles',
      is_pinned: false,
      archived_at: null,
      created_at: '2026-07-19T10:00:00.000Z',
      updated_at: '2026-07-19T10:00:00.000Z',
    },
    question_template: null,
    question_tags: [],
    question_tag: null,
    question_text: '这组牌之间有什么联系？',
    cards,
  };
}

function drawSession(reversalMode: DrawSession['configuration']['reversalMode']): DrawSession {
  return {
    id: 'draw-session-1',
    userId: 'user-1',
    createdAt: '2026-07-19T10:00:00.000Z',
    updatedAt: '2026-07-19T10:00:00.000Z',
    spreadId: 'three-cards',
    status: 'saved',
    linkedReadingId: 'reading-1',
    configuration: {
      cardCount: 3,
      spreadId: 'three-cards',
      spreadPositionIds: [
        'three-cards.past',
        'three-cards.present',
        'three-cards.future',
      ],
      reversalMode,
      reversedProbability: 0.5,
      rightProbabilityWhenReversed: 0.5,
      questionText: '这组牌之间有什么联系？',
      table: {
        placementsByCardId: {
          'position:0': { x: 0.12, y: 0.18, zIndex: 1 },
          'position:1': { x: 0.45, y: 0.5, zIndex: 2 },
          'position:2': { x: 0.78, y: 0.72, zIndex: 3 },
        },
      },
    },
    cards: [0, 1, 2].map((positionIndex) => ({
      id: `draw-card-${positionIndex}`,
      tarotCardId: positionIndex,
      positionIndex,
      spreadPositionId: `three-cards.${['past', 'present', 'future'][positionIndex]}`,
      positionSnapshot: `Card ${positionIndex + 1}`,
      orientation: 'upright' as const,
      reversalVariant: null,
      source: 'drawn' as const,
      drawSessionId: 'draw-session-1',
    })),
  };
}

describe('reading review table state', () => {
  it('loads saved cards in draw order with positions, orientation, and original layout', () => {
    const input = detail();
    input.cards = [input.cards[2]!, input.cards[0]!, input.cards[1]!];
    const state = buildReadingReviewTableState(input, drawSession('dual'));

    expect(originalDrawSessionId(input)).toBe('draw-session-1');
    expect(state.cards.map((card) => card.order)).toEqual([1, 2, 3]);
    expect(
      state.cards.map((card) => [card.orientation, card.reversalVariant]),
    ).toEqual([
      ['upright', null],
      ['reversed', 'left'],
      ['reversed', 'right'],
    ]);
    expect(state.cards[0]).toMatchObject({
      positionName: '过去',
      positionDescription: '形成当前情况的背景与既有影响。',
    });
    expect(state.placementsByCardId['reading-card-2']).toEqual({
      x: 0.45,
      y: 0.5,
      zIndex: 2,
    });
    expect(state.usesSavedDrawLayout).toBe(true);
  });

  it('generates deterministic count-aware layouts when a Reading has no saved coordinates', () => {
    expect(defaultReadingReviewPlacement(0, 1)).toMatchObject({ x: 0.5, y: 0.5 });
    expect(
      [0, 1, 2].map((index) => defaultReadingReviewPlacement(index, 3).x),
    ).toEqual([1 / 6, 0.5, 5 / 6]);
    const session = drawSession('dual');
    delete session.configuration.table;
    const state = buildReadingReviewTableState(detail(), session);
    expect(state.usesSavedDrawLayout).toBe(false);
  });

  it('localizes built-in review presentation while preserving saved legacy names', () => {
    const input = detail();
    const localized = buildReadingReviewTableState(input, null, 'en');
    expect(localized.cards[0]).toMatchObject({
      cardName: tarotCards[0]!.name_en,
      positionName: 'Past',
      positionDescription:
        'The background and existing influences that shaped the current situation.',
    });

    input.cards[0]!.reading_card.spreadPositionId = null;
    input.cards[0]!.reading_card.position_name = 'Original saved position';
    const legacy = buildReadingReviewTableState(input, null, 'en');
    expect(legacy.cards[0]!.positionName).toBe('Original saved position');
  });

  it('moves cards independently, clamps them to the table, and raises the dragged card', () => {
    const state = buildReadingReviewTableState(detail(), drawSession('dual'));
    const untouched = state.placementsByCardId['reading-card-2'];
    const moved = moveReadingReviewCard(state, 'reading-card-1', {
      x: -3,
      y: 4,
      zIndex: 1,
    });

    expect(moved.placementsByCardId['reading-card-1']).toEqual({ x: 0, y: 1, zIndex: 4 });
    expect(moved.placementsByCardId['reading-card-2']).toEqual(untouched);
  });

  it('limits orientation cycling to the Reading reversal mode', () => {
    const standard = buildReadingReviewTableState(
      detail([['upright', null]]),
      drawSession('standard'),
    );
    const standardReversed = cycleReadingReviewCardOrientation(
      standard,
      'reading-card-1',
    );
    expect(standardReversed.cards[0]).toMatchObject({
      orientation: 'reversed',
      reversalVariant: null,
    });
    expect(
      cycleReadingReviewCardOrientation(standardReversed, 'reading-card-1').cards[0],
    ).toMatchObject({ orientation: 'upright', reversalVariant: null });

    const dual = buildReadingReviewTableState(detail([['upright', null]]), drawSession('dual'));
    const left = cycleReadingReviewCardOrientation(dual, 'reading-card-1');
    const right = cycleReadingReviewCardOrientation(left, 'reading-card-1');
    expect(left.cards[0]).toMatchObject({ orientation: 'reversed', reversalVariant: 'left' });
    expect(right.cards[0]).toMatchObject({ orientation: 'reversed', reversalVariant: 'right' });

    const uprightOnly = buildReadingReviewTableState(
      detail([['upright', null]]),
      drawSession('disabled'),
    );
    expect(cycleReadingReviewCardOrientation(uprightOnly, 'reading-card-1')).toBe(uprightOnly);
  });

  it('keeps directional reversals tilted until full-reversal inspection is enabled', () => {
    expect(readingReviewArtworkRotation('upright', null)).toBe(0);
    expect(readingReviewArtworkRotation('reversed', null)).toBe(180);
    expect(readingReviewArtworkRotation('reversed', 'left')).toBe(-30);
    expect(readingReviewArtworkRotation('reversed', 'right')).toBe(30);
    expect(readingReviewArtworkRotation('reversed', 'left', true)).toBe(-180);
    expect(readingReviewArtworkRotation('reversed', 'right', true)).toBe(180);
  });

  it('toggles full-reversal inspection without changing saved card orientation', () => {
    const initial = buildReadingReviewTableState(
      detail([
        ['reversed', 'left'],
        ['reversed', 'right'],
      ]),
      drawSession('dual'),
    );
    const inspected = toggleReadingReviewCardInspection(initial, 'reading-card-1');
    expect(inspected.cards).toEqual(initial.cards);
    expect(inspected.fullyReversedByCardId['reading-card-1']).toBe(true);
    expect(inspected.fullyReversedByCardId['reading-card-2']).toBeUndefined();

    const restored = toggleReadingReviewCardInspection(inspected, 'reading-card-1');
    expect(restored.cards).toEqual(initial.cards);
    expect(restored.fullyReversedByCardId['reading-card-1']).toBe(false);
  });

  it('only enables full-reversal inspection for directional dual reversals', () => {
    const standard = buildReadingReviewTableState(
      detail([['reversed', null]]),
      drawSession('standard'),
    );
    expect(toggleReadingReviewCardInspection(standard, 'reading-card-1')).toBe(standard);

    const uprightOnly = buildReadingReviewTableState(
      detail([['upright', null]]),
      drawSession('disabled'),
    );
    expect(toggleReadingReviewCardInspection(uprightOnly, 'reading-card-1')).toBe(
      uprightOnly,
    );
  });

  it('uses saved direction evidence for a conservative mode fallback', () => {
    expect(reversalModeForReadingReview(detail([['reversed', 'left']]), null)).toBe('dual');
    expect(reversalModeForReadingReview(detail([['reversed', null]]), null)).toBe('standard');
    expect(reversalModeForReadingReview(detail([['upright', null]]), null)).toBe('disabled');
  });

  it('restores a deleted custom template from the immutable Reading snapshot', () => {
    const custom = detail([['upright', null]]);
    custom.reading.spread_id = null;
    custom.reading.custom_spread_id = null;
    custom.reading.custom_spread_snapshot = {
      sourceSpreadId: 'deleted-spread', name: '关系路径', description: null,
      cardCount: 1, reversalMode: 'dual', deckMode: 'full',
      positions: [{ sourcePositionId: 'three-cards.past', positionIndex: 1,
        title: '关系现状', description: '现在的关系动力', normalizedX: 0.72,
        normalizedY: 0.31, orientation: 'landscape', zIndex: 7 }],
    };

    const state = buildReadingReviewTableState(custom, null);
    expect(state.reversalMode).toBe('dual');
    expect(state.cards[0]).toMatchObject({
      positionName: '关系现状', positionDescription: '现在的关系动力',
      layoutOrientation: 'landscape',
    });
    expect(state.placementsByCardId['reading-card-1']).toEqual({ x: 0.72, y: 0.31, zIndex: 7 });
    expect(state.usesSavedDrawLayout).toBe(true);
  });

  it('resets local layout and full-reversal inspection without mutating initial state', () => {
    const initial = buildReadingReviewTableState(detail(), drawSession('dual'));
    const changed = toggleReadingReviewCardInspection(
      moveReadingReviewCard(initial, 'reading-card-2', { x: 1, y: 1, zIndex: 9 }),
      'reading-card-2',
    );
    const reset = resetReadingReviewTableState(initial);

    expect(changed).not.toEqual(initial);
    expect(reset).toEqual(initial);
    expect(reset).not.toBe(initial);
    expect(reset.cards).not.toBe(initial.cards);
    expect(readingReviewTableHasChanges(initial, changed)).toBe(true);
    expect(readingReviewTableHasChanges(initial, reset)).toBe(false);
  });
});

describe('reading review table route', () => {
  const tableSource = readFileSync(
    resolve(process.cwd(), 'app/readings/[readingId]/table.tsx'),
    'utf8',
  );
  const detailSource = readFileSync(
    resolve(process.cwd(), 'app/readings/[readingId].tsx'),
    'utf8',
  );
  const cardSource = readFileSync(
    resolve(
      process.cwd(),
      'src/features/readings/components/ReadingReviewTableCard.tsx',
    ),
    'utf8',
  );

  it('opens the review table from Reading detail instead of creating a Reading', () => {
    expect(detailSource).toContain("label={t('readingDetail.actions.table')}");
    expect(detailSource).toContain("pathname: '/readings/[readingId]/table'");
    expect(detailSource).not.toContain('复制问题再抽一次');
  });

  it('labels the detail as a saved question and exposes the shared copy actions', () => {
    expect(detailSource).toContain("title={t('readingDetail.headerTitle')}");
    expect(detailSource).not.toContain('title="Tarot Journal"');
    expect(detailSource).not.toContain('临时问题');
    expect(detailSource).not.toContain('toggleFavorite');
    expect(detailSource).toContain('buildSavedReadingCopyInput');
    expect(detailSource).toContain("label={t('copyReading.actions.copy')}");
    expect(detailSource).toContain("label={t('copyReading.actions.aiCopy')}");
    expect(detailSource).toContain('flex: 1.4');
    expect(detailSource).toContain('minHeight: 38');
    expect(detailSource).not.toContain('App 抽取');
    expect(detailSource).toContain('ReadingCardInterpretationEditor');
    expect(detailSource).toContain('updateReadingCardInterpretation');
  });

  it('contains no deck, draw continuation, reveal animation, or card persistence action', () => {
    expect(tableSource).not.toContain('TableEdge');
    expect(tableSource).not.toContain('DrawToolbar');
    expect(tableSource).not.toContain('FaceDownCard');
    expect(tableSource).not.toContain('revealCard');
    expect(tableSource).not.toContain('drawSessionRepository.update');
    expect(tableSource).not.toContain('readingRepository.updateReading(');
    expect(tableSource).not.toContain('drawSessionRepository.create');
    expect(tableSource).not.toContain('readingRepository.create');
    expect(tableSource).toContain("t('readingTable.observationOnly')");
  });

  it('edits only the overall interpretation from the Reflection drawer', () => {
    expect(tableSource).toContain(
      "accessibilityLabel={t('readingTable.editOverallAccessibility')}",
    );
    expect(tableSource).toContain('readingRepository.updateReadingInterpretation');
    expect(tableSource).toContain("label={t('readingTable.saveInterpretation')}");
    expect(tableSource).toContain("t('readingTable.savedOverall')");
  });

  it('keeps the table primary with a compact multi-card presentation', () => {
    expect(tableSource).toContain('immersive');
    expect(tableSource).not.toContain('恢复原布局');
    expect(tableSource).toContain("t('readingTable.subtitle')");
    expect(tableSource).toContain('readingReviewCardBounds(');
    expect(cardSource).toContain("size={compact ? 'reviewCompact' : 'review'}");
    expect(tableSource).toContain('reflectionOpen ?');
    expect(tableSource).toContain("t('readingTable.hint')");
  });
});
