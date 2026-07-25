import type { CardOrientation, ReversalVariant } from '../../domain/types';
import type { AppLanguage } from '../../i18n/languagePreference';
import type { ReversalMode } from './drawTypes';
import {
  formatReadingCopyHeading,
  formatReadingCopyOrder,
  getReadingCopyFeedback,
  getReadingCopyTranslations,
  type ReadingCopyTranslations,
} from './readingCopyTranslations';

export type ReadingCopySpreadType = 'single' | 'three-card' | 'custom' | 'free';

export type ReadingCopyCard = {
  cardName: string;
  orientation: CardOrientation;
  reversalVariant: ReversalVariant;
  positionName?: string | null;
  positionDescription?: string | null;
  interpretation?: string | null;
  order: number;
};

export type BuildReadingCopyTextInput = {
  language?: AppLanguage;
  question?: string | null;
  spreadType: ReadingCopySpreadType;
  spreadName?: string | null;
  spreadDescription?: string | null;
  overallInterpretation?: string | null;
  orientationMode: ReversalMode;
  cards: readonly ReadingCopyCard[];
};

export type CopyReadingTextResult = 'success' | 'failure';

export const COPY_READING_FEEDBACK = Object.freeze(
  getReadingCopyFeedback('zh-CN'),
);

export function readingCopyFeedback(
  language: AppLanguage = 'zh-CN',
): typeof COPY_READING_FEEDBACK {
  return getReadingCopyFeedback(language);
}

type BuiltInPositionKey = keyof ReadingCopyTranslations['builtInPositions'];
type SpreadTranslationKey = keyof ReadingCopyTranslations['spreadDescriptions'];
type DefaultSpreadNameKey = keyof ReadingCopyTranslations['defaultSpreadNames'];

const BUILT_IN_POSITION_KEYS: Record<string, BuiltInPositionKey> = {
  'single-card.reflection': 'singleCardReflection',
  'three-cards.past': 'threeCardsPast',
  'three-cards.present': 'threeCardsPresent',
  'three-cards.future': 'threeCardsFuture',
  'situation.situation': 'situationSituation',
  'situation.challenge': 'situationChallenge',
  'situation.advice': 'situationAdvice',
};

const BUILT_IN_SPREAD_NAME_KEYS: Record<string, DefaultSpreadNameKey> = {
  custom: 'custom',
  'single-card': 'single',
  'three-cards': 'threeCard',
  situation: 'situation',
  open: 'free',
  'free-table': 'free',
};

function spreadTranslationKey(spreadType: ReadingCopySpreadType): SpreadTranslationKey {
  return spreadType === 'three-card' ? 'threeCard' : spreadType;
}

function translationsFor(input: BuildReadingCopyTextInput): ReadingCopyTranslations {
  return getReadingCopyTranslations(input.language);
}

function defaultSpreadName(
  translations: ReadingCopyTranslations,
  spreadType: ReadingCopySpreadType,
): string {
  return translations.defaultSpreadNames[spreadTranslationKey(spreadType)];
}

export function readingCopySpreadType(spreadId: string): ReadingCopySpreadType {
  if (spreadId === 'single-card') return 'single';
  if (spreadId === 'three-cards' || spreadId === 'situation') return 'three-card';
  if (spreadId === 'free-table' || spreadId === 'open') return 'free';
  return 'custom';
}

export function readingCopyCardName(
  card: { name_zh: string; name_en: string },
  language: AppLanguage = 'zh-CN',
): string {
  return language === 'en' ? card.name_en : card.name_zh;
}

export function readingCopySpreadName(
  spreadId: string,
  language: AppLanguage = 'zh-CN',
): string | null {
  const key = BUILT_IN_SPREAD_NAME_KEYS[spreadId];
  return key ? getReadingCopyTranslations(language).defaultSpreadNames[key] : null;
}

export function readingCopyGenericPosition(
  order: number,
  language: AppLanguage = 'zh-CN',
): string {
  return formatReadingCopyOrder(
    getReadingCopyTranslations(language).labels.genericPosition,
    order,
  );
}

export function readingCopyGenericCard(
  order: number,
  language: AppLanguage = 'zh-CN',
): string {
  return formatReadingCopyOrder(
    getReadingCopyTranslations(language).labels.genericCard,
    order,
  );
}

export function readingCopyPosition(
  spreadPositionId: string,
  fallbackName?: string | null,
  fallbackDescription?: string | null,
  language: AppLanguage = 'zh-CN',
): { name: string | null; description: string | null } {
  const translations = getReadingCopyTranslations(language);
  const positionKey = BUILT_IN_POSITION_KEYS[spreadPositionId];
  if (positionKey) return translations.builtInPositions[positionKey];
  return {
    name: fallbackName?.trim() || null,
    description: fallbackDescription?.trim() || null,
  };
}

export function readingCopyOrientationLabel(
  mode: ReversalMode,
  orientation: CardOrientation,
  reversalVariant: ReversalVariant,
  includeDualMeaning = true,
  language: AppLanguage = 'zh-CN',
): string | null {
  const orientations = getReadingCopyTranslations(language).orientations;
  if (orientation === 'upright') return orientations.brief.upright;
  if (mode === 'disabled') return null;
  if (mode === 'standard') return orientations.brief.reversed;
  if (reversalVariant === 'left') {
    return includeDualMeaning ? orientations.detailed.left : orientations.brief.left;
  }
  if (reversalVariant === 'right') {
    return includeDualMeaning ? orientations.detailed.right : orientations.brief.right;
  }
  return null;
}

export function canBuildReadingCopyText(input: BuildReadingCopyTextInput): boolean {
  if (input.cards.length === 0) return false;
  const orders = new Set<number>();
  return input.cards.every((card) => {
    if (!card.cardName.trim() || !Number.isInteger(card.order) || card.order < 1) return false;
    if (orders.has(card.order)) return false;
    orders.add(card.order);
    return (
      readingCopyOrientationLabel(
        input.orientationMode,
        card.orientation,
        card.reversalVariant,
        true,
        input.language,
      ) !== null
    );
  });
}

export function canCopyRevealedReading(
  input: BuildReadingCopyTextInput,
  revealedCardOrders: readonly number[],
  requiredCardCount: number,
): boolean {
  if (
    !Number.isInteger(requiredCardCount) ||
    requiredCardCount < 1 ||
    input.cards.length !== requiredCardCount ||
    !canBuildReadingCopyText(input)
  ) {
    return false;
  }
  const revealed = new Set(revealedCardOrders);
  return input.cards.every((card) => revealed.has(card.order));
}

function sortedCopyCards(input: BuildReadingCopyTextInput): ReadingCopyCard[] {
  return [...input.cards].sort((first, second) => first.order - second.order);
}

function aiResultLine(card: ReadingCopyCard, input: BuildReadingCopyTextInput): string {
  const translations = translationsFor(input);
  const direction = readingCopyOrientationLabel(
    input.orientationMode,
    card.orientation,
    card.reversalVariant,
    true,
    input.language,
  );
  if (!direction) throw new Error('The card orientation is incomplete.');

  const positionName = card.positionName?.trim() || null;
  const fallbackPosition =
    input.spreadType === 'three-card' && !positionName
      ? formatReadingCopyOrder(translations.labels.genericCard, card.order)
      : null;
  const positionPrefix = positionName ?? fallbackPosition;
  const result = `${card.cardName.trim()}${translations.format.inlineSeparator}${direction}`;
  const firstLine = positionPrefix
    ? `${card.order}. ${positionPrefix}${translations.format.labelSeparator}${result}`
    : `${card.order}. ${result}`;
  const positionDescription = card.positionDescription?.trim();
  const details = [
    positionDescription
      ? `   ${translations.labels.positionMeaning}${translations.format.labelSeparator}${positionDescription}`
      : null,
    card.interpretation?.trim()
      ? `   ${translations.labels.userNote}${translations.format.labelSeparator}${card.interpretation.trim()}`
      : null,
  ].filter((value): value is string => Boolean(value));
  return details.length > 0 ? `${firstLine}\n${details.join('\n')}` : firstLine;
}

export function buildPlainCopyText(input: BuildReadingCopyTextInput): string {
  if (!canBuildReadingCopyText(input)) throw new Error('The reading copy data is incomplete.');

  const translations = translationsFor(input);
  const blocks: string[] = [];
  const question = input.question?.trim();
  if (question) {
    blocks.push(`${translations.labels.question}${translations.format.blockSeparator}\n${question}`);
  }
  if (input.spreadType === 'custom') {
    blocks.push(
      `${translations.labels.spread}${translations.format.labelSeparator}${
        input.spreadName?.trim() || defaultSpreadName(translations, input.spreadType)
      }`,
    );
  }

  const cards = sortedCopyCards(input);
  const hasPositions = cards.some((card) => Boolean(card.positionName?.trim()));
  const cardText = cards
    .map((card) => {
      const direction = readingCopyOrientationLabel(
        input.orientationMode,
        card.orientation,
        card.reversalVariant,
        false,
        input.language,
      );
      if (!direction) throw new Error('The card orientation is incomplete.');
      const result = `${card.cardName.trim()}${translations.format.inlineSeparator}${direction}`;
      const positionName = card.positionName?.trim();
      const base = positionName
        ? `${positionName}${translations.format.blockSeparator}\n${result}`
        : result;
      return card.interpretation?.trim()
        ? `${base}\n${translations.labels.interpretation}${
            translations.format.labelSeparator
          }${card.interpretation.trim()}`
        : base;
    })
    .join(hasPositions ? '\n\n' : '\n');
  blocks.push(cardText);
  if (input.overallInterpretation?.trim()) {
    blocks.push(
      `${translations.labels.overallInterpretation}${
        translations.format.blockSeparator
      }\n${input.overallInterpretation.trim()}`,
    );
  }

  return blocks.join('\n\n');
}

export function buildAIPromptText(input: BuildReadingCopyTextInput): string {
  if (!canBuildReadingCopyText(input)) throw new Error('The reading copy data is incomplete.');

  const translations = translationsFor(input);
  const spreadKey = spreadTranslationKey(input.spreadType);
  const blocks: string[] = [];
  const cards = sortedCopyCards(input);
  const question = input.question?.trim();
  if (question) {
    blocks.push(
      `${formatReadingCopyHeading(translations, translations.headings.question)}\n${question}`,
    );
  }

  blocks.push(
    `${formatReadingCopyHeading(translations, translations.headings.spread)}\n${
      input.spreadName?.trim() || defaultSpreadName(translations, input.spreadType)
    }`,
  );
  const savedSpreadDescription = input.spreadDescription?.trim();
  const customPositionDescriptions =
    input.spreadType === 'custom'
      ? cards
          .map((card) => {
            const description = card.positionDescription?.trim();
            if (!description) return null;
            const name =
              card.positionName?.trim() ||
              formatReadingCopyOrder(translations.labels.genericPosition, card.order);
            return `${card.order}. ${name}${translations.format.labelSeparator}${description}`;
          })
          .filter((value): value is string => Boolean(value))
      : [];
  blocks.push(
    `${formatReadingCopyHeading(translations, translations.headings.spreadDescription)}\n${[
      savedSpreadDescription
        ? `${translations.labels.originalSpreadDescription}${
            translations.format.labelSeparator
          }${savedSpreadDescription}`
        : null,
      customPositionDescriptions.length > 0
        ? `${translations.labels.positionNotes}${translations.format.blockSeparator}\n${customPositionDescriptions.join('\n')}`
        : null,
      translations.spreadDescriptions[spreadKey],
    ]
      .filter((value): value is string => Boolean(value))
      .join('\n')}`,
  );
  blocks.push(
    `${formatReadingCopyHeading(translations, translations.headings.orientationRules)}\n${translations.orientations.rules[input.orientationMode].join('\n')}`,
  );
  blocks.push(
    `${formatReadingCopyHeading(translations, translations.headings.result)}\n${cards
      .map((card) => aiResultLine(card, input))
      .join('\n\n')}`,
  );
  if (input.overallInterpretation?.trim()) {
    blocks.push(
      `${formatReadingCopyHeading(
        translations,
        translations.headings.overallInterpretation,
      )}\n${input.overallInterpretation.trim()}`,
    );
  }
  blocks.push(
    `${formatReadingCopyHeading(
      translations,
      translations.headings.interpretationRequirements,
    )}\n${translations.spreadRequirements[spreadKey]}\n\n${translations.labels.generalRules}${
      translations.format.blockSeparator
    }\n- ${translations.commonRequirements.join('\n- ')}`,
  );
  return blocks.join('\n\n');
}

/** Backward-compatible name for the original AI prompt builder. */
export const buildReadingCopyText = buildAIPromptText;

export async function copyReadingText(
  input: BuildReadingCopyTextInput,
  buildText: (value: BuildReadingCopyTextInput) => string,
  writeText: (value: string) => Promise<boolean | void>,
): Promise<CopyReadingTextResult> {
  try {
    const written = await writeText(buildText(input));
    return written === false ? 'failure' : 'success';
  } catch {
    return 'failure';
  }
}
