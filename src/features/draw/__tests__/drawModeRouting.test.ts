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
    expect(homeSource).toContain('手动录入实体牌');
    expect(homeSource).toContain('bottomSafeArea={false}');
    expect(homeSource).toContain('accessibilityLabel="添加固定问题"');
    expect(homeSource).not.toContain('label="添加"');
  });

  it('shows four draw modes, excludes manual entry, and keeps history secondary', () => {
    expect(selectionSource).toContain('选择抽牌方式');
    expect(selectionSource).toContain('自由牌桌');
    expect(selectionSource).toContain('单张牌阵');
    expect(selectionSource).toContain('三张牌阵');
    expect(selectionSource).toContain('自定义牌阵');
    expect(selectionSource).toContain('聚焦一个问题，记录当下最核心的讯息。');
    expect(selectionSource).toContain(
      '通过三张牌之间的联系，观察事件的发展与能量流动。',
    );
    expect(selectionSource).toContain(
      '自由创建属于你的牌阵，为不同的问题设计不同的观察方式。',
    );
    expect(selectionSource).not.toContain('状态：可用');
    expect(selectionSource).not.toContain('手动录入实体牌');
    expect(selectionSource).toContain('<SectionLabel title="其他"');
    expect(selectionSource).toContain('抽牌历史');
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
