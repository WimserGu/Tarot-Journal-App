import { describe, expect, it } from 'vitest';

import {
  isTodayQuestionDeckSwipe,
  todayQuestionDeckDirection,
} from '../todayQuestionDeckGesture';

describe('today question deck gestures', () => {
  it('captures horizontal swipes without taking vertical page scrolling', () => {
    expect(isTodayQuestionDeckSwipe(-14, 3)).toBe(true);
    expect(isTodayQuestionDeckSwipe(-6, 1)).toBe(false);
    expect(isTodayQuestionDeckSwipe(-12, 18)).toBe(false);
  });

  it('switches in both directions by distance or velocity', () => {
    expect(todayQuestionDeckDirection(-60, 0, 3)).toBe('next');
    expect(todayQuestionDeckDirection(-12, -0.5, 3)).toBe('next');
    expect(todayQuestionDeckDirection(60, 0, 3)).toBe('previous');
    expect(todayQuestionDeckDirection(12, 0.5, 3)).toBe('previous');
  });

  it('does not switch a single-card deck or a short drag', () => {
    expect(todayQuestionDeckDirection(-100, -1, 1)).toBeNull();
    expect(todayQuestionDeckDirection(-20, 0, 3)).toBeNull();
  });
});
