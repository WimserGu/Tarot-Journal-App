import type {
  CardOrientation,
  CustomSpreadPositionOrientation,
  ReversalVariant,
} from '../../domain/types';
import type { AppLanguage } from '../../i18n/languagePreference';
import {
  readingCopyCardName,
  readingCopyGenericCard,
  readingCopyGenericPosition,
  readingCopyPosition,
} from '../draw/copyReadingPrompt';
import type { DrawSession, NormalizedTablePlacement, ReversalMode } from '../draw/drawTypes';
import {
  nextTableZIndex,
  normalizeTablePlacement,
  tablePlacementKey,
} from '../draw/tablePlacement';
import { reversalStatesForMode } from '../draw/reversalPresentation';
import { spreadRepository } from '../spreads/spreadRepository';

import type { ReadingDetail } from './readingRepository';

export type ReadingReviewTableCard = {
  id: string;
  tarotCardId: number;
  cardName: string;
  order: number;
  orientation: CardOrientation;
  reversalVariant: ReversalVariant;
  positionName: string;
  positionDescription: string | null;
  layoutOrientation: CustomSpreadPositionOrientation;
};

export type ReadingReviewTableState = {
  cards: ReadingReviewTableCard[];
  fullyReversedByCardId: Record<string, boolean>;
  placementsByCardId: Record<string, NormalizedTablePlacement>;
  reversalMode: ReversalMode;
  usesSavedDrawLayout: boolean;
};

function reviewGridShape(cardCount: number): { columns: number; rows: number } {
  if (cardCount <= 1) return { columns: 1, rows: 1 };
  if (cardCount <= 3) return { columns: cardCount, rows: 1 };
  if (cardCount <= 6) return { columns: 3, rows: 2 };
  return { columns: 5, rows: 2 };
}

export function defaultReadingReviewPlacement(
  index: number,
  cardCount: number,
): NormalizedTablePlacement {
  const { columns, rows } = reviewGridShape(cardCount);
  const row = Math.floor(index / columns);
  const column = index % columns;
  const cardsInRow = Math.min(columns, cardCount - row * columns);
  const x = cardsInRow === 1 ? 0.5 : (column + 0.5) / cardsInRow;
  const y = rows === 1 ? 0.5 : (row + 0.5) / rows;

  return normalizeTablePlacement({ x, y, zIndex: index + 1 }, index);
}

export function originalDrawSessionId(detail: ReadingDetail): string | null {
  return (
    detail.cards.find(
      ({ reading_card: card }) => card.source === 'drawn' && card.drawSessionId !== null,
    )?.reading_card.drawSessionId ?? null
  );
}

export function reversalModeForReadingReview(
  detail: ReadingDetail,
  sourceSession: DrawSession | null,
): ReversalMode {
  if (detail.reading.custom_spread_snapshot) {
    return detail.reading.custom_spread_snapshot.reversalMode;
  }
  const containsDirectionalReversal = detail.cards.some(
    ({ reading_card: card }) =>
      card.orientation === 'reversed' && card.reversalVariant !== null,
  );
  if (containsDirectionalReversal) return 'dual';

  const containsTraditionalReversal = detail.cards.some(
    ({ reading_card: card }) => card.orientation === 'reversed',
  );
  if (sourceSession?.configuration.reversalMode === 'dual') return 'dual';
  if (containsTraditionalReversal) return 'standard';
  return sourceSession?.configuration.reversalMode ?? 'disabled';
}

export function buildReadingReviewTableState(
  detail: ReadingDetail,
  sourceSession: DrawSession | null,
  language: AppLanguage = 'zh-CN',
): ReadingReviewTableState {
  const orderedCards = [...detail.cards].sort(
    (first, second) =>
      first.reading_card.position_order - second.reading_card.position_order,
  );
  const spread = detail.reading.spread_id
    ? spreadRepository.resolveSpread(
        detail.reading.spread_id,
        detail.reading.spread_id === 'open' ? orderedCards.length : undefined,
      )
    : null;
  const customSnapshot = detail.reading.custom_spread_snapshot ?? null;
  let usesSavedDrawLayout = false;
  const cards: ReadingReviewTableCard[] = [];
  const placementsByCardId: Record<string, NormalizedTablePlacement> = {};

  orderedCards.forEach(({ reading_card: readingCard, tarot_card: tarotCard }, index) => {
    if (readingCard.tarot_card_id === null) return;
    const spreadPosition = readingCard.spreadPositionId
      ? spread?.positions.find(
          (position) => position.id === readingCard.spreadPositionId,
        )
      : undefined;
    const customPosition =
      customSnapshot?.positions.find(
        (position) => position.sourcePositionId === readingCard.spreadPositionId,
      ) ??
      customSnapshot?.positions.find(
        (position) => position.positionIndex === readingCard.position_order,
      );
    const sourceCard = sourceSession?.cards.find(
      (card) => card.positionIndex === readingCard.position_order - 1,
    );
    const storedPlacements = sourceSession?.configuration.table?.placementsByCardId;
    const storedPlacement = sourceCard
      ? (storedPlacements?.[tablePlacementKey(sourceCard)] ?? storedPlacements?.[sourceCard.id])
      : undefined;
    const localizedPosition = readingCopyPosition(
      customSnapshot ? '' : readingCard.spreadPositionId ?? '',
      customPosition?.title ??
        readingCard.position_name ??
        spreadPosition?.title ??
        readingCopyGenericPosition(readingCard.position_order, language),
      customPosition?.description ?? spreadPosition?.description,
      language,
    );

    cards.push({
      id: readingCard.id,
      tarotCardId: readingCard.tarot_card_id,
      cardName: tarotCard
        ? readingCopyCardName(tarotCard, language)
        : readingCopyGenericCard(readingCard.position_order, language),
      order: readingCard.position_order,
      orientation: readingCard.orientation,
      reversalVariant: readingCard.reversalVariant,
      positionName:
        localizedPosition.name ??
        readingCopyGenericPosition(readingCard.position_order, language),
      positionDescription: localizedPosition.description,
      layoutOrientation: customPosition?.orientation ?? 'portrait',
    });
    placementsByCardId[readingCard.id] = storedPlacement
      ? normalizeTablePlacement(storedPlacement, index)
      : customPosition
        ? normalizeTablePlacement({
            x: customPosition.normalizedX,
            y: customPosition.normalizedY,
            zIndex: customPosition.zIndex,
          }, index)
        : defaultReadingReviewPlacement(index, orderedCards.length);
    usesSavedDrawLayout ||= storedPlacement !== undefined || customPosition !== undefined;
  });

  return {
    cards,
    fullyReversedByCardId: {},
    placementsByCardId,
    reversalMode: reversalModeForReadingReview(detail, sourceSession),
    usesSavedDrawLayout,
  };
}

export function moveReadingReviewCard(
  state: ReadingReviewTableState,
  cardId: string,
  placement: NormalizedTablePlacement,
): ReadingReviewTableState {
  const index = state.cards.findIndex((card) => card.id === cardId);
  if (index < 0) return state;
  const zIndex = nextTableZIndex({ placementsByCardId: state.placementsByCardId });
  return {
    ...state,
    placementsByCardId: {
      ...state.placementsByCardId,
      [cardId]: normalizeTablePlacement({ ...placement, zIndex }, index),
    },
  };
}

export function cycleReadingReviewCardOrientation(
  state: ReadingReviewTableState,
  cardId: string,
): ReadingReviewTableState {
  const states = reversalStatesForMode(state.reversalMode);
  if (states.length <= 1) return state;
  return {
    ...state,
    cards: state.cards.map((card) => {
      if (card.id !== cardId) return card;
      const currentIndex = states.findIndex(
        (candidate) =>
          candidate.orientation === card.orientation &&
          candidate.reversalVariant === card.reversalVariant,
      );
      const next = states[(currentIndex + 1) % states.length] ?? states[0]!;
      return {
        ...card,
        orientation: next.orientation,
        reversalVariant: next.reversalVariant,
      };
    }),
  };
}

export function readingReviewArtworkRotation(
  orientation: CardOrientation,
  reversalVariant: ReversalVariant,
  fullyReversed = false,
): number {
  if (orientation === 'upright') return 0;
  if (fullyReversed && reversalVariant === 'left') return -180;
  if (fullyReversed && reversalVariant === 'right') return 180;
  if (reversalVariant === 'left') return -30;
  if (reversalVariant === 'right') return 30;
  return 180;
}

export function toggleReadingReviewCardInspection(
  state: ReadingReviewTableState,
  cardId: string,
): ReadingReviewTableState {
  const card = state.cards.find((item) => item.id === cardId);
  if (
    !card ||
    state.reversalMode !== 'dual' ||
    card.orientation !== 'reversed' ||
    (card.reversalVariant !== 'left' && card.reversalVariant !== 'right')
  )
    return state;
  return {
    ...state,
    fullyReversedByCardId: {
      ...state.fullyReversedByCardId,
      [cardId]: !state.fullyReversedByCardId[cardId],
    },
  };
}

export function readingReviewTableHasChanges(
  initialState: ReadingReviewTableState,
  currentState: ReadingReviewTableState,
): boolean {
  if (initialState.cards.length !== currentState.cards.length) return true;
  if (
    initialState.cards.some(
      (card) =>
        Boolean(initialState.fullyReversedByCardId[card.id]) !==
        Boolean(currentState.fullyReversedByCardId[card.id]),
    )
  )
    return true;
  return initialState.cards.some((initialCard, index) => {
    const currentCard = currentState.cards[index];
    if (
      !currentCard ||
      initialCard.id !== currentCard.id ||
      initialCard.orientation !== currentCard.orientation ||
      initialCard.reversalVariant !== currentCard.reversalVariant
    )
      return true;
    const initialPlacement = initialState.placementsByCardId[initialCard.id];
    const currentPlacement = currentState.placementsByCardId[initialCard.id];
    return (
      !initialPlacement ||
      !currentPlacement ||
      initialPlacement.x !== currentPlacement.x ||
      initialPlacement.y !== currentPlacement.y ||
      initialPlacement.zIndex !== currentPlacement.zIndex
    );
  });
}

export function resetReadingReviewTableState(
  initialState: ReadingReviewTableState,
): ReadingReviewTableState {
  return {
    ...initialState,
    cards: initialState.cards.map((card) => ({ ...card })),
    fullyReversedByCardId: { ...initialState.fullyReversedByCardId },
    placementsByCardId: Object.fromEntries(
      Object.entries(initialState.placementsByCardId).map(([cardId, placement]) => [
        cardId,
        { ...placement },
      ]),
    ),
  };
}
