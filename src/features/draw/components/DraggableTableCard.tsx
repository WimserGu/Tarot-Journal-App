import { PropsWithChildren, useEffect, useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { deckGestureIntent } from '../deckEdgeGestures';
import {
  pixelPlacement,
  placementFromPixels,
  type CardBounds,
  type TableBounds,
} from '../tablePlacement';
import type { NormalizedTablePlacement } from '../drawTypes';
import { shouldTerminateTableDrag } from '../tableDragGesture';
import { useTarotTableScale } from './TarotTableSurface';

export function DraggableTableCard({
  accessibilityLabel,
  cardBounds,
  children,
  disabled,
  dragZIndex,
  onDragEnd,
  onDragMove,
  onDragStart,
  onDragStateChange,
  onTap,
  placement,
  tableBounds,
}: PropsWithChildren<{
  accessibilityLabel: string;
  cardBounds: CardBounds;
  disabled: boolean;
  dragZIndex: number;
  onDragEnd: (placement: NormalizedTablePlacement) => void;
  onDragMove?: (placement: NormalizedTablePlacement) => void;
  onDragStart?: () => void;
  onDragStateChange?: (dragging: boolean) => void;
  onTap?: () => void;
  placement: NormalizedTablePlacement;
  tableBounds: TableBounds;
}>) {
  const tableScale = useTarotTableScale();
  const [dragDelta, setDragDelta] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const suppressTapUntil = useRef(0);
  const callbacks = useRef({ onDragEnd, onDragMove, onDragStart, onDragStateChange });
  useEffect(() => {
    callbacks.current = { onDragEnd, onDragMove, onDragStart, onDragStateChange };
  }, [onDragEnd, onDragMove, onDragStart, onDragStateChange]);
  const origin = pixelPlacement(placement, tableBounds, cardBounds);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          !disabled && deckGestureIntent(gesture.dx, gesture.dy) === 'drag',
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          !disabled && deckGestureIntent(gesture.dx, gesture.dy) === 'drag',
        onPanResponderGrant: () => {
          setDragging(true);
          callbacks.current.onDragStart?.();
          callbacks.current.onDragStateChange?.(true);
        },
        onPanResponderMove: (_, gesture) => {
          const delta = { x: gesture.dx / tableScale, y: gesture.dy / tableScale };
          setDragDelta(delta);
          callbacks.current.onDragMove?.(
            placementFromPixels(
              origin.left + delta.x,
              origin.top + delta.y,
              tableBounds,
              cardBounds,
              dragZIndex,
            ),
          );
        },
        onPanResponderRelease: (_, gesture) => {
          suppressTapUntil.current = Date.now() + 150;
          setDragging(false);
          setDragDelta({ x: 0, y: 0 });
          callbacks.current.onDragEnd(
            placementFromPixels(
              origin.left + gesture.dx / tableScale,
              origin.top + gesture.dy / tableScale,
              tableBounds,
              cardBounds,
              dragZIndex,
            ),
          );
          callbacks.current.onDragStateChange?.(false);
        },
        onPanResponderTerminate: () => {
          suppressTapUntil.current = Date.now() + 150;
          setDragging(false);
          setDragDelta({ x: 0, y: 0 });
          callbacks.current.onDragStateChange?.(false);
        },
        onPanResponderTerminationRequest: (_event, gesture) =>
          shouldTerminateTableDrag(gesture.numberActiveTouches),
      }),
    [
      cardBounds, disabled, dragZIndex, origin.left, origin.top, tableBounds, tableScale,
    ],
  );

  return (
    <View
      {...panResponder.panHandlers}
      style={[
        styles.card,
        {
          height: cardBounds.height,
          left: origin.left + dragDelta.x,
          top: origin.top + dragDelta.y,
          width: cardBounds.width,
          zIndex: dragging ? dragZIndex : placement.zIndex,
        },
      ]}
    >
      {onTap ? (
        <Pressable
          accessibilityLabel={accessibilityLabel}
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => {
            if (Date.now() >= suppressTapUntil.current) onTap();
          }}
          style={styles.pressable}
        >
          {children}
        </Pressable>
      ) : (
        <View accessibilityLabel={accessibilityLabel} style={styles.pressable}>
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    position: 'absolute',
    touchAction: 'none',
    userSelect: 'none',
  },
  pressable: {
    flex: 1,
  },
});
