import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const modalSource = readFileSync(
  resolve(process.cwd(), 'src/features/home/components/TodayQuestionManagerModal.tsx'),
  'utf8',
);

describe('TodayQuestionManagerModal keyboard behavior', () => {
  it('does not force the question field to focus when the modal opens', () => {
    expect(modalSource).not.toContain('autoFocus');
  });

  it('keeps modal actions reachable and provides keyboard dismissal paths', () => {
    expect(modalSource).toContain('KeyboardAvoidingView');
    expect(modalSource).toContain('keyboardShouldPersistTaps="handled"');
    expect(modalSource).toContain('keyboardDismissMode=');
    expect(modalSource).toContain('Keyboard.dismiss()');
  });

  it('keeps Topic choices enabled while editing', () => {
    expect(modalSource).not.toContain('disabled={editing !== null}');
    expect(modalSource).not.toContain('disabled: editing !== null');
  });
});
