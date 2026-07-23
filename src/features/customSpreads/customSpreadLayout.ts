import type { CustomSpreadPositionInput } from './customSpreadTypes';
import { normalizeTablePlacement, type CardBounds, type TableBounds } from '../draw/tablePlacement';

export type AlignmentGuides = { horizontal: boolean; vertical: boolean };

const CENTER_SNAP = 0.025;
const PEER_SNAP = 0.018;

export function defaultCustomSpreadPositions(count: number): CustomSpreadPositionInput[] {
  const columns = count <= 3 ? count : count <= 6 ? 3 : count <= 8 ? 4 : 5;
  const rows = Math.ceil(count / columns);
  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const rowStart = row * columns;
    const rowCount = Math.min(columns, count - rowStart);
    const column = index - rowStart;
    return {
      positionIndex: index + 1,
      title: `牌位 ${index + 1}`,
      description: null,
      normalizedX: rowCount === 1 ? 0.5 : 0.08 + (column / (rowCount - 1)) * 0.84,
      normalizedY: rows === 1 ? 0.5 : 0.08 + (row / (rows - 1)) * 0.84,
      orientation: 'portrait',
      zIndex: index + 1,
    };
  });
}

export function resizeCustomSpreadPositions(
  positions: readonly CustomSpreadPositionInput[],
  count: number,
): CustomSpreadPositionInput[] {
  const preserved = [...positions]
    .sort((a, b) => a.positionIndex - b.positionIndex)
    .slice(0, count)
    .map((position) => ({ ...position }));
  if (preserved.length === count) return preserved;
  const defaults = defaultCustomSpreadPositions(count);
  return [...preserved, ...defaults.slice(preserved.length)];
}

export function cardBoundsForPosition(
  orientation: CustomSpreadPositionInput['orientation'],
  portrait: CardBounds,
): CardBounds {
  return orientation === 'portrait'
    ? portrait
    : { width: portrait.height, height: portrait.width };
}

export function snapCustomSpreadPlacement(
  positionIndex: number,
  placement: { x: number; y: number; zIndex: number },
  positions: readonly CustomSpreadPositionInput[],
): { placement: { x: number; y: number; zIndex: number }; guides: AlignmentGuides } {
  let x = placement.x;
  let y = placement.y;
  let vertical = false;
  let horizontal = false;
  if (Math.abs(x - 0.5) <= CENTER_SNAP) {
    x = 0.5;
    vertical = true;
  }
  if (Math.abs(y - 0.5) <= CENTER_SNAP) {
    y = 0.5;
    horizontal = true;
  }
  positions.forEach((peer) => {
    if (peer.positionIndex === positionIndex) return;
    if (Math.abs(x - peer.normalizedX) <= PEER_SNAP) {
      x = peer.normalizedX;
      vertical = true;
    }
    if (Math.abs(y - peer.normalizedY) <= PEER_SNAP) {
      y = peer.normalizedY;
      horizontal = true;
    }
  });
  return {
    placement: normalizeTablePlacement({ x, y, zIndex: placement.zIndex }, positionIndex - 1),
    guides: { horizontal, vertical },
  };
}

export function customSpreadPixelPlacement(
  position: CustomSpreadPositionInput,
  table: TableBounds,
  portraitCard: CardBounds,
) {
  const bounds = cardBoundsForPosition(position.orientation, portraitCard);
  const availableWidth = Math.max(0, table.width - bounds.width);
  const availableHeight = Math.max(0, table.height - bounds.height);
  return {
    bounds,
    left: position.normalizedX * availableWidth,
    top: position.normalizedY * availableHeight,
  };
}
