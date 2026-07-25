import { describe, expect, it } from 'vitest';

import {
  isReversalStateValidForMode,
  reversalAccessibilityLabel,
  reversalModeLabel,
  reversalStateLabel,
  reversalStatesForMode,
  reversalVariantForArtworkDisplay,
  reversalVariantForArtworkInspection,
} from '../reversalPresentation';

describe('dual reversal presentation', () => {
  it('uses the final product names and accessible labels', () => {
    expect(reversalModeLabel('dual')).toBe('双逆位模式');
    expect(reversalStateLabel('reversed', 'left')).toBe('左旋逆位');
    expect(reversalStateLabel('reversed', 'right')).toBe('右旋逆位');
    expect(reversalAccessibilityLabel('reversed', 'left', 'en')).toBe(
      'Left-rotation reversal',
    );
    expect(reversalAccessibilityLabel('reversed', 'right', 'en')).toBe(
      'Right-rotation reversal',
    );
  });

  it('offers only states that are valid for each mode', () => {
    expect(reversalStatesForMode('disabled')).toEqual([
      { orientation: 'upright', reversalVariant: null, label: '正位' },
    ]);
    expect(reversalStatesForMode('standard').map((state) => state.reversalVariant)).toEqual([
      null,
      null,
    ]);
    expect(reversalStatesForMode('dual').map((state) => state.reversalVariant)).toEqual([
      null,
      'left',
      'right',
    ]);
    expect(isReversalStateValidForMode('dual', 'reversed', null)).toBe(false);
    expect(isReversalStateValidForMode('standard', 'reversed', 'left')).toBe(false);
  });

  it('temporarily shows a dual reversal as traditional without changing its original variant', () => {
    expect(reversalVariantForArtworkInspection('left', true)).toBeNull();
    expect(reversalVariantForArtworkInspection('right', true)).toBeNull();
    expect(reversalVariantForArtworkInspection('left', false)).toBe('left');
    expect(reversalVariantForArtworkInspection('right', false)).toBe('right');
  });

  it('uses traditional artwork outside the table while preserving directional table artwork', () => {
    expect(reversalVariantForArtworkDisplay('left', 'traditional')).toBeNull();
    expect(reversalVariantForArtworkDisplay('right', 'traditional')).toBeNull();
    expect(reversalVariantForArtworkDisplay('left', 'directional')).toBe('left');
    expect(reversalVariantForArtworkDisplay('right', 'directional')).toBe('right');
  });
});
