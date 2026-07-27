import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

function source(path: string): string {
  return readFileSync(resolve(process.cwd(), path), 'utf8');
}

describe('Phase 4E localization boundaries', () => {
  it.each([
    'app/import.tsx',
    'app/artwork.tsx',
    'app/draw/custom/[spreadId]/edit.tsx',
    'src/features/customSpreads/components/CustomSpreadWizard.tsx',
    'src/features/customSpreads/components/CustomSpreadPositionModal.tsx',
    'src/features/customSpreads/components/CustomSpreadTableEditor.tsx',
  ])('%s uses translation resources', (path) => {
    expect(source(path)).toContain('useTranslation');
  });

  it('keeps imported user content untouched while localizing system feedback', () => {
    const importScreen = source('app/import.tsx');
    const parser = source('src/features/import/importParser.ts');

    expect(importScreen).toContain('c.question');
    expect(importScreen).toContain('c.topicText');
    expect(importScreen).toContain('c.notes');
    expect(parser).toContain('rawCardName: match[1]!.trim()');
    expect(importScreen).toContain('parseImportText(raw, language)');
    expect(importScreen).toContain('importAiPrompt(language)');
  });
});
