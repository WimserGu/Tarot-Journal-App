import { describe, expect, it } from 'vitest';

import { saveCustomSpreadInputSchema } from '../customSpreadSchema';

function positions(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    positionIndex: index + 1,
    title: `牌位 ${index + 1}`,
    description: null,
    normalizedX: count === 1 ? 0.5 : index / (count - 1),
    normalizedY: 0.5,
    orientation: 'portrait' as const,
    zIndex: index + 1,
  }));
}

function input(cardCount: number) {
  return {
    name: '关系发展',
    description: null,
    cardCount,
    reversalMode: 'dual' as const,
    deckMode: 'full' as const,
    positions: positions(cardCount),
  };
}

describe('custom spread schema', () => {
  it.each([1, 10])('accepts a complete %s-card spread', (cardCount) => {
    expect(saveCustomSpreadInputSchema.parse(input(cardCount)).cardCount).toBe(cardCount);
  });

  it.each([0, 11])('rejects an out-of-range %s-card spread', (cardCount) => {
    expect(saveCustomSpreadInputSchema.safeParse(input(cardCount)).success).toBe(false);
  });

  it('requires continuous unique position indexes and matching counts', () => {
    const value = input(3);
    value.positions[2]!.positionIndex = 2;
    expect(saveCustomSpreadInputSchema.safeParse(value).success).toBe(false);
    expect(
      saveCustomSpreadInputSchema.safeParse({ ...input(3), positions: positions(2) }).success,
    ).toBe(false);
  });

  it('rejects invalid coordinates and completely overlapping positions', () => {
    const outside = input(2);
    outside.positions[0]!.normalizedX = 1.1;
    expect(saveCustomSpreadInputSchema.safeParse(outside).success).toBe(false);

    const overlapping = input(2);
    overlapping.positions[1]!.normalizedX = overlapping.positions[0]!.normalizedX;
    expect(saveCustomSpreadInputSchema.safeParse(overlapping).success).toBe(false);
  });
});
