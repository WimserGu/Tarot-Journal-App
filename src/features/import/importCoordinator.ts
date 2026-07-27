import type { ReadingRepository } from '../readings/readingRepository';
import type { ImportReadingCandidate } from './importParser';
import type { Topic } from '../../domain/types';
export type ImportItemResult = { importId: string; readingId?: string; error?: string };
export type BatchImportResult = {
  succeeded: ImportItemResult[];
  failed: ImportItemResult[];
  skipped: ImportItemResult[];
};
export type ImportCoordinatorMessages = {
  alreadyInProgress: string;
  alreadyImported: string;
  questionRequired: string;
  dateRequired: string;
  topicRequired: string;
  cardsNeedCorrection: string;
  importFailed: string;
};
const defaultMessages: ImportCoordinatorMessages = {
  alreadyInProgress: 'Import already in progress.',
  alreadyImported: 'Already imported.',
  questionRequired: 'Question is required.',
  dateRequired: 'Date is required.',
  topicRequired: 'Topic selection is required.',
  cardsNeedCorrection: 'Cards need correction.',
  importFailed: 'Import failed.',
};
let active = false;
function valid(
  candidate: ImportReadingCandidate,
  topicId: string | undefined,
  messages: ImportCoordinatorMessages,
): string | null {
  if (candidate.excluded) return 'skipped';
  if (!candidate.question.trim()) return messages.questionRequired;
  if (!candidate.date) return messages.dateRequired;
  if (!topicId) return messages.topicRequired;
  if (
    !candidate.cards.length ||
    candidate.cards.some(
      (card) =>
        card.tarotCardId === null ||
        card.orientation === null ||
        (card.orientation === 'upright' && card.reversalVariant),
    )
  )
    return messages.cardsNeedCorrection;
  return null;
}
export async function importReviewedReadings(args: {
  candidates: readonly ImportReadingCandidate[];
  topicIds: ReadonlyMap<string, string>;
  questionTagIds?: ReadonlyMap<string, string>;
  topics: readonly Topic[];
  repository: ReadingRepository;
  timeZone: string;
  alreadySucceeded?: ReadonlySet<string>;
  messages?: ImportCoordinatorMessages;
}): Promise<BatchImportResult> {
  const messages = args.messages ?? defaultMessages;
  if (active)
    return {
      succeeded: [],
      failed: [{ importId: 'batch', error: messages.alreadyInProgress }],
      skipped: [],
    };
  active = true;
  try {
    const result: BatchImportResult = { succeeded: [], failed: [], skipped: [] };
    for (const candidate of [...args.candidates].sort((a, b) => a.sourceOrder - b.sourceOrder)) {
      if (args.alreadySucceeded?.has(candidate.importId)) {
        result.skipped.push({ importId: candidate.importId, error: messages.alreadyImported });
        continue;
      }
      const topicId = args.topicIds.get(candidate.importId);
      const reason = valid(candidate, topicId, messages);
      if (reason) {
        (reason === 'skipped' ? result.skipped : result.failed).push({
          importId: candidate.importId,
          error: reason,
        });
        continue;
      }
      try {
        const reading = await args.repository.createReading({
          topic_id: topicId!,
          question_tag_id: args.questionTagIds?.get(candidate.importId) ?? null,
          question_template_id: null,
          temporary_question: candidate.question,
          spread_id: null,
          reading_at: `${candidate.date}T12:00:00.000Z`,
          reading_timezone: args.timeZone,
          interpretation: candidate.notes,
          status: 'completed',
          cards: candidate.cards.map((card, index) => ({
            tarot_card_id: card.tarotCardId,
            position_name: null,
            position_order: index + 1,
            orientation: card.orientation!,
            reversalVariant: card.reversalVariant,
            source: 'manual',
            drawSessionId: null,
            spreadPositionId: null,
          })),
        });
        result.succeeded.push({ importId: candidate.importId, readingId: reading.id });
      } catch (error) {
        result.failed.push({
          importId: candidate.importId,
          error: args.messages
            ? messages.importFailed
            : error instanceof Error
              ? error.message
              : messages.importFailed,
        });
      }
    }
    return result;
  } finally {
    active = false;
  }
}
