import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const drawScreenSource = readFileSync(resolve(process.cwd(), 'app/draw/index.tsx'), 'utf8');
const toolbarSource = readFileSync(
  resolve(process.cwd(), 'src/features/draw/components/DrawToolbar.tsx'),
  'utf8',
);

describe('draw table reveal-all action', () => {
  it('exposes reveal-all for every spread with unrevealed cards', () => {
    expect(drawScreenSource).toContain(
      'onRevealAll={hasUnrevealedCards ? () => persist(revealAllCards(session)) : undefined}',
    );
    expect(drawScreenSource).not.toContain('onRevealAll={isFreeTable ?');
  });

  it('renders the reveal-all action in the shared toolbar', () => {
    expect(toolbarSource).toContain('label={t(\'draw.table.revealAll\')}');
    expect(toolbarSource).toContain('disabled={!canRevealAll || disabled}');
  });
});
