import { describe, expect, it } from 'vitest';

import {
  QUESTION_DRAW_MODE_OPTIONS,
  questionDrawModeLabel,
  questionDrawRoute,
} from '../questionDrawMode';

describe('fixed-question draw modes', () => {
  it('offers exactly the three approved choices', () => {
    expect(QUESTION_DRAW_MODE_OPTIONS).toEqual([
      { label: '自由牌阵', value: 'free-table' },
      { label: '单张牌阵', value: 'single-card' },
      { label: '三张牌阵', value: 'three-cards' },
    ]);
  });

  it.each([
    ['free-table', '/draw/table'],
    ['single-card', '/draw/single'],
    ['three-cards', '/draw/three-card'],
  ] as const)('routes %s into the existing draw flow', (mode, route) => {
    expect(questionDrawRoute(mode)).toBe(route);
    expect(questionDrawModeLabel(mode)).toBeTruthy();
  });

  it('localizes draw-mode labels without changing their stable values', () => {
    expect(questionDrawModeLabel('free-table', 'en')).toBe('Free Table');
    expect(questionDrawModeLabel('single-card', 'zh-CN')).toBe('单张牌阵');
  });
});
