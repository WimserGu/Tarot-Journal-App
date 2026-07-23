import type { CustomSpreadSnapshot, TarotCard } from '../../domain/types';
import type { DrawConfiguration, NormalizedTablePlacement } from '../draw/drawTypes';

export function isCustomSpreadConfiguration(
  configuration: Pick<DrawConfiguration, 'customSpreadSnapshot'>,
): boolean {
  return configuration.customSpreadSnapshot !== undefined;
}

export function customSpreadCardLimit(
  configuration: Pick<DrawConfiguration, 'customSpreadSnapshot'>,
): number | null {
  return configuration.customSpreadSnapshot?.cardCount ?? null;
}

export function cardsForCustomSpreadDeck(
  cards: readonly TarotCard[],
  snapshot: Pick<CustomSpreadSnapshot, 'deckMode'> | null | undefined,
): TarotCard[] {
  if (!snapshot || snapshot.deckMode === 'full') return [...cards];
  return cards.filter((card) => card.arcana === snapshot.deckMode);
}

export function customSpreadPosition(
  snapshot: CustomSpreadSnapshot | null | undefined,
  index: number,
) {
  return snapshot?.positions.find((position) => position.positionIndex === index + 1) ?? null;
}

export function customSpreadInitialPlacement(
  snapshot: CustomSpreadSnapshot | null | undefined,
  index: number,
): NormalizedTablePlacement | undefined {
  const position = customSpreadPosition(snapshot, index);
  return position
    ? { x: position.normalizedX, y: position.normalizedY, zIndex: position.zIndex }
    : undefined;
}
