import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8');
}

describe('Phase 4D localization boundaries', () => {
  it.each([
    'app/(tabs)/insights.tsx',
    'app/reviews/index.tsx',
    'app/reviews/[reviewId].tsx',
    'app/followups/index.tsx',
    'app/followups/[followUpId].tsx',
    'app/readings/edit.tsx',
  ])('%s uses translation resources', (path) => {
    expect(source(path)).toContain('useTranslation');
  });

  it('localizes tarot presentation while preserving user-authored fields', () => {
    const insights = source('app/(tabs)/insights.tsx');
    const review = source('app/reviews/[reviewId].tsx');
    const followUp = source('app/followups/[followUpId].tsx');

    expect(insights).toContain('readingCopyCardName');
    expect(review).toContain('question.questionText');
    expect(followUp).toContain('data.followUp.reflection');
    expect(followUp).toContain('data.reading.question_text');
  });
});
