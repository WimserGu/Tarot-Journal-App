import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const source = readFileSync(
  resolve(process.cwd(), 'src/features/draw/components/RevealCard.tsx'),
  'utf8',
);

describe('RevealCard visibility regression', () => {
  it('does not leave a loaded revealed card hidden behind native opacity animation', () => {
    expect(source).toContain('style={{ opacity: canReveal ? 1 : 0 }}');
    expect(source).toContain('style={[styles.faceDownLayer, { opacity: canReveal ? 0 : 1 }]}');
    expect(source).not.toContain('new Animated.Value(revealed ? 1 : 0)');
  });
});
