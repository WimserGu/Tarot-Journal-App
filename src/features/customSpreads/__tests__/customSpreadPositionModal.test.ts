import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

const source = readFileSync(
  resolve(
    process.cwd(),
    'src/features/customSpreads/components/CustomSpreadPositionModal.tsx',
  ),
  'utf8',
);

describe('custom spread position modal keyboard behavior', () => {
  it('keeps the editor accessible above the keyboard and allows dismissal by scrolling', () => {
    expect(source).toContain('KeyboardAvoidingView');
    expect(source).toContain("Platform.OS === 'ios' ? 'padding' : 'height'");
    expect(source).toContain('keyboardShouldPersistTaps="handled"');
    expect(source).toContain(
      "keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}",
    );
    expect(source).toContain('Keyboard.dismiss()');
  });
});
