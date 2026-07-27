import type { ImportCardCandidate, ImportReadingCandidate } from './importParser';
import { tarotCards } from '../../domain/tarotCards';
import type { AppLanguage } from '../../i18n/languagePreference';
import en from '../../i18n/locales/en.json';
import zhCN from '../../i18n/locales/zh-CN.json';

const cardWarningCodes = new Set([
  'invalid_cards',
  'malformed_card',
  'unknown_card',
  'upright_variant',
]);

const invalidCardsWarning = {
  en: en.importAssistant.warnings.invalid_cards,
  'zh-CN': zhCN.importAssistant.warnings.invalid_cards,
} as const;

function normalize(
  candidate: ImportReadingCandidate,
  language: AppLanguage = 'zh-CN',
): ImportReadingCandidate {
  const cards = candidate.cards.map((card) => ({
    ...card,
    reversalVariant: card.orientation === 'upright' ? null : card.reversalVariant,
  }));
  const hasInvalidCard = cards.some(
    (card) =>
      card.tarotCardId === null ||
      card.orientation === null ||
      (card.orientation === 'upright' && card.reversalVariant !== null),
  );
  const warnings = [
    ...candidate.warnings.filter((warning) => !cardWarningCodes.has(warning.code)),
    ...(hasInvalidCard
      ? [{ code: 'invalid_cards', message: invalidCardsWarning[language], field: 'Cards' }]
      : []),
  ];
  const blocked =
    !candidate.date ||
    !candidate.question.trim() ||
    !cards.length ||
    cards.some(
      (card) =>
        card.tarotCardId === null ||
        card.orientation === null ||
        (card.orientation === 'upright' && card.reversalVariant),
    );
  return { ...candidate, cards, warnings, isValid: !blocked && warnings.length === 0 };
}
export const editCandidate = (
  candidate: ImportReadingCandidate,
  patch: Partial<ImportReadingCandidate>,
  language: AppLanguage = 'zh-CN',
) => normalize({ ...candidate, ...patch }, language);
export const editCard = (
  candidate: ImportReadingCandidate,
  index: number,
  patch: Partial<ImportCardCandidate>,
  language: AppLanguage = 'zh-CN',
) =>
  normalize(
    {
      ...candidate,
      cards: candidate.cards.map((card, i) => (i === index ? { ...card, ...patch } : card)),
    },
    language,
  );
export const addCard = (candidate: ImportReadingCandidate, language: AppLanguage = 'zh-CN') =>
  normalize(
    {
      ...candidate,
      cards: [
        ...candidate.cards,
        {
          tarotCardId: tarotCards[0]!.id,
          rawCardName: language === 'en' ? tarotCards[0]!.name_en : tarotCards[0]!.name_zh,
          orientation: 'upright',
          reversalVariant: null,
          warnings: [],
        },
      ],
    },
    language,
  );
export const deleteCard = (
  candidate: ImportReadingCandidate,
  index: number,
  language: AppLanguage = 'zh-CN',
) => normalize({ ...candidate, cards: candidate.cards.filter((_, i) => i !== index) }, language);
export const moveCard = (
  candidate: ImportReadingCandidate,
  index: number,
  direction: -1 | 1,
  language: AppLanguage = 'zh-CN',
) => {
  const target = index + direction;
  if (target < 0 || target >= candidate.cards.length) return candidate;
  const cards = [...candidate.cards];
  [cards[index], cards[target]] = [cards[target]!, cards[index]!];
  return normalize({ ...candidate, cards }, language);
};
