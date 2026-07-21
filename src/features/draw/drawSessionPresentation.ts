import type { Reading } from '../../domain/types';
import type { DrawSession } from './drawTypes';

export type DrawHistoryStatusFilter = 'all' | 'draft' | 'saved';
export type DrawHistorySort = 'newest' | 'oldest';

export const DRAW_HISTORY_LIMIT = 10;

export function filterAndSortDrawSessions(
  sessions: readonly DrawSession[],
  filter: DrawHistoryStatusFilter,
  sort: DrawHistorySort,
): DrawSession[] {
  const recentSessions = sessions
    .filter((session) => filter === 'all' || session.status === filter)
    .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
    .slice(0, DRAW_HISTORY_LIMIT);
  return sort === 'newest' ? recentSessions : recentSessions.reverse();
}

export function linkedReadingIsMissing(
  session: DrawSession,
  relatedReadings: readonly Reading[],
): boolean {
  return (
    session.linkedReadingId !== null &&
    !relatedReadings.some((reading) => reading.id === session.linkedReadingId)
  );
}
