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

/**
 * Prefer the in-memory draft while the draw screen is still open. Draw edits
 * are persisted through a coalescing queue, so a just-opened Reading form can
 * briefly observe the previous database snapshot. A saved database session is
 * authoritative, but two draft snapshots with the same id belong to the same
 * active draw and the in-memory one contains the latest user interaction.
 */
export function preferCurrentDrawSession(
  persisted: DrawSession | null,
  current: DrawSession | null,
): DrawSession | null {
  if (!persisted) return current;
  if (!current || current.id !== persisted.id) return persisted;
  if (persisted.status === 'saved' || persisted.status === 'discarded') return persisted;
  return current;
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

/**
 * Keep the persisted DrawSession card snapshot authoritative when a Reading
 * form is submitted. React Hook Form can briefly contain only part of the
 * snapshot while the draw screen is handing off to the form; saving that
 * partial array creates a Reading row without all of its drawn cards.
 *
 * User-entered position labels and interpretations are retained when they
 * belong to the same card position. Card identity, source and draw-session
 * ownership always come from the DrawSession snapshot.
 */
export function drawSessionCardsForReading(
  session: DrawSession,
  formCards: readonly ReadingCardFormValue[],
): ReadingCardFormValue[] {
  const sessionCards = drawSessionCardsToForm(session);
  if (sessionCards.length === 0) return [...formCards];

  return sessionCards.map((sessionCard, index) => {
    const formCard = formCards[index];
    const sameCard = formCard?.tarot_card_id === sessionCard.tarot_card_id;
    return {
      ...sessionCard,
      position_name:
        sameCard && formCard.position_name.trim().length > 0
          ? formCard.position_name
          : sessionCard.position_name,
      orientation: sameCard ? formCard.orientation : sessionCard.orientation,
      reversalVariant: sameCard ? formCard.reversalVariant : sessionCard.reversalVariant,
      interpretation: sameCard ? formCard.interpretation : sessionCard.interpretation,
    };
  });
}
