import type { AppLanguage } from '../../i18n/languagePreference';
import {
  readingCopyCardName,
  readingCopyGenericPosition,
  readingCopyPosition,
  readingCopySpreadName,
  readingCopySpreadType,
  type BuildReadingCopyTextInput,
} from '../draw/copyReadingPrompt';
import type { DrawSession } from '../draw/drawTypes';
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
  language: AppLanguage = 'zh-CN',
): BuildReadingCopyTextInput {
  const storedSpreadId = detail.reading.spread_id;
  const customSnapshot = detail.reading.custom_spread_snapshot ?? null;
  const copySpreadId = storedSpreadId ?? 'open';
  const spreadType = customSnapshot ? 'custom' : readingCopySpreadType(copySpreadId);
  const configuredSpread = storedSpreadId
    ? spreadRepository.getSpread(storedSpreadId)
    : null;
  const spread =
    configuredSpread?.isOpen && detail.cards.length > 0
      ? spreadRepository.resolveSpread(configuredSpread.id, detail.cards.length)
      : configuredSpread;

  return {
    language,
    question: detail.question_text,
    spreadType,
    spreadName:
      customSnapshot?.name ??
      readingCopySpreadName(copySpreadId, language) ??
      (spreadType === 'custom'
        ? readingCopySpreadName('custom', language)
        : spread?.name ?? null),
    spreadDescription: customSnapshot?.description,
    overallInterpretation: detail.reading.interpretation,
    orientationMode: reversalModeForReadingReview(detail, sourceSession),
    cards: detail.cards.map(({ reading_card: card, tarot_card: tarotCard }) => {
      const snapshotPosition =
        customSnapshot?.positions.find(
          (position) => position.sourcePositionId === card.spreadPositionId,
        ) ??
        customSnapshot?.positions.find(
          (position) => position.positionIndex === card.position_order,
        );
      const stableSpreadPosition = card.spreadPositionId
        ? spread?.positions.find(
            (position) => position.id === card.spreadPositionId,
          )
        : undefined;
      const omitGeneratedFreePosition =
        spreadType === 'free' &&
        (!card.position_name ||
          isGeneratedFreePosition(card.position_name, card.position_order));

      const fallbackName = customSnapshot
        ? snapshotPosition?.title ?? card.position_name
        : omitGeneratedFreePosition
          ? null
          : card.position_name ??
            stableSpreadPosition?.title ??
            (spreadType === 'free'
              ? null
              : readingCopyGenericPosition(card.position_order, language));
      const position = readingCopyPosition(
        customSnapshot ? '' : card.spreadPositionId ?? '',
        fallbackName,
        customSnapshot
          ? snapshotPosition?.description
          : stableSpreadPosition?.description,
        language,
      );

      return {
        cardName: tarotCard ? readingCopyCardName(tarotCard, language) : '',
        orientation: card.orientation,
        reversalVariant: card.reversalVariant,
        positionName: position.name,
        positionDescription: position.description,
        interpretation: card.interpretation ?? null,
        order: card.position_order,
      };
    }),
  };
}
