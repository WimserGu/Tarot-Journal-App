import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { RECORD_TEXT_MAX_LENGTH } from '../recordText';

const source = (path: string) => readFileSync(resolve(process.cwd(), path), 'utf8');

describe('record text limit', () => {
  it('uses one shared 250-character product limit', () => {
    expect(RECORD_TEXT_MAX_LENGTH).toBe(250);
  });

  it('applies the shared limit to every editable record surface', () => {
    [
      'src/features/topics/components/TopicForm.tsx',
      'src/features/readings/components/ReadingForm.tsx',
      'src/features/readings/components/ReadingCardEditor.tsx',
      'src/features/readings/components/ReadingCardInterpretationEditor.tsx',
      'src/features/draw/components/FocusCardModal.tsx',
      'app/readings/[readingId]/table.tsx',
      'app/followups/complete.tsx',
      'app/followups/edit.tsx',
      'app/reviews/index.tsx',
      'app/reviews/[reviewId].tsx',
    ].forEach((path) => {
      expect(source(path), path).toContain('RECORD_TEXT_MAX_LENGTH');
    });
  });

  it('enforces new database writes without truncating historical content', () => {
    const migration = source(
      'supabase/migrations/20260720183747_limit_record_text_to_250.sql',
    );
    expect(migration).toContain('topics_description_check');
    expect(migration).toContain('readings_interpretation_check');
    expect(migration).toContain('readings_feedback_check');
    expect(migration).toContain('reading_cards_interpretation_check');
    expect(migration).toContain('reading_follow_ups_reflection_check');
    expect(migration).toContain('reviews_summary_check');
    expect(migration.match(/<= 250/g)).toHaveLength(6);
    expect(migration.match(/not valid/g)).toHaveLength(6);
    expect(migration).not.toMatch(/update\s+public\./i);
  });
});
