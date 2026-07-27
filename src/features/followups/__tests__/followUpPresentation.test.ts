import { describe, expect, it } from 'vitest';

import { followUpDueStateLabel, followUpOutcomeLabel } from '../followUpPresentation';

describe('follow-up presentation', () => {
  it('localizes system outcome and due-state labels', () => {
    expect(followUpOutcomeLabel('partly_happened', 'en')).toBe('Partly similar');
    expect(followUpOutcomeLabel('partly_happened', 'zh-CN')).toBe('部分相近');
    expect(followUpDueStateLabel('due_today', 'en')).toBe('Review today');
  });
});
