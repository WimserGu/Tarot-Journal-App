import { describe, expect, it } from 'vitest';

import { shouldTerminateTableDrag } from '../tableDragGesture';

describe('draggable table card responder termination', () => {
  it('does not depend on nativeEvent.touches being present on mobile Fabric events', () => {
    expect(shouldTerminateTableDrag(undefined)).toBe(false);
    expect(shouldTerminateTableDrag(null)).toBe(false);
    expect(shouldTerminateTableDrag(1)).toBe(false);
    expect(shouldTerminateTableDrag(2)).toBe(true);
    expect(shouldTerminateTableDrag(3)).toBe(true);
  });
});
