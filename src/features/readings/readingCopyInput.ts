import type { DrawSession } from '../draw/drawTypes';
import {
  readingCopyPosition,
  readingCopySpreadType,
  type BuildReadingCopyTextInput,
} from '../draw/copyReadingPrompt';
import { spreadRepository } from '../spreads/spreadRepository';

import type { ReadingDetail } from './readingRepository';
import { reversalModeForReadingReview } from './readingReviewTable';

function isGeneratedFreePosition(name: string | null, order: number): boolean {
  const normalized = name?.trim();
  return normalized === `Card ${order}` || normalized === `第${order}张`;
}

export function buildSavedReadingCopyInput(
  detail: ReadingDetail,
  sourceSession: DrawSession | null,
): BuildReadingCopyTextInput {
  const storedSpreadId = detail.reading.spread_id;
  const copySpreadId = storedSpreadId ?? 'open';
  const spreadType = readingCopySpreadType(copySpreadId);
  const configuredSpread = storedSpreadId
    ? spreadRepository.getSpread(storedSpreadId)
    : null;
  const spread =
    configuredSpread?.isOpen && detail.cards.length > 0
      ? spreadRepository.resolveSpread(configuredSpread.id, detail.cards.length)
      : configuredSpread;

  return {
    question: detail.question_text,
    spreadType,
    spreadName:
      spread?.name ??
      (spreadType === 'free'
        ? '自由牌阵'
        : spreadType === 'custom'
          ? '自定义牌阵'
          : null),
    orientationMode: reversalModeForReadingReview(detail, sourceSession),
    cards: detail.cards.map(({ reading_card: card, tarot_card: tarotCard }) => {
      const spreadPosition =
        spread?.positions.find((position) => position.id === card.spreadPositionId) ??
        spread?.positions[card.position_order - 1];
      const omitGeneratedFreePosition =
        spreadType === 'free' &&
        (!card.position_name ||
          isGeneratedFreePosition(card.position_name, card.position_order));
      const position = readingCopyPosition(
        card.spreadPositionId ?? '',
        omitGeneratedFreePosition
          ? null
          : card.position_name ?? spreadPosition?.title,
        spreadPosition?.description,
      );

      return {
        cardName: tarotCard?.name_zh ?? '',
        orientation: card.orientation,
        reversalVariant: card.reversalVariant,
        positionName: position.name,
        positionDescription: position.description,
        order: card.position_order,
      };
    }),
  };
}
