import { describe, expect, it } from 'vitest';

import {
  cardBoundsForPosition,
  customSpreadPixelPlacement,
  defaultCustomSpreadPositions,
  resizeCustomSpreadPositions,
  snapCustomSpreadPlacement,
} from '../customSpreadLayout';

describe('custom spread layout', () => {
  it.each([1, 3, 10])('creates %s visible, ordered default positions', (count) => {
    const positions = defaultCustomSpreadPositions(count);

    expect(positions).toHaveLength(count);
    expect(positions.map((position) => position.positionIndex)).toEqual(
      Array.from({ length: count }, (_, index) => index + 1),
    );
    positions.forEach((position) => {
      expect(position.normalizedX).toBeGreaterThanOrEqual(0);
      expect(position.normalizedX).toBeLessThanOrEqual(1);
      expect(position.normalizedY).toBeGreaterThanOrEqual(0);
      expect(position.normalizedY).toBeLessThanOrEqual(1);
    });
  });

  it('preserves existing positions, appends new positions, and removes only the tail', () => {
    const original = defaultCustomSpreadPositions(3).map((position) => ({
      ...position,
      title: `自定义 ${position.positionIndex}`,
    }));

    const expanded = resizeCustomSpreadPositions(original, 5);
    expect(expanded.slice(0, 3).map((position) => position.title)).toEqual([
      '自定义 1',
      '自定义 2',
      '自定义 3',
    ]);
    expect(expanded.map((position) => position.positionIndex)).toEqual([1, 2, 3, 4, 5]);

    const reduced = resizeCustomSpreadPositions(expanded, 2);
    expect(reduced.map((position) => position.title)).toEqual(['自定义 1', '自定义 2']);
  });

  it('swaps card bounds for landscape positions', () => {
    expect(cardBoundsForPosition('portrait', { width: 80, height: 136 })).toEqual({
      width: 80,
      height: 136,
    });
    expect(cardBoundsForPosition('landscape', { width: 80, height: 136 })).toEqual({
      width: 136,
      height: 80,
    });
  });

  it('uses normalized coordinates consistently at different table sizes', () => {
    const position = { ...defaultCustomSpreadPositions(1)[0]!, normalizedX: 0.25, normalizedY: 0.75 };
    const small = customSpreadPixelPlacement(position, { width: 320, height: 480 }, { width: 80, height: 136 });
    const large = customSpreadPixelPlacement(position, { width: 430, height: 760 }, { width: 80, height: 136 });

    expect(small.left / (320 - 80)).toBeCloseTo(0.25);
    expect(small.top / (480 - 136)).toBeCloseTo(0.75);
    expect(large.left / (430 - 80)).toBeCloseTo(0.25);
    expect(large.top / (760 - 136)).toBeCloseTo(0.75);
  });

  it('snaps gently to the center and peer alignment guides', () => {
    const positions = defaultCustomSpreadPositions(2);
    const center = snapCustomSpreadPlacement(1, { x: 0.49, y: 0.51, zIndex: 3 }, positions);
    expect(center.placement).toMatchObject({ x: 0.5, y: 0.5, zIndex: 3 });
    expect(center.guides).toEqual({ horizontal: true, vertical: true });

    const peer = { ...positions[1]!, normalizedX: 0.7, normalizedY: 0.3 };
    const aligned = snapCustomSpreadPlacement(1, { x: 0.71, y: 0.31, zIndex: 4 }, [positions[0]!, peer]);
    expect(aligned.placement).toMatchObject({ x: 0.7, y: 0.3, zIndex: 4 });
  });
});
