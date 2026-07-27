import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { drawModeForSession, drawRouteForMode, drawRouteForSession } from '../drawModeRoutes';
import type { DrawSession } from '../drawTypes';

const root = resolve(__dirname, '../../../..');
const selectionSource = readFileSync(resolve(root, 'app/draw/index.tsx'), 'utf8');
const homeSource = readFileSync(resolve(root, 'app/(tabs)/index.tsx'), 'utf8');

describe('draw mode information architecture', () => {
  it('keeps the home instant-draw entry pointed at the mode selection page', () => {
    expect(homeSource).toContain("router.push('/draw'");
    expect(homeSource).toContain("t('home.actions.manualEntry')");
    expect(homeSource).toContain('bottomSafeArea={false}');
    expect(homeSource).toContain("accessibilityLabel={t('home.todayQuestions.addAccessibility')}");
    expect(homeSource).not.toContain('label="添加"');
  });

  it('shows four draw modes, excludes manual entry, and keeps history secondary', () => {
    expect(selectionSource).toContain("t('draw.selection.title')");
    expect(selectionSource).toContain("t('draw.modeNames.free')");
    expect(selectionSource).toContain("t('draw.modeNames.single')");
    expect(selectionSource).toContain("t('draw.modeNames.three')");
    expect(selectionSource).toContain("t('draw.modeNames.custom')");
    expect(selectionSource).toContain("t('draw.selection.singleDescription')");
    expect(selectionSource).toContain("t('draw.selection.threeDescription')");
    expect(selectionSource).toContain("t('draw.selection.customDescription')");
    expect(selectionSource).not.toContain('状态：可用');
    expect(selectionSource).not.toContain('手动录入实体牌');
    expect(selectionSource).toContain("t('draw.selection.otherTitle')");
    expect(selectionSource).toContain("t('draw.selection.history')");
  });

  it('routes each implemented mode independently and identifies its active draft', () => {
    expect(drawRouteForMode('free-table')).toBe('/draw/table');
    expect(drawRouteForMode('single-card')).toBe('/draw/single');
    expect(drawRouteForMode('three-cards')).toBe('/draw/three-card');
    expect(drawModeForSession({ configuration: { spreadId: 'three-cards' } } as DrawSession)).toBe(
      'three-cards',
    );
  });

  it('routes a custom-spread draft back to its saved template draw page', () => {
    const session = {
      configuration: {
        spreadId: 'custom:spread-1',
        customSpreadId: 'spread-1',
        customSpreadSnapshot: { cardCount: 3 },
      },
    } as DrawSession;
    expect(drawModeForSession(session)).toBe('custom');
    expect(drawRouteForMode('custom')).toBe('/draw/custom');
    expect(drawRouteForSession(session)).toBe('/draw/custom/spread-1/draw');
  });
});
