import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('Reading Phase 4B localization', () => {
  it('uses translation resources across the detail and table review flow', () => {
    const detail = source('app/readings/[readingId].tsx');
    const table = source('app/readings/[readingId]/table.tsx');
    const cardEditor = source(
      'src/features/readings/components/ReadingCardInterpretationEditor.tsx',
    );
    const reviewCard = source(
      'src/features/readings/components/ReadingReviewTableCard.tsx',
    );

    expect(detail).toContain("t('readingDetail.headerTitle')");
    expect(detail).toContain('buildReadingShareText(detail, language)');
    expect(table).toContain("t('readingTable.title')");
    expect(cardEditor).toContain("t('readingDetail.cardEditor.title')");
    expect(reviewCard).toContain("t('readingTable.fullReversalAccessibility'");
  });

  it('uses translation resources for draw history and original draw review', () => {
    const history = source('app/draw/history.tsx');
    const detail = source('app/draw/[drawSessionId].tsx');

    expect(history).toContain("t('drawHistory.title')");
    expect(history).toContain('readingCopySpreadName');
    expect(detail).toContain("t('drawSessionDetail.title')");
    expect(detail).toContain('readingCopyCardName');
    expect(detail).toContain('readingCopyPosition');
  });
});
