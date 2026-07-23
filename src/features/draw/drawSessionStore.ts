import type { ReadingCardFormValue } from '../readings/readingSchema';
import { spreadRepository } from '../spreads/spreadRepository';
import type { DrawResult, DrawSession } from './drawTypes';

let sequence = 0;
let activeSession: DrawSession | null = null;

function runtimeId(now: Date): string {
  sequence += 1;
  const timestamp = now.getTime().toString(16).padStart(12, '0').slice(-12);
  const counter = sequence.toString(16).padStart(12, '0').slice(-12);

  // The session itself is transient, but this identifier is persisted on drawn cards.
  // Keep it compatible with the database UUID column without a platform random dependency.
  return `${timestamp.slice(0, 8)}-${timestamp.slice(8)}-4${counter.slice(-3)}-8${counter.slice(
    -3,
  )}-${counter}`;
}

export function createDrawSession(result: DrawResult): DrawSession {
  const createdAt = new Date(result.createdAt);
  const id = runtimeId(createdAt);
  return {
    id,
    userId: 'runtime-user',
    createdAt: result.createdAt,
    updatedAt: result.createdAt,
    spreadId: result.configuration.spreadId,
    configuration: { ...result.configuration },
    status: 'draft',
    cards: result.cards.map((card, index) => ({
      ...card,
      drawSessionId: id,
      positionSnapshot: `Card ${index + 1}`,
    })),
    linkedReadingId: null,
  };
}

export function setActiveDrawSession(session: DrawSession | null): void {
  activeSession = session;
}

export function getActiveDrawSession(id?: string): DrawSession | null {
  return activeSession && (!id || activeSession.id === id) ? activeSession : null;
}

export function linkActiveDrawSession(readingId: string): void {
  if (activeSession) activeSession = { ...activeSession, linkedReadingId: readingId };
}

export function drawSessionCardsToForm(session: DrawSession): ReadingCardFormValue[] {
  const customSnapshot = session.configuration.customSpreadSnapshot;
  const spread =
    session.configuration.spreadId === 'free-table' || customSnapshot
      ? null
      : spreadRepository.resolveSpread(
          session.configuration.spreadId,
          session.configuration.spreadId === 'open' ? session.cards.length : undefined,
        );
  return session.cards.map((card, index) => ({
    tarot_card_id: card.tarotCardId,
    position_name:
      customSnapshot?.positions[index]?.title ??
      spread?.positions[index]?.title ??
      card.positionSnapshot ??
      '',
    spreadPositionId: customSnapshot || spread ? card.spreadPositionId : null,
    orientation: card.orientation,
    reversalVariant: card.reversalVariant,
    source: card.source,
    drawSessionId: card.source === 'drawn' ? card.drawSessionId : null,
  }));
}
