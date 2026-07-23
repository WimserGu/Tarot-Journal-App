import type { DrawSession } from './drawTypes';
import { RECORD_TEXT_MAX_LENGTH } from '../../domain/recordText';
import { ValidationRepositoryError } from '../../repositories/repositoryErrors';

export type DrawRitualStage = NonNullable<DrawSession['configuration']['ritual']>['stage'];

export function ritualState(session: DrawSession) {
  return (
    session.configuration.ritual ?? {
      stage: 'prepare' as const,
      drawnCount: 0,
      revealedPositionIndexes: [],
    }
  );
}

function withRitual(session: DrawSession, ritual: ReturnType<typeof ritualState>): DrawSession {
  return { ...session, configuration: { ...session.configuration, ritual } };
}

export function startRitual(session: DrawSession): DrawSession {
  return withRitual(session, { ...ritualState(session), stage: 'draw' });
}

export function drawNextCard(session: DrawSession): DrawSession {
  const ritual = ritualState(session);
  const drawnCount = Math.min(session.cards.length, ritual.drawnCount + 1);
  return withRitual(session, {
    ...ritual,
    drawnCount,
    stage: drawnCount === session.cards.length ? 'reveal' : 'draw',
  });
}

export function revealCard(session: DrawSession, positionIndex: number): DrawSession {
  const ritual = ritualState(session);
  if (positionIndex >= ritual.drawnCount || ritual.revealedPositionIndexes.includes(positionIndex))
    return session;
  // Keep append order: this is the user's actual reveal order, not table order.
  const revealedPositionIndexes = [...ritual.revealedPositionIndexes, positionIndex];
  return withRitual(session, {
    ...ritual,
    revealedPositionIndexes,
    stage: revealedPositionIndexes.length === session.cards.length ? 'reflection' : 'reveal',
  });
}

export function revealAllCards(session: DrawSession): DrawSession {
  const ritual = ritualState(session);
  if (
    ritual.drawnCount !== session.cards.length ||
    ritual.revealedPositionIndexes.length === session.cards.length
  ) {
    return session;
  }

  const revealed = new Set(ritual.revealedPositionIndexes);
  const revealedPositionIndexes = [
    ...ritual.revealedPositionIndexes,
    ...session.cards
      .map((_, positionIndex) => positionIndex)
      .filter((positionIndex) => !revealed.has(positionIndex)),
  ];

  return withRitual(session, {
    ...ritual,
    revealedPositionIndexes,
    stage: 'reflection',
  });
}

export function setObservationMode(session: DrawSession, isObserving: boolean): DrawSession {
  return withRitual(session, { ...ritualState(session), isObserving });
}

export function setCardNote(session: DrawSession, cardId: string, note: string): DrawSession {
  if (note.length > RECORD_TEXT_MAX_LENGTH) {
    throw new ValidationRepositoryError(
      `临时观察备注不能超过 ${RECORD_TEXT_MAX_LENGTH} 个字符。`,
      'drawCardNote',
    );
  }
  const ritual = ritualState(session);
  const cardNotes = { ...(ritual.cardNotes ?? {}) };
  if (note.trim()) cardNotes[cardId] = note;
  else delete cardNotes[cardId];
  return withRitual(session, { ...ritual, cardNotes });
}

export function beginReveal(session: DrawSession): DrawSession {
  const ritual = ritualState(session);
  return ritual.drawnCount === session.cards.length
    ? withRitual(session, { ...ritual, stage: 'reveal' })
    : session;
}
