import { describe, expect, it } from 'vitest';

import { tarotCards } from '../../../domain/tarotCards';
import type { CustomSpreadSnapshot } from '../../../domain/types';
import {
  cardsForCustomSpreadDeck,
  customSpreadCardLimit,
  customSpreadInitialPlacement,
  customSpreadPosition,
} from '../customSpreadDraw';

const snapshot: CustomSpreadSnapshot = {
  sourceSpreadId: 'spread-1',
  name: '关系发展',
  description: null,
  cardCount: 2,
  reversalMode: 'dual',
  deckMode: 'major',
  positions: [
    {
      sourcePositionId: 'position-1', positionIndex: 1, title: '现在', description: null,
      normalizedX: 0.25, normalizedY: 0.5, orientation: 'portrait', zIndex: 1,
    },
    {
      sourcePositionId: 'position-2', positionIndex: 2, title: '以后', description: null,
      normalizedX: 0.75, normalizedY: 0.5, orientation: 'landscape', zIndex: 2,
    },
  ],
};

describe('custom spread draw helpers', () => {
  it.each([
    ['full', 78],
    ['major', 22],
    ['minor', 56],
  ] as const)('filters the %s deck without changing card definitions', (deckMode, count) => {
    const result = cardsForCustomSpreadDeck(tarotCards, { deckMode });
    expect(result).toHaveLength(count);
    expect(tarotCards).toHaveLength(78);
  });

  it('uses the snapshot as the target count, order, and initial placement', () => {
    expect(customSpreadCardLimit({ customSpreadSnapshot: snapshot })).toBe(2);
    expect(customSpreadPosition(snapshot, 1)?.title).toBe('以后');
    expect(customSpreadInitialPlacement(snapshot, 1)).toEqual({ x: 0.75, y: 0.5, zIndex: 2 });
  });
});
