import type { UUID } from '../../domain/types';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

import type { ReadingDetail, ReadingRepository } from './readingRepository';
import { reversalStateLabel } from '../draw/reversalPresentation';
import {
  readingCopyCardName,
  readingCopyGenericCard,
  readingCopyPosition,
} from '../draw/copyReadingPrompt';

type ReadingShareTranslations = typeof en.readingDetail.share;

const shareTranslations: Record<AppLanguage, ReadingShareTranslations> = {
  'zh-CN': zhCN.readingDetail.share,
  en: en.readingDetail.share,
};
const statusTranslations: Record<AppLanguage, typeof en.readingDetail.status> = {
  'zh-CN': zhCN.readingDetail.status,
  en: en.readingDetail.status,
};

function formatTemplate(template: string, values: Record<string, string | number>): string {
  return Object.entries(values).reduce(
    (result, [key, value]) => result.replaceAll(`{{${key}}}`, String(value)),
    template,
  );
}

export function buildReadingShareText(
  detail: ReadingDetail,
  language: AppLanguage = 'zh-CN',
): string {
  const translations = shareTranslations[language];
  const dateTime = new Intl.DateTimeFormat(language, {
    timeZone: detail.reading.reading_timezone,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(detail.reading.reading_at));
  const cards = detail.cards.length
    ? detail.cards
        .map(({ reading_card: card, tarot_card: tarotCard }) => {
          const localizedPosition = readingCopyPosition(
            detail.reading.custom_spread_snapshot ? '' : card.spreadPositionId ?? '',
            card.position_name,
            null,
            language,
          ).name;
          const position = localizedPosition
            ? `${localizedPosition}${translations.positionSeparator}`
            : '';
          const name = tarotCard
            ? readingCopyCardName(tarotCard, language)
            : readingCopyGenericCard(card.position_order, language);
          const orientation = reversalStateLabel(
            card.orientation,
            card.reversalVariant,
            language,
          );

          const interpretation = card.interpretation
            ? `\n${formatTemplate(translations.cardInterpretation, {
                value: card.interpretation,
              })}`
            : '';
          return `${formatTemplate(translations.cardLine, {
            order: card.position_order,
            position,
            name,
            orientation,
          })}${interpretation}`;
        })
        .join('\n')
    : translations.emptyCards;
  const status =
    statusTranslations[language][detail.reading.status === 'draft' ? 'draft' : 'saved'];

  return [
    detail.topic.title,
    formatTemplate(translations.question, { value: detail.question_text }),
    formatTemplate(translations.recordedAt, { value: dateTime }),
    formatTemplate(translations.status, { value: status }),
    translations.cardsHeading,
    cards,
    formatTemplate(translations.overall, {
      value: detail.reading.interpretation ?? translations.emptyOverall,
    }),
  ].join('\n');
}

export async function deleteReadingAfterConfirmation(
  repository: ReadingRepository,
  readingId: UUID,
  confirmed: boolean,
): Promise<boolean> {
  if (!confirmed) {
    return false;
  }

  await repository.deleteReading(readingId);

  return true;
}
