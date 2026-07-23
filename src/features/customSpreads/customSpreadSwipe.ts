export const CUSTOM_SPREAD_ACTION_WIDTH = 136;

export function isCustomSpreadHorizontalSwipe(deltaX: number, deltaY: number): boolean {
  return Math.abs(deltaX) >= 10 && Math.abs(deltaX) > Math.abs(deltaY) * 1.35;
}

export function clampCustomSpreadSwipe(offset: number): number {
  return Math.max(-CUSTOM_SPREAD_ACTION_WIDTH, Math.min(0, offset));
}

export function shouldOpenCustomSpreadSwipe(offset: number, velocityX: number): boolean {
  if (velocityX <= -0.35) return true;
  if (velocityX >= 0.35) return false;
  return offset <= -CUSTOM_SPREAD_ACTION_WIDTH * 0.4;
}
