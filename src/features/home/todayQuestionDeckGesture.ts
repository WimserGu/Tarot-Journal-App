export type TodayQuestionDeckDirection = 'next' | 'previous' | null;

export function isTodayQuestionDeckSwipe(deltaX: number, deltaY: number): boolean {
  return Math.abs(deltaX) >= 8 && Math.abs(deltaX) > Math.abs(deltaY) * 1.3;
}

export function todayQuestionDeckDirection(
  deltaX: number,
  velocityX: number,
  questionCount: number,
): TodayQuestionDeckDirection {
  if (questionCount < 2) return null;
  if (deltaX <= -52 || velocityX <= -0.35) return 'next';
  if (deltaX >= 52 || velocityX >= 0.35) return 'previous';
  return null;
}
