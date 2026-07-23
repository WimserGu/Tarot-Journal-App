export function shouldTerminateTableDrag(
  numberActiveTouches: number | null | undefined,
): boolean {
  return (numberActiveTouches ?? 0) >= 2;
}
