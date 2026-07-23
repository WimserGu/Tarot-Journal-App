import { describe, expect, it } from 'vitest';

import {
  clampCustomSpreadSwipe,
  CUSTOM_SPREAD_ACTION_WIDTH,
  isCustomSpreadHorizontalSwipe,
  shouldOpenCustomSpreadSwipe,
} from '../customSpreadSwipe';

describe('custom spread card swipe', () => {
  it('only captures a deliberate horizontal gesture', () => {
    expect(isCustomSpreadHorizontalSwipe(-16, 3)).toBe(true);
    expect(isCustomSpreadHorizontalSwipe(-8, 1)).toBe(false);
    expect(isCustomSpreadHorizontalSwipe(-12, 18)).toBe(false);
  });

  it('keeps the card between closed and fully revealed', () => {
    expect(clampCustomSpreadSwipe(20)).toBe(0);
    expect(clampCustomSpreadSwipe(-60)).toBe(-60);
    expect(clampCustomSpreadSwipe(-300)).toBe(-CUSTOM_SPREAD_ACTION_WIDTH);
  });

  it('uses distance and velocity to settle open or closed', () => {
    expect(shouldOpenCustomSpreadSwipe(-20, -0.5)).toBe(true);
    expect(shouldOpenCustomSpreadSwipe(-100, 0)).toBe(true);
    expect(shouldOpenCustomSpreadSwipe(-20, 0)).toBe(false);
    expect(shouldOpenCustomSpreadSwipe(-100, 0.5)).toBe(false);
  });
});
