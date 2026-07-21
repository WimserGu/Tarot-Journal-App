import { describe, expect, it } from 'vitest';

import {
  DRAW_HISTORY_LIMIT,
  filterAndSortDrawSessions,
  linkedReadingIsMissing,
} from '../drawSessionPresentation';
import type { DrawSession } from '../drawTypes';

const session = (id: string, createdAt: string, status: DrawSession['status']): DrawSession => ({
  id,
  userId: 'user-1',
  createdAt,
  updatedAt: createdAt,
  spreadId: 'single-card',
  configuration: {
    cardCount: 1,
    spreadId: 'single-card',
    spreadPositionIds: ['single-card.reflection'],
    reversalMode: 'standard',
    reversedProbability: 0.5,
    rightProbabilityWhenReversed: 0.5,
  },
  status,
  linkedReadingId: status === 'saved' ? 'reading-1' : null,
  cards: [],
});

describe('DrawSession presentation', () => {
  it('filters draft and saved history, then sorts deterministically', () => {
    const sessions = [
      session('older', '2026-07-01T00:00:00.000Z', 'saved'),
      session('newer', '2026-07-02T00:00:00.000Z', 'draft'),
    ];
    expect(filterAndSortDrawSessions(sessions, 'all', 'newest').map((item) => item.id)).toEqual([
      'newer',
      'older',
    ]);
    expect(filterAndSortDrawSessions(sessions, 'saved', 'oldest').map((item) => item.id)).toEqual([
      'older',
    ]);
  });

  it('shows only the ten most recent matching sessions in either sort direction', () => {
    const sessions = Array.from({ length: 14 }, (_, index) =>
      session(
        `session-${index + 1}`,
        `2026-07-${String(index + 1).padStart(2, '0')}T00:00:00.000Z`,
        index % 2 === 0 ? 'saved' : 'draft',
      ),
    );

    const newest = filterAndSortDrawSessions(sessions, 'all', 'newest');
    const oldest = filterAndSortDrawSessions(sessions, 'all', 'oldest');
    const saved = filterAndSortDrawSessions(sessions, 'saved', 'newest');

    expect(newest).toHaveLength(DRAW_HISTORY_LIMIT);
    expect(newest.map((item) => item.id)).toEqual([
      'session-14',
      'session-13',
      'session-12',
      'session-11',
      'session-10',
      'session-9',
      'session-8',
      'session-7',
      'session-6',
      'session-5',
    ]);
    expect(oldest.map((item) => item.id)).toEqual([...newest].reverse().map((item) => item.id));
    expect(saved).toHaveLength(7);
    expect(saved[0]?.id).toBe('session-13');
  });

  it('identifies a deleted linked Reading while keeping the DrawSession available', () => {
    expect(linkedReadingIsMissing(session('saved', '2026-07-01T00:00:00.000Z', 'saved'), [])).toBe(
      true,
    );
  });
});
